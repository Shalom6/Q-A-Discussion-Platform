import "dotenv/config";
import { readdirSync, readFileSync } from "fs";
import { join } from "path";
import pg from "pg";
import { waitForPostgres } from "../lib/wait-for-pg";

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error("DATABASE_URL is not set");
    process.exit(1);
  }
  await waitForPostgres(url, { label: "db:migrate" });
  const pool = new pg.Pool({ connectionString: url });
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS _schema_migrations (
        id SERIAL PRIMARY KEY,
        name TEXT UNIQUE NOT NULL,
        applied_at TIMESTAMPTZ DEFAULT NOW()
      );
    `);

    const files = readdirSync(join(process.cwd(), "db/migrations"))
      .filter((f) => f.endsWith(".sql"))
      .sort();

    for (const file of files) {
      const name = file.replace(/\.sql$/, "");
      const { rows } = await pool.query<{ n: string }>(
        `SELECT 1 AS n FROM _schema_migrations WHERE name = $1 LIMIT 1`,
        [name],
      );
      if (rows.length > 0) {
        console.log(`Skip ${name} (already applied).`);
        continue;
      }
      const sql = readFileSync(join(process.cwd(), "db/migrations", file), "utf8");
      await pool.query(sql);
      await pool.query(`INSERT INTO _schema_migrations (name) VALUES ($1)`, [name]);
      console.log(`Applied migration ${name}.`);
    }
  } finally {
    await pool.end();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
