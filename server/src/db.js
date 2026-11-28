const { Pool, types } = require('pg');
const config = require('./config');

// By default `pg` turns DATE columns into JS Date objects, which gets messy with
// time zones. We keep them as plain 'YYYY-MM-DD' strings instead.
types.setTypeParser(1082, (value) => value);

const pool = new Pool({ connectionString: config.databaseUrl });

/**
 * Run `fn(client)` inside a transaction. Rolls back if `fn` throws.
 */
async function withTransaction(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

module.exports = { pool, withTransaction };
