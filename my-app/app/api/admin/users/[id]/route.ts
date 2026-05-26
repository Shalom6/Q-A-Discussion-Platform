import { query } from "@/lib/db";
import { requireAdminOr403 } from "@/lib/auth-api";

type Ctx = { params: Promise<{ id: string }> };

export async function DELETE(_req: Request, ctx: Ctx) {
  const admin = await requireAdminOr403();
  if (admin instanceof Response) return admin;
  const { id } = await ctx.params;

  if (id === admin.id) {
    return Response.json({ error: "You cannot delete your own admin account" }, { status: 400 });
  }

  try {
    const { rowCount } = await query(`DELETE FROM "User" WHERE id = $1`, [id]);
    if (!rowCount) return Response.json({ error: "Not found" }, { status: 404 });
    return Response.json({ ok: true });
  } catch {
    return Response.json({ error: "Not found" }, { status: 404 });
  }
}
