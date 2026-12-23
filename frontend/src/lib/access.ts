import { createHash, timingSafeEqual } from "node:crypto";

export type AccessResult = "owner" | "visitor" | "wrong-code";

/**
 * Someone with the right code has no limits. Someone without a code is a visitor.
 * `given` is URL-encoded by the page, because header values must be plain ASCII.
 */
export function checkAccess(given: string | null): AccessResult {
  if (process.env.NODE_ENV === "development") return "owner";
  if (!given) return "visitor";
  const expected = process.env.APP_ACCESS_CODE;
  if (!expected) return "wrong-code";
  const hash = (value: string) => createHash("sha256").update(value).digest();
  return timingSafeEqual(hash(given), hash(encodeURIComponent(expected))) ? "owner" : "wrong-code";
}
