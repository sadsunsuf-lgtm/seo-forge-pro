import { afterEach, describe, expect, it, vi } from "vitest";
import { createVisitorLimiter, readTriesCookie, triesCookie } from "./visitor-limit";

const HOUR = 3_600_000;
const START = 1_000 * HOUR;
afterEach(() => vi.unstubAllEnvs());

describe("visitor limit", () => {
  it("gives each visitor 3 tries a day by default", () => {
    const use = createVisitorLimiter();
    expect([1, 2, 3].map(() => use("a", 0, START))).toEqual([2, 1, 0].map((left) => ({ ok: true, used: 3 - left, left })));
    expect(use("a", 0, START + HOUR)).toMatchObject({ ok: false, error: expect.stringContaining("You have used") });
    expect(use("b", 0, START + HOUR).ok).toBe(true);
    expect(use("a", 0, START + 24 * HOUR).ok).toBe(true);
  });

  it("stops everyone at the total for the site, and refused tries do not count", () => {
    vi.stubEnv("VISITOR_RUNS_PER_DAY", "1");
    vi.stubEnv("SITE_RUNS_PER_DAY", "2");
    const use = createVisitorLimiter();
    expect(use("a", 0, START).ok).toBe(true);
    expect(use("a", 0, START).ok).toBe(false);
    expect(use("b", 0, START).ok).toBe(true);
    expect(use("c", 0, START)).toMatchObject({ ok: false, error: expect.stringContaining("This site") });
  });

  it("can be turned off with 0, and ignores wrong settings", () => {
    vi.stubEnv("SITE_RUNS_PER_DAY", "0");
    expect(createVisitorLimiter()("a", 0, START).ok).toBe(false);
    for (const wrong of ["", "-1", "many"]) {
      vi.stubEnv("SITE_RUNS_PER_DAY", wrong);
      expect(createVisitorLimiter()("a", 0, START).ok).toBe(true);
    }
  });

  it("believes the browser's count when the server has forgotten, but not a lower one", () => {
    const use = createVisitorLimiter();
    expect(use("a", 2, START)).toMatchObject({ ok: true, left: 0 });
    expect(use("a", 0, START).ok).toBe(false);
    expect(use("b", 3, START).ok).toBe(false);
  });

  it("reads back its own cookie, and ignores old or broken ones", () => {
    const cookie = triesCookie(2).split(";")[0];
    expect(readTriesCookie(`other=1; ${cookie}; more=2`)).toBe(2);
    for (const bad of [null, "", "seo_forge_tries=2020-01-01.3", "seo_forge_tries=abc", `x${cookie}`]) {
      expect(readTriesCookie(bad)).toBe(0);
    }
  });
});
