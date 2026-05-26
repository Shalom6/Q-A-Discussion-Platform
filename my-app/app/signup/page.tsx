"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Card, PageContainer, btnPrimaryClass, inputClass, labelClass, linkClass } from "@/components/ui";

export default function SignupPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setErr(null);
    const r = await fetch("/api/auth/signup", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, displayName, password }),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) {
      if (r.status === 503) {
        setErr(
          typeof j.error === "string"
            ? j.error
            : "Server unavailable. Check PostgreSQL and DATABASE_URL, then run npm run db:migrate && npm run db:seed.",
        );
      } else if (typeof j.error === "object" && j.error) {
        setErr(JSON.stringify(j.error));
      } else {
        setErr(typeof j.error === "string" ? j.error : "Sign up failed");
      }
    } else {
      router.push("/channels");
      router.refresh();
    }
    setLoading(false);
  }

  return (
    <PageContainer className="max-w-md">
      <Card className="p-8">
        <h1 className="text-xl font-bold text-zinc-900 dark:text-white">Create account</h1>
        <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
          Already have an account?{" "}
          <Link href="/login" className={linkClass}>
            Sign in
          </Link>
        </p>
        <form onSubmit={(e) => void onSubmit(e)} className="mt-8 space-y-5">
          <div>
            <label htmlFor="username" className={labelClass}>
              Username
            </label>
            <input
              id="username"
              name="username"
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className={inputClass}
              required
            />
            <p className="mt-1.5 text-xs text-zinc-500">Letters, numbers, and underscore only. Saved in lowercase.</p>
          </div>
          <div>
            <label htmlFor="displayName" className={labelClass}>
              Display name
            </label>
            <input
              id="displayName"
              name="displayName"
              autoComplete="nickname"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className={inputClass}
              required
            />
            <p className="mt-1.5 text-xs text-zinc-500">Shown next to your posts and replies.</p>
          </div>
          <div>
            <label htmlFor="password" className={labelClass}>
              Password
            </label>
            <input
              id="password"
              name="password"
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={inputClass}
              required
              minLength={8}
            />
            <p className="mt-1.5 text-xs text-zinc-500">At least 8 characters.</p>
          </div>
          {err && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-200">
              {err}
            </div>
          )}
          <button type="submit" disabled={loading} className={`${btnPrimaryClass} w-full`}>
            {loading ? "Creating account…" : "Create account"}
          </button>
        </form>
      </Card>
    </PageContainer>
  );
}
