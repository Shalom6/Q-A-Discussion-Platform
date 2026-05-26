import { query } from "./db";
import { VOTE_TARGET_POST, VOTE_TARGET_REPLY } from "./constants";

export async function voteTotalsForPosts(postIds: string[]) {
  const m = new Map<string, { up: number; down: number; net: number }>();
  for (const id of postIds) m.set(id, { up: 0, down: 0, net: 0 });
  if (postIds.length === 0) return m;
  const { rows } = await query<{ targetId: string; value: number; cnt: number }>(
    `SELECT "targetId", value, COUNT(*)::int AS cnt
     FROM "Vote"
     WHERE "targetType" = $1 AND "targetId" = ANY($2::text[])
     GROUP BY "targetId", value`,
    [VOTE_TARGET_POST, postIds],
  );
  for (const r of rows) {
    const cur = m.get(r.targetId)!;
    const n = r.cnt;
    if (r.value === 1) cur.up = n;
    else if (r.value === -1) cur.down = n;
  }
  for (const cur of m.values()) {
    cur.net = cur.up - cur.down;
  }
  return m;
}

export async function voteTotalsForReplies(replyIds: string[]) {
  const m = new Map<string, { up: number; down: number; net: number }>();
  for (const id of replyIds) m.set(id, { up: 0, down: 0, net: 0 });
  if (replyIds.length === 0) return m;
  const { rows } = await query<{ targetId: string; value: number; cnt: number }>(
    `SELECT "targetId", value, COUNT(*)::int AS cnt
     FROM "Vote"
     WHERE "targetType" = $1 AND "targetId" = ANY($2::text[])
     GROUP BY "targetId", value`,
    [VOTE_TARGET_REPLY, replyIds],
  );
  for (const r of rows) {
    const cur = m.get(r.targetId)!;
    const n = r.cnt;
    if (r.value === 1) cur.up = n;
    else if (r.value === -1) cur.down = n;
  }
  for (const cur of m.values()) {
    cur.net = cur.up - cur.down;
  }
  return m;
}

export async function userVoteMap(userId: string, targets: { type: string; id: string }[]) {
  const map = new Map<string, number>();
  if (targets.length === 0) return map;
  const postIds = [...new Set(targets.filter((t) => t.type === VOTE_TARGET_POST).map((t) => t.id))];
  const replyIds = [...new Set(targets.filter((t) => t.type === VOTE_TARGET_REPLY).map((t) => t.id))];
  const key = (t: string, id: string) => `${t}:${id}`;

  if (postIds.length > 0) {
    const { rows } = await query<{ targetType: string; targetId: string; value: number }>(
      `SELECT "targetType", "targetId", value FROM "Vote"
       WHERE "userId" = $1 AND "targetType" = $2 AND "targetId" = ANY($3::text[])`,
      [userId, VOTE_TARGET_POST, postIds],
    );
    for (const v of rows) map.set(key(v.targetType, v.targetId), v.value);
  }
  if (replyIds.length > 0) {
    const { rows } = await query<{ targetType: string; targetId: string; value: number }>(
      `SELECT "targetType", "targetId", value FROM "Vote"
       WHERE "userId" = $1 AND "targetType" = $2 AND "targetId" = ANY($3::text[])`,
      [userId, VOTE_TARGET_REPLY, replyIds],
    );
    for (const v of rows) map.set(key(v.targetType, v.targetId), v.value);
  }
  return map;
}
