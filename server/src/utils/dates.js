/**
 * Date helpers. All dates are plain 'YYYY-MM-DD' strings (no time, no zone),
 * which sort correctly as text and match the Postgres DATE type.
 */

const pad = (n) => String(n).padStart(2, '0');
const toIso = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`;

/** True for real calendar dates like '2026-10-15' (rejects '2026-02-30'). */
function isValidDateString(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

/** Today's date ('YYYY-MM-DD') in the given IANA time zone. */
function todayInTimezone(timeZone, now = new Date()) {
  // The 'en-CA' locale formats dates as YYYY-MM-DD.
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

/**
 * The three report ranges for a selected date.
 *   daily          -> the selected date
 *   monthToDate    -> 1st of that month .. selected date
 *   previousMonth  -> the whole month before the selected date's month
 */
function getReportRanges(selectedDate) {
  const [y, m, d] = selectedDate.split('-').map(Number);

  // Date.UTC(y, monthIndex, 0) is the last day of the month *before* monthIndex.
  // Selected month index is m - 1, so (y, m - 1, 0) is the last day of the previous month
  // and (y, m - 2, 1) is the first day of the previous month. Dates roll over years safely.
  const prevFirst = new Date(Date.UTC(y, m - 2, 1));
  const prevLast = new Date(Date.UTC(y, m - 1, 0));

  return {
    daily: { from: selectedDate, to: selectedDate },
    monthToDate: { from: toIso(y, m, 1), to: selectedDate },
    previousMonth: {
      from: toIso(prevFirst.getUTCFullYear(), prevFirst.getUTCMonth() + 1, prevFirst.getUTCDate()),
      to: toIso(prevLast.getUTCFullYear(), prevLast.getUTCMonth() + 1, prevLast.getUTCDate()),
    },
  };
}

module.exports = { isValidDateString, todayInTimezone, getReportRanges };
