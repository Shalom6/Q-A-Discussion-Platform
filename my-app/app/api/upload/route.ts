import { randomUUID } from "node:crypto";
import { NextRequest } from "next/server";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { query } from "@/lib/db";
import { requireUserOr401 } from "@/lib/auth-api";
import { ATTACHMENT_TARGET_POST, ATTACHMENT_TARGET_REPLY, LIMITS } from "@/lib/constants";
import { rateLimit, clientKey } from "@/lib/rate-limit";
import { clientIp } from "@/lib/http";
import {
  detectImageMimeFromBytes,
  extensionMatchesMime,
  inferMimeFromExtension,
  normalizeImageMime,
  validateFilenameExtension,
} from "@/lib/validate-upload-image";

const UPLOAD_ROOT = path.join(process.cwd(), "uploads");

function extForMime(mime: string) {
  if (mime === "image/png") return ".png";
  if (mime === "image/jpeg" || mime === "image/jpg") return ".jpg";
  if (mime === "image/webp") return ".webp";
  return "";
}

export async function POST(req: NextRequest) {
  const user = await requireUserOr401();
  if (user instanceof Response) return user;

  const rl = rateLimit(clientKey(clientIp(req), "upload"), 40, 60_000);
  if (!rl.ok) return Response.json({ error: "Rate limited" }, { status: 429 });

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return Response.json({ error: "Invalid form data" }, { status: 400 });
  }

  const targetType = String(form.get("targetType") ?? "");
  const targetId = String(form.get("targetId") ?? "");
  const file = form.get("file");

  if (targetType !== ATTACHMENT_TARGET_POST && targetType !== ATTACHMENT_TARGET_REPLY) {
    return Response.json({ error: "Invalid targetType" }, { status: 400 });
  }
  if (!targetId) return Response.json({ error: "targetId required" }, { status: 400 });
  if (!(file instanceof File)) {
    return Response.json({ error: "file required" }, { status: 400 });
  }

  const fnExt = validateFilenameExtension(file.name || "");
  if (!fnExt.ok) {
    return Response.json({ error: fnExt.error }, { status: 400 });
  }

  const mimeRaw = (file.type || "").toLowerCase();
  let mimeNorm = normalizeImageMime(mimeRaw);
  if (!mimeNorm) {
    mimeNorm = inferMimeFromExtension(fnExt.ext);
  }
  if (!extensionMatchesMime(fnExt.ext, mimeNorm)) {
    return Response.json({ error: "File name extension does not match declared image type" }, { status: 400 });
  }

  const buf = Buffer.from(await file.arrayBuffer());
  if (buf.length > LIMITS.uploadMaxBytes) {
    return Response.json({ error: "File too large (max 5 MB)" }, { status: 400 });
  }

  const fromBytes = detectImageMimeFromBytes(buf);
  if (!fromBytes) {
    return Response.json({ error: "File is not a valid PNG, JPEG, or WebP image" }, { status: 400 });
  }
  if (fromBytes !== mimeNorm) {
    return Response.json({ error: "File contents do not match declared image type" }, { status: 400 });
  }

  const ext = extForMime(mimeNorm);
  if (!ext) return Response.json({ error: "Unsupported image type" }, { status: 400 });

  if (targetType === ATTACHMENT_TARGET_POST) {
    const { rows } = await query<{ authorId: string }>(
      `SELECT "authorId" FROM "Post" WHERE id = $1 LIMIT 1`,
      [targetId],
    );
    const post = rows[0];
    if (!post) return Response.json({ error: "Post not found" }, { status: 404 });
    if (post.authorId !== user.id) {
      return Response.json({ error: "You can only attach images to your own posts" }, { status: 403 });
    }
  } else {
    const { rows } = await query<{ authorId: string }>(
      `SELECT "authorId" FROM "Reply" WHERE id = $1 LIMIT 1`,
      [targetId],
    );
    const reply = rows[0];
    if (!reply) return Response.json({ error: "Reply not found" }, { status: 404 });
    if (reply.authorId !== user.id) {
      return Response.json({ error: "You can only attach images to your own replies" }, { status: 403 });
    }
  }

  await mkdir(UPLOAD_ROOT, { recursive: true });
  const storageKey = `${randomUUID()}${ext}`;
  const diskPath = path.join(UPLOAD_ROOT, storageKey);
  await writeFile(diskPath, buf);

  const aid = randomUUID();
  const { rows } = await query(
    `INSERT INTO "Attachment" (id, "targetType", "targetId", "mimeType", "sizeBytes", "storageKey")
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id, "targetType", "targetId", "mimeType", "sizeBytes", "storageKey", "createdAt"`,
    [aid, targetType, targetId, mimeNorm, buf.length, storageKey],
  );

  return Response.json({ attachment: rows[0] });
}
