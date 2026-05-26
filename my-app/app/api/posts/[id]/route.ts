import { query } from "@/lib/db";
import { requireAdminOr403, requireUser } from "@/lib/auth-api";
import { voteTotalsForPosts, userVoteMap } from "@/lib/vote-score";
import { ATTACHMENT_TARGET_POST, VOTE_TARGET_POST } from "@/lib/constants";

type Ctx = { params: Promise<{ id: string }> };

type PostDetailRow = {
  id: string;
  channelId: string;
  authorId: string;
  title: string;
  body: string;
  createdAt: Date;
  channel: { id: string; name: string };
  author: { id: string; displayName: string };
};

export async function GET(_req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const { rows } = await query<PostDetailRow>(
    `SELECT p.id, p."channelId", p."authorId", p.title, p.body, p."createdAt",
       json_build_object('id', ch.id, 'name', ch.name) AS channel,
       json_build_object('id', u.id, 'displayName', u."displayName") AS author
     FROM "Post" p
     JOIN "Channel" ch ON ch.id = p."channelId"
     JOIN "User" u ON u.id = p."authorId"
     WHERE p.id = $1 LIMIT 1`,
    [id],
  );
  const post = rows[0];
  if (!post) return Response.json({ error: "Not found" }, { status: 404 });

  const [attachmentsRes, totals] = await Promise.all([
    query(
      `SELECT id, "targetType", "targetId", "mimeType", "sizeBytes", "storageKey", "createdAt"
       FROM "Attachment"
       WHERE "targetType" = $1 AND "targetId" = $2
       ORDER BY "createdAt" ASC`,
      [ATTACHMENT_TARGET_POST, id],
    ),
    voteTotalsForPosts([id]),
  ]);

  const me = await requireUser();
  let myVote: number | null = null;
  if (me) {
    const m = await userVoteMap(me.id, [{ type: VOTE_TARGET_POST, id }]);
    myVote = m.get(`${VOTE_TARGET_POST}:${id}`) ?? null;
  }

  return Response.json({
    post: {
      ...post,
      attachments: attachmentsRes.rows,
      votes: totals.get(id) ?? { up: 0, down: 0, net: 0 },
      myVote,
    },
  });
}

export async function DELETE(_req: Request, ctx: Ctx) {
  const admin = await requireAdminOr403();
  if (admin instanceof Response) return admin;
  const { id } = await ctx.params;
  try {
    const { rowCount } = await query(`DELETE FROM "Post" WHERE id = $1`, [id]);
    if (!rowCount) return Response.json({ error: "Not found" }, { status: 404 });
    return Response.json({ ok: true });
  } catch {
    return Response.json({ error: "Not found" }, { status: 404 });
  }
}
