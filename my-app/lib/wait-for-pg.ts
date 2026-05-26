import pg from "pg";

/** Retries the database connection until PostgreSQL accepts connections (handles startup ordering, e.g. Docker). */
export async function waitForPostgres(
  connectionString: string,
  opts?: { label?: string; maxAttempts?: number; delayMs?: number },
) {
  const label = opts?.label ?? "postgres";
  const max = opts?.maxAttempts ?? 60;
  const delay = opts?.delayMs ?? 1000;
  const pool = new pg.Pool({ connectionString });
  try {
    for (let i = 0; i < max; i++) {
      try {
        await pool.query("SELECT 1");
        return;
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        if (i === max - 1) throw e;
        console.warn(`[${label}] not ready (${msg}). Retry ${i + 2}/${max} in ${delay}ms...`);
        await new Promise((r) => setTimeout(r, delay));
      }
    }
  } finally {
    await pool.end();
  }
}
