import { query } from "@/lib/db";
import { requireAdminOr403 } from "@/lib/auth-api";

type Ctx = { params: Promise<{ id: string }> };

type ChannelRow = {
  id: string;
  name: string;
  description: string | null;
  createdById: string;
  createdAt: Date;
  createdBy: { displayName: string };
  postCount: number;
};

export async function GET(_req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const { rows } = await query<ChannelRow>(
    `SELECT c.id, c.name, c.description, c."createdById", c."createdAt",
       json_build_object('displayName', u."displayName") AS "createdBy",
       (SELECT COUNT(*)::int FROM "Post" p WHERE p."channelId" = c.id) AS "postCount"
     FROM "Channel" c
     JOIN "User" u ON u.id = c."createdById"
     WHERE c.id = $1 LIMIT 1`,
    [id],
  );
  const r = rows[0];
  if (!r) return Response.json({ error: "Not found" }, { status: 404 });
  const channel = {
    id: r.id,
    name: r.name,
    description: r.description,
    createdById: r.createdById,
    createdAt: r.createdAt,
    createdBy: r.createdBy,
    _count: { posts: r.postCount },
  };
  return Response.json({ channel });
}

export async function DELETE(_req: Request, ctx: Ctx) {
  const admin = await requireAdminOr403();
  if (admin instanceof Response) return admin;
  const { id } = await ctx.params;
  try {
    const { rowCount } = await query(`DELETE FROM "Channel" WHERE id = $1`, [id]);
    if (!rowCount) return Response.json({ error: "Not found" }, { status: 404 });
    return Response.json({ ok: true });
  } catch {
    return Response.json({ error: "Not found" }, { status: 404 });
  }
}
