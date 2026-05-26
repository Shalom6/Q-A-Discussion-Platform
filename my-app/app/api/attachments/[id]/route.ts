import path from "path";
import { readFile } from "fs/promises";
import { query } from "@/lib/db";

const UPLOAD_ROOT = path.join(process.cwd(), "uploads");

type Ctx = { params: Promise<{ id: string }> };

/** Serves attachment bytes without requiring login (consistent with public post/reply content); uploads use authenticated routes. */
export async function GET(_req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const { rows } = await query<{ id: string; storageKey: string; mimeType: string }>(
    `SELECT id, "storageKey", "mimeType" FROM "Attachment" WHERE id = $1 LIMIT 1`,
    [id],
  );
  const att = rows[0];
  if (!att) return Response.json({ error: "Not found" }, { status: 404 });

  const safeName = path.basename(att.storageKey);
  const diskPath = path.join(UPLOAD_ROOT, safeName);
  const resolved = path.resolve(diskPath);
  if (!resolved.startsWith(path.resolve(UPLOAD_ROOT))) {
    return Response.json({ error: "Not found" }, { status: 404 });
  }

  let buf: Buffer;
  try {
    buf = await readFile(resolved);
  } catch {
    return Response.json({ error: "Not found" }, { status: 404 });
  }

  return new Response(new Uint8Array(buf), {
    headers: {
      "Content-Type": att.mimeType,
      "Cache-Control": "private, max-age=3600",
    },
  });
}
