"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Card,
  LoadingCard,
  PageContainer,
  btnPrimaryClass,
  inputClass,
  labelClass,
  linkClass,
  textareaClass,
} from "@/components/ui";

export default function NewPostPage() {
  const params = useParams();
  const router = useRouter();
  const channelId = params.channelId as string;
  const [me, setMe] = useState<{ id: string } | null | undefined>(undefined);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    void (async () => {
      const r = await fetch("/api/auth/me", { credentials: "include" });
      const j = await r.json();
      setMe(j.user ?? null);
    })();
  }, []);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setErr(null);
    const r = await fetch("/api/posts", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ channelId, title, body }),
    });
    const j = await r.json().catch(() => ({}));
    if (r.status === 401) {
      setErr("You must be signed in to create a post.");
    } else if (!r.ok) {
      setErr(typeof j.error === "string" ? j.error : "Could not create post");
    } else {
      router.push(`/channels/${channelId}/posts/${j.post.id}`);
    }
    setLoading(false);
  }

  if (me === undefined) {
    return (
      <PageContainer className="max-w-md">
        <LoadingCard />
      </PageContainer>
    );
  }

  if (!me) {
    return (
      <PageContainer className="max-w-md">
        <Card className="p-8 text-center">
          <h1 className="text-lg font-bold text-zinc-900 dark:text-white">Sign in required</h1>
          <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
            <Link href="/login" className={linkClass}>
              Sign in
            </Link>{" "}
            to create a post.
          </p>
        </Card>
      </PageContainer>
    );
  }

  return (
    <PageContainer className="max-w-2xl">
      <Link href={`/channels/${channelId}`} className={`text-sm ${linkClass}`}>
        ← Back to channel
      </Link>
      <Card className="mt-4 p-8">
        <h1 className="text-xl font-bold text-zinc-900 dark:text-white">New post</h1>
        <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
          Ask a clear question. You can add a screenshot after the post is created from the post page.
        </p>
        <form onSubmit={(e) => void onSubmit(e)} className="mt-8 space-y-5">
          <div>
            <label htmlFor="title" className={labelClass}>
              Title
            </label>
            <input
              id="title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className={inputClass}
              required
              maxLength={200}
              placeholder="What do you need help with?"
            />
          </div>
          <div>
            <label htmlFor="body" className={labelClass}>
              Details
            </label>
            <textarea
              id="body"
              value={body}
              onChange={(e) => setBody(e.target.value)}
              rows={10}
              className={textareaClass}
              required
              placeholder="Code, context, what you’ve tried…"
            />
          </div>
          {err && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-200">
              {err}
            </div>
          )}
          <button type="submit" disabled={loading} className={`${btnPrimaryClass} w-full sm:w-auto`}>
            {loading ? "Posting…" : "Publish post"}
          </button>
        </form>
      </Card>
    </PageContainer>
  );
}
