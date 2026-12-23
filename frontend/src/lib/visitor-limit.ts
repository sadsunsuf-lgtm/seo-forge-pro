const DAY_MS = 24 * 60 * 60 * 1000;

const setting = (name: string, fallback: number) => {
  const text = process.env[name]?.trim();
  const value = Number(text);
  return text && Number.isInteger(value) && value >= 0 ? value : fallback;
};

export type VisitorLimit = { ok: true; left: number } | { ok: false; error: string };

/**
 * Counts what visitors use, in memory. Each Vercel instance keeps its own count and forgets it
 * when it stops, so this slows misuse down but is not an exact limit. Spending limits in the
 * Google and Groq accounts are the real protection.
 */
export function createVisitorLimiter() {
  let dayStart = 0;
  let total = 0;
  const visitors = new Map<string, number>();

  return function use(visitor: string, now = Date.now()): VisitorLimit {
    if (now - dayStart >= DAY_MS) {
      dayStart = now;
      total = 0;
      visitors.clear();
    }
    const perVisitor = setting("VISITOR_RUNS_PER_DAY", 3);
    const used = visitors.get(visitor) ?? 0;
    if (used >= perVisitor) return { ok: false, error: "You have used today's free tries. Please come back tomorrow." };
    if (total >= setting("SITE_RUNS_PER_DAY", 30)) {
      return { ok: false, error: "This site has reached its free tries for today. Please come back tomorrow." };
    }
    visitors.set(visitor, used + 1);
    total += 1;
    return { ok: true, left: perVisitor - used - 1 };
  };
}
