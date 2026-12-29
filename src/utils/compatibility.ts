import { ZodiacSign } from '../types';
import { ZODIAC_SIGNS, ZODIAC_ELEMENTS, ZODIAC_MODALITIES } from '../constants/astrology';
import { sunSignFromBirthDateString } from './astroCalculations';

/**
 * Friend compatibility — computed entirely on-device from two Sun signs.
 *
 * Free for every tier by product decision (see SubscriptionScreen's honest
 * pricing panel): Co-Star paywalled compatibility and users revolted; this
 * app gives it away. Nothing here touches the daily reading allowance.
 *
 * Everything is deterministic: the same pair of signs always produces the
 * same score and reading (no Math.random), so a result saved to history
 * can be reproduced exactly.
 */

type Element = 'Fire' | 'Earth' | 'Air' | 'Water';

export interface SignCompatibility {
  sign1: ZodiacSign;
  sign2: ZodiacSign;
  score: number;
  headline: string;
  summary: string;
  strengths: string[];
  watchOuts: string[];
}

interface ElementPairInfo {
  base: number;
  dynamic: string;
  strengths: string[];
  watchOuts: string[];
}

const ELEMENT_PAIRS: Record<string, ElementPairInfo> = {
  'Fire|Fire': {
    base: 88,
    dynamic: 'Two Fire signs run hot together — this pairing has spark, momentum, and a shared appetite for doing life out loud.',
    strengths: [
      'You feed each other\'s courage — ideas turn into action fast when you\'re together.',
      'Honest, direct energy: what you see is what you get, from both of you.',
    ],
    watchOuts: [
      'Two flames, one room: arguments can flare up as fast as the fun does. Whoever apologizes first wins.',
      'You can burn through money, energy, and patience at the same speed — build in rest on purpose.',
    ],
  },
  'Earth|Earth': {
    base: 89,
    dynamic: 'Two Earth signs build things that last. This is a slow-burn, brick-by-brick connection grounded in loyalty and follow-through.',
    strengths: [
      'You speak the same language of reliability — promises made are promises kept.',
      'Together you\'re a building team: savings, plans, and real-world results stack up.',
    ],
    watchOuts: [
      'Routine can quietly become a rut. Schedule the fun, or it won\'t make the list.',
      'You\'re both stubborn in the same direction — a disagreement can freeze instead of resolving.',
    ],
  },
  'Air|Air': {
    base: 87,
    dynamic: 'Two Air signs connect mind-first. Conversation is the love language here — you\'re each other\'s favorite person to think out loud with.',
    strengths: [
      'Endless curiosity about each other — boredom is almost impossible in this pairing.',
      'You give each other space without taking it personally, a rare and healthy rhythm.',
    ],
    watchOuts: [
      'Feelings can get analyzed instead of felt. Sometimes "I\'m sad" just needs a hug, not a theory.',
      'Big ideas, scattered follow-through: pick one plan and finish it together.',
    ],
  },
  'Water|Water': {
    base: 90,
    dynamic: 'Two Water signs meet at a depth most people never reach. This connection runs on intuition, loyalty, and unspoken understanding.',
    strengths: [
      'You sense each other\'s moods before a word is spoken — real emotional fluency.',
      'A private world of inside jokes, rituals, and loyalty that outsiders rarely penetrate.',
    ],
    watchOuts: [
      'Moods are contagious between you — one person\'s bad day can flood you both. Name feelings out loud.',
      'You can avoid hard conversations to protect the peace, until small things become big things.',
    ],
  },
  'Air|Fire': {
    base: 90,
    dynamic: 'Air feeds Fire, and Fire gives Air somewhere to land. This is the classic adventure pairing — ideas become plans, and plans become stories.',
    strengths: [
      'Natural hype team: one brings the spark, the other brings the strategy.',
      'Social, curious, and forward-moving — you make each other braver and more interesting.',
    ],
    watchOuts: [
      'You can talk and move so fast that feelings get skipped. Slow down for the serious conversations.',
      'Competing for the spotlight happens — celebrate each other\'s wins on purpose.',
    ],
  },
  'Earth|Water': {
    base: 90,
    dynamic: 'Earth gives Water banks to flow between; Water softens Earth and keeps it alive. This is the pairing that builds a home — literal or otherwise.',
    strengths: [
      'Deep, steady devotion: you take care of each other in practical and emotional ways.',
      'Trust builds fast and holds — this is one of the most durable combinations in the zodiac.',
    ],
    watchOuts: [
      'One of you processes with feelings, the other with fixes. Both are love — learn to translate.',
      'Comfort is your superpower and your trap: don\'t let "cozy" crowd out growth.',
    ],
  },
  'Earth|Fire': {
    base: 62,
    dynamic: 'Fire wants it now; Earth wants it built to last. Different speeds, same mountain — this pairing works when you respect each other\'s tempo.',
    strengths: [
      'You cover each other\'s blind spots: one supplies the vision, the other supplies the blueprint.',
      'When you commit to a shared goal, almost nothing stops you — spark plus stamina.',
    ],
    watchOuts: [
      'Pace fights are the #1 friction: "reckless" and "boring" are the words to retire.',
      'Fire needs praise out loud; Earth shows love by doing. Say it AND do it.',
    ],
  },
  'Fire|Water': {
    base: 58,
    dynamic: 'Fire and Water make steam — intense, transformative, and occasionally scalding. This pairing feels everything at full volume.',
    strengths: [
      'Passion and emotional depth in equal measure — this connection is never dull or shallow.',
      'You push each other to grow in ways comfortable pairings never would.',
    ],
    watchOuts: [
      'Fire\'s bluntness can land as cruelty on Water\'s heart; Water\'s withdrawal can feel like punishment to Fire. Name it early, gently.',
      'Jealousy and intensity need agreements, not tests. Decide your boundaries while you\'re calm.',
    ],
  },
  'Air|Earth': {
    base: 60,
    dynamic: 'Air lives in ideas; Earth lives in results. One of you is the brainstorm, the other is the budget — and honestly, every great venture needs both.',
    strengths: [
      'Brilliant division of labor: concepts get tested against reality before they cost anything.',
      'You keep each other honest — no empty hype survives this pairing, and no good idea dies of caution.',
    ],
    watchOuts: [
      '"Unrealistic" and "uninspired" are your danger words. Critique the plan, never the person.',
      'Air needs novelty; Earth needs predictability. Alternate: one planned thing, one spontaneous thing.',
    ],
  },
  'Air|Water': {
    base: 66,
    dynamic: 'Air thinks in words; Water feels in currents. You\'re both intuitive, but in different languages — learning each other\'s is the whole beautiful project.',
    strengths: [
      'Creativity flows here — art, music, late-night ideas, and dreams you actually remember to tell each other.',
      'Gentleness is built in: neither of you wants to win at the other\'s expense.',
    ],
    watchOuts: [
      'Water wants emotional presence; Air wants to understand. Sometimes listening beats explaining.',
      'Avoidance is your shared shadow — unspoken hurts dissolve nothing. Small, honest check-ins save you.',
    ],
  },
};

interface SignTrait {
  gift: string;
  edge: string;
}

const SIGN_TRAITS: Record<ZodiacSign, SignTrait> = {
  Aries: { gift: 'brings courage, honesty, and first-move energy', edge: 'can sprint ahead and forget to check who\'s keeping up' },
  Taurus: { gift: 'brings loyalty, patience, and sensual, steady comfort', edge: 'can dig in and call it principle when it\'s really habit' },
  Gemini: { gift: 'brings curiosity, humor, and a mind that never bores', edge: 'can scatter attention right when depth is being asked for' },
  Cancer: { gift: 'brings devotion, memory, and a home you can feel', edge: 'can protect their heart by retreating into the shell' },
  Leo: { gift: 'brings warmth, generosity, and main-character sunshine', edge: 'can need the applause a little more than they admit' },
  Virgo: { gift: 'brings devotion in the details — help that actually helps', edge: 'can edit the moment instead of living in it' },
  Libra: { gift: 'brings grace, fairness, and the art of making peace', edge: 'can postpone a hard truth to keep things pleasant' },
  Scorpio: { gift: 'brings intensity, loyalty, and X-ray emotional honesty', edge: 'can test trust instead of simply asking for it' },
  Sagittarius: { gift: 'brings optimism, honesty, and a horizon that keeps expanding', edge: 'can mistake restlessness for a sign something\'s wrong' },
  Capricorn: { gift: 'brings ambition, integrity, and love that shows up for decades', edge: 'can carry everything alone rather than ask for help' },
  Aquarius: { gift: 'brings originality, principle, and a future-focused mind', edge: 'can go cerebral exactly when a feeling needs a witness' },
  Pisces: { gift: 'brings compassion, imagination, and soul-level tenderness', edge: 'can absorb everyone\'s weather and forget their own' },
};

function elementPairKey(e1: Element, e2: Element): string {
  return [e1, e2].sort().join('|');
}

function pairSeed(a: ZodiacSign, b: ZodiacSign): number {
  // Deterministic small variation so two pairs with the same elements
  // (e.g. Aries+Leo vs Leo+Sagittarius) don't all land on identical scores.
  const s = `${a}|${b}`;
  let h = 0;
  for (let i = 0; i < s.length; i++) {
    h = (Math.imul(h, 31) + s.charCodeAt(i)) | 0;
  }
  return Math.abs(h) % 7; // 0..6
}

function scoreBand(score: number): string {
  if (score >= 85) return 'A rare, natural alignment';
  if (score >= 72) return 'A strong match with real momentum';
  if (score >= 60) return 'A workable match that rewards effort';
  return 'A growth match — different, and that\'s the point';
}

/**
 * Full compatibility reading for a pair of Sun signs.
 * Order-independent: analyzeSignCompatibility(a, b) and (b, a) return the
 * same score and data-driven text (names appear in the order given).
 */
export function analyzeSignCompatibility(sign1: ZodiacSign, sign2: ZodiacSign): SignCompatibility {
  const e1 = ZODIAC_ELEMENTS[sign1];
  const e2 = ZODIAC_ELEMENTS[sign2];
  const info = ELEMENT_PAIRS[elementPairKey(e1, e2)];

  // Canonical (zodiac-order) pair so score and summary are identical
  // regardless of which sign was entered first.
  const [first, second] = ZODIAC_SIGNS.indexOf(sign1) <= ZODIAC_SIGNS.indexOf(sign2)
    ? [sign1, sign2]
    : [sign2, sign1];
  const m1 = ZODIAC_MODALITIES[first];
  const m2 = ZODIAC_MODALITIES[second];
  let modalityAdj = 0;
  let modalityNote = '';
  if (m1 === m2 && m1 === 'Fixed') {
    modalityAdj = -3;
    modalityNote = ' You\'re both Fixed signs, which means once you each decide something, moving either of you takes real love and patience.';
  } else if (m1 === m2) {
    modalityAdj = 3;
    modalityNote = ` You\'re both ${m1} signs, so your basic rhythm of starting, sustaining, and adapting to life matches more often than not.`;
  } else {
    modalityNote = ` ${first} is a ${m1} sign and ${second} is ${m2} — different operating speeds that, handled kindly, keep the connection balanced.`;
  }

  const score = Math.max(35, Math.min(98, info.base + modalityAdj + pairSeed(first, second)));

  const strengths = [
    ...info.strengths,
    `${sign1} ${SIGN_TRAITS[sign1].gift}; ${sign2} ${SIGN_TRAITS[sign2].gift}. Together, that\'s a real combination.`,
  ];
  const watchOuts = [
    ...info.watchOuts,
    `Know your edges: ${sign1} ${SIGN_TRAITS[sign1].edge}, and ${sign2} ${SIGN_TRAITS[sign2].edge}. Naming them early turns them into teamwork.`,
  ];

  return {
    sign1,
    sign2,
    score,
    headline: scoreBand(score),
    summary: `${info.dynamic}${modalityNote}`,
    strengths,
    watchOuts,
  };
}

/**
 * Friend compatibility from two birth dates (YYYY-MM-DD strings).
 * Returns null if either date is invalid. Computed on-device from the
 * two Sun signs — no server, no AI call, no reading allowance used.
 */
export function friendCompatibilityFromBirthDates(
  birthDate1: string,
  birthDate2: string,
): SignCompatibility | null {
  const sign1 = sunSignFromBirthDateString(birthDate1);
  const sign2 = sunSignFromBirthDateString(birthDate2);
  if (!sign1 || !sign2) return null;
  return analyzeSignCompatibility(sign1, sign2);
}
