# Channel Q&A

Next.js 16 (App Router) + PostgreSQL. Channels, threaded posts/replies, uploads, voting, sessions, admin, and search.

**Project folder:** run every command below from the directory that contains `package.json` (this folder is referred to as **`my-app`**).

---

## Prerequisites

| Requirement | Notes |
|-------------|--------|
| **Node.js** | **20.x or newer** (the Docker image uses Node 22). [nodejs.org](https://nodejs.org/) |
| **npm** | Comes with Node. |
| **Docker Desktop** | Only if you use the Docker steps below. |

---

## 1. Install dependencies

```bash
npm install
```

(Use `npm ci` instead if you want a clean install from `package-lock.json`.)

---

## 2. Choose how to run the database and app

### Option A — Everything in Docker (simplest)

Uses Postgres + the Next.js app in containers. No local Postgres install needed.

1. From **`my-app`**, run:

   ```bash
   docker compose up --build
   ```

2. Wait until the log shows the app listening. Open **http://localhost:3000**

The container runs **`npm run db:migrate`**, **`npm run db:seed`**, then **`npm start`** automatically on startup.

**Stop:** press `Ctrl+C`, or run `docker compose down` in another terminal.

---

### Option B — Postgres in Docker, Next.js on your machine (good for development)

Keeps hot reload (`npm run dev`) while the database runs in Docker.

1. **Create `.env`** — copy the example file:

   ```bash
   copy .env.example .env
   ```

   On macOS/Linux: `cp .env.example .env`

   The default `DATABASE_URL` in `.env.example` points at **localhost:5433** (matches the compose file). The default `SESSION_SECRET` is long enough for local use.

2. **Start only the database:**

   ```bash
   npm run db:up
   ```

   Wait ~5–10 seconds for Postgres to be ready.

3. **Apply schema and seed data:**

   ```bash
   npm run db:setup
   ```

   (`db:setup` = `db:migrate` + `db:seed`.)

4. **Start the dev server:**

   ```bash
   npm run dev
   ```

5. Open **http://localhost:3000**

**Stop the DB later:** `npm run db:down`

---

### Option C — PostgreSQL installed on your computer

1. Create a database named **`channelqa`** (any tool you like).

2. Copy `.env.example` → `.env` and set **`DATABASE_URL`** to your instance, for example:

   ```env
   DATABASE_URL="postgresql://USER:PASSWORD@localhost:5432/channelqa"
   ```

3. Keep **`SESSION_SECRET`** at least **32 characters** (the example in `.env.example` is valid).

4. Run:

   ```bash
   npm run db:setup
   npm run dev
   ```

5. Open **http://localhost:3000**

---

## 3. Confirm it works

1. Browser loads the home page at **http://localhost:3000**
2. After seeding, you can sign in with:

   | Username   | Password   | Role  |
   |------------|------------|-------|
   | `admin`    | `admin123` | ADMIN |
   | `demouser` | `user123`  | USER  |

---

## Ports

| What | Port |
|------|------|
| Next.js (local or Docker app) | **3000** |
| Postgres when using default `docker compose` (host machine → container) | **5433** (mapped to 5432 inside the container) |

If **3000** is already in use, change the `ports:` mapping for the `app` service in `docker-compose.yml`, or stop the other process.

---

## Environment variables

Set these in **`.env`** (start from **`.env.example`**):

| Variable | Purpose |
|----------|---------|
| `DATABASE_URL` | Full PostgreSQL connection string. Must match how you start Postgres (Docker on **5433** vs local **5432**, etc.). |
| `SESSION_SECRET` | Secret for **iron-session**; **minimum 32 characters**. |

---

## npm scripts

| Command | What it does |
|---------|----------------|
| `npm run dev` | Development server (http://localhost:3000) |
| `npm run build` | Production build |
| `npm start` | Production server (run `build` first) |
| `npm run lint` | ESLint |
| `npm run db:migrate` | Run SQL migrations in `db/migrations/` |
| `npm run db:seed` | Seed demo users and sample content |
| `npm run db:setup` | `db:migrate` then `db:seed` |
| `npm run db:up` | Start only the **`db`** service (`docker compose up -d db`) |
| `npm run db:down` | Stop the **`db`** service |
| `npm run db:up:alt` | Alternative DB-only compose (`docker-compose.db-dev.yml`) |

---

## Troubleshooting

| Problem | What to try |
|---------|-------------|
| `ECONNREFUSED` / database errors | Postgres is not running or **`DATABASE_URL`** is wrong. For Option B, run `npm run db:up` and wait a few seconds before `npm run db:setup`. |
| Port **5433** in use | Another service uses it. Stop it, or change the port in `docker-compose.yml` and update **`DATABASE_URL`**. |
| Session / login errors | Ensure **`SESSION_SECRET`** in `.env` is at least **32** characters. |
| Migrations fail | Fix **`DATABASE_URL`**, ensure the `channelqa` database exists, then run **`npm run db:migrate`** again. |

---

## Optional: DB-only compose file

`docker-compose.db-dev.yml` is an alternative Postgres-only setup. See comments inside that file. Typical flow: `npm run db:up:alt` with a matching **`DATABASE_URL`**.

---

## Search API (`/search`)

The UI calls **`GET /api/search`** with `page`, `pageSize` (max **50**), and **`type`**:

| `type` | Purpose |
|--------|---------|
| `substring` | Case-insensitive search in post and reply text |
| `by_author` | Posts/replies by `userId` |
| `most_posts` / `least_posts` | User leaderboards by post count |
| `ranked_posts` | Posts ordered by net vote score |

Responses are paginated (`page`, `pageSize`, `total`, `hasMore` where applicable).

---

## API overview

| Area | Methods | Notes |
|------|---------|--------|
| `/api/auth/*` | signup, login, logout, me | Passwords hashed (bcrypt) |
| `/api/channels` | GET, POST | POST requires login |
| `/api/channels/[id]` | GET, DELETE | DELETE admin |
| `/api/posts`, `/api/posts/[id]` | GET, POST / GET, DELETE | POST requires login; DELETE admin |
| `/api/replies`, `/api/replies/[id]` | GET, POST / DELETE | Nested replies; DELETE admin |
| `/api/votes` | POST | `{ targetType, targetId, value: 1 \| -1 \| 0 }`; no self-votes |
| `/api/upload` | POST | Images PNG/JPEG/WebP, max 5 MB |
| `/api/attachments/[id]` | GET | Serves stored files |
| `/api/search` | GET | See table above |
| `/api/admin/users` | GET | Admin |
| `/api/admin/users/[id]` | DELETE | Admin; cannot delete self |

---

## Security notes (short)

- Passwords: bcrypt; validation: Zod; UI text escaped (no raw HTML for user content).
- Session cookie: `httpOnly`, `sameSite: lax`, `secure` in production.
- Uploads: type/size checks, random filenames under `uploads/`, served via `/api/attachments/[id]`.
- Rate limits on auth and write endpoints (`lib/rate-limit.ts`).

---

## Documentation

- **Design / architecture:** `docs/DESIGN_REPORT.md`
- **Manual test ideas:** `docs/MANUAL_TEST_CHECKLIST.md`

---

## Demo video (optional)

Replace with your link if required: ***(your URL here)***
