import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  localDateKey,
  buildDailyReading,
  peekDailyReading,
  saveDailyReading,
  getOrBuildDailyReading,
} from '../src/utils/dailyReading';

describe('localDateKey', () => {
  it('formats a local YYYY-MM-DD key', () => {
    expect(localDateKey(new Date(2026, 11, 29))).toBe('2026-12-29');
    expect(localDateKey(new Date(2026, 0, 5))).toBe('2026-01-05');
  });
});

describe('buildDailyReading', () => {
  it('is deterministic for the same sign and date', () => {
    const date = new Date(2026, 11, 29, 9, 0, 0);
    const a = buildDailyReading('Leo', date);
    const b = buildDailyReading('Leo', date);
    expect(a).toEqual(b);
    expect(a.sign).toBe('Leo');
    expect(a.date).toBe('2026-12-29');
    expect(a.overview.length).toBeGreaterThan(0);
    expect(a.luckyNumber).toBeGreaterThanOrEqual(1);
    expect(a.luckyNumber).toBeLessThanOrEqual(99);
  });

  it('changes with the date seed', () => {
    const a = buildDailyReading('Leo', new Date(2026, 11, 29));
    const b = buildDailyReading('Leo', new Date(2026, 11, 30));
    expect(a.id).not.toBe(b.id);
    expect(a.date).not.toBe(b.date);
  });
});

describe('daily reading cache (offline behavior)', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  it('peek returns null before anything is saved', async () => {
    const date = new Date(2026, 11, 29);
    await expect(peekDailyReading('Pisces', date)).resolves.toBeNull();
  });

  it('save then peek returns the same reading', async () => {
    const date = new Date(2026, 11, 29);
    const reading = buildDailyReading('Pisces', date);
    await saveDailyReading(reading);
    const peeked = await peekDailyReading('Pisces', date);
    expect(peeked).toEqual(reading);
  });

  it('getOrBuild builds once, then serves the cache', async () => {
    const date = new Date(2026, 11, 29);
    const first = await getOrBuildDailyReading('Virgo', date);
    expect(first.fromCache).toBe(false);
    const second = await getOrBuildDailyReading('Virgo', date);
    expect(second.fromCache).toBe(true);
    expect(second.reading).toEqual(first.reading);
  });

  it('a cached reading for yesterday does not leak into today', async () => {
    const yesterday = new Date(2026, 11, 28);
    const today = new Date(2026, 11, 29);
    await saveDailyReading(buildDailyReading('Virgo', yesterday));
    await expect(peekDailyReading('Virgo', today)).resolves.toBeNull();
  });
});
