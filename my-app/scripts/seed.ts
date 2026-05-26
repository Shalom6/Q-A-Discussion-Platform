import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import pg from "pg";
import "dotenv/config";
import { waitForPostgres } from "../lib/wait-for-pg";

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error("DATABASE_URL is not set");
    process.exit(1);
  }
  await waitForPostgres(url, { label: "db:seed" });
  const pool = new pg.Pool({ connectionString: url });
  try {
    const adminHash = await bcrypt.hash("admin123", 12);
    const userHash = await bcrypt.hash("user123", 12);

    await pool.query(
      `INSERT INTO "User" (id, username, "passwordHash", "displayName", role)
       VALUES ($1, $2, $3, $4, 'ADMIN')
       ON CONFLICT (username) DO UPDATE SET
         "passwordHash" = EXCLUDED."passwordHash",
         "displayName" = EXCLUDED."displayName",
         role = EXCLUDED.role`,
      ["seed-admin", "admin", adminHash, "Admin"],
    );

    await pool.query(
      `INSERT INTO "User" (id, username, "passwordHash", "displayName", role)
       VALUES ($1, $2, $3, $4, 'USER')
       ON CONFLICT (username) DO UPDATE SET
         "passwordHash" = EXCLUDED."passwordHash",
         "displayName" = EXCLUDED."displayName"`,
      ["seed-user", "demouser", userHash, "Demo User"],
    );

    const { rows: admins } = await pool.query<{ id: string }>(
      `SELECT id FROM "User" WHERE username = 'admin' LIMIT 1`,
    );
    const { rows: users } = await pool.query<{ id: string }>(
      `SELECT id FROM "User" WHERE username = 'demouser' LIMIT 1`,
    );
    const adminId = admins[0]?.id;
    const userId = users[0]?.id;
    if (!adminId || !userId) throw new Error("Seed users missing");

    let channelId: string;
    const { rows: existingCh } = await pool.query<{ id: string }>(
      `SELECT id FROM "Channel" WHERE name = 'general' LIMIT 1`,
    );
    if (existingCh[0]) {
      channelId = existingCh[0].id;
    } else {
      const cid = `ch-${randomUUID()}`;
      await pool.query(
        `INSERT INTO "Channel" (id, name, description, "createdById")
         VALUES ($1, 'general', $2, $3)`,
        [cid, "General programming questions", adminId],
      );
      channelId = cid;
    }

    const { rows: existingPost } = await pool.query<{ id: string }>(
      `SELECT id FROM "Post" WHERE "channelId" = $1 AND title = $2 LIMIT 1`,
      [channelId, "How do I center a div?"],
    );
    if (!existingPost[0]) {
      const pid = `post-${randomUUID()}`;
      await pool.query(
        `INSERT INTO "Post" (id, "channelId", "authorId", title, body)
         VALUES ($1, $2, $3, $4, $5)`,
        [pid, channelId, userId, "How do I center a div?", "CSS tips welcome. Screenshots encouraged."],
      );
      await pool.query(
        `INSERT INTO "Reply" (id, "postId", "authorId", body)
         VALUES ($1, $2, $3, $4)`,
        [
          `reply-${randomUUID()}`,
          pid,
          adminId,
          "Try flexbox: display flex; justify-content center; align-items center on the parent.",
        ],
      );
    }

    console.log("Seed OK — admin / admin123 | demouser / user123");
  } finally {
    await pool.end();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
