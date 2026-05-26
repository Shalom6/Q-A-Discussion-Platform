"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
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

export default function NewChannelPage() {
  const router = useRouter();
  const [me, setMe] = useState<{ id: string } | null | undefined>(undefined);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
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
    const r = await fetch("/api/channels", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, description: description || null }),
    });
    const j = await r.json().catch(() => ({}));
    if (r.status === 401) {
      setErr("You must be signed in to create a channel.");
    } else if (!r.ok) {
      setErr(typeof j.error === "string" ? j.error : "Could not create channel");
    } else {
      router.push(`/channels/${j.channel.id}`);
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
            to create a channel.
          </p>
        </Card>
      </PageContainer>
    );
  }

  return (
    <PageContainer className="max-w-lg">
      <Link href="/channels" className={`text-sm ${linkClass}`}>
        ← Back to channels
      </Link>
      <Card className="mt-4 p-8">
        <h1 className="text-xl font-bold text-zinc-900 dark:text-white">New channel</h1>
        <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
          Give it a short name and optional description so others know what belongs here.
        </p>
        <form onSubmit={(e) => void onSubmit(e)} className="mt-8 space-y-5">
          <div>
            <label htmlFor="name" className={labelClass}>
              Channel name
            </label>
            <input
              id="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={inputClass}
              required
              maxLength={80}
              placeholder="e.g. javascript"
            />
          </div>
          <div>
            <label htmlFor="description" className={labelClass}>
              Description <span className="font-normal text-zinc-500">(optional)</span>
            </label>
            <textarea
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              className={textareaClass}
              maxLength={500}
              placeholder="What is this channel for?"
            />
          </div>
          {err && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-200">
              {err}
            </div>
          )}
          <button type="submit" disabled={loading} className={`${btnPrimaryClass} w-full`}>
            {loading ? "Creating…" : "Create channel"}
          </button>
        </form>
      </Card>
    </PageContainer>
  );
}
