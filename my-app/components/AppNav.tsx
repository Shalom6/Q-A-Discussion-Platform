"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { btnGhostClass, btnPrimaryClass, btnSecondaryClass } from "@/components/ui";

type Me = {
  id: string;
  username: string;
  displayName: string;
  role: string;
} | null;

const navPublic = [
  { href: "/", label: "Home" },
  { href: "/channels", label: "Channels" },
  { href: "/search", label: "Search" },
];

function navLinkClass(href: string, pathname: string) {
  const active = href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
  return [
    "rounded-lg px-3 py-2 text-sm font-medium transition",
    active
      ? "bg-zinc-900 text-white shadow-sm dark:bg-zinc-100 dark:text-zinc-900"
      : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100",
    "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600",
  ].join(" ");
}

export function AppNav() {
  const pathname = usePathname();
  const [me, setMe] = useState<Me | undefined>(undefined);
  const [backendError, setBackendError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const r = await fetch("/api/auth/me", { credentials: "include" });
    const j = (await r.json().catch(() => ({}))) as { user?: Me; error?: string };
    if (!r.ok) {
      setMe(null);
      setBackendError(typeof j.error === "string" ? j.error : null);
      return;
    }
    setBackendError(null);
    setMe(j.user ?? null);
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh, pathname]);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST", credentials: "include" });
    setMe(null);
    void refresh();
  }

  // Until `/api/auth/me` resolves, treat as unauthenticated so sign-in links render without a misleading signed-out flash.
  const showGuestAuth = !me;

  return (
    <>
      <header className="sticky top-0 z-50 border-b border-zinc-200/80 bg-white/90 backdrop-blur-md dark:border-zinc-800/80 dark:bg-zinc-950/90">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:gap-4 sm:px-6">
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-3 sm:gap-6">
            <Link
              href="/"
              className="shrink-0 text-base font-semibold tracking-tight text-zinc-900 dark:text-white"
            >
              Channel Q&amp;A
            </Link>
            <nav className="flex flex-wrap items-center gap-1" aria-label="Main">
              {navPublic.map(({ href, label }) => (
                <Link key={href} href={href} className={navLinkClass(href, pathname)}>
                  {label}
                </Link>
              ))}
              {showGuestAuth && (
                <>
                  <Link href="/login" className={navLinkClass("/login", pathname)}>
                    Sign in
                  </Link>
                  <Link href="/signup" className={navLinkClass("/signup", pathname)}>
                    Sign up
                  </Link>
                </>
              )}
              {me?.role === "ADMIN" && (
                <Link href="/admin" className={navLinkClass("/admin", pathname)}>
                  Admin
                </Link>
              )}
            </nav>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {me ? (
              <>
                <span className="hidden max-w-[10rem] truncate text-sm text-zinc-600 sm:inline dark:text-zinc-400">
                  <span className="sr-only">Signed in as </span>
                  {me.displayName}
                </span>
                <button type="button" onClick={() => void logout()} className={btnGhostClass}>
                  Sign out
                </button>
              </>
            ) : (
              <>
                <Link href="/login" className={btnSecondaryClass}>
                  Sign in
                </Link>
                <Link href="/signup" className={btnPrimaryClass}>
                  Sign up
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {backendError && (
        <div
          className="border-b border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-100"
          role="alert"
        >
          <div className="mx-auto flex max-w-5xl flex-wrap items-start justify-between gap-3 sm:px-6">
            <p className="min-w-0 flex-1 leading-relaxed">
              <strong className="font-semibold">Backend issue: </strong>
              {backendError}
            </p>
            <button
              type="button"
              onClick={() => setBackendError(null)}
              className="shrink-0 rounded-lg border border-amber-300 px-2 py-1 text-xs font-medium text-amber-900 hover:bg-amber-100 dark:border-amber-700 dark:text-amber-100 dark:hover:bg-amber-900/50"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}
    </>
  );
}
