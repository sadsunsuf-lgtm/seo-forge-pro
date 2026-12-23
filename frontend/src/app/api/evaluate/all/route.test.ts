import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { pickWinner, type Draft, type EvaluateResponse } from "@/lib/types";

const gemini = vi.fn();
const groq = vi.fn();
vi.mock("@google/genai", () => ({ GoogleGenAI: class { models = { generateContent: gemini }; } }));
vi.mock("groq-sdk", () => ({ default: class { chat = { completions: { create: groq } }; } }));

import { judge } from "@/lib/ai";
import { POST } from "./route";

const reply = (content: string) => ({ choices: [{ message: { content } }], usage: { completion_tokens: 100 } });
const isJudge = (request: { response_format?: unknown }) => Boolean(request.response_format);
const post = (body: unknown, headers: Record<string, string> = {}) =>
  POST(new Request("http://test/api", { method: "POST", headers, body: typeof body === "string" ? body : JSON.stringify(body) }));

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.stubEnv("GOOGLE_API_KEY", "g");
  vi.stubEnv("GROQ_API_KEY", "q");
  vi.stubEnv("APP_ACCESS_CODE", "");
  gemini.mockReset().mockResolvedValue({ text: "# Gemini draft", usageMetadata: { candidatesTokenCount: 100 } });
  groq.mockReset().mockImplementation(async (request) =>
    reply(isJudge(request) ? '{"winner":"tie","reason":"Both are clear."}' : "# Groq draft"));
});
afterEach(() => vi.unstubAllEnvs());

describe("access", () => {
  it("locks a public site until a code is set, and never calls the AI", async () => {
    vi.stubEnv("NODE_ENV", "production");
    expect((await post({ topic: "x" })).status).toBe(503);
    vi.stubEnv("APP_ACCESS_CODE", "کھولو secret");
    expect((await post({ topic: "x" })).status).toBe(401);
    expect((await post({ topic: "x" }, { "x-access-code": "wrong" })).status).toBe(401);
    expect(gemini).not.toHaveBeenCalled();
    expect(groq).not.toHaveBeenCalled();
    expect((await post({ topic: "x" }, { "x-access-code": encodeURIComponent("کھولو secret") })).status).toBe(200);
  });
});

describe("input", () => {
  it.each([["not json"], [{}], [{ topic: "  " }], [{ topic: 5 }], [{ topic: "a".repeat(301) }], [{ topic: "x", keywords: "k".repeat(301) }], ["null"]])(
    "refuses %j", async (body) => {
      expect((await post(body)).status).toBe(400);
      expect(gemini).not.toHaveBeenCalled();
    });
});

describe("drafts", () => {
  it("returns both drafts with a score, time and verdict", async () => {
    const data: EvaluateResponse = await (await post({ topic: "x", keywords: "draft" })).json();
    expect(data.drafts.gemini).toMatchObject({ ok: true, text: "# Gemini draft" });
    expect(data.drafts.groq).toMatchObject({ ok: true, text: "# Groq draft" });
    expect(data.drafts.gemini.ok && data.drafts.gemini.seo.score).toBeGreaterThan(0);
    expect(data.verdict).toMatchObject({ ok: true, winner: "tie" });
  });

  it("starts both writers at the same time", async () => {
    let release = () => {};
    gemini.mockReturnValue(new Promise((resolve) => { release = () => resolve({ text: "late" }); }));
    const pending = post({ topic: "x" });
    await vi.waitFor(() => expect(groq).toHaveBeenCalled());
    release();
    expect((await pending).status).toBe(200);
  });

  it("keeps the good draft when the other model fails, and hides the technical error", async () => {
    gemini.mockRejectedValue(Object.assign(new Error("secret detail"), { status: 404 }));
    const data: EvaluateResponse = await (await post({ topic: "x" })).json();
    expect(data.drafts.gemini).toMatchObject({ ok: false, error: expect.stringContaining("not available any more") });
    expect(JSON.stringify(data)).not.toContain("secret detail");
    expect(data.drafts.groq.ok).toBe(true);
    expect(data.verdict.ok).toBe(false);
    expect(pickWinner(data)).toBe("groq");
  });

  it("explains a missing key and an empty draft", async () => {
    vi.stubEnv("GOOGLE_API_KEY", "");
    groq.mockResolvedValue(reply(" "));
    const { drafts }: EvaluateResponse = await (await post({ topic: "x" })).json();
    expect(drafts.gemini).toMatchObject({ ok: false, error: "GOOGLE_API_KEY is not set on the server." });
    expect(drafts.groq.ok).toBe(false);
  });
});

describe("judge", () => {
  const draft = (text: string, score = 50): Draft =>
    ({ ok: true, model: "m", text, ms: 1, tokensPerSecond: 1, seo: { score, checks: [] } });
  const drafts = { gemini: draft("G".repeat(2000)), groq: draft("Q".repeat(2000)) };

  it.each([[0.1, "gemini"], [0.9, "groq"]])("maps the shuffled order back (%s)", async (random, winner) => {
    groq.mockResolvedValue(reply('{"winner":"1","reason":"Clear."}'));
    expect(await judge("x", drafts, () => random as number)).toMatchObject({ ok: true, winner });
  });

  it("reads the full drafts, hides the writers and uses a different model", async () => {
    await judge("x", drafts);
    const request = groq.mock.calls[0][0];
    const prompt = request.messages[0].content;
    expect(prompt).toContain("G".repeat(2000));
    expect(prompt).not.toMatch(/gemini|groq/i);
    expect(request.model).not.toMatch(/gpt-oss-120b|gemini/);
  });

  it("tries the backup judge, then gives no verdict instead of inventing one", async () => {
    groq.mockResolvedValueOnce(reply("broken")).mockResolvedValueOnce(reply('{"winner":"tie","reason":"Even."}'));
    expect(await judge("x", drafts)).toMatchObject({ ok: true, winner: "tie" });
    groq.mockReset().mockRejectedValue(new Error("down"));
    expect((await judge("x", drafts)).ok).toBe(false);
  });

  it("exports the winner, or the best score when there is no winner", () => {
    const pair = { gemini: draft("a", 90), groq: draft("b", 40) };
    expect(pickWinner({ drafts: pair, verdict: { ok: true, model: "j", winner: "groq", reason: "" } })).toBe("groq");
    expect(pickWinner({ drafts: pair, verdict: { ok: true, model: "j", winner: "tie", reason: "" } })).toBe("gemini");
    expect(pickWinner({ drafts: pair, verdict: { ok: false, reason: "" } })).toBe("gemini");
  });
});
