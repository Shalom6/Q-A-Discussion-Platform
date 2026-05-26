/**
 * Upload validation: permitted image types only, using filename extension, declared MIME, and magic-byte inspection.
 */

export function validateFilenameExtension(filename: string):
  | { ok: true; ext: "png" | "jpg" | "webp" }
  | { ok: false; error: string } {
  const base = filename.split(/[/\\]/).pop() ?? "";
  if (!base) return { ok: false, error: "Filename required" };
  const m = base.toLowerCase().match(/\.(png|jpg|jpeg|webp)$/);
  if (!m) {
    return { ok: false, error: "File name must end with .png, .jpg, .jpeg, or .webp" };
  }
  const raw = m[1];
  const ext: "png" | "jpg" | "webp" = raw === "png" ? "png" : raw === "webp" ? "webp" : "jpg";
  return { ok: true, ext };
}

export function extensionMatchesMime(ext: "png" | "jpg" | "webp", mime: string): boolean {
  const mm = mime.toLowerCase();
  if (ext === "png") return mm === "image/png";
  if (ext === "jpg") return mm === "image/jpeg" || mm === "image/jpg";
  if (ext === "webp") return mm === "image/webp";
  return false;
}

/** Detects image format from file header bytes (stronger than relying on client-supplied MIME alone). */
export function detectImageMimeFromBytes(buf: Buffer): "image/png" | "image/jpeg" | "image/webp" | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return "image/png";
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";
  if (buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP") return "image/webp";
  return null;
}

export function normalizeImageMime(m: string): "image/png" | "image/jpeg" | "image/webp" | null {
  const x = m.toLowerCase().trim();
  if (x === "image/jpg") return "image/jpeg";
  if (x === "image/png" || x === "image/jpeg" || x === "image/webp") return x;
  return null;
}

/** When the browser omits `file.type`, infer MIME from a validated extension (bytes are still verified separately). */
export function inferMimeFromExtension(ext: "png" | "jpg" | "webp"): "image/png" | "image/jpeg" | "image/webp" {
  if (ext === "png") return "image/png";
  if (ext === "jpg") return "image/jpeg";
  return "image/webp";
}
