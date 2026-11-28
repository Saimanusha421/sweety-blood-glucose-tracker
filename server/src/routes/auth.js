const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const config = require('../config');
const { pool } = require('../db');
const { ApiError } = require('../utils/errors');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 8;
// bcrypt only looks at the first 72 bytes of a password.
const MAX_PASSWORD_BYTES = 72;

// Used to keep login timing similar whether or not the email exists.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 4);

const publicUser = (row) => ({ id: row.id, name: row.name, email: row.email });

function signToken(userId) {
  return jwt.sign({ sub: String(userId) }, config.jwtSecret, { expiresIn: config.jwtExpiresIn });
}

const asString = (v) => (typeof v === 'string' ? v : '');

// POST /api/auth/register
router.post('/register', async (req, res) => {
  const name = asString(req.body?.name).trim();
  const email = asString(req.body?.email).trim().toLowerCase();
  const password = asString(req.body?.password);

  if (!name) throw ApiError.badRequest('NAME_REQUIRED', 'Please enter your name.', 'name');
  if (name.length > 100) {
    throw ApiError.badRequest('NAME_TOO_LONG', 'Name must be 100 characters or fewer.', 'name');
  }
  if (!EMAIL_PATTERN.test(email) || email.length > 255) {
    throw ApiError.badRequest('EMAIL_INVALID', 'Please enter a valid email address.', 'email');
  }
  if (password.length < MIN_PASSWORD_LENGTH) {
    throw ApiError.badRequest(
      'PASSWORD_TOO_SHORT',
      `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`,
      'password'
    );
  }
  if (Buffer.byteLength(password) > MAX_PASSWORD_BYTES) {
    throw ApiError.badRequest('PASSWORD_TOO_LONG', 'Password is too long.', 'password');
  }

  const existing = await pool.query('SELECT 1 FROM users WHERE LOWER(email) = $1', [email]);
  if (existing.rowCount > 0) {
    throw ApiError.conflict('EMAIL_TAKEN', 'An account with this email already exists.', 'email');
  }

  const passwordHash = await bcrypt.hash(password, config.bcryptRounds);

  let user;
  try {
    const result = await pool.query(
      'INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3) RETURNING id, name, email',
      [name, email, passwordHash]
    );
    user = result.rows[0];
  } catch (err) {
    // Two sign-ups with the same email at the same moment: the unique index catches it.
    if (err.code === '23505') {
      throw ApiError.conflict('EMAIL_TAKEN', 'An account with this email already exists.', 'email');
    }
    throw err;
  }

  res.status(201).json({ token: signToken(user.id), user: publicUser(user) });
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
  const email = asString(req.body?.email).trim().toLowerCase();
  const password = asString(req.body?.password);

  if (!email || !password) {
    throw ApiError.badRequest('CREDENTIALS_REQUIRED', 'Please enter your email and password.');
  }

  const result = await pool.query(
    'SELECT id, name, email, password_hash FROM users WHERE LOWER(email) = $1',
    [email]
  );
  const row = result.rows[0];

  // Always run a bcrypt compare so response time does not reveal whether the email exists.
  const matches = await bcrypt.compare(password, row ? row.password_hash : DUMMY_HASH);
  if (!row || !matches) {
    throw ApiError.unauthorized('Invalid email or password.');
  }

  res.json({ token: signToken(row.id), user: publicUser(row) });
});

// GET /api/auth/me
router.get('/me', requireAuth, async (req, res) => {
  const result = await pool.query('SELECT id, name, email FROM users WHERE id = $1', [req.user.id]);
  if (result.rowCount === 0) throw ApiError.unauthorized('Please log in again.');
  res.json({ user: publicUser(result.rows[0]) });
});

module.exports = router;
