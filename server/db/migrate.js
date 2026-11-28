const fs = require('fs');
const path = require('path');

const schemaPath = path.join(__dirname, 'schema.sql');

/** Apply schema.sql using the given pg Pool (or client). */
async function migrate(pool) {
  const sql = fs.readFileSync(schemaPath, 'utf8');
  await pool.query(sql);
}

module.exports = { migrate };

// `npm run db:migrate`
if (require.main === module) {
  const { pool } = require('../src/db');
  migrate(pool)
    .then(() => console.log('Database schema is up to date.'))
    .catch((err) => {
      console.error('Migration failed:', err.message);
      process.exitCode = 1;
    })
    .finally(() => pool.end());
}
