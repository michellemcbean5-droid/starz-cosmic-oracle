/**
 * Multi-Provider AI Layer for Starz Cosmic Oracle
 * ================================================
 * A single config-driven registry of 10 AI providers. Every AI feature in
 * the app routes through `chatComplete()` / `classifySentiment()` /
 * `generateImage()` here instead of calling one vendor directly.
 *
 * Keys are NEVER hardcoded. They are read, in order, from:
 *   1. `expo.extra.aiProviders.<id>ApiKey` in app.json (ship empty placeholders)
 *   2. Environment variables: `EXPO_PUBLIC_<ID>_API_KEY`, then `<ID>_API_KEY`
 *
 * Graceful fallback contract (project convention, see AGENTS.md): when no
 * provider of the needed kind has a key configured — or every configured
 * provider errors/times out — these helpers return `null` and the caller
 * uses its built-in local/offline generator. The app fully works with zero
 * keys configured.
 */

import Constants from 'expo-constants';

export type AIProviderId =
  | 'openai'
  | 'anthropic'
  | 'gemini'
  | 'mistral'
  | 'groq'
  | 'deepseek'
  | 'cohere'
  | 'huggingface'
  | 'stability'
  | 'replicate';

export type AIProviderKind = 'chat' | 'image' | 'classification';

type ProviderFormat =
  | 'openai-compatible'
  | 'anthropic'
  | 'gemini'
  | 'huggingface'
  | 'stability'
  | 'replicate';

export interface AIProviderConfig {
  id: AIProviderId;
  name: string;
  kinds: AIProviderKind[];
  format: ProviderFormat;
  /** Base URL for chat-style completion endpoints (per format). */
  baseUrl: string;
  defaultModel: string;
  /** Env var names checked for this provider's key, in priority order. */
  envKeys: string[];
}

export const AI_PROVIDERS: AIProviderConfig[] = [
  {
    id: 'openai',
    name: 'OpenAI',
    kinds: ['chat'],
    format: 'openai-compatible',
    baseUrl: 'https://api.openai.com/v1',
    defaultModel: 'gpt-4o-mini',
    envKeys: ['EXPO_PUBLIC_OPENAI_API_KEY', 'OPENAI_API_KEY'],
  },
  {
    id: 'anthropic',
    name: 'Anthropic Claude',
    kinds: ['chat'],
    format: 'anthropic',
    baseUrl: 'https://api.anthropic.com/v1',
    defaultModel: 'claude-3-5-haiku-latest',
    envKeys: ['EXPO_PUBLIC_ANTHROPIC_API_KEY', 'ANTHROPIC_API_KEY'],
  },
  {
    id: 'gemini',
    name: 'Google Gemini',
    kinds: ['chat'],
    format: 'gemini',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    defaultModel: 'gemini-1.5-flash',
    envKeys: ['EXPO_PUBLIC_GEMINI_API_KEY', 'GEMINI_API_KEY', 'GOOGLE_API_KEY'],
  },
  {
    id: 'mistral',
    name: 'Mistral AI',
    kinds: ['chat'],
    format: 'openai-compatible',
    baseUrl: 'https://api.mistral.ai/v1',
    defaultModel: 'mistral-small-latest',
    envKeys: ['EXPO_PUBLIC_MISTRAL_API_KEY', 'MISTRAL_API_KEY'],
  },
  {
    id: 'groq',
    name: 'Groq',
    kinds: ['chat'],
    format: 'openai-compatible',
    baseUrl: 'https://api.groq.com/openai/v1',
    defaultModel: 'llama-3.3-70b-versatile',
    envKeys: ['EXPO_PUBLIC_GROQ_API_KEY', 'GROQ_API_KEY'],
  },
  {
    id: 'deepseek',
    name: 'DeepSeek',
    kinds: ['chat'],
    format: 'openai-compatible',
    baseUrl: 'https://api.deepseek.com/v1',
    defaultModel: 'deepseek-chat',
    envKeys: ['EXPO_PUBLIC_DEEPSEEK_API_KEY', 'DEEPSEEK_API_KEY'],
  },
  {
    id: 'cohere',
    name: 'Cohere',
    kinds: ['chat'],
    format: 'openai-compatible',
    baseUrl: 'https://api.cohere.ai/compatibility/v1',
    defaultModel: 'command-r-plus',
    envKeys: ['EXPO_PUBLIC_COHERE_API_KEY', 'COHERE_API_KEY'],
  },
  {
    id: 'huggingface',
    name: 'Hugging Face',
    kinds: ['chat', 'classification'],
    format: 'huggingface',
    baseUrl: 'https://api-inference.huggingface.co/models',
    defaultModel: 'gpt2',
    envKeys: ['EXPO_PUBLIC_HF_API_TOKEN', 'HF_API_TOKEN', 'HUGGINGFACE_API_KEY'],
  },
  {
    id: 'stability',
    name: 'Stability AI',
    kinds: ['image'],
    format: 'stability',
    baseUrl: 'https://api.stability.ai/v2beta/stable-image/generate/core',
    defaultModel: 'stable-image-core',
    envKeys: ['EXPO_PUBLIC_STABILITY_API_KEY', 'STABILITY_API_KEY'],
  },
  {
    id: 'replicate',
    name: 'Replicate',
    kinds: ['image', 'chat'],
    format: 'replicate',
    baseUrl: 'https://api.replicate.com/v1',
    defaultModel: 'meta/meta-llama-3-70b-instruct',
    envKeys: ['EXPO_PUBLIC_REPLICATE_API_TOKEN', 'REPLICATE_API_TOKEN'],
  },
];

/** Chat providers are tried in registry order; first success wins. */
const CHAT_PRIORITY: AIProviderId[] = [
  'anthropic',
  'openai',
  'gemini',
  'mistral',
  'groq',
  'deepseek',
  'cohere',
  'huggingface',
  'replicate',
];

const DEFAULT_TIMEOUT_MS = 10000;

export function getProvider(id: AIProviderId): AIProviderConfig {
  const provider = AI_PROVIDERS.find((p) => p.id === id);
  if (!provider) throw new Error(`Unknown AI provider: ${id}`);
  return provider;
}

function keyFromExpoConfig(id: AIProviderId): string {
  try {
    const extra = (Constants.expoConfig?.extra ?? {}) as Record<string, unknown>;
    const aiProviders = (extra.aiProviders ?? {}) as Record<string, unknown>;
    const value = aiProviders[`${id}ApiKey`];
    return typeof value === 'string' ? value.trim() : '';
  } catch {
    return '';
  }
}

/**
 * Resolve a provider's API key from app config / env placeholders.
 * Returns '' when no key is configured (the normal, fully-supported state).
 */
export function getProviderApiKey(id: AIProviderId): string {
  const fromConfig = keyFromExpoConfig(id);
  if (fromConfig) return fromConfig;
  const provider = getProvider(id);
  for (const envKey of provider.envKeys) {
    const value = process.env[envKey];
    if (value && value.trim()) return value.trim();
  }
  return '';
}

export function isProviderConfigured(id: AIProviderId): boolean {
  return getProviderApiKey(id).length > 0;
}

/** Providers of a kind that actually have a key configured, in try-order. */
export function getConfiguredProviders(kind: AIProviderKind): AIProviderConfig[] {
  const ordered =
    kind === 'chat'
      ? CHAT_PRIORITY.map((id) => getProvider(id))
      : AI_PROVIDERS.filter((p) => p.kinds.includes(kind));
  return ordered.filter((p) => p.kinds.includes(kind) && isProviderConfigured(p.id));
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export interface ChatRequest {
  prompt: string;
  system?: string;
  model?: string;
  maxTokens?: number;
  timeoutMs?: number;
}

function extractSentences(text: string, max: number): string {
  return text
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0)
    .slice(0, max)
    .join(' ');
}

async function callProvider(
  provider: AIProviderConfig,
  apiKey: string,
  req: ChatRequest,
): Promise<string | null> {
  const timeoutMs = req.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const model = req.model ?? provider.defaultModel;
  const maxTokens = req.maxTokens ?? 300;

  switch (provider.format) {
    case 'openai-compatible': {
      const res = await fetchWithTimeout(
        `${provider.baseUrl}/chat/completions`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify({
            model,
            max_tokens: maxTokens,
            messages: [
              ...(req.system ? [{ role: 'system', content: req.system }] : []),
              { role: 'user', content: req.prompt },
            ],
          }),
        },
        timeoutMs,
      );
      if (!res.ok) return null;
      const data = await res.json();
      const text = data?.choices?.[0]?.message?.content;
      return typeof text === 'string' && text.trim() ? text.trim() : null;
    }
    case 'anthropic': {
      const res = await fetchWithTimeout(
        `${provider.baseUrl}/messages`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-api-key': apiKey,
            'anthropic-version': '2023-06-01',
          },
          body: JSON.stringify({
            model,
            max_tokens: maxTokens,
            ...(req.system ? { system: req.system } : {}),
            messages: [{ role: 'user', content: req.prompt }],
          }),
        },
        timeoutMs,
      );
      if (!res.ok) return null;
      const data = await res.json();
      const text = Array.isArray(data?.content)
        ? data.content
            .filter((b: { type?: string }) => b?.type === 'text')
            .map((b: { text?: string }) => b.text ?? '')
            .join(' ')
            .trim()
        : '';
      return text ? text : null;
    }
    case 'gemini': {
      const res = await fetchWithTimeout(
        `${provider.baseUrl}/models/${model}:generateContent?key=${apiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...(req.system
              ? { systemInstruction: { parts: [{ text: req.system }] } }
              : {}),
            contents: [{ role: 'user', parts: [{ text: req.prompt }] }],
            generationConfig: { maxOutputTokens: maxTokens },
          }),
        },
        timeoutMs,
      );
      if (!res.ok) return null;
      const data = await res.json();
      const parts = data?.candidates?.[0]?.content?.parts;
      const text = Array.isArray(parts)
        ? parts.map((p: { text?: string }) => p.text ?? '').join(' ').trim()
        : '';
      return text ? text : null;
    }
    case 'huggingface': {
      const res = await fetchWithTimeout(
        `${provider.baseUrl}/${model}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify({
            inputs: req.system ? `${req.system}\n\n${req.prompt}` : req.prompt,
            parameters: { max_new_tokens: maxTokens, return_full_text: false },
          }),
        },
        timeoutMs,
      );
      if (!res.ok) return null;
      const data = await res.json();
      const text = Array.isArray(data) ? data[0]?.generated_text : '';
      return typeof text === 'string' && text.trim() ? text.trim() : null;
    }
    case 'replicate': {
      const res = await fetchWithTimeout(
        `${provider.baseUrl}/models/${model}/predictions`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${apiKey}`,
            Prefer: 'wait',
          },
          body: JSON.stringify({
            input: {
              prompt: req.system ? `${req.system}\n\n${req.prompt}` : req.prompt,
              max_tokens: maxTokens,
            },
          }),
        },
        timeoutMs,
      );
      if (!res.ok) return null;
      const data = await res.json();
      const output = data?.output;
      const text = Array.isArray(output) ? output.join('').trim() : '';
      return text ? text : null;
    }
    default:
      return null;
  }
}

/**
 * Run a chat completion through the configured providers in priority order.
 * Returns the first successful response text, or `null` when no chat
 * provider is configured / all fail — callers then use their local fallback.
 */
export async function chatComplete(req: ChatRequest): Promise<string | null> {
  const providers = getConfiguredProviders('chat');
  for (const provider of providers) {
    try {
      const text = await callProvider(provider, getProviderApiKey(provider.id), req);
      if (text) return text;
    } catch {
      // fall through to the next provider
    }
  }
  return null;
}

/**
 * Sentiment classification via Hugging Face when a token is configured.
 * Returns `null` when unavailable so callers use the local fallback.
 */
export async function classifySentiment(
  text: string,
  timeoutMs: number = DEFAULT_TIMEOUT_MS,
): Promise<{ label: string; score: number } | null> {
  const provider = getProvider('huggingface');
  const apiKey = getProviderApiKey('huggingface');
  if (!apiKey) return null;
  try {
    const res = await fetchWithTimeout(
      `${provider.baseUrl}/distilbert-base-uncased-finetuned-sst-2-english`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({ inputs: text }),
      },
      timeoutMs,
    );
    if (!res.ok) return null;
    const data = await res.json();
    const item = Array.isArray(data) ? data[0] : null;
    if (item && typeof item.label === 'string' && typeof item.score === 'number') {
      return { label: item.label, score: item.score };
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Generate an image via Stability AI or Replicate when configured.
 * Returns a base64 data URI, or `null` when no image provider is
 * configured / the call fails (callers keep their built-in artwork).
 */
export async function generateImage(
  prompt: string,
  timeoutMs: number = 30000,
): Promise<string | null> {
  for (const provider of getConfiguredProviders('image')) {
    const apiKey = getProviderApiKey(provider.id);
    try {
      if (provider.format === 'stability') {
        const form = new FormData();
        form.append('prompt', prompt);
        form.append('output_format', 'png');
        const res = await fetchWithTimeout(
          provider.baseUrl,
          {
            method: 'POST',
            headers: { Authorization: `Bearer ${apiKey}`, Accept: 'image/*' },
            body: form,
          },
          timeoutMs,
        );
        if (!res.ok) continue;
        const blob = await res.blob();
        const dataUri = await blobToDataUri(blob);
        if (dataUri) return dataUri;
      } else if (provider.format === 'replicate') {
        const res = await fetchWithTimeout(
          `${provider.baseUrl}/models/stability-ai/sdxl/predictions`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${apiKey}`,
              Prefer: 'wait',
            },
            body: JSON.stringify({ input: { prompt } }),
          },
          timeoutMs,
        );
        if (!res.ok) continue;
        const data = await res.json();
        const output = Array.isArray(data?.output) ? data.output[0] : null;
        if (typeof output === 'string' && output) return output;
      }
    } catch {
      // try the next image provider
    }
  }
  return null;
}

function blobToDataUri(blob: Blob): Promise<string | null> {
  return new Promise((resolve) => {
    try {
      const reader = new FileReader();
      reader.onloadend = () =>
        resolve(typeof reader.result === 'string' ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    } catch {
      resolve(null);
    }
  });
}

export { extractSentences };
