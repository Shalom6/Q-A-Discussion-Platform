import { NextRequest } from "next/server";
import { z } from "zod";
import { query } from "@/lib/db";
import { VOTE_TARGET_POST } from "@/lib/constants";
import { escapeForIlikePattern } from "@/lib/escape-ilike";

const querySchema = z.object({
  type: z.enum([
    "substring",
    "by_author",
    "most_posts",
    "least_posts",
    "ranked_posts",
  ]),
  q: z.string().optional(),
  userId: z.string().optional(),
  order: z.enum(["high", "low"]).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
});

type PostSearchRow = {
  id: string;
  channelId: string;
  authorId: string;
  title: string;
  body: string;
  createdAt: Date;
  channel: { id: string; name: string };
  author: { id: string; displayName: string; username: string };
};

type ReplySearchRow = {
  id: string;
  postId: string;
  parentReplyId: string | null;
  authorId: string;
  body: string;
  createdAt: Date;
  author: { id: string; displayName: string; username: string };
  post: {
    id: string;
    title: string;
    channelId: string;
    channel: { id: string; name: string };
  };
};

/**
 * GET /api/search — paginated search and analytics (`type` selects behavior).
 * Supports substring search, filtering by author, post-count leaderboards, and posts ranked by net vote (ties: `createdAt` descending).
 */
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const parsed = querySchema.safeParse({
    type: sp.get("type"),
    q: sp.get("q") ?? undefined,
    userId: sp.get("userId") ?? undefined,
    order: sp.get("order") ?? undefined,
    page: sp.get("page") ?? undefined,
    pageSize: sp.get("pageSize") ?? undefined,
  });
  if (!parsed.success) {
    return Response.json({ error: parsed.error.flatten().fieldErrors }, { status: 400 });
  }

  const { type, page, pageSize } = parsed.data;
  const skip = (page - 1) * pageSize;

  if (type === "substring") {
    const q = (parsed.data.q ?? "").trim();
    if (q.length < 2) {
      return Response.json({ error: "Query q must be at least 2 characters" }, { status: 400 });
    }

    const esc = escapeForIlikePattern(q);
    const postWhere = `p.title ILIKE '%' || $1 || '%' ESCAPE '#' OR p.body ILIKE '%' || $1 || '%' ESCAPE '#'`;
    const replyWhere = `r.body ILIKE '%' || $1 || '%' ESCAPE '#'`;

    const [postTotalRes, postsRes, replyTotalRes, repliesRes] = await Promise.all([
      query<{ n: number }>(
        `SELECT COUNT(*)::int AS n FROM "Post" p
         WHERE ${postWhere}`,
        [esc],
      ),
      query<PostSearchRow>(
        `SELECT p.id, p."channelId", p."authorId", p.title, p.body, p."createdAt",
           json_build_object('id', ch.id, 'name', ch.name) AS channel,
           json_build_object('id', u.id, 'displayName', u."displayName", 'username', u.username) AS author
         FROM "Post" p
         JOIN "Channel" ch ON ch.id = p."channelId"
         JOIN "User" u ON u.id = p."authorId"
         WHERE ${postWhere}
         ORDER BY p."createdAt" DESC
         LIMIT $2 OFFSET $3`,
        [esc, pageSize, skip],
      ),
      query<{ n: number }>(
        `SELECT COUNT(*)::int AS n FROM "Reply" r
         WHERE ${replyWhere}`,
        [esc],
      ),
      query<ReplySearchRow>(
        `SELECT r.id, r."postId", r."parentReplyId", r."authorId", r.body, r."createdAt",
           json_build_object('id', u.id, 'displayName', u."displayName", 'username', u.username) AS author,
           json_build_object(
             'id', pr.id, 'title', pr.title, 'channelId', pr."channelId",
             'channel', json_build_object('id', ch.id, 'name', ch.name)
           ) AS post
         FROM "Reply" r
         JOIN "User" u ON u.id = r."authorId"
         JOIN "Post" pr ON pr.id = r."postId"
         JOIN "Channel" ch ON ch.id = pr."channelId"
         WHERE ${replyWhere}
         ORDER BY r."createdAt" DESC
         LIMIT $2 OFFSET $3`,
        [esc, pageSize, skip],
      ),
    ]);

    const postTotal = postTotalRes.rows[0]?.n ?? 0;
    const posts = postsRes.rows;
    const replyTotal = replyTotalRes.rows[0]?.n ?? 0;
    const replies = repliesRes.rows;

    return Response.json({
      type,
      ranking: "Newest matches first (Post.createdAt / Reply.createdAt DESC)",
      searchedFields: ["Post.title", "Post.body", "Reply.body"],
      posts: { items: posts, total: postTotal, page, pageSize, hasMore: skip + posts.length < postTotal },
      replies: {
        items: replies,
        total: replyTotal,
        page,
        pageSize,
        hasMore: skip + replies.length < replyTotal,
      },
    });
  }

  if (type === "by_author") {
    const userId = parsed.data.userId?.trim();
    if (!userId) {
      return Response.json({ error: "userId is required for by_author" }, { status: 400 });
    }
    const { rows: urows } = await query<{ id: string; username: string; displayName: string }>(
      `SELECT id, username, "displayName" FROM "User" WHERE id = $1 LIMIT 1`,
      [userId],
    );
    const u = urows[0];
    if (!u) return Response.json({ error: "User not found" }, { status: 404 });

    const [postTotalRes, postsRes, replyTotalRes, repliesRes] = await Promise.all([
      query<{ n: number }>(`SELECT COUNT(*)::int AS n FROM "Post" WHERE "authorId" = $1`, [userId]),
      query<PostSearchRow>(
        `SELECT p.id, p."channelId", p."authorId", p.title, p.body, p."createdAt",
           json_build_object('id', ch.id, 'name', ch.name) AS channel,
           json_build_object('id', au.id, 'displayName', au."displayName", 'username', au.username) AS author
         FROM "Post" p
         JOIN "Channel" ch ON ch.id = p."channelId"
         JOIN "User" au ON au.id = p."authorId"
         WHERE p."authorId" = $1
         ORDER BY p."createdAt" DESC
         LIMIT $2 OFFSET $3`,
        [userId, pageSize, skip],
      ),
      query<{ n: number }>(`SELECT COUNT(*)::int AS n FROM "Reply" WHERE "authorId" = $1`, [userId]),
      query<ReplySearchRow>(
        `SELECT r.id, r."postId", r."parentReplyId", r."authorId", r.body, r."createdAt",
           json_build_object('id', au.id, 'displayName', au."displayName", 'username', au.username) AS author,
           json_build_object(
             'id', pr.id, 'title', pr.title, 'channelId', pr."channelId",
             'channel', json_build_object('id', ch.id, 'name', ch.name)
           ) AS post
         FROM "Reply" r
         JOIN "User" au ON au.id = r."authorId"
         JOIN "Post" pr ON pr.id = r."postId"
         JOIN "Channel" ch ON ch.id = pr."channelId"
         WHERE r."authorId" = $1
         ORDER BY r."createdAt" DESC
         LIMIT $2 OFFSET $3`,
        [userId, pageSize, skip],
      ),
    ]);

    const postTotal = postTotalRes.rows[0]?.n ?? 0;
    const posts = postsRes.rows;
    const replyTotal = replyTotalRes.rows[0]?.n ?? 0;
    const replies = repliesRes.rows;

    return Response.json({
      type,
      searchedFields: ['Post.* where Post.authorId = user', 'Reply.* where Reply.authorId = user'],
      ranking: "Newest first (createdAt DESC) within posts and replies separately",
      user: u,
      posts: { items: posts, total: postTotal, page, pageSize, hasMore: skip + posts.length < postTotal },
      replies: {
        items: replies,
        total: replyTotal,
        page,
        pageSize,
        hasMore: skip + replies.length < replyTotal,
      },
    });
  }

  if (type === "most_posts" || type === "least_posts") {
    const dir = type === "most_posts" ? "DESC" : "ASC";
    const [totalRes, usersRes] = await Promise.all([
      query<{ n: number }>(`SELECT COUNT(*)::int AS n FROM "User"`),
      query<{ id: string; username: string; displayName: string; postCount: number }>(
        `SELECT u.id, u.username, u."displayName",
           (SELECT COUNT(*)::int FROM "Post" p WHERE p."authorId" = u.id) AS "postCount"
         FROM "User" u
         ORDER BY (SELECT COUNT(*) FROM "Post" p WHERE p."authorId" = u.id) ${dir}
         LIMIT $1 OFFSET $2`,
        [pageSize, skip],
      ),
    ]);

    const total = totalRes.rows[0]?.n ?? 0;
    const users = usersRes.rows;

    return Response.json({
      type,
      ranking: "post count per user",
      items: users.map((row) => ({
        userId: row.id,
        username: row.username,
        displayName: row.displayName,
        postCount: row.postCount,
      })),
      total,
      page,
      pageSize,
      hasMore: skip + users.length < total,
    });
  }

  if (type === "ranked_posts") {
    const order = parsed.data.order === "low" ? "ASC" : "DESC";
    const { rows } = await query<{ id: string; channelId: string; title: string; net: number; createdAt: Date }>(
      `SELECT p.id, p."channelId", p.title,
         COALESCE(SUM(v.value), 0)::int AS net,
         p."createdAt"
       FROM "Post" p
       LEFT JOIN "Vote" v ON v."targetId" = p.id AND v."targetType" = $1
       GROUP BY p.id
       ORDER BY net ${order === "ASC" ? "ASC" : "DESC"}, p."createdAt" DESC
       LIMIT $2 OFFSET $3`,
      [VOTE_TARGET_POST, pageSize, skip],
    );

    const { rows: countRows } = await query<{ n: number }>(`SELECT COUNT(*)::int AS n FROM "Post"`);
    const total = countRows[0]?.n ?? 0;

    return Response.json({
      type,
      order: parsed.data.order ?? "high",
      formula: "net = SUM(Vote.value) where targetType=POST and targetId=Post.id; unvoted posts count as 0",
      items: rows.map((r) => ({
        postId: r.id,
        channelId: r.channelId,
        title: r.title,
        netScore: r.net,
        createdAt: r.createdAt,
      })),
      total,
      page,
      pageSize,
      hasMore: skip + rows.length < total,
    });
  }

  return Response.json({ error: "Unsupported type" }, { status: 400 });
}
