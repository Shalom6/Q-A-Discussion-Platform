import type { SessionOptions } from "iron-session";

export type SessionData = {
  userId?: string;
};

/** iron-session requires a password (secret) of at least 32 characters; set `SESSION_SECRET` in the environment. */
function sessionPassword(): string {
  const p = (process.env.SESSION_SECRET ?? "").trim();
  if (p.length >= 32) {
    return p;
  }
  if (process.env.NODE_ENV !== "production") {
    console.warn(
      "[channel-qa] SESSION_SECRET is missing or shorter than 32 characters. Using a dev-only default. " +
        "Add SESSION_SECRET to .env (32+ random characters) before production.",
    );
    return "dev-only-channel-qa-session-secret-key!!";
  }
  throw new Error(
    "SESSION_SECRET must be at least 32 characters. Set it in your environment or .env file.",
  );
}

export function getSessionOptions(): SessionOptions {
  return {
    password: sessionPassword(),
    cookieName: "channel_qa_session",
    cookieOptions: {
      secure: process.env.NODE_ENV === "production",
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 14,
    },
  };
}
