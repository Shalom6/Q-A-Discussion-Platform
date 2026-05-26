import { query } from "@/lib/db";
import { DB_UNAVAILABLE_MESSAGE } from "@/lib/db-errors";
import { getSession } from "@/lib/session";

export async function GET() {
  try {
    const session = await getSession();
    if (!session.userId) {
      return Response.json({ user: null });
    }
    const { rows } = await query<{ id: string; username: string; displayName: string; role: string }>(
      `SELECT id, username, "displayName", role FROM "User" WHERE id = $1 LIMIT 1`,
      [session.userId],
    );
    return Response.json({ user: rows[0] ?? null });
  } catch (e) {
    console.error("[GET /api/auth/me]", e);
    return Response.json({ user: null, error: DB_UNAVAILABLE_MESSAGE }, { status: 503 });
  }
}
