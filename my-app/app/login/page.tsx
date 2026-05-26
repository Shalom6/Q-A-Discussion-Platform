"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Card, PageContainer, btnPrimaryClass, inputClass, labelClass, linkClass } from "@/components/ui";

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setErr(null);
    const r = await fetch("/api/auth/login", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password }),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) {
      setErr(
        typeof j.error === "string"
          ? j.error
          : r.status === 503
            ? "Server unavailable. Check PostgreSQL and DATABASE_URL, then run npm run db:migrate && npm run db:seed."
            : "Sign in failed",
      );
    } else {
      router.push("/channels");
      router.refresh();
    }
    setLoading(false);
  }

  return (
    <PageContainer className="max-w-md">
      <Card className="p-8">
        <h1 className="text-xl font-bold text-zinc-900 dark:text-white">Sign in</h1>
        <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
          Use your username and password.{" "}
          <Link href="/signup" className={linkClass}>
            Create an account
          </Link>{" "}
          if you need one.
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
          </div>
          <div>
            <label htmlFor="password" className={labelClass}>
              Password
            </label>
            <input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={inputClass}
              required
            />
          </div>
          {err && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-200">
              {err}
            </div>
          )}
          <button type="submit" disabled={loading} className={`${btnPrimaryClass} w-full`}>
            {loading ? "Signing in…" : "Sign in"}
          </button>
        </form>
      </Card>
    </PageContainer>
  );
}
