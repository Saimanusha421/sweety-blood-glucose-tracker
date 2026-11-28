const express = require('express');
const config = require('../config');
const { pool, withTransaction } = require('../db');
const { ApiError } = require('../utils/errors');
const { isValidDateString, todayInTimezone } = require('../utils/dates');
const {
  MAX_READINGS_PER_DAY,
  MESSAGES,
  parseValue,
  validateReadingInput,
} = require('../utils/validation');
const { requireAuth } = require('../middleware/auth');
const { toReading, READING_COLUMNS, SLOT_ORDER_SQL } = require('../services/readings');

const router = express.Router();
router.use(requireAuth);

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

function parsePositiveInt(raw, fallback, name) {
  if (raw === undefined) return fallback;
  if (!/^\d+$/.test(String(raw)) || Number(raw) < 1) {
    throw ApiError.badRequest('INVALID_QUERY', `"${name}" must be a positive whole number.`, name);
  }
  return Number(raw);
}

function parseId(raw) {
  if (!/^\d+$/.test(raw)) throw ApiError.notFound('Reading not found.');
  return Number(raw);
}

/**
 * Checks that need the database: max 4 per day, one per slot.
 * `excludeId` lets an edit ignore the reading being edited.
 * Must run inside the per-user lock (see saveReading) so concurrent requests cannot both pass.
 */
async function assertDayHasRoom(client, userId, date, slot, excludeId = null) {
  const { rows } = await client.query(
    `SELECT slot FROM readings
      WHERE user_id = $1 AND reading_date = $2 AND ($3::int IS NULL OR id <> $3)`,
    [userId, date, excludeId]
  );

  if (rows.length >= MAX_READINGS_PER_DAY) {
    throw ApiError.conflict('MAX_PER_DAY', MESSAGES.maxPerDay, 'date');
  }
  if (rows.some((r) => r.slot === slot)) {
    throw ApiError.conflict('DUPLICATE_SLOT', MESSAGES.duplicateSlot(slot), 'slot');
  }
}

/** Validate the body and return clean values, or throw a 400. */
function readBody(body) {
  const today = todayInTimezone(config.timezone);
  const problem = validateReadingInput(
    { value: body?.value, date: body?.date, slot: body?.slot },
    today
  );
  if (problem) throw ApiError.badRequest(problem.code, problem.message, problem.field);

  return { value: parseValue(body.value).value, date: body.date, slot: body.slot };
}

/**
 * Run the day-level checks under a lock on the user's row, then write.
 * The lock stops two simultaneous requests from both squeezing in a 5th reading.
 */
function saveReading(userId, { date, slot }, write, excludeId = null) {
  return withTransaction(async (client) => {
    await client.query('SELECT id FROM users WHERE id = $1 FOR UPDATE', [userId]);
    await assertDayHasRoom(client, userId, date, slot, excludeId);
    try {
      return await write(client);
    } catch (err) {
      if (err.code === '23505' && err.constraint === 'readings_one_per_slot') {
        throw ApiError.conflict('DUPLICATE_SLOT', MESSAGES.duplicateSlot(slot), 'slot');
      }
      throw err;
    }
  });
}

// GET /api/readings?page=1&limit=20[&date=YYYY-MM-DD | &from=...&to=...]
router.get('/', async (req, res) => {
  const page = parsePositiveInt(req.query.page, 1, 'page');
  const limit = Math.min(parsePositiveInt(req.query.limit, DEFAULT_LIMIT, 'limit'), MAX_LIMIT);

  const where = ['user_id = $1'];
  const params = [req.user.id];

  for (const [key, op] of [
    ['from', '>='],
    ['to', '<='],
  ]) {
    if (req.query[key] !== undefined) {
      if (!isValidDateString(req.query[key])) {
        throw ApiError.badRequest('INVALID_QUERY', `"${key}" must be a date like 2026-10-15.`, key);
      }
      params.push(req.query[key]);
      where.push(`reading_date ${op} $${params.length}`);
    }
  }
  if (req.query.date !== undefined) {
    if (!isValidDateString(req.query.date)) {
      throw ApiError.badRequest('INVALID_QUERY', '"date" must be a date like 2026-10-15.', 'date');
    }
    params.push(req.query.date);
    where.push(`reading_date = $${params.length}`);
  }

  const whereSql = where.join(' AND ');

  const [countResult, listResult] = await Promise.all([
    pool.query(`SELECT COUNT(*)::int AS total FROM readings WHERE ${whereSql}`, params),
    pool.query(
      `SELECT ${READING_COLUMNS} FROM readings
        WHERE ${whereSql}
        ORDER BY reading_date DESC, ${SLOT_ORDER_SQL}
        LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, limit, (page - 1) * limit]
    ),
  ]);

  const total = countResult.rows[0].total;
  res.json({
    data: listResult.rows.map(toReading),
    page,
    limit,
    total,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  });
});

// POST /api/readings
router.post('/', async (req, res) => {
  const input = readBody(req.body);

  const reading = await saveReading(req.user.id, input, async (client) => {
    const { rows } = await client.query(
      `INSERT INTO readings (user_id, reading_date, slot, value)
       VALUES ($1, $2, $3, $4)
       RETURNING ${READING_COLUMNS}`,
      [req.user.id, input.date, input.slot, input.value]
    );
    return rows[0];
  });

  res.status(201).json({ reading: toReading(reading) });
});

// PUT /api/readings/:id
router.put('/:id', async (req, res) => {
  const id = parseId(req.params.id);
  const input = readBody(req.body);

  const reading = await saveReading(
    req.user.id,
    input,
    async (client) => {
      const { rows } = await client.query(
        `UPDATE readings
            SET reading_date = $3, slot = $4, value = $5, updated_at = now()
          WHERE id = $1 AND user_id = $2
          RETURNING ${READING_COLUMNS}`,
        [id, req.user.id, input.date, input.slot, input.value]
      );
      if (rows.length === 0) throw ApiError.notFound('Reading not found.');
      return rows[0];
    },
    id
  );

  res.json({ reading: toReading(reading) });
});

// DELETE /api/readings/:id
router.delete('/:id', async (req, res) => {
  const id = parseId(req.params.id);
  const result = await pool.query('DELETE FROM readings WHERE id = $1 AND user_id = $2', [
    id,
    req.user.id,
  ]);
  if (result.rowCount === 0) throw ApiError.notFound('Reading not found.');
  res.status(204).end();
});

module.exports = router;
