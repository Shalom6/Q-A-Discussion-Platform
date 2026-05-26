"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ReplyThread, type ReplyNode } from "@/components/ReplyThread";
import { VoteControl } from "@/components/VoteControl";
import {
  Card,
  LoadingCard,
  PageContainer,
  btnPrimaryClass,
  fileInputClass,
  labelClass,
  linkClass,
  textareaClass,
} from "@/components/ui";

type PostData = {
  id: string;
  title: string;
  body: string;
  createdAt: string;
  author: { id: string; displayName: string };
  channel: { id: string; name: string };
  attachments: { id: string; mimeType: string }[];
  votes: { up: number; down: number; net: number };
  myVote: number | null;
};

export default function PostDetailPage() {
  const params = useParams();
  const channelId = params.channelId as string;
  const postId = params.postId as string;

  const [me, setMe] = useState<{ id: string; role: string } | null | undefined>(undefined);
  const [post, setPost] = useState<PostData | null>(null);
  const [postLoaded, setPostLoaded] = useState(false);
  const [replies, setReplies] = useState<ReplyNode[]>([]);
  const [replyBody, setReplyBody] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const refreshMe = useCallback(async () => {
    const r = await fetch("/api/auth/me", { credentials: "include" });
    const j = await r.json();
    setMe(j.user ?? null);
  }, []);

  const refreshPost = useCallback(async () => {
    const r = await fetch(`/api/posts/${postId}`);
    setPostLoaded(true);
    if (!r.ok) {
      setPost(null);
      return;
    }
    const j = await r.json();
    const p = j.post as PostData | undefined;
    if (!p || p.channel.id !== channelId) {
      setPost(null);
      return;
    }
    setPost(p);
  }, [postId, channelId]);

  const refreshReplies = useCallback(async () => {
    const r = await fetch(`/api/replies?postId=${postId}`);
    const j = await r.json().catch(() => ({}));
    setReplies(j.replies ?? []);
  }, [postId]);

  useEffect(() => {
    void refreshMe();
  }, [refreshMe]);

  useEffect(() => {
    void refreshPost();
  }, [refreshPost]);

  useEffect(() => {
    void refreshReplies();
  }, [refreshReplies]);

  async function submitRootReply(e: React.FormEvent) {
    e.preventDefault();
    if (!me || !replyBody.trim()) return;
    setLoading(true);
    setErr(null);
    const r = await fetch("/api/replies", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ postId, body: replyBody.trim() }),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) {
      setErr(typeof j.error === "string" ? j.error : "Could not post reply");
      setLoading(false);
      return;
    }
    const newReply = j.reply as { id: string };
    if (file && newReply?.id) {
      const fd = new FormData();
      fd.set("targetType", "REPLY");
      fd.set("targetId", newReply.id);
      fd.set("file", file);
      const up = await fetch("/api/upload", { method: "POST", credentials: "include", body: fd });
      if (!up.ok) {
        const uj = await up.json().catch(() => ({}));
        setErr(typeof uj.error === "string" ? uj.error : "Reply posted but image upload failed");
      }
    }
    setReplyBody("");
    setFile(null);
    await refreshReplies();
    setLoading(false);
  }

  if (!postLoaded) {
    return (
      <PageContainer>
        <LoadingCard />
      </PageContainer>
    );
  }

  if (!post) {
    return (
      <PageContainer>
        <Card className="p-8 text-center">
          <p className="font-medium text-zinc-900 dark:text-white">Post not found</p>
          <Link href={`/channels/${channelId}`} className={`mt-4 inline-block ${linkClass}`}>
            ← Back to channel
          </Link>
        </Card>
      </PageContainer>
    );
  }

  const authReady = me !== undefined;
  const loggedIn = Boolean(me);
  const isAdmin = me?.role === "ADMIN";

  return (
    <PageContainer>
      <Link href={`/channels/${channelId}`} className={`text-sm ${linkClass}`}>
        ← #{post.channel.name}
      </Link>

      <Card className="mt-4 p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-6">
          <div className="min-w-0 flex-1">
            <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-white">{post.title}</h1>
            <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
              {post.author.displayName} · {new Date(post.createdAt).toLocaleString()}
            </p>
            <p className="mt-6 whitespace-pre-wrap text-base leading-relaxed text-zinc-700 dark:text-zinc-300">
              {post.body}
            </p>
            <ul className="mt-6 flex flex-wrap gap-3">
              {post.attachments.map((a) => (
                <li key={a.id}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={`/api/attachments/${a.id}`}
                    alt=""
                    className="max-h-72 max-w-full rounded-xl border border-zinc-200 shadow-sm dark:border-zinc-700"
                  />
                </li>
              ))}
            </ul>
            {authReady && loggedIn && (
              <div className="mt-6 rounded-xl border border-dashed border-zinc-200 bg-zinc-50/80 p-4 dark:border-zinc-700 dark:bg-zinc-900/40">
                <label htmlFor="post-image" className={labelClass}>
                  Add screenshot to this post
                </label>
                <p className="mt-1 text-xs text-zinc-500">PNG, JPEG, or WebP · max 5 MB</p>
                <input
                  id="post-image"
                  type="file"
                  accept="image/png,image/jpeg,image/webp,.jpg,.jpeg,.png,.webp"
                  className={fileInputClass}
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f || !me) return;
                    const fd = new FormData();
                    fd.set("targetType", "POST");
                    fd.set("targetId", postId);
                    fd.set("file", f);
                    const r = await fetch("/api/upload", { method: "POST", credentials: "include", body: fd });
                    if (r.ok) void refreshPost();
                  }}
                />
              </div>
            )}
          </div>
          <VoteControl
            targetType="POST"
            targetId={postId}
            initialUp={post.votes.up}
            initialDown={post.votes.down}
            initialNet={post.votes.net}
            initialMy={post.myVote}
            disabled={!loggedIn}
          />
        </div>
        {isAdmin && (
          <button
            type="button"
            className="mt-8 text-sm font-medium text-red-600 underline-offset-4 hover:underline dark:text-red-400"
            onClick={async () => {
              if (!confirm("Delete this post and all replies? This cannot be undone.")) return;
              const r = await fetch(`/api/posts/${postId}`, { method: "DELETE", credentials: "include" });
              if (r.ok) window.location.href = `/channels/${channelId}`;
            }}
          >
            Delete post (admin)
          </button>
        )}
      </Card>

      <section className="mt-12" aria-labelledby="replies-heading">
        <h2 id="replies-heading" className="text-lg font-bold text-zinc-900 dark:text-white">
          Replies
        </h2>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">Oldest first. You can nest under any reply.</p>

        {!authReady ? (
          <Card className="mt-4 p-6">
            <p className="text-sm text-zinc-500 dark:text-zinc-400">Checking session…</p>
          </Card>
        ) : !loggedIn ? (
          <Card className="mt-4 p-6">
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              <Link href="/login" className={linkClass}>
                Sign in
              </Link>{" "}
              to reply, vote, or upload images.
            </p>
          </Card>
        ) : (
          <Card className="mt-4 p-6">
            <form onSubmit={(e) => void submitRootReply(e)} className="space-y-4">
              <div>
                <label htmlFor="reply-body" className={labelClass}>
                  Your reply
                </label>
                <textarea
                  id="reply-body"
                  value={replyBody}
                  onChange={(e) => setReplyBody(e.target.value)}
                  rows={5}
                  className={textareaClass}
                  required
                  placeholder="Share an answer or ask a follow-up…"
                />
              </div>
              <div>
                <label htmlFor="reply-file" className={labelClass}>
                  Screenshot <span className="font-normal text-zinc-500">(optional)</span>
                </label>
                <input
                  id="reply-file"
                  type="file"
                  accept="image/png,image/jpeg,image/webp,.jpg,.jpeg,.png,.webp"
                  className={fileInputClass}
                  onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                />
              </div>
              {err && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-200">
                  {err}
                </div>
              )}
              <button type="submit" disabled={loading} className={btnPrimaryClass}>
                {loading ? "Posting…" : "Post reply"}
              </button>
            </form>
          </Card>
        )}

        <div className="mt-8">
          <ReplyThread
            replies={replies}
            postId={postId}
            loggedIn={loggedIn}
            isAdmin={isAdmin}
            onReplyCreated={() => void refreshReplies()}
          />
        </div>
      </section>
    </PageContainer>
  );
}
