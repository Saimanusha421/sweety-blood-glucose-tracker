const { getReportRanges, isValidDateString, todayInTimezone } = require('../src/utils/dates');

describe('getReportRanges', () => {
  it('matches the example from the brief (15 Oct 2026)', () => {
    expect(getReportRanges('2026-10-15')).toEqual({
      daily: { from: '2026-10-15', to: '2026-10-15' },
      monthToDate: { from: '2026-10-01', to: '2026-10-15' },
      previousMonth: { from: '2026-09-01', to: '2026-09-30' },
    });
  });

  it('rolls back into the previous year in January', () => {
    expect(getReportRanges('2026-01-10').previousMonth).toEqual({
      from: '2025-12-01',
      to: '2025-12-31',
    });
  });

  it('handles February in a leap year and a non-leap year', () => {
    expect(getReportRanges('2024-03-05').previousMonth.to).toBe('2024-02-29');
    expect(getReportRanges('2026-03-31').previousMonth.to).toBe('2026-02-28');
  });

  it('handles the 1st of a month (month-to-date is a single day)', () => {
    expect(getReportRanges('2026-10-01').monthToDate).toEqual({
      from: '2026-10-01',
      to: '2026-10-01',
    });
  });

  it('handles a previous month with 31 days', () => {
    expect(getReportRanges('2026-09-20').previousMonth).toEqual({
      from: '2026-08-01',
      to: '2026-08-31',
    });
  });
});

describe('isValidDateString', () => {
  it('accepts real dates', () => {
    expect(isValidDateString('2026-10-15')).toBe(true);
    expect(isValidDateString('2024-02-29')).toBe(true);
  });

  it.each(['2026-02-30', '2026-13-01', '2025-02-29', '2026-1-5', '', 'tomorrow', null, 20261015])(
    'rejects %p',
    (input) => {
      expect(isValidDateString(input)).toBe(false);
    }
  );
});

describe('todayInTimezone', () => {
  // 20:00 UTC is already the next day in India (UTC+5:30).
  const instant = new Date('2026-11-28T20:00:00Z');

  it('returns the date in the requested time zone', () => {
    expect(todayInTimezone('UTC', instant)).toBe('2026-11-28');
    expect(todayInTimezone('Asia/Kolkata', instant)).toBe('2026-11-29');
  });
});
