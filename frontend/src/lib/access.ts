import { createHash, timingSafeEqual } from "node:crypto";

export type AccessResult = "ok" | "wrong-code" | "not-set-up";

/** `given` is URL-encoded by the page, because header values must be plain ASCII. On a public site the access code is required, so strangers cannot use up the owner's AI keys. */
export function checkAccess(given: string | null): AccessResult {
  const expected = process.env.APP_ACCESS_CODE;
  if (!expected) return process.env.NODE_ENV === "production" ? "not-set-up" : "ok";
  const hash = (value: string) => createHash("sha256").update(value).digest();
  return timingSafeEqual(hash(given ?? ""), hash(encodeURIComponent(expected))) ? "ok" : "wrong-code";
}
