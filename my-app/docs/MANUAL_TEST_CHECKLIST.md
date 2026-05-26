# Manual tests

Walk through these and note pass/fail (and screenshots if something breaks).

1. **Landing page** — Open `/`; page explains the product; links to channels/search work.
2. **Sign up** — Create a new user; redirected; session works (nav shows signed-in state).
3. **Sign in / sign out** — Log out; log in with seed user `demouser` / `user123`; session persists on refresh.
4. **Logged-out write blocked** — While logged out, open “New channel” or “New post”; see sign-in gate (or API returns 401).
5. **Channels** — List channels; create a channel while logged in; open it and create a post with body text.
6. **Replies** — Add a root reply; add a **nested** reply under another reply; order is sensible (oldest-first per thread).
7. **Votes** — As a non-author, upvote/downvote/clear vote on a post; counts and net update; author cannot vote on own content (403 or disabled UI).
8. **Upload** — Attach a valid PNG/JPEG/WebP under 5 MB to your post or reply; image displays; reject a non-image or oversized file.
9. **Search** — Run **substring** search with ≥2 characters; run **ranked_posts**; use **Next page**; results link to threads.
10. **Admin** — Sign in as `admin` / `admin123`; open Admin; delete a reply or post with **confirmation**; delete channel or user as required (confirm dialog).
11. **Persistence** — Restart app/DB container; data still present (channels/posts) after migrations + seed (or existing DB).
12. **Docker (if used)** — `docker compose up --build` from `my-app`; app on port **3000**, Postgres reachable on documented host port.

Optional: rate-limit smoke test (many rapid logins) returns 429; search `by_author` with a real `userId` from Admin list.
