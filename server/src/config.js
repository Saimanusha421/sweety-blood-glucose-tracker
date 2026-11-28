require('dotenv').config();

const config = {
  port: Number(process.env.PORT) || 4000,
  databaseUrl: process.env.DATABASE_URL,
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  bcryptRounds: Number(process.env.BCRYPT_ROUNDS) || 10,
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  timezone: process.env.APP_TIMEZONE || 'Asia/Kolkata',
};

// Fail fast with a readable message instead of a cryptic error later.
const missing = [];
if (!config.databaseUrl) missing.push('DATABASE_URL');
if (!config.jwtSecret) missing.push('JWT_SECRET');
if (missing.length) {
  throw new Error(
    `Missing required environment variable(s): ${missing.join(', ')}. ` +
      'Copy .env.example to server/.env and fill it in.'
  );
}

module.exports = config;
