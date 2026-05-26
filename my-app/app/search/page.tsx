"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { Card, PageContainer, btnPrimaryClass, btnSecondaryClass, inputClass, labelClass, linkClass, selectClass } from "@/components/ui";

export default function SearchPage() {
  const [type, setType] = useState("substring");
  const [q, setQ] = useState("");
  const [userId, setUserId] = useState("");
  const [order, setOrder] = useState("high");
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<unknown>(null);
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const runSearch = useCallback(
    async (pageNum: number) => {
      setLoading(true);
      setErr(null);
      const sp = new URLSearchParams();
      sp.set("type", type);
      sp.set("page", String(pageNum));
      sp.set("pageSize", "20");
      if (type === "substring") sp.set("q", q);
      if (type === "by_author") sp.set("userId", userId);
      if (type === "ranked_posts") sp.set("order", order);
      const r = await fetch(`/api/search?${sp.toString()}`);
      const j = await r.json().catch(() => ({}));
      if (!r.ok) {
        setResult(null);
        setErr(typeof j.error === "object" ? JSON.stringify(j.error) : j.error || "Search failed");
      } else {
        setResult(j);
        setPage(pageNum);
      }
      setLoading(false);
    },
    [type, q, userId, order],
  );

  return (
    <PageContainer>
      <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-white">Search</h1>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
        Run different queries and paginate results. Text search looks at post titles, post bodies, and reply bodies
        (case-insensitive). Use page controls or Next / Previous below the results.
      </p>

      <Card className="mt-8 p-6 sm:p-8">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void runSearch(1);
          }}
          className="space-y-5"
        >
          <div>
            <label htmlFor="search-type" className={labelClass}>
              Query type
            </label>
            <select
              id="search-type"
              value={type}
              onChange={(e) => setType(e.target.value)}
              className={selectClass}
            >
              <option value="substring">Substring (posts + replies)</option>
              <option value="by_author">Content by author (user id)</option>
              <option value="most_posts">Users with most posts</option>
              <option value="least_posts">Users with least posts</option>
              <option value="ranked_posts">Ranked posts (net votes)</option>
            </select>
          </div>

          {type === "substring" && (
            <div>
              <label htmlFor="q" className={labelClass}>
                Search text
              </label>
              <input
                id="q"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                className={inputClass}
                placeholder="At least 2 characters"
              />
            </div>
          )}

          {type === "by_author" && (
            <div>
              <label htmlFor="userId" className={labelClass}>
                Author user ID
              </label>
              <input
                id="userId"
                value={userId}
                onChange={(e) => setUserId(e.target.value)}
                className={inputClass}
                placeholder="Copy from Admin → Users list"
              />
            </div>
          )}

          {type === "ranked_posts" && (
            <div>
              <label htmlFor="order" className={labelClass}>
                Sort order
              </label>
              <select
                id="order"
                value={order}
                onChange={(e) => setOrder(e.target.value)}
                className={selectClass}
              >
                <option value="high">Highest net score first</option>
                <option value="low">Lowest net score first</option>
              </select>
            </div>
          )}

          <div>
            <label htmlFor="page" className={labelClass}>
              Page (or use Next / Previous after a search)
            </label>
            <input
              id="page"
              type="number"
              min={1}
              value={page}
              onChange={(e) => setPage(Number(e.target.value) || 1)}
              className={`${inputClass} max-w-[6rem]`}
            />
          </div>

          {err && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-200">
              {err}
            </div>
          )}

          <button type="submit" disabled={loading} className={btnPrimaryClass}>
            {loading ? "Searching…" : "Run search"}
          </button>
        </form>
      </Card>

      {result !== null ? (
        <SearchResults
          data={result}
          page={page}
          onPageChange={(p) => void runSearch(p)}
          loading={loading}
        />
      ) : null}
    </PageContainer>
  );
}

function SearchResults({
  data,
  page,
  onPageChange,
  loading,
}: {
  data: unknown;
  page: number;
  onPageChange: (p: number) => void;
  loading: boolean;
}) {
  const d = data as Record<string, unknown>;

  const hasMore =
    d.type === "substring"
      ? Boolean(
          (d.posts as { hasMore?: boolean } | undefined)?.hasMore ||
            (d.replies as { hasMore?: boolean } | undefined)?.hasMore,
        )
      : Boolean(d.hasMore);

  const pager = (
    <div className="mt-6 flex flex-wrap items-center gap-3">
      <button
        type="button"
        disabled={loading || page <= 1}
        onClick={() => onPageChange(page - 1)}
        className={btnSecondaryClass}
      >
        Previous page
      </button>
      <button
        type="button"
        disabled={loading || !hasMore}
        onClick={() => onPageChange(page + 1)}
        className={btnSecondaryClass}
      >
        Next page
      </button>
      <span className="text-sm text-zinc-500">Page {String(d.page ?? page)}</span>
    </div>
  );

  if (d.type === "substring") {
    const posts =
      (d.posts as { items: { id: string; title: string; body: string; channelId: string }[] })?.items ?? [];
    const replies =
      (d.replies as {
        items: { id: string; body: string; post: { id: string; channelId: string; title: string } }[];
      })?.items ?? [];
    return (
      <div className="mt-10 space-y-8">
        {(d.ranking as string) && (
          <p className="text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">{String(d.ranking)}</p>
        )}
        {(d.searchedFields as string[]) && (
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Fields: {(d.searchedFields as string[]).join(", ")}
          </p>
        )}
        <section>
          <h2 className="text-base font-bold text-zinc-900 dark:text-white">Matching posts</h2>
          {posts.length === 0 ? (
            <p className="mt-2 text-sm text-zinc-500">Nothing on this page.</p>
          ) : (
            <ul className="mt-3 space-y-3">
              {posts.map((p) => (
                <li
                  key={p.id}
                  className="rounded-xl border border-zinc-100 bg-white/60 p-3 dark:border-zinc-800 dark:bg-zinc-900/40"
                >
                  <Link href={`/channels/${p.channelId}/posts/${p.id}`} className={`text-sm font-medium ${linkClass}`}>
                    {p.title}
                  </Link>
                  <p className="mt-1 line-clamp-2 text-sm text-zinc-600 dark:text-zinc-400">{p.body}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section>
          <h2 className="text-base font-bold text-zinc-900 dark:text-white">Matching replies</h2>
          {replies.length === 0 ? (
            <p className="mt-2 text-sm text-zinc-500">Nothing on this page.</p>
          ) : (
            <ul className="mt-3 space-y-4 text-sm">
              {replies.map((r) => (
                <li key={r.id} className="rounded-xl border border-zinc-100 bg-white/60 p-3 dark:border-zinc-800 dark:bg-zinc-900/40">
                  <p className="line-clamp-3 text-zinc-700 dark:text-zinc-300">{r.body}</p>
                  <p className="mt-1 text-xs text-zinc-500">Thread: {r.post.title}</p>
                  <Link href={`/channels/${r.post.channelId}/posts/${r.post.id}`} className={`mt-2 inline-block text-sm ${linkClass}`}>
                    Open thread
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
        {pager}
      </div>
    );
  }

  if (d.type === "by_author") {
    const posts =
      (d.posts as { items: { id: string; title: string; body: string; channelId: string }[] })?.items ?? [];
    const replies =
      (d.replies as {
        items: { id: string; body: string; post: { id: string; channelId: string; title: string } }[];
      })?.items ?? [];
    const u = d.user as { displayName: string };
    return (
      <div className="mt-10 space-y-6">
        {(d.searchedFields as string[]) && (
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Fields: {(d.searchedFields as string[]).join(", ")}
          </p>
        )}
        {(d.ranking as string) && (
          <p className="text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">{String(d.ranking)}</p>
        )}
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Showing content by <span className="font-semibold text-zinc-900 dark:text-white">{u?.displayName}</span>
        </p>
        <section>
          <h2 className="text-base font-bold text-zinc-900 dark:text-white">Posts</h2>
          <ul className="mt-2 space-y-3 text-sm">
            {posts.map((p) => (
              <li key={p.id} className="rounded-xl border border-zinc-100 bg-white/60 p-3 dark:border-zinc-800 dark:bg-zinc-900/40">
                <Link href={`/channels/${p.channelId}/posts/${p.id}`} className={`font-medium ${linkClass}`}>
                  {p.title}
                </Link>
                <p className="mt-1 line-clamp-2 text-zinc-600 dark:text-zinc-400">{p.body}</p>
              </li>
            ))}
          </ul>
        </section>
        <section>
          <h2 className="text-base font-bold text-zinc-900 dark:text-white">Replies</h2>
          <ul className="mt-2 space-y-3 text-sm">
            {replies.map((r) => (
              <li key={r.id} className="rounded-xl border border-zinc-100 bg-white/60 p-3 dark:border-zinc-800 dark:bg-zinc-900/40">
                <p className="line-clamp-2 text-zinc-700 dark:text-zinc-300">{r.body}</p>
                <Link href={`/channels/${r.post.channelId}/posts/${r.post.id}`} className={`mt-2 inline-block ${linkClass}`}>
                  In thread: {r.post.title}
                </Link>
              </li>
            ))}
          </ul>
        </section>
        {pager}
      </div>
    );
  }

  if (d.type === "most_posts" || d.type === "least_posts") {
    const items = (d.items as { userId: string; displayName: string; postCount: number }[]) ?? [];
    return (
      <div className="mt-10">
        <p className="text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
          {(d.ranking as string) ?? "Ranking by post count per user"}
        </p>
        <h2 className="mt-2 text-base font-bold text-zinc-900 dark:text-white">Users</h2>
        <ul className="mt-3 space-y-2 text-sm">
          {items.map((u) => (
            <li
              key={u.userId}
              className="flex flex-wrap items-baseline justify-between gap-2 rounded-xl border border-zinc-100 bg-white/60 px-3 py-2 dark:border-zinc-800 dark:bg-zinc-900/40"
            >
              <span className="font-medium text-zinc-900 dark:text-white">{u.displayName}</span>
              <span className="text-zinc-500">
                {u.postCount} posts · <code className="text-xs text-zinc-600 dark:text-zinc-400">{u.userId}</code>
              </span>
            </li>
          ))}
        </ul>
        {pager}
      </div>
    );
  }

  if (d.type === "ranked_posts") {
    const items =
      (d.items as { postId: string; channelId: string; title: string; netScore: number }[]) ?? [];
    return (
      <div className="mt-10">
        <p className="text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">{(d.formula as string) ?? ""}</p>
        <ul className="mt-4 space-y-2">
          {items.map((p) => (
            <li
              key={p.postId}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-100 bg-white/60 px-3 py-2 dark:border-zinc-800 dark:bg-zinc-900/40"
            >
              <Link href={`/channels/${p.channelId}/posts/${p.postId}`} className={`text-sm font-medium ${linkClass}`}>
                {p.title}
              </Link>
              <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-xs font-medium tabular-nums text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                net {p.netScore}
              </span>
            </li>
          ))}
        </ul>
        {pager}
      </div>
    );
  }

  return <pre className="mt-10 overflow-auto text-xs">{JSON.stringify(data, null, 2)}</pre>;
}
