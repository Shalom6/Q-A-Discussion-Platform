import { randomUUID } from "node:crypto";
import { NextRequest } from "next/server";
import { z } from "zod";
import { query } from "@/lib/db";
import { requireUserOr401 } from "@/lib/auth-api";
import { LIMITS } from "@/lib/constants";
import { rateLimit, clientKey } from "@/lib/rate-limit";
import { clientIp } from "@/lib/http";
import { DB_UNAVAILABLE_MESSAGE } from "@/lib/db-errors";

type ChannelRow = {
  id: string;
  name: string;
  description: string | null;
  createdById: string;
  createdAt: Date;
  createdBy: { displayName: string };
  postCount: number;
};

export async function GET() {
  try {
    const { rows } = await query<ChannelRow>(`
      SELECT c.id, c.name, c.description, c."createdById", c."createdAt",
        json_build_object('displayName', u."displayName") AS "createdBy",
        (SELECT COUNT(*)::int FROM "Post" p WHERE p."channelId" = c.id) AS "postCount"
      FROM "Channel" c
      JOIN "User" u ON u.id = c."createdById"
      ORDER BY c.name ASC
    `);
    const channels = rows.map((r) => ({
      id: r.id,
      name: r.name,
      description: r.description,
      createdById: r.createdById,
      createdAt: r.createdAt,
      createdBy: r.createdBy,
      _count: { posts: r.postCount },
    }));
    return Response.json({ channels });
  } catch (e) {
    console.error("[GET /api/channels]", e);
    return Response.json({ error: DB_UNAVAILABLE_MESSAGE }, { status: 503 });
  }
}

const createSchema = z.object({
  name: z.string().min(1).max(LIMITS.channelName).trim(),
  description: z.string().max(LIMITS.channelDescription).optional().nullable(),
});

export async function POST(req: NextRequest) {
  const user = await requireUserOr401();
  if (user instanceof Response) return user;

  const rl = rateLimit(clientKey(clientIp(req), "post_channel"), 60, 60_000);
  if (!rl.ok) {
    return Response.json({ error: "Rate limited" }, { status: 429 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: parsed.error.flatten().fieldErrors }, { status: 400 });
  }

  const name = parsed.data.name;
  const id = randomUUID();
  try {
    const { rows } = await query<ChannelRow>(
      `WITH ins AS (
         INSERT INTO "Channel" (id, name, description, "createdById")
         VALUES ($1, $2, $3, $4)
         RETURNING id, name, description, "createdById", "createdAt"
       )
       SELECT ins.id, ins.name, ins.description, ins."createdById", ins."createdAt",
         json_build_object('displayName', u."displayName") AS "createdBy",
         0::int AS "postCount"
       FROM ins JOIN "User" u ON u.id = ins."createdById"`,
      [id, name, parsed.data.description ?? null, user.id],
    );
    const r = rows[0]!;
    const channel = {
      id: r.id,
      name: r.name,
      description: r.description,
      createdById: r.createdById,
      createdAt: r.createdAt,
      createdBy: r.createdBy,
      _count: { posts: 0 },
    };
    return Response.json({ channel });
  } catch (e) {
    console.error("[POST /api/channels]", e);
    const msg = e instanceof Error ? e.message : "";
    if (msg.includes("23505") || msg.includes("unique")) {
      return Response.json({ error: "Channel name already exists" }, { status: 409 });
    }
    return Response.json({ error: DB_UNAVAILABLE_MESSAGE }, { status: 503 });
  }
}
