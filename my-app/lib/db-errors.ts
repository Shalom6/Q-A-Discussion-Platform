/** Message returned to the client when PostgreSQL cannot be reached (configuration, connectivity, or schema). */
export const DB_UNAVAILABLE_MESSAGE =
  "Database unreachable. Start PostgreSQL, set DATABASE_URL in .env (see .env.example), then run: npm run db:migrate && npm run db:seed";

export function isDbConnectionError(e: unknown): boolean {
  const msg = e instanceof Error ? e.message : String(e);
  return (
    msg.includes("P1001") ||
    msg.includes("connect ECONNREFUSED") ||
    msg.includes("Can't reach database") ||
    msg.includes("ECONNREFUSED") ||
    msg.includes("ENOTFOUND") ||
    msg.includes("password authentication failed") ||
    msg.includes("does not exist") // e.g. database name missing
  );
}
