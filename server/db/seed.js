/**
 * Creates (or resets) a demo account with sample readings.
 *   npm run db:seed
 * Safe to run repeatedly: the demo user's readings are replaced each time.
 */
const bcrypt = require('bcryptjs');
const config = require('../src/config');
const { pool, withTransaction } = require('../src/db');
const { migrate } = require('./migrate');
const { todayInTimezone } = require('../src/utils/dates');
const { buildSampleReadings } = require('./sampleData');

const DEMO_USER = {
  name: 'Demo Patient',
  email: 'demo@sweety.app',
  password: 'Demo@1234',
};

async function seed() {
  await migrate(pool); // make sure the tables exist

  const today = todayInTimezone(config.timezone);
  const readings = buildSampleReadings(today);
  const passwordHash = await bcrypt.hash(DEMO_USER.password, config.bcryptRounds);

  await withTransaction(async (client) => {
    const { rows } = await client.query(
      `INSERT INTO users (name, email, password_hash)
       VALUES ($1, $2, $3)
       ON CONFLICT (LOWER(email))
       DO UPDATE SET name = EXCLUDED.name, password_hash = EXCLUDED.password_hash
       RETURNING id`,
      [DEMO_USER.name, DEMO_USER.email, passwordHash]
    );
    const userId = rows[0].id;

    await client.query('DELETE FROM readings WHERE user_id = $1', [userId]);

    // One INSERT with all rows: $1 = user id, then 3 placeholders per reading.
    const placeholders = readings
      .map((_, i) => `($1, $${i * 3 + 2}, $${i * 3 + 3}, $${i * 3 + 4})`)
      .join(', ');
    const params = [userId, ...readings.flatMap((r) => [r.date, r.slot, r.value])];
    await client.query(
      `INSERT INTO readings (user_id, reading_date, slot, value) VALUES ${placeholders}`,
      params
    );
  });

  console.log(`Seeded ${readings.length} readings for ${DEMO_USER.email} (up to ${today}).`);
  console.log(`Log in with:  ${DEMO_USER.email}  /  ${DEMO_USER.password}`);
}

seed()
  .catch((err) => {
    console.error('Seeding failed:', err.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
