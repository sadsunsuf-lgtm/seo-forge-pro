import { NextResponse } from "next/server";
import { checkAccess } from "@/lib/access";
import { judge, writeWithGemini, writeWithGroq } from "@/lib/ai";
import type { EvaluateResponse } from "@/lib/types";

export const maxDuration = 120;

const MAX_TOPIC = 300;
const MAX_KEYWORDS = 300;

const fail = (status: number, code: string, error: string) => NextResponse.json({ code, error }, { status });

export async function POST(req: Request) {
  const access = checkAccess(req.headers.get("x-access-code"));
  if (access === "not-set-up") {
    return fail(503, "not-set-up", "This site is locked. The owner needs to set APP_ACCESS_CODE on the server.");
  }
  if (access === "wrong-code") return fail(401, "access", "Enter the correct access code to use this site.");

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

  const [gemini, groq] = await Promise.all([writeWithGemini(topic, keywords), writeWithGroq(topic, keywords)]);
  const drafts = { gemini, groq };
  const result: EvaluateResponse = { drafts, verdict: await judge(topic, drafts) };
  return NextResponse.json(result);
}
