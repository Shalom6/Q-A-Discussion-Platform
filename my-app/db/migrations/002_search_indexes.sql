-- Part 4: speed substring search (ILIKE '%…%') and keep ranked / author queries fast.
CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE INDEX IF NOT EXISTS "Post_title_trgm_idx" ON "Post" USING gin (title gin_trgm_ops);
CREATE INDEX IF NOT EXISTS "Post_body_trgm_idx" ON "Post" USING gin (body gin_trgm_ops);
CREATE INDEX IF NOT EXISTS "Reply_body_trgm_idx" ON "Reply" USING gin (body gin_trgm_ops);
