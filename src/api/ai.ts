/**
 * AI Features for Starz Cosmic Oracle
 * ===================================
 * All network AI goes through the multi-provider layer in `./providers`
 * (10 providers, config-driven keys, priority fallback chain). When no
 * provider is configured — or every call fails — each function returns its
 * built-in local result, so the app works fully offline with zero keys.
 * See AGENTS.md's AI-fallback convention.
 */

import { chatComplete, classifySentiment, extractSentences } from './providers';

const ASTROLOGER_SYSTEM =
  'You are a mystical, warm astrologer for the Starz Cosmic Oracle app. Reply in plain, encouraging English with no markdown.';

/** Keep the first `max` complete sentences of a model response. */
function firstSentences(text: string, max: number): string {
  return extractSentences(text, max);
}

/**
 * AI-Powered Horoscope Enhancement
 * Adds a short poetic "Cosmic Whisper" to the local horoscope text.
 */
export async function enhanceHoroscope(baseText: string, sign: string): Promise<string> {
  const generated = await chatComplete({
    system: ASTROLOGER_SYSTEM,
    prompt: `Write a short poetic enhancement (2 sentences) for this ${sign} horoscope: ${baseText}`,
    maxTokens: 160,
  });
  if (generated) {
    const whisper = firstSentences(generated, 2);
    if (whisper) return `${baseText}\n\n✨ Cosmic Whisper: ${whisper}`;
  }
  return baseText; // Local fallback: the original horoscope
}

/**
 * AI Tarot Interpretation Enhancement
 * Returns '' when no AI is available; the caller uses its local meanings.
 */
export async function enhanceTarotReading(cards: string[], question?: string): Promise<string> {
  const generated = await chatComplete({
    system: ASTROLOGER_SYSTEM,
    prompt: question
      ? `Tarot reading for: "${question}". Cards drawn: ${cards.join(', ')}. Provide a mystical interpretation in 3 sentences.`
      : `Tarot cards: ${cards.join(', ')}. Provide a mystical interpretation in 3 sentences.`,
    maxTokens: 240,
  });
  if (generated) {
    const reading = firstSentences(generated, 3);
    if (reading) return `🔮 The cards speak:\n\n${reading}`;
  }
  return '';
}

/**
 * AI-Powered Compatibility Analysis
 */
export async function analyzeCompatibility(sign1: string, sign2: string): Promise<string> {
  const fallback = `The cosmic energies of ${sign1} and ${sign2} create a unique and powerful connection.`;
  const generated = await chatComplete({
    system: ASTROLOGER_SYSTEM,
    prompt: `Astrological compatibility between ${sign1} and ${sign2}: describe their cosmic connection in 2 sentences.`,
    maxTokens: 160,
  });
  if (generated) {
    const text = firstSentences(generated, 2);
    if (text) return text;
  }
  return fallback;
}

/**
 * AI Dream Interpretation
 */
export async function interpretDream(dreamText: string): Promise<string> {
  const fallback = 'The dream realm holds mysteries that unfold with patience and reflection.';
  const generated = await chatComplete({
    system: ASTROLOGER_SYSTEM,
    prompt: `As a dream interpreter, analyze this dream: "${dreamText}". Provide a mystical interpretation in 2-3 sentences.`,
    maxTokens: 220,
  });
  if (generated) {
    const text = firstSentences(generated, 3);
    if (text) return `🌙 Dream Interpretation:\n\n${text}`;
  }
  return fallback;
}

/**
 * AI Affirmation Generator
 */
export async function generateAffirmation(sign: string, mood: string): Promise<string> {
  const fallback = `✨ Your Cosmic Affirmation:\n\n"I am ${sign}, and I embrace the cosmic energy flowing through me."`;
  const generated = await chatComplete({
    system: ASTROLOGER_SYSTEM,
    prompt: `Write a powerful, uplifting affirmation for a ${sign} who is feeling ${mood}. Keep it under 20 words.`,
    maxTokens: 60,
  });
  if (generated) {
    const clean = firstSentences(generated, 1).replace(/^"+|"+$/g, '').trim();
    if (clean.length > 10) return `✨ Your Cosmic Affirmation:\n\n"${clean}"`;
  }
  return fallback;
}

/**
 * AI Numerology Analysis
 */
export async function analyzeNumerology(number: number): Promise<string> {
  const fallback = `🔢 Numerology Insight: The number ${number} carries unique vibrational energy in the cosmic realm.`;
  if (!Number.isFinite(number)) return fallback;
  const generated = await chatComplete({
    system: ASTROLOGER_SYSTEM,
    prompt: `In numerology, what does the number ${number} represent? Answer in 2 sentences.`,
    maxTokens: 160,
  });
  if (generated) {
    const text = firstSentences(generated, 2);
    if (text) return `🔢 Numerology Insight: ${text}`;
  }
  return fallback;
}

const POSITIVE_WORDS = [
  'happy', 'joy', 'excited', 'love', 'grateful', 'calm', 'peaceful', 'hopeful',
  'confident', 'bright', 'wonderful', 'amazing', 'blessed', 'proud', 'relaxed',
];
const NEGATIVE_WORDS = [
  'sad', 'angry', 'anxious', 'afraid', 'scared', 'tired', 'stressed', 'worried',
  'lonely', 'hurt', 'pain', 'dark', 'lost', 'overwhelmed', 'frustrated',
];

/**
 * Local keyword sentiment — the offline fallback for analyzeSentiment.
 * Deterministic and instant; returns NEUTRAL when no signal words appear.
 */
export function analyzeSentimentLocal(text: string): { label: string; score: number } {
  const words = text.toLowerCase().split(/[^a-z']+/);
  let positive = 0;
  let negative = 0;
  for (const word of words) {
    if (POSITIVE_WORDS.includes(word)) positive++;
    if (NEGATIVE_WORDS.includes(word)) negative++;
  }
  const total = positive + negative;
  if (total === 0) return { label: 'NEUTRAL', score: 0.5 };
  if (positive === negative) return { label: 'NEUTRAL', score: 0.5 };
  const score = Math.max(positive, negative) / total;
  return positive > negative
    ? { label: 'POSITIVE', score }
    : { label: 'NEGATIVE', score };
}

/**
 * Sentiment Analysis for User Journal Entries
 * Uses the Hugging Face provider when configured; local keywords otherwise.
 */
export async function analyzeSentiment(text: string): Promise<{ label: string; score: number }> {
  const remote = await classifySentiment(text);
  if (remote) return remote;
  return analyzeSentimentLocal(text);
}

/** Small deterministic integer mix so nearby seeds land on different fortunes. */
function hashSeed(seed: number): number {
  // Golden-ratio offset first: plain multiplicative mixes left the old
  // `seed % 8` collision (12345 and 54321 both landed on fortune #1).
  let h = (seed >>> 0) + 0x9e3779b9;
  h = Math.imul(h ^ (h >>> 16), 2246822519);
  h = Math.imul(h ^ (h >>> 13), 3266489917);
  return (h ^ (h >>> 16)) >>> 0;
}

/**
 * Local AI: Lightweight deterministic fortune generator
 * No API call needed — completely offline
 */
export function generateLocalFortune(sign: string, seed: number): string {
  const fortunes = [
    `The stars align in your favor today, ${sign}. Trust your instincts.`,
    `A cosmic shift brings new opportunities to ${sign}. Stay open to change.`,
    `${sign}, your inner light shines brighter than ever. Share it with the world.`,
    `Patience is your cosmic gift today, ${sign}. Good things are unfolding.`,
    `The universe whispers secrets to ${sign}. Listen closely to your dreams.`,
    `A journey of self-discovery awaits ${sign}. Embrace the unknown with courage.`,
    `Cosmic energy surrounds ${sign} today. Channel it into creative pursuits.`,
    `The celestial bodies conspire to bring joy to ${sign}. Accept it gratefully.`,
  ];
  const index = hashSeed(seed) % fortunes.length;
  return fortunes[index];
}

/**
 * AI-Powered Daily Cosmic Summary
 * Combines multiple AI features into one daily reading
 */
export async function generateCosmicSummary(sign: string, mood: string, luckyNumber: number): Promise<{
  affirmation: string;
  numerology: string;
  fortune: string;
  sentiment: { label: string; score: number };
}> {
  const fortune = generateLocalFortune(sign, luckyNumber * 7);
  const [affirmation, numerology, sentiment] = await Promise.all([
    generateAffirmation(sign, mood),
    analyzeNumerology(luckyNumber),
    analyzeSentiment(`Today I feel ${mood}. ${fortune}`),
  ]);

  return {
    affirmation,
    numerology,
    fortune,
    sentiment,
  };
}
