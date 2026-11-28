const { buildStats } = require('../src/services/stats');

describe('buildStats', () => {
  it('returns empty values when there are no readings', () => {
    expect(buildStats({ count: 0, lowest: null, highest: null, total: 0 })).toEqual({
      count: 0,
      highest: null,
      lowest: null,
      average: null,
    });
  });

  it('computes highest, lowest, average and count', () => {
    expect(buildStats({ count: 3, lowest: 90, highest: 130, total: 330 })).toEqual({
      count: 3,
      highest: 130,
      lowest: 90,
      average: 110,
    });
  });

  it('rounds the average to 1 decimal place', () => {
    // 100, 101, 101 -> 100.666...
    expect(buildStats({ count: 3, lowest: 100, highest: 101, total: 302 }).average).toBe(100.7);
    // 100, 100, 101 -> 100.333...
    expect(buildStats({ count: 3, lowest: 100, highest: 101, total: 301 }).average).toBe(100.3);
  });

  it('rounds exact halves up (110.25 -> 110.3)', () => {
    expect(buildStats({ count: 4, lowest: 100, highest: 120, total: 441 }).average).toBe(110.3);
  });
});
