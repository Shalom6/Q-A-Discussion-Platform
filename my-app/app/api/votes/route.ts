import { randomUUID } from "node:crypto";
import { NextRequest } from "next/server";
import { z } from "zod";
import { query } from "@/lib/db";
import { requireUserOr401 } from "@/lib/auth-api";
import { VOTE_TARGET_POST, VOTE_TARGET_REPLY } from "@/lib/constants";
import { rateLimit, clientKey } from "@/lib/rate-limit";
import { clientIp } from "@/lib/http";

const schema = z.object({
  targetType: z.enum([VOTE_TARGET_POST, VOTE_TARGET_REPLY]),
  targetId: z.string().min(1),
  value: z.union([z.literal(1), z.literal(-1), z.literal(0)]),
});

/** Rejects votes where the authenticated user is the author of the post or reply (policy: no self-voting). */
async function assertNotSelfVote(userId: string, targetType: string, targetId: string) {
  if (targetType === VOTE_TARGET_POST) {
    const { rows } = await query<{ authorId: string }>(
      `SELECT "authorId" FROM "Post" WHERE id = $1 LIMIT 1`,
      [targetId],
    );
    const p = rows[0];
    if (!p) return "not_found" as const;
    if (p.authorId === userId) return "self" as const;
  } else {
    const { rows } = await query<{ authorId: string }>(
      `SELECT "authorId" FROM "Reply" WHERE id = $1 LIMIT 1`,
      [targetId],
    );
    const r = rows[0];
    if (!r) return "not_found" as const;
    if (r.authorId === userId) return "self" as const;
  }
  return "ok" as const;
}

export async function POST(req: NextRequest) {
  const user = await requireUserOr401();
  if (user instanceof Response) return user;

  const rl = rateLimit(clientKey(clientIp(req), "vote"), 300, 60_000);
  if (!rl.ok) return Response.json({ error: "Rate limited" }, { status: 429 });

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

  const { targetType, targetId, value } = parsed.data;

  const self = await assertNotSelfVote(user.id, targetType, targetId);
  if (self === "not_found") return Response.json({ error: "Target not found" }, { status: 404 });
  if (self === "self") {
    return Response.json({ error: "You cannot vote on your own content" }, { status: 403 });
  }

  if (value === 0) {
    await query(
      `DELETE FROM "Vote" WHERE "userId" = $1 AND "targetType" = $2 AND "targetId" = $3`,
      [user.id, targetType, targetId],
    );
    return Response.json({ ok: true, value: null });
  }

  const vid = randomUUID();
  await query(
    `INSERT INTO "Vote" (id, "userId", "targetType", "targetId", value)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT ("userId", "targetType", "targetId")
     DO UPDATE SET value = EXCLUDED.value`,
    [vid, user.id, targetType, targetId, value],
  );

  return Response.json({ ok: true, value });
}
