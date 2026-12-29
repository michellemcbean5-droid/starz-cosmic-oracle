import {
  AI_PROVIDERS,
  AIProviderId,
  chatComplete,
  classifySentiment,
  generateImage,
  getConfiguredProviders,
  getProviderApiKey,
  isProviderConfigured,
} from '../src/api/providers';
import { analyzeSentimentLocal } from '../src/api/ai';

const EXPECTED_IDS: AIProviderId[] = [
  'openai',
  'anthropic',
  'gemini',
  'mistral',
  'groq',
  'deepseek',
  'cohere',
  'huggingface',
  'stability',
  'replicate',
];

const ENV_KEYS = [
  'EXPO_PUBLIC_OPENAI_API_KEY',
  'EXPO_PUBLIC_ANTHROPIC_API_KEY',
  'EXPO_PUBLIC_GEMINI_API_KEY',
  'EXPO_PUBLIC_GROQ_API_KEY',
  'EXPO_PUBLIC_HF_API_TOKEN',
];

const originalFetch = global.fetch;

beforeEach(() => {
  for (const key of ENV_KEYS) delete process.env[key];
  global.fetch = jest.fn() as unknown as typeof fetch;
});

afterAll(() => {
  global.fetch = originalFetch;
});

function mockFetchResponse(body: unknown, ok = true, status = 200) {
  return {
    ok,
    status,
    json: async () => body,
  } as Response;
}

describe('AI provider registry', () => {
  it('registers exactly the 10 providers, each with unique id and config', () => {
    expect(AI_PROVIDERS).toHaveLength(10);
    const ids = AI_PROVIDERS.map((p) => p.id);
    expect(new Set(ids).size).toBe(10);
    expect(ids.sort()).toEqual([...EXPECTED_IDS].sort());
    for (const provider of AI_PROVIDERS) {
      expect(provider.baseUrl).toMatch(/^https:\/\//);
      expect(provider.defaultModel.length).toBeGreaterThan(0);
      expect(provider.envKeys.length).toBeGreaterThan(0);
      expect(provider.kinds.length).toBeGreaterThan(0);
    }
  });

  it('covers chat, image, and classification kinds across the registry', () => {
    const kinds = new Set(AI_PROVIDERS.flatMap((p) => p.kinds));
    expect(kinds.has('chat')).toBe(true);
    expect(kinds.has('image')).toBe(true);
    expect(kinds.has('classification')).toBe(true);
  });

  it('ships with no keys configured by default', () => {
    for (const id of EXPECTED_IDS) {
      expect(isProviderConfigured(id)).toBe(false);
      expect(getProviderApiKey(id)).toBe('');
    }
    expect(getConfiguredProviders('chat')).toEqual([]);
    expect(getConfiguredProviders('image')).toEqual([]);
  });
});

describe('chatComplete fallback behavior', () => {
  it('returns null without any network call when no provider is configured', async () => {
    const result = await chatComplete({ prompt: 'Hello stars' });
    expect(result).toBeNull();
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('calls the configured OpenAI-compatible provider and parses its reply', async () => {
    process.env.EXPO_PUBLIC_GROQ_API_KEY = 'test-groq-key';
    (global.fetch as jest.Mock).mockResolvedValue(
      mockFetchResponse({ choices: [{ message: { content: 'The stars say yes.' } }] }),
    );
    const result = await chatComplete({ prompt: 'Will today shine?' });
    expect(result).toBe('The stars say yes.');
    expect(global.fetch).toHaveBeenCalledTimes(1);
    const [url, init] = (global.fetch as jest.Mock).mock.calls[0];
    expect(url).toBe('https://api.groq.com/openai/v1/chat/completions');
    expect(init.headers.Authorization).toBe('Bearer test-groq-key');
  });

  it('falls through to the next provider when the first one fails', async () => {
    process.env.EXPO_PUBLIC_ANTHROPIC_API_KEY = 'test-anthropic-key';
    process.env.EXPO_PUBLIC_GROQ_API_KEY = 'test-groq-key';
    (global.fetch as jest.Mock)
      .mockResolvedValueOnce(mockFetchResponse({}, false, 500))
      .mockResolvedValue(
        mockFetchResponse({ choices: [{ message: { content: 'Fallback reply.' } }] }),
      );
    const result = await chatComplete({ prompt: 'Tell me something cosmic' });
    expect(result).toBe('Fallback reply.');
    expect(global.fetch).toHaveBeenCalledTimes(2);
    const firstUrl = (global.fetch as jest.Mock).mock.calls[0][0];
    expect(firstUrl).toBe('https://api.anthropic.com/v1/messages');
  });

  it('parses Gemini generateContent responses', async () => {
    process.env.EXPO_PUBLIC_GEMINI_API_KEY = 'test-gemini-key';
    (global.fetch as jest.Mock).mockResolvedValue(
      mockFetchResponse({
        candidates: [{ content: { parts: [{ text: 'Gemini glows tonight.' }] } }],
      }),
    );
    const result = await chatComplete({ prompt: 'Glow?' });
    expect(result).toBe('Gemini glows tonight.');
    const [url] = (global.fetch as jest.Mock).mock.calls[0];
    expect(url).toContain('generativelanguage.googleapis.com');
    expect(url).toContain('key=test-gemini-key');
  });

  it('returns null when every configured provider errors', async () => {
    process.env.EXPO_PUBLIC_GROQ_API_KEY = 'test-groq-key';
    (global.fetch as jest.Mock).mockRejectedValue(new Error('network down'));
    const result = await chatComplete({ prompt: 'Anyone there?' });
    expect(result).toBeNull();
  });
});

describe('classifySentiment / generateImage fallbacks', () => {
  it('classifySentiment returns null with no Hugging Face token', async () => {
    const result = await classifySentiment('I feel happy');
    expect(result).toBeNull();
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('generateImage returns null with no image provider configured', async () => {
    const result = await generateImage('a cosmic tarot card');
    expect(result).toBeNull();
    expect(global.fetch).not.toHaveBeenCalled();
  });
});

describe('analyzeSentimentLocal (offline fallback)', () => {
  it('detects positive sentiment', () => {
    const result = analyzeSentimentLocal('I feel happy and grateful today');
    expect(result.label).toBe('POSITIVE');
    expect(result.score).toBeGreaterThan(0.5);
  });

  it('detects negative sentiment', () => {
    const result = analyzeSentimentLocal('I am anxious and tired');
    expect(result.label).toBe('NEGATIVE');
  });

  it('returns NEUTRAL for text without signal words', () => {
    const result = analyzeSentimentLocal('The moon is visible tonight');
    expect(result.label).toBe('NEUTRAL');
    expect(result.score).toBe(0.5);
  });
});
