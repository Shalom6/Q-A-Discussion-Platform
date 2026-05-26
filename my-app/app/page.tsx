import Link from "next/link";
import { Card, PageContainer, btnPrimaryClass, btnSecondaryClass, linkClass } from "@/components/ui";

const features = [
  { title: "Channels", text: "Organize questions by topic. Create a space or browse what exists." },
  { title: "Threads", text: "Reply to the post or nest under another reply—full conversation trees." },
  { title: "Votes", text: "Up, down, or clear your vote. One vote per item; authors can’t vote on themselves." },
  { title: "Screenshots", text: "Attach PNG, JPEG, or WebP (up to 5 MB) to posts and replies." },
  { title: "Search", text: "Text search, by author, leaderboards, and posts ranked by net score." },
];

export default function HomePage() {
  return (
    <PageContainer className="lg:max-w-4xl">
      <div className="mx-auto max-w-2xl text-center">
        <p className="text-sm font-medium uppercase tracking-wide text-blue-600 dark:text-blue-400">
          Programming Q&amp;A
        </p>
        <h1 className="mt-3 text-3xl font-bold tracking-tight text-zinc-900 sm:text-4xl dark:text-white">
          Ask, thread, and vote—in one place
        </h1>
        <p className="mt-4 text-lg leading-relaxed text-zinc-600 dark:text-zinc-400">
          Sign in to post, reply, vote, and upload images. Admins can moderate channels, content, and accounts when
          needed.
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link href="/channels" className={btnPrimaryClass}>
            Browse channels
          </Link>
          <Link href="/search" className={btnSecondaryClass}>
            Open search
          </Link>
        </div>
        <p className="mt-6 text-center text-sm text-zinc-600 dark:text-zinc-400">
          <Link href="/login" className={linkClass}>
            Sign in
          </Link>
          <span className="mx-2 text-zinc-400" aria-hidden>
            ·
          </span>
          <Link href="/signup" className={linkClass}>
            Create an account
          </Link>
        </p>
      </div>

      <div className="mx-auto mt-14 grid max-w-3xl gap-4 sm:grid-cols-2">
        {features.map((f) => (
          <Card key={f.title} className="p-5">
            <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">{f.title}</h2>
            <p className="mt-2 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">{f.text}</p>
          </Card>
        ))}
      </div>
    </PageContainer>
  );
}
