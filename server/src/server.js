const config = require('./config');
const { createApp } = require('./app');
const { pool } = require('./db');

const app = createApp();
const server = app.listen(config.port, () => {
  console.log(`Sweety API listening on http://localhost:${config.port}`);
});

// Close the HTTP server and DB pool cleanly on Ctrl+C / container stop.
function shutdown() {
  server.close(() => pool.end().then(() => process.exit(0)));
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
