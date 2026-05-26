import { randomUUID } from "node:crypto";
import { NextRequest } from "next/server";
import { z } from "zod";
import { query } from "@/lib/db";
import { hashPassword } from "@/lib/password";
import { getSession } from "@/lib/session";
import { LIMITS } from "@/lib/constants";
import { rateLimit, clientKey } from "@/lib/rate-limit";
import { clientIp } from "@/lib/http";
import { DB_UNAVAILABLE_MESSAGE, isDbConnectionError } from "@/lib/db-errors";

const schema = z.object({
  username: z
    .string()
    .min(2)
    .max(32)
    .regex(/^[a-zA-Z0-9_]+$/, "Username: letters, numbers, underscore only"),
  displayName: z.string().min(1).max(LIMITS.displayName),
  password: z.string().min(LIMITS.passwordMin).max(LIMITS.passwordMax),
});

export async function POST(req: NextRequest) {
  const rl = rateLimit(clientKey(clientIp(req), "signup"), 10, 60_000);
  if (!rl.ok) {
    return Response.json(
      { error: "Too many sign-up attempts. Try again later." },
      { status: 429, headers: { "Retry-After": String(Math.ceil(rl.retryAfterMs / 1000)) } },
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: parsed.error.flatten().fieldErrors }, { status: 400 });
  }

  try {
    const { username, displayName, password } = parsed.data;
    const uname = username.toLowerCase();
    const { rows: existing } = await query<{ id: string }>(
      `SELECT id FROM "User" WHERE username = $1 LIMIT 1`,
      [uname],
    );
    if (existing[0]) {
      return Response.json({ error: "Username already taken" }, { status: 409 });
    }

    const id = randomUUID();
    const passwordHash = await hashPassword(password);
    const { rows } = await query<{ id: string; username: string; displayName: string; role: string }>(
      `INSERT INTO "User" (id, username, "passwordHash", "displayName", role)
       VALUES ($1, $2, $3, $4, 'USER')
       RETURNING id, username, "displayName", role`,
      [id, uname, passwordHash, displayName],
    );
    const user = rows[0]!;

    const session = await getSession();
    session.userId = user.id;
    await session.save();

    return Response.json({ user });
  } catch (e) {
    console.error("[POST /api/auth/signup]", e);
    if (isDbConnectionError(e)) {
      return Response.json({ error: DB_UNAVAILABLE_MESSAGE }, { status: 503 });
    }
    const msg = e instanceof Error ? e.message : "";
    if (msg.includes("23505") || msg.includes("unique")) {
      return Response.json({ error: "Username already taken" }, { status: 409 });
    }
    return Response.json({ error: DB_UNAVAILABLE_MESSAGE }, { status: 503 });
  }
}
