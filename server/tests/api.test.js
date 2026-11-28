/**
 * API tests: real Express app + real PostgreSQL (the TEST database).
 * Tables are emptied before every test, so never point TEST_DATABASE_URL at your dev data.
 */
if (!process.env.TEST_DATABASE_URL) {
  throw new Error(
    'TEST_DATABASE_URL is not set. Create a separate test database and add it to server/.env ' +
      '(see .env.example). These tests delete all rows, so they must not use your dev database.'
  );
}

const request = require('supertest');
const { createApp } = require('../src/app');
const { pool } = require('../src/db');
const { migrate } = require('../db/migrate');
const { todayInTimezone } = require('../src/utils/dates');

const app = createApp();

const today = todayInTimezone('UTC');
const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

beforeAll(async () => {
  await migrate(pool);
});

beforeEach(async () => {
  await pool.query('TRUNCATE users, readings RESTART IDENTITY CASCADE');
});

afterAll(async () => {
  await pool.end();
});

// ---------- helpers ----------

async function signUp(email = 'asha@example.com', name = 'Asha') {
  const res = await request(app)
    .post('/api/auth/register')
    .send({ name, email, password: 'password123' });
  expect(res.status).toBe(201);
  return res.body.token;
}

const authed = (token) => ({ Authorization: `Bearer ${token}` });

const addReading = (token, body) =>
  request(app).post('/api/readings').set(authed(token)).send(body);

// ---------- auth ----------

describe('auth', () => {
  it('registers a user and never stores the plain-text password', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Asha', email: 'Asha@Example.com', password: 'password123' });

    expect(res.status).toBe(201);
    expect(res.body.token).toEqual(expect.any(String));
    expect(res.body.user).toEqual({ id: 1, name: 'Asha', email: 'asha@example.com' });
    expect(JSON.stringify(res.body)).not.toMatch(/password/i);

    const { rows } = await pool.query('SELECT password_hash FROM users');
    expect(rows[0].password_hash).not.toBe('password123');
    expect(rows[0].password_hash).toMatch(/^\$2[aby]\$/); // bcrypt hash format
  });

  it('rejects a duplicate email, ignoring letter case', async () => {
    await signUp('asha@example.com');
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Other', email: 'ASHA@example.com', password: 'password123' });

    expect(res.status).toBe(409);
    expect(res.body.error.message).toBe('An account with this email already exists.');
  });

  it('rejects a short password and a bad email', async () => {
    const short = await request(app)
      .post('/api/auth/register')
      .send({ name: 'A', email: 'a@example.com', password: 'short' });
    expect(short.status).toBe(400);
    expect(short.body.error.field).toBe('password');

    const badEmail = await request(app)
      .post('/api/auth/register')
      .send({ name: 'A', email: 'not-an-email', password: 'password123' });
    expect(badEmail.status).toBe(400);
    expect(badEmail.body.error.field).toBe('email');
  });

  it('logs in with the right password and rejects the wrong one', async () => {
    await signUp('asha@example.com');

    const ok = await request(app)
      .post('/api/auth/login')
      .send({ email: 'asha@example.com', password: 'password123' });
    expect(ok.status).toBe(200);
    expect(ok.body.token).toEqual(expect.any(String));

    const wrong = await request(app)
      .post('/api/auth/login')
      .send({ email: 'asha@example.com', password: 'wrong-password' });
    expect(wrong.status).toBe(401);
    expect(wrong.body.error.message).toBe('Invalid email or password.');

    const unknown = await request(app)
      .post('/api/auth/login')
      .send({ email: 'nobody@example.com', password: 'password123' });
    expect(unknown.status).toBe(401);
    expect(unknown.body.error.message).toBe('Invalid email or password.');
  });

  it('protects readings and reports without a token', async () => {
    expect((await request(app).get('/api/readings')).status).toBe(401);
    expect((await request(app).get('/api/reports')).status).toBe(401);
    const bad = await request(app).get('/api/readings').set(authed('garbage'));
    expect(bad.status).toBe(401);
  });
});

// ---------- readings ----------

describe('creating readings', () => {
  it('saves a valid reading', async () => {
    const token = await signUp();
    const res = await addReading(token, { date: today, slot: 'morning', value: 95 });

    expect(res.status).toBe(201);
    expect(res.body.reading).toMatchObject({
      date: today,
      slot: 'morning',
      slotLabel: 'Morning (fasting)',
      value: 95,
    });
  });

  it('requires a value', async () => {
    const token = await signUp();
    const res = await addReading(token, { date: today, slot: 'morning' });
    expect(res.status).toBe(400);
    expect(res.body.error.message).toBe('Please enter a glucose value.');
  });

  it.each([39, 601, 120.5, 'abc'])('rejects value %p', async (value) => {
    const token = await signUp();
    const res = await addReading(token, { date: today, slot: 'morning', value });
    expect(res.status).toBe(400);
    expect(res.body.error.message).toBe('Value must be between 40 and 600 mg/dl.');
  });

  it.each([40, 600])('accepts the boundary value %p', async (value) => {
    const token = await signUp();
    const res = await addReading(token, { date: today, slot: 'morning', value });
    expect(res.status).toBe(201);
  });

  it('rejects a date in the future', async () => {
    const token = await signUp();
    const res = await addReading(token, { date: tomorrow, slot: 'morning', value: 100 });
    expect(res.status).toBe(400);
    expect(res.body.error.message).toBe('Date cannot be in the future.');
  });

  it('allows only one reading per slot per day', async () => {
    const token = await signUp();
    await addReading(token, { date: today, slot: 'after_lunch', value: 140 });
    const res = await addReading(token, { date: today, slot: 'after_lunch', value: 150 });

    expect(res.status).toBe(409);
    expect(res.body.error.message).toBe('You already have an After lunch reading for this date.');
  });

  it('allows the same slot on a different day', async () => {
    const token = await signUp();
    await addReading(token, { date: '2025-10-14', slot: 'morning', value: 90 });
    const res = await addReading(token, { date: '2025-10-15', slot: 'morning', value: 92 });
    expect(res.status).toBe(201);
  });

  it('allows at most 4 readings per day', async () => {
    const token = await signUp();
    for (const slot of ['morning', 'after_breakfast', 'after_lunch', 'after_dinner']) {
      const ok = await addReading(token, { date: '2025-10-15', slot, value: 110 });
      expect(ok.status).toBe(201);
    }

    const fifth = await addReading(token, { date: '2025-10-15', slot: 'morning', value: 99 });
    expect(fifth.status).toBe(409);
    expect(fifth.body.error.message).toBe('You can add only 4 readings per day.');
  });

  it('lets two users record the same slot on the same day', async () => {
    const a = await signUp('a@example.com');
    const b = await signUp('b@example.com');
    expect((await addReading(a, { date: today, slot: 'morning', value: 100 })).status).toBe(201);
    expect((await addReading(b, { date: today, slot: 'morning', value: 101 })).status).toBe(201);
  });

  it('does not let two simultaneous requests both take the same slot', async () => {
    const token = await signUp();
    const results = await Promise.all(
      Array.from({ length: 5 }, (_, i) =>
        addReading(token, { date: today, slot: 'morning', value: 100 + i })
      )
    );
    const statuses = results.map((r) => r.status).sort();
    expect(statuses).toEqual([201, 409, 409, 409, 409]);
  });
});

describe('listing, editing and deleting readings', () => {
  it('lists only the logged-in user\'s readings, newest day first, slots in day order', async () => {
    const a = await signUp('a@example.com');
    const b = await signUp('b@example.com');
    await addReading(a, { date: '2025-10-14', slot: 'after_dinner', value: 150 });
    await addReading(a, { date: '2025-10-15', slot: 'after_lunch', value: 140 });
    await addReading(a, { date: '2025-10-15', slot: 'morning', value: 95 });
    await addReading(b, { date: '2025-10-15', slot: 'morning', value: 300 });

    const res = await request(app).get('/api/readings').set(authed(a));
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(3);
    expect(res.body.data.map((r) => [r.date, r.slot])).toEqual([
      ['2025-10-15', 'morning'],
      ['2025-10-15', 'after_lunch'],
      ['2025-10-14', 'after_dinner'],
    ]);
  });

  it('paginates', async () => {
    const token = await signUp();
    for (let day = 1; day <= 5; day++) {
      await addReading(token, { date: `2025-10-0${day}`, slot: 'morning', value: 100 });
    }

    const page2 = await request(app).get('/api/readings?page=2&limit=2').set(authed(token));
    expect(page2.body).toMatchObject({ page: 2, limit: 2, total: 5, totalPages: 3 });
    expect(page2.body.data.map((r) => r.date)).toEqual(['2025-10-03', '2025-10-02']);

    const bad = await request(app).get('/api/readings?page=0').set(authed(token));
    expect(bad.status).toBe(400);
  });

  it('edits a reading', async () => {
    const token = await signUp();
    const { body } = await addReading(token, { date: today, slot: 'morning', value: 95 });

    const res = await request(app)
      .put(`/api/readings/${body.reading.id}`)
      .set(authed(token))
      .send({ date: today, slot: 'morning', value: 101 });

    expect(res.status).toBe(200);
    expect(res.body.reading.value).toBe(101);
  });

  it('applies the same validation rules when editing', async () => {
    const token = await signUp();
    await addReading(token, { date: today, slot: 'morning', value: 95 });
    const lunch = await addReading(token, { date: today, slot: 'after_lunch', value: 140 });
    const url = `/api/readings/${lunch.body.reading.id}`;

    const outOfRange = await request(app)
      .put(url)
      .set(authed(token))
      .send({ date: today, slot: 'after_lunch', value: 700 });
    expect(outOfRange.body.error.message).toBe('Value must be between 40 and 600 mg/dl.');

    const clash = await request(app)
      .put(url)
      .set(authed(token))
      .send({ date: today, slot: 'morning', value: 140 });
    expect(clash.status).toBe(409);
    expect(clash.body.error.message).toBe('You already have a Morning (fasting) reading for this date.');

    const future = await request(app)
      .put(url)
      .set(authed(token))
      .send({ date: tomorrow, slot: 'after_lunch', value: 140 });
    expect(future.body.error.message).toBe('Date cannot be in the future.');
  });

  it('does not let you move a reading onto a day that already has 4', async () => {
    const token = await signUp();
    for (const slot of ['morning', 'after_breakfast', 'after_lunch', 'after_dinner']) {
      await addReading(token, { date: '2025-10-15', slot, value: 110 });
    }
    const other = await addReading(token, { date: '2025-10-16', slot: 'morning', value: 100 });

    const res = await request(app)
      .put(`/api/readings/${other.body.reading.id}`)
      .set(authed(token))
      .send({ date: '2025-10-15', slot: 'morning', value: 100 });
    expect(res.status).toBe(409);
    expect(res.body.error.message).toBe('You can add only 4 readings per day.');
  });

  it('deletes a reading', async () => {
    const token = await signUp();
    const { body } = await addReading(token, { date: today, slot: 'morning', value: 95 });

    const del = await request(app).delete(`/api/readings/${body.reading.id}`).set(authed(token));
    expect(del.status).toBe(204);

    const list = await request(app).get('/api/readings').set(authed(token));
    expect(list.body.total).toBe(0);
  });

  it("never exposes or changes another user's reading", async () => {
    const owner = await signUp('owner@example.com');
    const intruder = await signUp('intruder@example.com');
    const { body } = await addReading(owner, { date: today, slot: 'morning', value: 95 });
    const url = `/api/readings/${body.reading.id}`;

    const edit = await request(app)
      .put(url)
      .set(authed(intruder))
      .send({ date: today, slot: 'morning', value: 500 });
    expect(edit.status).toBe(404);

    expect((await request(app).delete(url).set(authed(intruder))).status).toBe(404);

    const stillThere = await request(app).get('/api/readings').set(authed(owner));
    expect(stillThere.body.data[0].value).toBe(95);
  });
});

// ---------- reports ----------

describe('reports', () => {
  async function seedExample(token) {
    const rows = [
      ['2025-08-31', 'morning', 300], // before previous month -> excluded everywhere
      ['2025-09-10', 'morning', 100], // previous month
      ['2025-09-30', 'morning', 140], // previous month (last day)
      ['2025-10-01', 'morning', 90], // month-to-date (first day)
      ['2025-10-15', 'morning', 110], // the selected day
      ['2025-10-15', 'after_lunch', 130], // the selected day
      ['2025-10-16', 'morning', 200], // after the selected day -> excluded
    ];
    for (const [date, slot, value] of rows) {
      const res = await addReading(token, { date, slot, value });
      expect(res.status).toBe(201);
    }
  }

  it('builds daily, month-to-date and previous-month reports for 15 Oct', async () => {
    const token = await signUp();
    await seedExample(token);

    const res = await request(app).get('/api/reports?date=2025-10-15').set(authed(token));
    expect(res.status).toBe(200);

    expect(res.body.daily.range).toEqual({ from: '2025-10-15', to: '2025-10-15' });
    expect(res.body.daily.stats).toEqual({ count: 2, highest: 130, lowest: 110, average: 120 });
    expect(res.body.daily.readings.map((r) => [r.slot, r.value])).toEqual([
      ['morning', 110],
      ['after_lunch', 130],
    ]);

    expect(res.body.monthToDate.range).toEqual({ from: '2025-10-01', to: '2025-10-15' });
    expect(res.body.monthToDate.stats).toEqual({ count: 3, highest: 130, lowest: 90, average: 110 });

    expect(res.body.previousMonth.range).toEqual({ from: '2025-09-01', to: '2025-09-30' });
    expect(res.body.previousMonth.stats).toEqual({
      count: 2,
      highest: 140,
      lowest: 100,
      average: 120,
    });
  });

  it('rounds the average to 1 decimal place', async () => {
    const token = await signUp();
    await addReading(token, { date: '2025-10-15', slot: 'morning', value: 100 });
    await addReading(token, { date: '2025-10-15', slot: 'after_breakfast', value: 101 });
    await addReading(token, { date: '2025-10-15', slot: 'after_lunch', value: 101 });

    const res = await request(app).get('/api/reports?date=2025-10-15').set(authed(token));
    expect(res.body.daily.stats.average).toBe(100.7);
  });

  it('returns empty stats (not errors) when there are no readings', async () => {
    const token = await signUp();
    const res = await request(app).get('/api/reports?date=2025-10-15').set(authed(token));

    expect(res.status).toBe(200);
    const empty = { count: 0, highest: null, lowest: null, average: null };
    expect(res.body.daily.stats).toEqual(empty);
    expect(res.body.daily.readings).toEqual([]);
    expect(res.body.monthToDate.stats).toEqual(empty);
    expect(res.body.previousMonth.stats).toEqual(empty);
  });

  it("only counts the logged-in user's readings", async () => {
    const a = await signUp('a@example.com');
    const b = await signUp('b@example.com');
    await addReading(a, { date: '2025-10-15', slot: 'morning', value: 100 });
    await addReading(b, { date: '2025-10-15', slot: 'morning', value: 500 });

    const res = await request(app).get('/api/reports?date=2025-10-15').set(authed(a));
    expect(res.body.daily.stats).toEqual({ count: 1, highest: 100, lowest: 100, average: 100 });
  });

  it('defaults to today and rejects bad or future dates', async () => {
    const token = await signUp();

    const defaulted = await request(app).get('/api/reports').set(authed(token));
    expect(defaulted.status).toBe(200);
    expect(defaulted.body.date).toBe(today);

    const future = await request(app).get(`/api/reports?date=${tomorrow}`).set(authed(token));
    expect(future.status).toBe(400);
    expect(future.body.error.message).toBe('Date cannot be in the future.');

    const garbage = await request(app).get('/api/reports?date=soon').set(authed(token));
    expect(garbage.status).toBe(400);
  });
});
