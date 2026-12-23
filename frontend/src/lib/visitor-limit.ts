const DAY_MS = 24 * 60 * 60 * 1000;

const setting = (name: string, fallback: number) => {
  const text = process.env[name]?.trim();
  const value = Number(text);
  return text && Number.isInteger(value) && value >= 0 ? value : fallback;
};

export type VisitorLimit = { ok: true; used: number; left: number } | { ok: false; error: string };

const COOKIE = "seo_forge_tries";
const today = () => new Date().toISOString().slice(0, 10);

export function readTriesCookie(header: string | null): number {
  const match = header?.match(new RegExp(`(?:^|;\\s*)${COOKIE}=(\\d{4}-\\d{2}-\\d{2})\\.(\\d{1,4})(?:;|$)`));
  return match && match[1] === today() ? Number(match[2]) : 0;
}

export const triesCookie = (used: number) =>
  `${COOKIE}=${today()}.${used}; Path=/api; Max-Age=86400; HttpOnly; Secure; SameSite=Strict`;

/**
 * Counts what visitors use, in memory. Each Vercel instance keeps its own count and forgets it
 * when it stops, so a cookie also remembers each visitor's tries. Someone can clear the cookie,
 * so spending limits in the Google and Groq accounts are the real protection.
 */
export function createVisitorLimiter() {
  let dayStart = 0;
  let total = 0;
  const visitors = new Map<string, number>();

  /** `alreadyUsed` is the count that the visitor's own browser remembers. */
  return function use(visitor: string, alreadyUsed = 0, now = Date.now()): VisitorLimit {
    if (now - dayStart >= DAY_MS) {
      dayStart = now;
      total = 0;
      visitors.clear();
    }
    const perVisitor = setting("VISITOR_RUNS_PER_DAY", 3);
    const used = Math.max(visitors.get(visitor) ?? 0, alreadyUsed);
    if (used >= perVisitor) return { ok: false, error: "You have used today's free tries. Please come back tomorrow." };
    if (total >= setting("SITE_RUNS_PER_DAY", 30)) {
      return { ok: false, error: "This site has reached its free tries for today. Please come back tomorrow." };
    }
    visitors.set(visitor, used + 1);
    total += 1;
    return { ok: true, used: used + 1, left: perVisitor - used - 1 };
  };
}
