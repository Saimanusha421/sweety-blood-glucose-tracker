# Sweety – Blood Glucose Tracker

Sweety is a small web app where a person with diabetes records up to **4 blood glucose readings a day** and views **daily, month-to-date and previous-month reports**.

**Stack:** Node.js + Express API · PostgreSQL · React (Vite) · JWT auth with bcrypt-hashed passwords · Jest + Supertest (API) · Vitest + React Testing Library (UI)

| Log in | Readings |
| --- | --- |
| ![Login](docs/screenshots/01-login.png) | ![Readings](docs/screenshots/02-readings.png) |

| Validation message | Duplicate slot message |
| --- | --- |
| ![Range error](docs/screenshots/03-validation-range.png) | ![Duplicate slot](docs/screenshots/04-duplicate-slot.png) |

| Edit a reading | Reports |
| --- | --- |
| ![Editing](docs/screenshots/05-edit-reading.png) | ![Reports](docs/screenshots/06-reports.png) |

| Reports – empty state |
| --- |
| ![Empty reports](docs/screenshots/07-reports-empty.png) |

## Features

- **Sign up / log in** – passwords are hashed with bcrypt; each user only ever sees their own data.
- **Readings** – add, view, edit and delete. Four slots: *Morning (fasting), After breakfast, After lunch, After dinner*.
- **Validation** (clear messages in the UI, enforced again on the server):
  | Rule | Message |
  | --- | --- |
  | Value required | `Please enter a glucose value.` |
  | Whole number, 40–600 | `Value must be between 40 and 600 mg/dl.` |
  | One reading per slot per day | `You already have an After lunch reading for this date.` |
  | Max 4 readings per day | `You can add only 4 readings per day.` |
  | No future dates | `Date cannot be in the future.` |
- **Reports** – highest, lowest, average (1 decimal) and count, with a friendly empty state:
  | Report | Range (for selected date 15 Oct 2026) |
  | --- | --- |
  | Daily | 15 Oct 2026 (also lists each reading with its slot) |
  | Month to date | 1 Oct – 15 Oct 2026 |
  | Previous month | 1 Sep – 30 Sep 2026 |
- **Bonus done:** pagination on `GET /api/readings`, a `docker-compose.yml` for PostgreSQL, and React Testing Library tests for the reading form.

## Project structure

```
sweety/
├── server/                 Express API
│   ├── src/
│   │   ├── app.js          builds the Express app (used by server.js and the tests)
│   │   ├── server.js       starts listening
│   │   ├── config.js       reads environment variables
│   │   ├── db.js           PostgreSQL pool + transaction helper
│   │   ├── routes/         auth.js, readings.js, reports.js
│   │   ├── middleware/     auth (JWT) and error handling
│   │   ├── services/       stats (report maths), readings (row -> JSON)
│   │   └── utils/          dates, validation rules, ApiError
│   ├── db/                 schema.sql, migrate.js, seed.js, sampleData.js
│   └── tests/              unit + API tests
├── client/                 React app (Vite)
│   └── src/                pages/, components/, lib/ (dates + rules), api.js, auth.jsx
├── docs/screenshots/
├── docker/ + docker-compose.yml
└── .env.example
```

## Getting started

### Prerequisites

- **Node.js 18+** (developed on Node 22) and npm
- **PostgreSQL 14+** – either via Docker (easiest) or installed locally

### 1. Get the code

```bash
git clone https://github.com/Saimanusha421/sweety-blood-glucose-tracker.git sweety
cd sweety
```

### 2. Set up the database

**Option A – Docker (recommended).** Starts PostgreSQL and creates both the `sweety` and `sweety_test` databases:

```bash
docker compose up -d
```

Docker PostgreSQL uses host port `5433`. The default database URLs in `.env.example` are already configured for this port.

**Option B – PostgreSQL already installed locally.** Create a user and two databases (one for the app, one for tests):

```bash
psql -U postgres -c "CREATE ROLE sweety LOGIN PASSWORD 'sweety';"
psql -U postgres -c "CREATE DATABASE sweety OWNER sweety;"
psql -U postgres -c "CREATE DATABASE sweety_test OWNER sweety;"
```

For a locally installed PostgreSQL instance using port `5432`, update `DATABASE_URL` and `TEST_DATABASE_URL` in `server/.env` to use port `5432` instead of `5433`.

### 3. Configure environment variables

`.env.example` lists **every** variable. Copy it for the server (the client works without a `.env` in development):

```bash
cp .env.example server/.env
```

Then open `server/.env` and set a real `JWT_SECRET` (the file shows a command to generate one). The database URLs already match the Docker / Option B setup above.

### 4. Install dependencies

```bash
cd server && npm install
cd ../client && npm install
```

### 5. Create the tables and demo data

```bash
cd server
npm run db:migrate   # creates the tables (safe to re-run)
npm run db:seed      # creates the demo user + sample readings (safe to re-run)
```

The seed creates a demo account with about two months of sample readings, so the reports have something to show:

> **Email:** `demo@sweety.app`  **Password:** `Demo@1234`

### 6. Run the app

In two terminals:

```bash
# Terminal 1 – API on http://localhost:4000
cd server
npm run dev          # or: npm start

# Terminal 2 – React app on http://localhost:5173
cd client
npm run dev
```

Open http://localhost:5173. In development Vite forwards `/api` requests to the API, so there is no CORS setup to do.

## Running the tests

```bash
# API tests (unit tests + real-database API tests): 78 tests
cd server
npm test

# UI tests (reading form + date helpers): 12 tests
cd client
npm test
```

> ⚠️ The API tests **delete all rows** in the database named by `TEST_DATABASE_URL` before each test. That is why it must be a separate database (`sweety_test`), never your dev data. If `TEST_DATABASE_URL` is missing, the API tests refuse to run.

What the tests cover:

- **Validation** – every rule and its exact message, boundary values (40 / 600), non-whole numbers, impossible dates.
- **Report logic** – date ranges (month ends, leap years, January → December rollover), highest/lowest/average/count, 1-decimal rounding, empty state.
- **API behaviour** – sign-up/login, hashed passwords, users cannot see or change each other's readings, max 4 per day, one per slot (including two requests arriving at the same moment), editing rules, pagination, reports against the brief's example dates.
- **Reading form (UI)** – shows client-side errors, shows server errors, submits a number, edit mode.

## API overview

All routes except register/login need the header `Authorization: Bearer <token>`.
Errors always look like `{ "error": { "code": "...", "message": "...", "field": "..." } }`, and `message` is safe to show to the user.

| Method & path | What it does |
| --- | --- |
| `POST /api/auth/register` | `{ name, email, password }` → `{ token, user }` |
| `POST /api/auth/login` | `{ email, password }` → `{ token, user }` |
| `GET /api/auth/me` | the logged-in user |
| `GET /api/readings?page=1&limit=20` | your readings, newest day first (optional `date`, `from`, `to`) → `{ data, page, limit, total, totalPages }` |
| `POST /api/readings` | `{ date: "2026-10-15", slot: "morning", value: 110 }` |
| `PUT /api/readings/:id` | same body; same validation rules |
| `DELETE /api/readings/:id` | removes a reading (204) |
| `GET /api/reports?date=2026-10-15` | daily + month-to-date + previous-month reports in one response (`date` defaults to today) |

Slot keys: `morning`, `after_breakfast`, `after_lunch`, `after_dinner`.

## Notes

### Assumptions

- **"Today" and time zones.** The server decides what "today" is using `APP_TIMEZONE` (default `Asia/Kolkata`), because the "no future dates" rule has to be enforced on the server. The browser pre-fills its own local date. If the two disagree around midnight, the server wins and shows `Date cannot be in the future.`
- **Which error comes first.** Checks run in this order: value required → value range → date → slot → *max 4 per day* → *one per slot*. So on a day that already has 4 readings you will see the "only 4 readings" message (the more useful one), not "you already have…".
- **Editing uses the same rules** as adding. A reading is not counted against itself, so changing only the value of a full day is fine, but moving a reading onto a day that already has 4 is rejected.
- **Value** must be a whole number from 40 to 600, inclusive.
- **Average** is rounded half-up to 1 decimal place and always shown with one decimal (e.g. `126.0`).
- **Reports:** "previous month" is the full calendar month before the *selected date's* month. On the 1st, month-to-date is a single day. A report date in the future is rejected, like a reading date.
- **No medical interpretation.** The app shows numbers only; it does not label values "high" or "low", because thresholds depend on the person and their doctor.
- **Passwords** must be at least 8 characters. Emails are unique regardless of upper/lower case.
- **`bcryptjs`** is used instead of the native `bcrypt` package. It is the same bcrypt algorithm, but pure JavaScript, so installation never needs a C++ build toolchain.

### Design decisions

- **Two layers of validation.** The React form checks value/date rules for instant feedback; the server repeats them and is the source of truth (it also owns the two rules that need the database).
- **The database has the last word.** A `UNIQUE (user_id, reading_date, slot)` constraint and `CHECK` constraints back up the API rules. Creating/editing runs in a transaction that locks the user's row, so two simultaneous requests cannot both add the 5th reading (there is a test for this).
- **Dates are plain `YYYY-MM-DD` strings** end to end (Postgres `DATE` → JSON → React). This avoids the classic "off by one day" time-zone bugs.
- **Report maths is a small pure function** (`services/stats.js`) fed by SQL aggregates (`MIN/MAX/SUM/COUNT`), so it is easy to unit test.
- **One reports endpoint** returns all three reports so the page needs a single request.

### What I'd improve with more time

- **Auth hardening:** store the token in an `httpOnly` cookie instead of `localStorage`, add refresh tokens, rate-limit login attempts, and add password reset.
- **Bonus features not built:** a month line chart (Recharts), Redis caching of reports, a BullMQ daily-reminder job, and a doctor role.
- **Per-user time zone** instead of one server-wide setting, and support for mmol/L as well as mg/dl.
- **More tests:** end-to-end tests with Playwright, and React tests for the reports and login pages.
- **Tooling:** a migration tool with versioned migrations (e.g. `node-pg-migrate`) instead of one idempotent `schema.sql`, ESLint/Prettier, and CI that runs both test suites on every push.
- **UX:** edit a whole day at once, jump to a specific page, CSV export for sharing with a doctor, and an accessibility audit.
- **Docker:** `docker-compose.yml` currently runs only PostgreSQL; adding containers for the API and a built client would make it a one-command start.
