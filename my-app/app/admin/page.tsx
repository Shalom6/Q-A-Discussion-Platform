"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Card, LoadingCard, PageContainer, linkClass } from "@/components/ui";

type UserRow = {
  id: string;
  username: string;
  displayName: string;
  role: string;
  _count: { posts: number; replies: number };
};

type ChannelRow = {
  id: string;
  name: string;
  description: string | null;
};

export default function AdminPage() {
  const [me, setMe] = useState<{ role: string } | null | undefined>(undefined);
  const [users, setUsers] = useState<UserRow[] | null>(null);
  const [channels, setChannels] = useState<ChannelRow[] | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    setErr(null);
    const meR = await fetch("/api/auth/me", { credentials: "include" });
    const meJ = await meR.json();
    setMe(meJ.user ?? null);
    if (meJ.user?.role !== "ADMIN") {
      setUsers([]);
      setChannels([]);
      return;
    }
    const [uR, cR] = await Promise.all([
      fetch("/api/admin/users", { credentials: "include" }),
      fetch("/api/channels"),
    ]);
    if (!uR.ok) {
      setErr("Could not load users.");
      setUsers([]);
    } else {
      const uj = await uR.json();
      setUsers(uj.users ?? []);
    }
    if (cR.ok) {
      const cj = await cR.json();
      setChannels(cj.channels ?? []);
    } else {
      setChannels([]);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (me === undefined) {
    return (
      <PageContainer>
        <LoadingCard />
      </PageContainer>
    );
  }

  if (!me || me.role !== "ADMIN") {
    return (
      <PageContainer className="max-w-md">
        <Card className="p-8 text-center">
          <h1 className="text-lg font-bold text-zinc-900 dark:text-white">Admin only</h1>
          <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">Sign in with an administrator account.</p>
          <Link href="/login" className={`mt-6 inline-block ${linkClass}`}>
            Sign in
          </Link>
        </Card>
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-white">Admin</h1>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
        Remove users or whole channels. Deleting posts and replies happens on each post’s page. Every delete asks for
        confirmation first.
      </p>
      {err && (
        <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-200">
          {err}
        </div>
      )}

      <section className="mt-10">
        <h2 className="text-base font-bold text-zinc-900 dark:text-white">Users</h2>
        {users && users.length === 0 && (
          <p className="mt-2 text-sm text-zinc-500">No users loaded.</p>
        )}
        {users && users.length > 0 && (
          <ul className="mt-4 space-y-3">
            {users.map((u) => (
              <li key={u.id}>
                <Card className="p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 text-sm">
                      <p className="font-semibold text-zinc-900 dark:text-white">{u.displayName}</p>
                      <p className="mt-1 text-zinc-600 dark:text-zinc-400">
                        @{u.username} · {u.role} · {u._count.posts} posts · {u._count.replies} replies
                      </p>
                      <p className="mt-2 font-mono text-xs text-zinc-400 break-all">id: {u.id}</p>
                    </div>
                    <button
                      type="button"
                      className="shrink-0 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-sm font-medium text-red-800 transition hover:bg-red-100 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-200 dark:hover:bg-red-950/70"
                      onClick={async () => {
                        if (!confirm(`Delete user “${u.username}” and all their content? This cannot be undone.`))
                          return;
                        const r = await fetch(`/api/admin/users/${u.id}`, {
                          method: "DELETE",
                          credentials: "include",
                        });
                        if (r.ok) void load();
                        else {
                          const j = await r.json().catch(() => ({}));
                          setErr(typeof j.error === "string" ? j.error : "Could not delete user.");
                        }
                      }}
                    >
                      Delete user
                    </button>
                  </div>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-12">
        <h2 className="text-base font-bold text-zinc-900 dark:text-white">Channels</h2>
        {channels && channels.length === 0 && (
          <p className="mt-2 text-sm text-zinc-500">No channels.</p>
        )}
        {channels && channels.length > 0 && (
          <ul className="mt-4 space-y-3">
            {channels.map((c) => (
              <li key={c.id}>
                <Card className="p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <span className="font-semibold text-zinc-900 dark:text-white">#{c.name}</span>
                      {c.description && (
                        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">{c.description}</p>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Link href={`/channels/${c.id}`} className={`text-sm ${linkClass}`}>
                        Open channel
                      </Link>
                      <button
                        type="button"
                        className="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-sm font-medium text-red-800 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-200"
                        onClick={async () => {
                          if (!confirm(`Delete channel “${c.name}” and every post inside? This cannot be undone.`))
                            return;
                          const r = await fetch(`/api/channels/${c.id}`, {
                            method: "DELETE",
                            credentials: "include",
                          });
                          if (r.ok) void load();
                          else {
                            const j = await r.json().catch(() => ({}));
                            setErr(typeof j.error === "string" ? j.error : "Could not delete channel.");
                          }
                        }}
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </section>

      <Card className="mt-10 border-dashed bg-zinc-50/50 p-4 dark:bg-zinc-900/30">
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          To remove a <strong className="text-zinc-800 dark:text-zinc-200">post</strong> or{" "}
          <strong className="text-zinc-800 dark:text-zinc-200">reply</strong>, open it from a channel and use the admin
          controls on that page.
        </p>
      </Card>
    </PageContainer>
  );
}
