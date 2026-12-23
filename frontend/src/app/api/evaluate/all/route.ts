import { NextResponse } from "next/server";
import { checkAccess } from "@/lib/access";
import { judge, writeWithGemini, writeWithGroq } from "@/lib/ai";
import type { EvaluateResponse } from "@/lib/types";
import { createVisitorLimiter, readTriesCookie, triesCookie } from "@/lib/visitor-limit";

export const maxDuration = 120;

const MAX_TOPIC = 300;
const MAX_KEYWORDS = 300;

const takeVisitorTry = createVisitorLimiter();

const fail = (status: number, code: string, error: string) => NextResponse.json({ code, error }, { status });

export async function POST(req: Request) {
  const access = checkAccess(req.headers.get("x-access-code"));
  if (access === "wrong-code") {
    return fail(401, "access", "That access code is not correct. Clear it to continue as a visitor.");
  }

  let body: { topic?: unknown; keywords?: unknown } | null = null;
  try {
    body = await req.json();
  } catch {
    // handled below
  }
  const topic = typeof body?.topic === "string" ? body.topic.trim() : "";
  const keywords = typeof body?.keywords === "string" ? body.keywords.trim() : "";
  if (!topic) return fail(400, "input", "Enter a blog topic.");
  if (topic.length > MAX_TOPIC || keywords.length > MAX_KEYWORDS) {
    return fail(400, "input", `The topic and the keywords can each be at most ${MAX_TOPIC} characters.`);
  }

  const headers = new Headers();
  let triesLeft: number | undefined;
  if (access === "visitor") {
    // Vercel sets this header itself, so a visitor cannot fake it there
    const visitor = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
    const limit = takeVisitorTry(visitor, readTriesCookie(req.headers.get("cookie")));
    if (!limit.ok) return fail(429, "limit", limit.error);
    triesLeft = limit.left;
    headers.set("Set-Cookie", triesCookie(limit.used));
  }

  const [gemini, groq] = await Promise.all([writeWithGemini(topic, keywords), writeWithGroq(topic, keywords)]);
  const drafts = { gemini, groq };
  const result: EvaluateResponse = { drafts, verdict: await judge(topic, drafts), triesLeft };
  return NextResponse.json(result, { headers });
}
