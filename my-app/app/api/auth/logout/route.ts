import { getSession } from "@/lib/session";

export async function POST() {
  try {
    const session = await getSession();
    session.destroy();
  } catch (e) {
    console.error("[POST /api/auth/logout]", e);
  }
  return Response.json({ ok: true });
}
