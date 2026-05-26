"use client";

import { useState } from "react";
import { VoteControl } from "./VoteControl";
import { btnPrimaryClass, labelClass, linkClass, textareaClass } from "./ui";

export type ReplyNode = {
  id: string;
  body: string;
  createdAt: string;
  author: { id: string; displayName: string };
  parentReplyId: string | null;
  votes: { up: number; down: number; net: number };
  myVote: number | null;
  attachments: { id: string; mimeType: string }[];
};

type Props = {
  replies: ReplyNode[];
  postId: string;
  loggedIn: boolean;
  isAdmin: boolean;
  onReplyCreated: () => void;
};

function buildTree(flat: ReplyNode[]): Map<string | null, ReplyNode[]> {
  const m = new Map<string | null, ReplyNode[]>();
  for (const r of flat) {
    const k = r.parentReplyId;
    const list = m.get(k) ?? [];
    list.push(r);
    m.set(k, list);
  }
  for (const list of m.values()) {
    list.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
  }
  return m;
}

function Branch({
  reply,
  tree,
  depth,
  postId,
  loggedIn,
  isAdmin,
  onReplyCreated,
}: {
  reply: ReplyNode;
  tree: Map<string | null, ReplyNode[]>;
  depth: number;
} & Omit<Props, "replies">) {
  const [open, setOpen] = useState(false);
  const [body, setBody] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submitReply(e: React.FormEvent) {
    e.preventDefault();
    if (!loggedIn || !body.trim()) return;
    setLoading(true);
    setErr(null);
    const r = await fetch("/api/replies", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ postId, parentReplyId: reply.id, body: body.trim() }),
    });
    if (!r.ok) {
      const j = await r.json().catch(() => ({}));
      setErr(typeof j.error === "string" ? j.error : "Could not post reply");
    } else {
      setBody("");
      setOpen(false);
      onReplyCreated();
    }
    setLoading(false);
  }

  const kids = tree.get(reply.id) ?? [];

  return (
    <li
      className={`${depth > 0 ? "mt-3 border-l-2 border-blue-200 pl-4 dark:border-blue-900/50" : ""}`}
    >
      <div className="rounded-xl border border-zinc-200/90 bg-white p-4 shadow-sm dark:border-zinc-700 dark:bg-zinc-900/60">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-zinc-900 dark:text-white">{reply.author.displayName}</p>
            <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">
              {reply.body}
            </p>
            <ul className="mt-3 flex flex-wrap gap-2">
              {reply.attachments.map((a) => (
                <li key={a.id}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={`/api/attachments/${a.id}`}
                    alt=""
                    className="max-h-48 max-w-full rounded-lg border border-zinc-200 dark:border-zinc-700"
                  />
                </li>
              ))}
            </ul>
          </div>
          <VoteControl
            targetType="REPLY"
            targetId={reply.id}
            initialUp={reply.votes.up}
            initialDown={reply.votes.down}
            initialNet={reply.votes.net}
            initialMy={reply.myVote}
            disabled={!loggedIn}
          />
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-zinc-100 pt-3 dark:border-zinc-800">
          {loggedIn && (
            <button type="button" onClick={() => setOpen((o) => !o)} className={`text-sm ${linkClass}`}>
              {open ? "Cancel" : "Reply"}
            </button>
          )}
          {isAdmin && (
            <button
              type="button"
              onClick={async () => {
                if (!confirm("Delete this reply permanently?")) return;
                const r = await fetch(`/api/replies/${reply.id}`, {
                  method: "DELETE",
                  credentials: "include",
                });
                if (r.ok) onReplyCreated();
              }}
              className="text-sm font-medium text-red-600 underline-offset-4 hover:underline dark:text-red-400"
            >
              Delete (admin)
            </button>
          )}
        </div>
        {open && (
          <form onSubmit={(e) => void submitReply(e)} className="mt-4 space-y-3 rounded-lg bg-zinc-50 p-3 dark:bg-zinc-950/50">
            <div>
              <label className={labelClass} htmlFor={`reply-${reply.id}`}>
                Nested reply
              </label>
              <textarea
                id={`reply-${reply.id}`}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                rows={3}
                className={textareaClass}
                required
                placeholder="Write your reply…"
              />
            </div>
            {err && (
              <p className="text-sm text-red-600 dark:text-red-400">{err}</p>
            )}
            <button type="submit" disabled={loading} className={`${btnPrimaryClass} text-sm`}>
              {loading ? "Posting…" : "Post reply"}
            </button>
          </form>
        )}
      </div>
      {kids.length > 0 && (
        <ul className="mt-2 space-y-0">
          {kids.map((c) => (
            <Branch
              key={c.id}
              reply={c}
              tree={tree}
              depth={depth + 1}
              postId={postId}
              loggedIn={loggedIn}
              isAdmin={isAdmin}
              onReplyCreated={onReplyCreated}
            />
          ))}
        </ul>
      )}
    </li>
  );
}

export function ReplyThread(props: Props) {
  const tree = buildTree(props.replies);
  const roots = tree.get(null) ?? [];

  if (roots.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-zinc-200 bg-zinc-50/50 px-4 py-8 text-center text-sm text-zinc-500 dark:border-zinc-700 dark:bg-zinc-900/30 dark:text-zinc-400">
        No replies yet—be the first to help out.
      </p>
    );
  }

  return (
    <ul className="space-y-4">
      {roots.map((r) => (
        <Branch key={r.id} {...props} reply={r} tree={tree} depth={0} />
      ))}
    </ul>
  );
}
