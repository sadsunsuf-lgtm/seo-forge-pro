export type SeoCheck = { label: string; passed: boolean; detail: string };
export type SeoScore = { score: number; checks: SeoCheck[] };

const MIN_WORDS = 600;
const MAX_KEYWORD_DENSITY = 3; // percent
const MAX_SENTENCE_WORDS = 25;

export function parseKeywords(input: string): string[] {
  const keywords = input.split(",").map((k) => k.trim().toLowerCase()).filter(Boolean);
  return [...new Set(keywords)];
}

const words = (text: string) => text.match(/[\p{L}\p{N}]+(?:['’][\p{L}]+)*/gu) ?? [];

function countKeyword(text: string, keyword: string): number {
  const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+");
  return (text.match(new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`, "giu")) ?? []).length;
}

/**
 * Scores a Markdown draft from 0 to 100 with simple rules measured on the text.
 * It does not predict a position in search results.
 */
export function scoreDraft(markdown: string, keywordInput: string): SeoScore {
  const headings = [...markdown.matchAll(/^(#{1,6})\s+(.+)$/gm)].map((m) => ({ level: m[1].length, text: m[2] }));
  const body = markdown
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/\]\([^)]*\)/g, "]") // keep link text, drop addresses
    .replace(/^#{1,6}\s+(.+)$/gm, "$1.")
    .replace(/[*_`>|]/g, " ");
  const total = words(body).length;
  if (total === 0) return { score: 0, checks: [] };

  const results: (SeoCheck & { weight: number; share: number })[] = [];
  // share: how much of the weight is earned, from 0 to 1
  const add = (weight: number, share: number, label: string, detail: string) =>
    results.push({ weight, share, label, detail, passed: share === 1 });

  const keywords = parseKeywords(keywordInput);
  if (keywords.length > 0) {
    const counts = keywords.map((keyword) => ({ keyword, count: countKeyword(body, keyword) }));
    const used = counts.filter((c) => c.count > 0);
    const missing = counts.filter((c) => c.count === 0).map((c) => c.keyword);
    add(30, used.length / keywords.length, "Uses your keywords",
      missing.length ? `Missing: ${missing.join(", ")}` : `All ${keywords.length} found`);

    const headingText = headings.map((h) => h.text).join("\n");
    const inHeadings = keywords.filter((k) => countKeyword(headingText, k) > 0).length;
    add(15, inHeadings > 0 ? 1 : 0, "Keyword in a heading", `${inHeadings} of ${keywords.length} in headings`);

    const densest = counts
      .map((c) => ({ ...c, density: (c.count * words(c.keyword).length * 100) / total }))
      .sort((a, b) => b.density - a.density)[0];
    add(15, used.length > 0 && densest.density <= MAX_KEYWORD_DENSITY ? 1 : 0, "Keywords not overused",
      used.length ? `Highest: "${densest.keyword}" at ${densest.density.toFixed(1)}%` : "No keywords used");
  }

  const h1 = headings.filter((h) => h.level === 1).length;
  add(10, h1 === 1 ? 1 : 0, "One main title", `${h1} found`);
  const h2 = headings.filter((h) => h.level === 2).length;
  add(10, Math.min(h2 / 2, 1), "At least 2 sections", `${h2} found`);
  add(10, Math.min(total / MIN_WORDS, 1), `At least ${MIN_WORDS} words`, `${total} words`);

  const sentences = body.split(/[.!?۔]+(?:\s|$)|\n{2,}|\n\s*[-+\d]/).map((s) => words(s).length).filter((n) => n > 0);
  const average = sentences.reduce((sum, n) => sum + n, 0) / sentences.length;
  add(10, average <= MAX_SENTENCE_WORDS ? 1 : 0, "Easy to read sentences", `${Math.round(average)} words on average`);

  const weight = results.reduce((sum, r) => sum + r.weight, 0);
  const earned = results.reduce((sum, r) => sum + r.weight * r.share, 0);
  return {
    score: Math.round((earned / weight) * 100),
    checks: results.map(({ label, passed, detail }) => ({ label, passed, detail })),
  };
}
