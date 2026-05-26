"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Card, EmptyState, LoadingCard, PageContainer, btnPrimaryClass, linkClass } from "@/components/ui";

type Post = {
  id: string;
  title: string;
  createdAt: string;
  author: { displayName: string };
  votes: { up: number; down: number; net: number };
};

export default function ChannelPostsPage() {
  const params = useParams();
  const channelId = params.channelId as string;
  const [channelName, setChannelName] = useState<string | null>(null);
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    setErr(null);
    const ch = await fetch(`/api/channels/${channelId}`);
    if (!ch.ok) {
      setErr("We couldn’t find this channel.");
      setPosts([]);
      return;
    }
    const cj = await ch.json();
    setChannelName(cj.channel?.name ?? null);

    const r = await fetch(`/api/posts?channelId=${channelId}&page=1&pageSize=50`);
    const j = await r.json().catch(() => ({}));
    if (!r.ok) {
      setErr("Could not load posts.");
      setPosts([]);
    } else {
      setPosts(j.posts ?? []);
    }
  }, [channelId]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <PageContainer>
      <Link href="/channels" className={`text-sm ${linkClass}`}>
        ← All channels
      </Link>
      <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-white">
            {channelName ? `#${channelName}` : "Channel"}
          </h1>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">Posts in this channel, newest first.</p>
        </div>
        <Link href={`/channels/${channelId}/posts/new`} className={`${btnPrimaryClass} w-full shrink-0 sm:w-auto`}>
          + New post
        </Link>
      </div>

      {posts === null && (
        <div className="mt-10">
          <LoadingCard />
        </div>
      )}

      {err && (
        <div className="mt-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-200">
          {err}
        </div>
      )}

      {posts && posts.length === 0 && !err && (
        <div className="mt-10">
          <EmptyState
            title="No posts yet"
            hint="Be the first to ask a question in this channel. Sign in to create a post."
          />
        </div>
      )}

      {posts && posts.length > 0 && (
        <ul className="mt-10 space-y-3">
          {posts.map((p) => (
            <li key={p.id}>
              <Link href={`/channels/${channelId}/posts/${p.id}`} className="block">
                <Card className="p-5 transition hover:border-blue-200 hover:shadow-md dark:hover:border-blue-900/40">
                  <span className="font-semibold text-zinc-900 dark:text-white">{p.title}</span>
                  <p className="mt-2 flex flex-wrap items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                    <span>{p.author.displayName}</span>
                    <span>·</span>
                    <span>
                      Score <strong className="font-medium text-zinc-700 dark:text-zinc-300">{p.votes.net}</strong>
                    </span>
                    <span className="rounded-full bg-zinc-100 px-2 py-0.5 dark:bg-zinc-800">
                      ↑{p.votes.up} ↓{p.votes.down}
                    </span>
                  </p>
                </Card>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </PageContainer>
  );
}
