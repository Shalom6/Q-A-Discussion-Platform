import { randomUUID } from "node:crypto";
import { NextRequest } from "next/server";
import { z } from "zod";
import { query } from "@/lib/db";
import { requireUserOr401 } from "@/lib/auth-api";
import { LIMITS } from "@/lib/constants";
import { rateLimit, clientKey } from "@/lib/rate-limit";
import { clientIp } from "@/lib/http";
import { voteTotalsForPosts } from "@/lib/vote-score";

const listSchema = z.object({
  channelId: z.string().min(1),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
});

type PostListRow = {
  id: string;
  channelId: string;
  authorId: string;
  title: string;
  body: string;
  createdAt: Date;
  author: { id: string; displayName: string };
};

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const parsed = listSchema.safeParse({
    channelId: sp.get("channelId"),
    page: sp.get("page") ?? undefined,
    pageSize: sp.get("pageSize") ?? undefined,
  });
  if (!parsed.success) {
    return Response.json({ error: parsed.error.flatten().fieldErrors }, { status: 400 });
  }
  const { channelId, page, pageSize } = parsed.data;
  const skip = (page - 1) * pageSize;

  const [{ rows: countRows }, { rows: posts }] = await Promise.all([
    query<{ n: number }>(`SELECT COUNT(*)::int AS n FROM "Post" WHERE "channelId" = $1`, [channelId]),
    query<PostListRow>(
      `SELECT p.id, p."channelId", p."authorId", p.title, p.body, p."createdAt",
         json_build_object('id', u.id, 'displayName', u."displayName") AS author
       FROM "Post" p
       JOIN "User" u ON u.id = p."authorId"
       WHERE p."channelId" = $1
       ORDER BY p."createdAt" DESC
       LIMIT $2 OFFSET $3`,
      [channelId, pageSize, skip],
    ),
  ]);

  const total = countRows[0]?.n ?? 0;
  const ids = posts.map((p) => p.id);
  const totals = await voteTotalsForPosts(ids);
  const withVotes = posts.map((p) => ({
    ...p,
    votes: totals.get(p.id) ?? { up: 0, down: 0, net: 0 },
  }));

  return Response.json({
    posts: withVotes,
    page,
    pageSize,
    total,
    hasMore: skip + posts.length < total,
  });
}

const createSchema = z.object({
  channelId: z.string().min(1),
  title: z.string().min(1).max(LIMITS.postTitle).trim(),
  body: z.string().min(1).max(LIMITS.postBody).trim(),
});

export async function POST(req: NextRequest) {
  const user = await requireUserOr401();
  if (user instanceof Response) return user;

  const rl = rateLimit(clientKey(clientIp(req), "create_post"), 120, 60_000);
  if (!rl.ok) return Response.json({ error: "Rate limited" }, { status: 429 });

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

  const { rows: ch } = await query<{ id: string }>(
    `SELECT id FROM "Channel" WHERE id = $1 LIMIT 1`,
    [parsed.data.channelId],
  );
  if (!ch[0]) return Response.json({ error: "Channel not found" }, { status: 404 });

  const id = randomUUID();
  const { rows } = await query<PostListRow>(
    `WITH ins AS (
       INSERT INTO "Post" (id, "channelId", "authorId", title, body)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, "channelId", "authorId", title, body, "createdAt"
     )
     SELECT ins.id, ins."channelId", ins."authorId", ins.title, ins.body, ins."createdAt",
       json_build_object('id', u.id, 'displayName', u."displayName") AS author
     FROM ins JOIN "User" u ON u.id = ins."authorId"`,
    [id, parsed.data.channelId, user.id, parsed.data.title, parsed.data.body],
  );
  const post = rows[0]!;
  return Response.json({ post });
}
