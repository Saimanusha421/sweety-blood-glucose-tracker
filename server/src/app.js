const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const config = require('./config');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');

/** Builds the Express app. Kept separate from server.js so tests can import it without opening a port. */
function createApp() {
  const app = express();

  app.use(helmet());
  app.use(cors({ origin: config.clientOrigin }));
  app.use(express.json({ limit: '10kb' }));

  app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
  app.use('/api/auth', require('./routes/auth'));
  app.use('/api/readings', require('./routes/readings'));
  app.use('/api/reports', require('./routes/reports'));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

module.exports = { createApp };
