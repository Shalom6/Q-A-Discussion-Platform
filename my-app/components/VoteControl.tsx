"use client";

import { useState } from "react";

type Props = {
  targetType: "POST" | "REPLY";
  targetId: string;
  initialUp: number;
  initialDown: number;
  initialNet: number;
  initialMy: number | null;
  disabled?: boolean;
};

const btn =
  "flex min-w-[3.25rem] items-center justify-center gap-1 rounded-lg border px-2.5 py-1.5 text-sm font-medium transition disabled:opacity-40";

export function VoteControl({
  targetType,
  targetId,
  initialUp,
  initialDown,
  initialNet,
  initialMy,
  disabled,
}: Props) {
  const [up, setUp] = useState(initialUp);
  const [down, setDown] = useState(initialDown);
  const [net, setNet] = useState(initialNet);
  const [my, setMy] = useState<number | null>(initialMy);
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  function applyLocal(nextMy: number | null) {
    let nextUp = up;
    let nextDown = down;
    if (my === 1) nextUp -= 1;
    if (my === -1) nextDown -= 1;
    if (nextMy === 1) nextUp += 1;
    if (nextMy === -1) nextDown += 1;
    setUp(nextUp);
    setDown(nextDown);
    setNet(nextUp - nextDown);
    setMy(nextMy);
  }

  async function commit(nextMy: number | null) {
    if (disabled || loading) return;
    const prev = { up, down, net, my };
    applyLocal(nextMy);
    setLoading(true);
    setErr(null);

    const r = await fetch("/api/votes", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ targetType, targetId, value: nextMy === null ? 0 : nextMy }),
    });

    if (!r.ok) {
      const j = await r.json().catch(() => ({}));
      setErr(typeof j.error === "string" ? j.error : "Vote failed");
      setUp(prev.up);
      setDown(prev.down);
      setNet(prev.net);
      setMy(prev.my);
    }
    setLoading(false);
  }

  return (
    <div
      className="shrink-0 rounded-xl border border-zinc-200 bg-zinc-50/80 p-2 dark:border-zinc-700 dark:bg-zinc-900/50"
      role="group"
      aria-label="Votes"
    >
      <div className="flex flex-col items-center gap-1">
        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={disabled || loading}
            aria-pressed={my === 1}
            aria-label={`Upvote, ${up} upvotes`}
            onClick={() => void commit(my === 1 ? null : 1)}
            className={`${btn} ${
              my === 1
                ? "border-emerald-500 bg-emerald-50 text-emerald-800 dark:border-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-200"
                : "border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50 dark:border-zinc-600 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
            }`}
          >
            <span aria-hidden>▲</span>
            <span className="tabular-nums">{up}</span>
          </button>
          <span
            className="min-w-[2.5rem] rounded-lg bg-white px-2 py-1.5 text-center text-sm font-semibold tabular-nums text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100"
            title="Net score"
          >
            {net}
          </span>
          <button
            type="button"
            disabled={disabled || loading}
            aria-pressed={my === -1}
            aria-label={`Downvote, ${down} downvotes`}
            onClick={() => void commit(my === -1 ? null : -1)}
            className={`${btn} ${
              my === -1
                ? "border-rose-500 bg-rose-50 text-rose-800 dark:border-rose-600 dark:bg-rose-950/50 dark:text-rose-200"
                : "border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50 dark:border-zinc-600 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
            }`}
          >
            <span aria-hidden>▼</span>
            <span className="tabular-nums">{down}</span>
          </button>
        </div>
        {disabled && (
          <span className="px-1 text-center text-[10px] font-medium uppercase tracking-wide text-zinc-400">
            Sign in to vote
          </span>
        )}
      </div>
      {err && <p className="mt-1 max-w-[10rem] text-center text-xs text-red-600 dark:text-red-400">{err}</p>}
    </div>
  );
}
