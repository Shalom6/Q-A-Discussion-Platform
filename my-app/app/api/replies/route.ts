import { randomUUID } from "node:crypto";
import { NextRequest } from "next/server";
import { z } from "zod";
import { query } from "@/lib/db";
import { requireUserOr401 } from "@/lib/auth-api";
import { LIMITS } from "@/lib/constants";
import { rateLimit, clientKey } from "@/lib/rate-limit";
import { clientIp } from "@/lib/http";
import { voteTotalsForReplies, userVoteMap } from "@/lib/vote-score";
import { ATTACHMENT_TARGET_REPLY, VOTE_TARGET_REPLY } from "@/lib/constants";
import { requireUser } from "@/lib/auth-api";

const listSchema = z.object({
  postId: z.string().min(1),
});

type ReplyRow = {
  id: string;
  postId: string;
  parentReplyId: string | null;
  authorId: string;
  body: string;
  createdAt: Date;
  author: { id: string; displayName: string };
};

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const parsed = listSchema.safeParse({ postId: sp.get("postId") });
  if (!parsed.success) {
    return Response.json({ error: "postId required" }, { status: 400 });
  }
  const { postId } = parsed.data;

  const { rows: postRows } = await query<{ id: string }>(
    `SELECT id FROM "Post" WHERE id = $1 LIMIT 1`,
    [postId],
  );
  if (!postRows[0]) return Response.json({ error: "Post not found" }, { status: 404 });

  const { rows: replies } = await query<ReplyRow>(
    `SELECT r.id, r."postId", r."parentReplyId", r."authorId", r.body, r."createdAt",
       json_build_object('id', u.id, 'displayName', u."displayName") AS author
     FROM "Reply" r
     JOIN "User" u ON u.id = r."authorId"
     WHERE r."postId" = $1
     ORDER BY r."createdAt" ASC`,
    [postId],
  );

  const ids = replies.map((r) => r.id);
  const [totals, attachmentsRes] = await Promise.all([
    voteTotalsForReplies(ids),
    ids.length
      ? query(
          `SELECT id, "targetType", "targetId", "mimeType", "sizeBytes", "storageKey", "createdAt"
           FROM "Attachment"
           WHERE "targetType" = $1 AND "targetId" = ANY($2::text[])
           ORDER BY "createdAt" ASC`,
          [ATTACHMENT_TARGET_REPLY, ids],
        )
      : Promise.resolve({ rows: [] as Record<string, unknown>[] }),
  ]);

  const attachments = attachmentsRes.rows as {
    id: string;
    targetType: string;
    targetId: string;
    mimeType: string;
    sizeBytes: number;
    storageKey: string;
    createdAt: Date;
  }[];

  const attByReply = new Map<string, typeof attachments>();
  for (const a of attachments) {
    const list = attByReply.get(a.targetId) ?? [];
    list.push(a);
    attByReply.set(a.targetId, list);
  }

  const me = await requireUser();
  const voteTargets = ids.map((rid) => ({ type: VOTE_TARGET_REPLY, id: rid }));
  const myVotes = me ? await userVoteMap(me.id, voteTargets) : new Map<string, number>();

  const withMeta = replies.map((r) => ({
    ...r,
    votes: totals.get(r.id) ?? { up: 0, down: 0, net: 0 },
    attachments: attByReply.get(r.id) ?? [],
    myVote: me ? (myVotes.get(`${VOTE_TARGET_REPLY}:${r.id}`) ?? null) : null,
  }));

  return Response.json({ replies: withMeta });
}

const createSchema = z.object({
  postId: z.string().min(1),
  parentReplyId: z.string().nullable().optional(),
  body: z.string().min(1).max(LIMITS.replyBody).trim(),
});

export async function POST(req: NextRequest) {
  const user = await requireUserOr401();
  if (user instanceof Response) return user;

  const rl = rateLimit(clientKey(clientIp(req), "create_reply"), 200, 60_000);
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

  const postId = parsed.data.postId;
  const rawParent = parsed.data.parentReplyId;
  const parentReplyId =
    rawParent != null && String(rawParent).trim() !== "" ? String(rawParent).trim() : null;

  const { rows: postRows } = await query<{ id: string }>(
    `SELECT id FROM "Post" WHERE id = $1 LIMIT 1`,
    [postId],
  );
  if (!postRows[0]) return Response.json({ error: "Post not found" }, { status: 404 });

  if (parentReplyId) {
    const { rows: parentRows } = await query<{ postId: string }>(
      `SELECT "postId" FROM "Reply" WHERE id = $1 LIMIT 1`,
      [parentReplyId],
    );
    const parent = parentRows[0];
    if (!parent || parent.postId !== postId) {
      return Response.json({ error: "Invalid parent reply" }, { status: 400 });
    }
  }

  const id = randomUUID();
  const { rows } = await query<ReplyRow>(
    `WITH ins AS (
       INSERT INTO "Reply" (id, "postId", "parentReplyId", "authorId", body)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, "postId", "parentReplyId", "authorId", body, "createdAt"
     )
     SELECT ins.id, ins."postId", ins."parentReplyId", ins."authorId", ins.body, ins."createdAt",
       json_build_object('id', u.id, 'displayName', u."displayName") AS author
     FROM ins JOIN "User" u ON u.id = ins."authorId"`,
    [id, postId, parentReplyId, user.id, parsed.data.body],
  );
  const reply = rows[0]!;
  return Response.json({ reply: { ...reply, votes: { up: 0, down: 0, net: 0 }, attachments: [] } });
}
