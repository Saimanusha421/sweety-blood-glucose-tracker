const { SLOT_KEYS } = require('../src/utils/validation');

// Typical mg/dl ranges per slot: [min, max]. Fasting is lower than after meals.
const TYPICAL_RANGE = {
  morning: [82, 118],
  after_breakfast: [118, 175],
  after_lunch: [115, 180],
  after_dinner: [120, 185],
};

/** Small deterministic random number generator, so the demo data is the same every run. */
function mulberry32(seed) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Every date from `from` to `to` inclusive, as 'YYYY-MM-DD' strings. */
function eachDate(from, to) {
  const dates = [];
  const cursor = new Date(`${from}T00:00:00Z`);
  const end = new Date(`${to}T00:00:00Z`);
  while (cursor <= end) {
    dates.push(cursor.toISOString().slice(0, 10));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return dates;
}

/**
 * Sample readings from the 1st of last month up to `today` (inclusive).
 * Most days have 3-4 readings; some slots are skipped, like real life.
 * Today only has the readings that would plausibly exist by now.
 */
function buildSampleReadings(today) {
  const [year, month] = today.split('-').map(Number);
  const prevMonthFirst = new Date(Date.UTC(year, month - 2, 1)).toISOString().slice(0, 10);

  const random = mulberry32(2026);
  const readings = [];

  for (const date of eachDate(prevMonthFirst, today)) {
    const slots = date === today ? SLOT_KEYS.slice(0, 2) : SLOT_KEYS;

    for (const slot of slots) {
      // Skip ~15% of slots, but never skip every reading on a day.
      if (slot !== 'morning' && random() < 0.15) continue;

      const [min, max] = TYPICAL_RANGE[slot];
      let value = Math.round(min + random() * (max - min));
      // Occasional high reading (~6%) so the reports show some variety.
      if (random() < 0.06) value += 40 + Math.round(random() * 60);

      readings.push({ date, slot, value });
    }
  }

  return readings;
}

module.exports = { buildSampleReadings };
