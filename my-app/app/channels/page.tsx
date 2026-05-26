"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Card, EmptyState, LoadingCard, PageContainer, btnPrimaryClass, linkClass } from "@/components/ui";

type Channel = {
  id: string;
  name: string;
  description: string | null;
  createdAt: string;
  createdBy: { displayName: string };
  _count: { posts: number };
};

export default function ChannelsPage() {
  const [channels, setChannels] = useState<Channel[] | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function load() {
    setErr(null);
    const r = await fetch("/api/channels");
    const j = await r.json().catch(() => ({}));
    if (!r.ok) {
      const msg =
        typeof j.error === "string"
          ? j.error
          : "Could not load channels. Is the dev server running and PostgreSQL up?";
      setErr(msg);
      setChannels([]);
    } else {
      setChannels(j.channels ?? []);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  return (
    <PageContainer>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-white">Channels</h1>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            Pick a channel to see posts, or start a new one.
          </p>
        </div>
        <Link href="/channels/new" className={`${btnPrimaryClass} w-full shrink-0 sm:w-auto`}>
          + New channel
        </Link>
      </div>

      {channels === null && (
        <div className="mt-10">
          <LoadingCard />
        </div>
      )}

      {err && (
        <div className="mt-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-200">
          {err}
        </div>
      )}

      {channels && channels.length === 0 && !err && (
        <div className="mt-10">
          <EmptyState
            title="No channels yet"
            hint="Create the first channel to start collecting questions. You’ll need to be signed in."
          />
          <p className="mt-6 text-center text-sm text-zinc-500">
            Not signed in?{" "}
            <Link href="/login" className={linkClass}>
              Sign in
            </Link>
          </p>
        </div>
      )}

      {channels && channels.length > 0 && (
        <ul className="mt-10 grid gap-3 sm:grid-cols-2">
          {channels.map((c) => (
            <li key={c.id}>
              <Link href={`/channels/${c.id}`} className="block h-full">
                <Card className="h-full p-5 transition hover:border-blue-200 hover:shadow-md dark:hover:border-blue-900/40">
                  <span className="text-lg font-semibold text-zinc-900 dark:text-white">#{c.name}</span>
                  {c.description ? (
                    <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
                      {c.description}
                    </p>
                  ) : (
                    <p className="mt-2 text-sm italic text-zinc-400 dark:text-zinc-500">No description</p>
                  )}
                  <p className="mt-4 flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                    <span className="rounded-full bg-zinc-100 px-2 py-0.5 font-medium dark:bg-zinc-800">
                      {c._count.posts} {c._count.posts === 1 ? "post" : "posts"}
                    </span>
                    <span>·</span>
                    <span>{c.createdBy.displayName}</span>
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
