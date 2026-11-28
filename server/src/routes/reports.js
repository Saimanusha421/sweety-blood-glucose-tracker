const express = require('express');
const config = require('../config');
const { pool } = require('../db');
const { ApiError } = require('../utils/errors');
const { isValidDateString, todayInTimezone, getReportRanges } = require('../utils/dates');
const { MESSAGES } = require('../utils/validation');
const { buildStats } = require('../services/stats');
const { toReading, READING_COLUMNS, SLOT_ORDER_SQL } = require('../services/readings');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();
router.use(requireAuth);

/** Highest / lowest / average / count for one date range (inclusive). */
async function statsForRange(userId, { from, to }) {
  const { rows } = await pool.query(
    `SELECT COUNT(*)::int      AS count,
            MIN(value)         AS lowest,
            MAX(value)         AS highest,
            COALESCE(SUM(value), 0)::int AS total
       FROM readings
      WHERE user_id = $1 AND reading_date BETWEEN $2 AND $3`,
    [userId, from, to]
  );
  return buildStats(rows[0]);
}

// GET /api/reports?date=YYYY-MM-DD   (date defaults to today)
// Returns the daily, month-to-date and previous-month reports for that date in one response.
router.get('/', async (req, res) => {
  const today = todayInTimezone(config.timezone);
  const date = req.query.date ?? today;

  if (!isValidDateString(date)) {
    throw ApiError.badRequest('DATE_INVALID', 'Please enter a valid date.', 'date');
  }
  if (date > today) {
    throw ApiError.badRequest('DATE_IN_FUTURE', MESSAGES.dateFuture, 'date');
  }

  const ranges = getReportRanges(date);
  const userId = req.user.id;

  const [daily, monthToDate, previousMonth, dailyReadings] = await Promise.all([
    statsForRange(userId, ranges.daily),
    statsForRange(userId, ranges.monthToDate),
    statsForRange(userId, ranges.previousMonth),
    pool.query(
      `SELECT ${READING_COLUMNS} FROM readings
        WHERE user_id = $1 AND reading_date = $2
        ORDER BY ${SLOT_ORDER_SQL}`,
      [userId, date]
    ),
  ]);

  res.json({
    date,
    daily: { range: ranges.daily, stats: daily, readings: dailyReadings.rows.map(toReading) },
    monthToDate: { range: ranges.monthToDate, stats: monthToDate },
    previousMonth: { range: ranges.previousMonth, stats: previousMonth },
  });
});

module.exports = router;
