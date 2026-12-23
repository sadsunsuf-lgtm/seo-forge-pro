import { afterEach, describe, expect, it, vi } from "vitest";
import { createVisitorLimiter } from "./visitor-limit";

const HOUR = 3_600_000;
const START = 1_000 * HOUR;
afterEach(() => vi.unstubAllEnvs());

describe("visitor limit", () => {
  it("gives each visitor 3 tries a day by default", () => {
    const use = createVisitorLimiter();
    expect([1, 2, 3].map(() => use("a", START))).toEqual([2, 1, 0].map((left) => ({ ok: true, left })));
    expect(use("a", START + HOUR)).toMatchObject({ ok: false, error: expect.stringContaining("You have used") });
    expect(use("b", START + HOUR).ok).toBe(true);
    expect(use("a", START + 24 * HOUR).ok).toBe(true);
  });

  it("stops everyone at the total for the site, and refused tries do not count", () => {
    vi.stubEnv("VISITOR_RUNS_PER_DAY", "1");
    vi.stubEnv("SITE_RUNS_PER_DAY", "2");
    const use = createVisitorLimiter();
    expect(use("a", START).ok).toBe(true);
    expect(use("a", START).ok).toBe(false);
    expect(use("b", START).ok).toBe(true);
    expect(use("c", START)).toMatchObject({ ok: false, error: expect.stringContaining("This site") });
  });

  it("can be turned off with 0, and ignores wrong settings", () => {
    vi.stubEnv("SITE_RUNS_PER_DAY", "0");
    expect(createVisitorLimiter()("a", START).ok).toBe(false);
    for (const wrong of ["", "-1", "many"]) {
      vi.stubEnv("SITE_RUNS_PER_DAY", wrong);
      expect(createVisitorLimiter()("a", START).ok).toBe(true);
    }
  });
});
