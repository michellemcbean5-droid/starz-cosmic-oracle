import { parseBirthDateString, sunSignFromBirthDateString } from '../src/utils/astroCalculations';
import { analyzeSignCompatibility, friendCompatibilityFromBirthDates } from '../src/utils/compatibility';

describe('parseBirthDateString', () => {
  it('accepts a valid YYYY-MM-DD date', () => {
    expect(parseBirthDateString('1992-04-15')).toEqual({ year: 1992, month: 4, day: 15 });
  });

  it('rejects malformed and impossible dates', () => {
    expect(parseBirthDateString('')).toBeNull();
    expect(parseBirthDateString('04/15/1992')).toBeNull();
    expect(parseBirthDateString('1992-4-5')).toBeNull();
    expect(parseBirthDateString('1992-13-01')).toBeNull();
    expect(parseBirthDateString('1990-02-30')).toBeNull();
    expect(parseBirthDateString('not-a-date')).toBeNull();
  });
});

describe('sunSignFromBirthDateString', () => {
  it('computes known Sun signs from birth dates', () => {
    expect(sunSignFromBirthDateString('1990-01-10')).toBe('Capricorn');
    expect(sunSignFromBirthDateString('1995-08-10')).toBe('Leo');
    expect(sunSignFromBirthDateString('2000-04-10')).toBe('Aries');
    expect(sunSignFromBirthDateString('1988-11-30')).toBe('Sagittarius');
  });

  it('returns null for invalid dates', () => {
    expect(sunSignFromBirthDateString('1990-02-30')).toBeNull();
    expect(sunSignFromBirthDateString('')).toBeNull();
  });
});

describe('analyzeSignCompatibility', () => {
  it('is deterministic — same pair, same reading', () => {
    const a = analyzeSignCompatibility('Leo', 'Sagittarius');
    const b = analyzeSignCompatibility('Leo', 'Sagittarius');
    expect(a).toEqual(b);
  });

  it('is order-independent for the score', () => {
    const a = analyzeSignCompatibility('Aries', 'Aquarius');
    const b = analyzeSignCompatibility('Aquarius', 'Aries');
    expect(a.score).toBe(b.score);
    expect(a.summary).toBe(b.summary);
  });

  it('returns a score in range with strengths and watch-outs', () => {
    const r = analyzeSignCompatibility('Cancer', 'Capricorn');
    expect(r.score).toBeGreaterThanOrEqual(35);
    expect(r.score).toBeLessThanOrEqual(98);
    expect(r.headline.length).toBeGreaterThan(0);
    expect(r.summary.length).toBeGreaterThan(0);
    expect(r.strengths.length).toBeGreaterThanOrEqual(3);
    expect(r.watchOuts.length).toBeGreaterThanOrEqual(3);
    for (const s of [...r.strengths, ...r.watchOuts]) {
      expect(s.length).toBeGreaterThan(10);
    }
  });

  it('scores the classic harmonious pairs above the friction pairs', () => {
    const harmonious = analyzeSignCompatibility('Taurus', 'Cancer'); // Earth + Water
    const friction = analyzeSignCompatibility('Aries', 'Cancer'); // Fire + Water
    expect(harmonious.score).toBeGreaterThan(friction.score);
  });

  it('covers every sign pairing without crashing', () => {
    const signs = [
      'Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo',
      'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces',
    ] as const;
    for (const s1 of signs) {
      for (const s2 of signs) {
        const r = analyzeSignCompatibility(s1, s2);
        expect(r.score).toBeGreaterThanOrEqual(35);
        expect(r.score).toBeLessThanOrEqual(98);
        expect(r.strengths.length).toBeGreaterThanOrEqual(3);
        expect(r.watchOuts.length).toBeGreaterThanOrEqual(3);
      }
    }
  });
});

describe('friendCompatibilityFromBirthDates', () => {
  it('builds a full reading from two birth dates', () => {
    const r = friendCompatibilityFromBirthDates('1995-08-10', '1988-11-30');
    expect(r).not.toBeNull();
    expect(r?.sign1).toBe('Leo');
    expect(r?.sign2).toBe('Sagittarius');
    expect(r?.strengths.length).toBeGreaterThanOrEqual(3);
    expect(r?.watchOuts.length).toBeGreaterThanOrEqual(3);
  });

  it('returns null when either date is invalid', () => {
    expect(friendCompatibilityFromBirthDates('1995-08-10', 'bogus')).toBeNull();
    expect(friendCompatibilityFromBirthDates('', '1988-11-30')).toBeNull();
  });
});
