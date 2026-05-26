import type { NextRequest } from "next/server";

export function clientIp(req: NextRequest | Request) {
  const h = req.headers.get("x-forwarded-for");
  if (h) return h.split(",")[0]?.trim() ?? "unknown";
  return "local";
}
