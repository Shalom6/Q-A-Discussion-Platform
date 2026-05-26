import { NextRequest } from "next/server";
import { z } from "zod";
import { query } from "@/lib/db";
import { verifyPassword } from "@/lib/password";
import { getSession } from "@/lib/session";
import { LIMITS } from "@/lib/constants";
import { rateLimit, clientKey } from "@/lib/rate-limit";
import { clientIp } from "@/lib/http";
import { DB_UNAVAILABLE_MESSAGE, isDbConnectionError } from "@/lib/db-errors";

const schema = z.object({
  username: z.string().min(1).max(32),
  password: z.string().min(1).max(LIMITS.passwordMax),
});

export async function POST(req: NextRequest) {
  const rl = rateLimit(clientKey(clientIp(req), "login"), 30, 60_000);
  if (!rl.ok) {
    return Response.json(
      { error: "Too many login attempts. Try again later." },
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
    return Response.json({ error: "Invalid credentials" }, { status: 400 });
  }

  try {
    const username = parsed.data.username.toLowerCase();
    const { rows } = await query<{
      id: string;
      username: string;
      displayName: string;
      role: string;
      passwordHash: string;
    }>(`SELECT id, username, "displayName", role, "passwordHash" FROM "User" WHERE username = $1 LIMIT 1`, [
      username,
    ]);
    const user = rows[0];
    if (!user) {
      return Response.json({ error: "Invalid username or password" }, { status: 401 });
    }

    const ok = await verifyPassword(parsed.data.password, user.passwordHash);
    if (!ok) {
      return Response.json({ error: "Invalid username or password" }, { status: 401 });
    }

    const session = await getSession();
    session.userId = user.id;
    await session.save();

    return Response.json({
      user: {
        id: user.id,
        username: user.username,
        displayName: user.displayName,
        role: user.role,
      },
    });
  } catch (e) {
    console.error("[POST /api/auth/login]", e);
    if (isDbConnectionError(e)) {
      return Response.json({ error: DB_UNAVAILABLE_MESSAGE }, { status: 503 });
    }
    return Response.json({ error: DB_UNAVAILABLE_MESSAGE }, { status: 503 });
  }
}
