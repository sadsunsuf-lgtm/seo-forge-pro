import { describe, expect, it } from "vitest";
import { parseKeywords, scoreDraft } from "./seo-score";

const check = (markdown: string, keywords: string, label: string) =>
  scoreDraft(markdown, keywords).checks.find((c) => c.label === label);

const filler = (words: number) =>
  Array.from({ length: words / 10 }, () => "This plain sentence has exactly ten simple words in it.").join(" ");
const good = `# AI careers in Karachi\n\n${filler(300)}\n\n## Learn Python\n\n${filler(300)} Try python and ai today.\n\n## Find remote jobs\n\nMany remote jobs exist.`;

describe("scoreDraft", () => {
  it("gives a complete draft full marks", () => {
    const result = scoreDraft(good, "ai, python, remote jobs");
    expect(result.checks.filter((c) => !c.passed)).toEqual([]);
    expect(result.score).toBe(100);
  });

  it("gives different drafts different scores", () => {
    expect(scoreDraft("Short text.", "ai").score).toBeLessThan(scoreDraft(good, "ai").score);
  });

  it("gives an empty draft 0", () => {
    expect(scoreDraft("", "ai")).toEqual({ score: 0, checks: [] });
    expect(scoreDraft("---", "").score).toBe(0);
  });

  it("finds whole words only", () => {
    expect(check("We said the rain fell.", "ai", "Uses your keywords")).toMatchObject({ passed: false, detail: "Missing: ai" });
    expect(check("Use AI, now.", "ai", "Uses your keywords")?.passed).toBe(true);
    expect(check("Learn C++ (fast).", "c++", "Uses your keywords")?.passed).toBe(true);
    expect(check("کراچی میں نوکری تلاش کریں۔", "نوکری", "Uses your keywords")?.passed).toBe(true);
  });

  it("notices missing and overused keywords", () => {
    expect(check(good, "python, golang", "Uses your keywords")?.detail).toBe("Missing: golang");
    expect(check("python ".repeat(50), "python", "Keywords not overused")?.passed).toBe(false);
    expect(check("Nothing here.", "python", "Keywords not overused")?.passed).toBe(false);
  });

  it("does not count keywords inside link addresses", () => {
    expect(check("Read [this](https://python.org/python).", "python", "Uses your keywords")?.passed).toBe(false);
  });

  it("leaves out the keyword checks when there are no keywords", () => {
    expect(scoreDraft(good, " , ").checks).toHaveLength(4);
    expect(scoreDraft(good, "").score).toBe(100);
  });

  it("notices long sentences and a wrong number of titles", () => {
    expect(check("word ".repeat(60), "", "Easy to read sentences")?.passed).toBe(false);
    expect(check("# One\n\n# Two\n\nText.", "", "One main title")?.passed).toBe(false);
  });

  it("does not read a list as one long sentence", () => {
    const list = Array.from({ length: 12 }, (_, i) => `- point number ${i} is short`).join("\n");
    expect(check(list, "", "Easy to read sentences")?.passed).toBe(true);
  });
});

it("cleans up keywords", () => {
  expect(parseKeywords(" AI, ai ,, Remote Jobs ")).toEqual(["ai", "remote jobs"]);
});
