const { buildSampleReadings } = require('../db/sampleData');
const { MIN_VALUE, MAX_VALUE, MAX_READINGS_PER_DAY, SLOT_KEYS } = require('../src/utils/validation');

describe('buildSampleReadings (demo seed data)', () => {
  const today = '2026-10-15';
  const readings = buildSampleReadings(today);

  it('starts on the 1st of last month and never goes past today', () => {
    const dates = readings.map((r) => r.date).sort();
    expect(dates[0]).toBe('2026-09-01');
    expect(dates[dates.length - 1]).toBe(today);
  });

  it('obeys the same rules as real readings', () => {
    const seen = new Set();
    const perDay = {};
    for (const { date, slot, value } of readings) {
      expect(SLOT_KEYS).toContain(slot);
      expect(Number.isInteger(value)).toBe(true);
      expect(value).toBeGreaterThanOrEqual(MIN_VALUE);
      expect(value).toBeLessThanOrEqual(MAX_VALUE);

      const key = `${date}|${slot}`;
      expect(seen.has(key)).toBe(false); // one per slot per day
      seen.add(key);
      perDay[date] = (perDay[date] || 0) + 1;
    }
    for (const count of Object.values(perDay)) {
      expect(count).toBeLessThanOrEqual(MAX_READINGS_PER_DAY);
    }
  });

  it('is deterministic', () => {
    expect(buildSampleReadings(today)).toEqual(readings);
  });
});
