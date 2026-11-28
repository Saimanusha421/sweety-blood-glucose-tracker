// Runs before every test file. Points the app at the TEST database - never the dev one.
require('dotenv').config();

process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL || '';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret';
process.env.BCRYPT_ROUNDS = '4'; // fast hashing; real value is used outside tests
process.env.APP_TIMEZONE = 'UTC';
