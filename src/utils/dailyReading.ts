import { HoroscopeReading, ZodiacSign } from '../types';
import { generateHoroscope } from './astroCalculations';
import { Storage } from './storage';

/**
 * The personal daily reading: written for the user's own Sun sign (from
 * their birth date), generated locally from the sign + date seed, and
 * cached on the device for the whole day.
 *
 * Why local + cached: the reading is identical all day (the generator is
 * deterministic), it works fully offline — no network, no AI call — and
 * it can never be lost to a server crash on a big astrology morning.
 * That is the anti-Co-Star promise, implemented rather than advertised.
 */

const CACHE_PREFIX = 'daily_reading_v1';

/** Local YYYY-MM-DD for a Date (the day the user is actually living). */
export function localDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function cacheKey(sign: ZodiacSign, date: Date): string {
  return `${CACHE_PREFIX}_${sign}_${localDateKey(date)}`;
}

/**
 * Build today's reading for a sign purely on-device. Deterministic:
 * the same sign + date always produces the same reading.
 */
export function buildDailyReading(sign: ZodiacSign, date: Date = new Date()): HoroscopeReading {
  const data = generateHoroscope(sign, date);
  const key = localDateKey(date);
  return {
    id: `horo-${sign}-${key}`,
    sign,
    date: key,
    ...data,
  };
}

/** Today's cached reading for a sign, or null if not generated yet today. */
export async function peekDailyReading(
  sign: ZodiacSign,
  date: Date = new Date(),
): Promise<HoroscopeReading | null> {
  const cached = await Storage.get<HoroscopeReading>(cacheKey(sign, date));
  if (cached && cached.sign === sign && cached.date === localDateKey(date)) {
    return cached;
  }
  return null;
}

/** Persist a reading as today's cached reading for its sign. */
export async function saveDailyReading(reading: HoroscopeReading): Promise<void> {
  const [y, m, d] = reading.date.split('-').map(Number);
  const when = new Date(y, (m || 1) - 1, d || 1);
  await Storage.set(cacheKey(reading.sign, when), reading);
}

/**
 * Cache-first daily reading: returns today's saved reading when present,
 * otherwise builds it on-device and saves it. `fromCache` tells the
 * caller whether this was a fresh generation (so it can count the
 * reading / record history exactly once per day).
 */
export async function getOrBuildDailyReading(
  sign: ZodiacSign,
  date: Date = new Date(),
): Promise<{ reading: HoroscopeReading; fromCache: boolean }> {
  const cached = await peekDailyReading(sign, date);
  if (cached) return { reading: cached, fromCache: true };
  const reading = buildDailyReading(sign, date);
  await saveDailyReading(reading);
  return { reading, fromCache: false };
}
