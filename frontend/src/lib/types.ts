import type { SeoScore } from "./seo-score";

export type WriterId = "gemini" | "groq";

export type Draft =
  | { ok: true; model: string; text: string; ms: number; tokensPerSecond: number | null; seo: SeoScore }
  | { ok: false; model: string; error: string };

export type Verdict =
  | { ok: true; model: string; winner: WriterId | "tie"; reason: string }
  | { ok: false; reason: string };

export type EvaluateResponse = { drafts: Record<WriterId, Draft>; verdict: Verdict; triesLeft?: number };

/** The draft to export: the judge's winner, or the best SEO score when there is no clear winner. */
export function pickWinner({ drafts, verdict }: EvaluateResponse): WriterId | null {
  if (verdict.ok && verdict.winner !== "tie" && drafts[verdict.winner].ok) return verdict.winner;
  const { gemini, groq } = drafts;
  if (gemini.ok && groq.ok) return groq.seo.score > gemini.seo.score ? "groq" : "gemini";
  if (gemini.ok) return "gemini";
  return groq.ok ? "groq" : null;
}
