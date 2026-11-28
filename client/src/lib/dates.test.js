import { describe, expect, it } from 'vitest';
import { formatDate, formatRange, todayLocal } from './dates';

describe('date formatting', () => {
  it('formats a single date', () => {
    expect(formatDate('2026-10-15')).toBe('15 Oct 2026');
    expect(formatDate('2026-01-05')).toBe('5 Jan 2026');
  });

  it('formats ranges like the brief shows them', () => {
    expect(formatRange({ from: '2026-10-15', to: '2026-10-15' })).toBe('15 Oct 2026');
    expect(formatRange({ from: '2026-10-01', to: '2026-10-15' })).toBe('1 Oct – 15 Oct 2026');
    expect(formatRange({ from: '2026-09-01', to: '2026-09-30' })).toBe('1 Sep – 30 Sep 2026');
  });

  it('builds today from local date parts', () => {
    expect(todayLocal(new Date(2026, 9, 5, 23, 30))).toBe('2026-10-05');
  });
});
