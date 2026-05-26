export const LIMITS = {
  displayName: 50,
  passwordMin: 8,
  passwordMax: 72,
  channelName: 80,
  channelDescription: 500,
  postTitle: 200,
  postBody: 10000,
  replyBody: 10000,
  uploadMaxBytes: 5 * 1024 * 1024,
} as const;

export const ALLOWED_IMAGE_MIMES = new Set([
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
]);

export const VOTE_TARGET_POST = "POST";
export const VOTE_TARGET_REPLY = "REPLY";
export const ATTACHMENT_TARGET_POST = "POST";
export const ATTACHMENT_TARGET_REPLY = "REPLY";
