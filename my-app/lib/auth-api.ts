import { AUTH_ADMIN_REQUIRED, AUTH_SIGN_IN_REQUIRED } from "./auth-messages";
import { DB_UNAVAILABLE_MESSAGE } from "./db-errors";
import { query } from "./db";
import { getSession } from "./session";
import type { Role } from "./types";

export class DbUnavailableError extends Error {
  constructor(message: string = DB_UNAVAILABLE_MESSAGE) {
    super(message);
    this.name = "DbUnavailableError";
  }
}

export async function requireUser() {
  let session;
  try {
    session = await getSession();
  } catch (e) {
    console.error("[requireUser] Session error — verify SESSION_SECRET in .env (minimum 32 characters).", e);
    throw new DbUnavailableError(
      "Session misconfigured. Set SESSION_SECRET in .env to a random string at least 32 characters long.",
    );
  }
  const userId = session.userId;
  if (!userId) return null;
  try {
    const { rows } = await query<{ id: string; displayName: string; role: Role }>(
      `SELECT id, "displayName", role FROM "User" WHERE id = $1 LIMIT 1`,
      [userId],
    );
    return rows[0] ?? null;
  } catch (e) {
    console.error("[requireUser] database error", e);
    throw new DbUnavailableError();
  }
}

export async function requireUserOr401() {
  try {
    const user = await requireUser();
    if (!user) {
      return Response.json({ error: AUTH_SIGN_IN_REQUIRED }, { status: 401 });
    }
    return user;
  } catch (e) {
    if (e instanceof DbUnavailableError) {
      return Response.json({ error: e.message }, { status: 503 });
    }
    throw e;
  }
}

export async function requireAdminOr403() {
  try {
    const user = await requireUser();
    if (!user) return Response.json({ error: AUTH_SIGN_IN_REQUIRED }, { status: 401 });
    if (user.role !== "ADMIN") {
      return Response.json({ error: AUTH_ADMIN_REQUIRED }, { status: 403 });
    }
    return user;
  } catch (e) {
    if (e instanceof DbUnavailableError) {
      return Response.json({ error: e.message }, { status: 503 });
    }
    throw e;
  }
}
