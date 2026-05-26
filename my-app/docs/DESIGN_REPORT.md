# Design report

You can copy this into Word and fix headings/fonts if your prof wants a specific format.

---

## 1. Architecture

The application is a **channel-based Q&A** system built with **Next.js 16** using the **App Router**. The user interface lives under `app/` (pages and layouts). **API routes** live under `app/api/` as HTTP handlers (REST-style JSON). The server connects to **PostgreSQL** using the **`pg`** driver and raw SQL (no ORM). **Database schema** is versioned with SQL files in `db/migrations/` and applied by `scripts/migrate.ts`, which records applied migrations in a `_schema_migrations` table. **Demo data** is loaded with `scripts/seed.ts`.

**Runtime flow:** The browser talks only to the Next.js server (port 3000 by default). The Next.js server talks to Postgres using `DATABASE_URL`. **Sessions** are stored in an **encrypted HTTP-only cookie** via **iron-session** (no server-side session store). **Authentication** for write operations is enforced in API route handlers (e.g. create post, vote, upload).

**Deployment:** `docker-compose.yml` can run **Postgres** and the **app** container together; the app image runs migrations and seed on startup before `npm start`. A `Dockerfile` builds the production Next.js bundle.

---

## 2. Database choice (justification)

**PostgreSQL** was chosen because the domain is **relational**: users own channels and posts; posts have threaded replies (`parentReplyId` self-reference); votes tie a user to a target (post or reply) with a uniqueness constraint; attachments reference posts or replies by id. Postgres provides **ACID transactions**, **foreign keys**, **indexes** for search and leaderboards, and optional **`pg_trgm`** for substring search (see migration `002_search_indexes.sql`).

Alternatives such as a document-only store would make **vote aggregation**, **leaderboards**, and **consistent joins** between users, channels, and content more awkward; one SQL database keeps things simpler for queries and migrations.

---

## 3. API endpoints overview

All JSON APIs are under `/api`. Typical patterns: **GET** for reads, **POST** for creates/actions, **DELETE** for admin or authenticated deletes. **401** when login is required; **403** when logged in but not allowed (e.g. non-admin); **503** if the database is unreachable.

**Authentication**

- `POST /api/auth/signup` — Create user (bcrypt hash); establishes session.  
- `POST /api/auth/login` — Login; session cookie.  
- `POST /api/auth/logout` — Clear session.  
- `GET /api/auth/me` — Current user or null.

**Channels**

- `GET /api/channels` — List channels (public).  
- `POST /api/channels` — Create channel (logged in).  
- `GET /api/channels/[id]` — Channel detail.  
- `DELETE /api/channels/[id]` — Delete channel (admin).

**Posts**

- `GET /api/posts` — List posts in a channel (query: `channelId`, pagination).  
- `POST /api/posts` — Create post (logged in).  
- `GET /api/posts/[id]` — Post detail with votes and attachments.  
- `DELETE /api/posts/[id]` — Delete post (admin).

**Replies**

- `GET /api/replies` — List replies for a post (query: `postId`).  
- `POST /api/replies` — Create reply; optional `parentReplyId` for nesting (logged in).  
- `DELETE /api/replies/[id]` — Delete reply (admin).

**Votes**

- `POST /api/votes` — Set or clear vote on post or reply (`targetType`, `targetId`, `value`: 1, -1, or 0). Logged in; cannot vote on own content.

**Uploads and attachments**

- `POST /api/upload` — Multipart upload of an image for a post or reply the user owns (logged in).  
- `GET /api/attachments/[id]` — Serve file bytes for an attachment id (controlled route; not a public static folder).

**Search**

- `GET /api/search` — Query param `type`: `substring`, `by_author`, `most_posts`, `least_posts`, `ranked_posts`; supports `page` / `pageSize`.

**Admin**

- `GET /api/admin/users` — List users (admin).  
- `DELETE /api/admin/users/[id]` — Delete user (admin; not self).

---

## 4. Screenshot (image) storage approach

**Storage model:** Images are **not** stored as large blobs inside Postgres for every request path. Instead:

1. **Binary files** are written to a directory on the server filesystem, by default **`uploads/`** under the project root (or the same path inside the Docker volume mounted for `uploads/`).

2. **Metadata** is stored in the **`Attachment`** table: `id` (public identifier), `targetType` / `targetId` (which post or reply), `mimeType`, `sizeBytes`, and **`storageKey`** (the filename on disk, typically a UUID plus extension).

3. **Upload pipeline** (`POST /api/upload`): Only authenticated users may upload. The server validates **allowed MIME types** (PNG, JPEG, WebP), **filename extension**, **maximum size (5 MB)**, and **magic bytes** so content matches the declared type. Files are saved with a **random UUID-based name** so users cannot control paths. The post/reply must belong to the uploader.

4. **Serving** (`GET /api/attachments/[id]`): Browsers do not load arbitrary paths from disk. The client uses `/api/attachments/{attachmentId}`. The handler loads the row from the database, resolves the file under `uploads/` using `path.basename` on `storageKey`, checks the path stays inside the upload root, streams bytes with the correct `Content-Type`, and sets cache headers. This avoids executing uploaded content as scripts and reduces path-traversal risk.

---

## 5. Key packages and why

| Package | Role |
|--------|------|
| **next** | Full-stack React framework: App Router, server components/API routes, production build. |
| **react** / **react-dom** | UI rendering; text content is rendered as plain React text to reduce XSS risk. |
| **pg** | PostgreSQL client; parameterized queries for SQL injection safety. |
| **iron-session** | Encrypted, cookie-based sessions without a Redis/DB session table; fits a small deploy. |
| **bcryptjs** | Password hashing; avoids storing plaintext passwords. |
| **zod** | Request body validation and clear 400 responses on invalid input. |
| **dotenv** | Load `DATABASE_URL` and `SESSION_SECRET` in development and scripts. |
| **tailwindcss** (dev) | Utility-first styling for the UI. |
| **typescript** | Type safety across API and components. |
| **tsx** | Run migration/seed TypeScript scripts without a separate compile step. |
| **eslint** / **eslint-config-next** | Linting aligned with Next.js defaults. |

---

*End of design report draft.*
