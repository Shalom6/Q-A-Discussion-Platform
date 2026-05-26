import { query } from "@/lib/db";
import { requireAdminOr403 } from "@/lib/auth-api";

type UserRow = {
  id: string;
  username: string;
  displayName: string;
  role: string;
  createdAt: Date;
  postCount: number;
  replyCount: number;
};

export async function GET() {
  const admin = await requireAdminOr403();
  if (admin instanceof Response) return admin;

  const { rows } = await query<UserRow>(`
    SELECT u.id, u.username, u."displayName", u.role, u."createdAt",
      (SELECT COUNT(*)::int FROM "Post" p WHERE p."authorId" = u.id) AS "postCount",
      (SELECT COUNT(*)::int FROM "Reply" r WHERE r."authorId" = u.id) AS "replyCount"
    FROM "User" u
    ORDER BY u."createdAt" DESC
  `);

  const users = rows.map((u) => ({
    id: u.id,
    username: u.username,
    displayName: u.displayName,
    role: u.role,
    createdAt: u.createdAt,
    _count: { posts: u.postCount, replies: u.replyCount },
  }));

  return Response.json({ users });
}
