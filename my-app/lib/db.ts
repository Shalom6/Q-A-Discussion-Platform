import { Pool, type QueryResultRow } from "pg";

const globalForPool = globalThis as unknown as { pgPool: Pool | undefined };

export function getPool(): Pool {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL is not set");
  }
  if (!globalForPool.pgPool) {
    globalForPool.pgPool = new Pool({ connectionString: url, max: 15 });
  }
  return globalForPool.pgPool;
}

export async function query<T extends QueryResultRow = QueryResultRow>(text: string, params?: unknown[]) {
  return getPool().query<T>(text, params);
}
