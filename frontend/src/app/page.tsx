"use client"

import { useRef, useState } from "react"
import ReactMarkdown from "react-markdown"
import remarkGfm from "remark-gfm"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { AlertCircle, CheckCircle2, Copy, Download, FileText, Lock, Search, Sparkles, Trophy } from "lucide-react"
import { pickWinner, type Draft, type EvaluateResponse, type WriterId } from "@/lib/types"

const WRITERS: { id: WriterId; label: string }[] = [
  { id: "gemini", label: "Draft A: Google Gemini" },
  { id: "groq", label: "Draft B: Groq" },
]
const nameOf = (id: WriterId) => (id === "gemini" ? "Draft A" : "Draft B")

const escapeHtml = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")

function downloadHtml(topic: string, html: string) {
  const page = `<!DOCTYPE html>\n<html lang="en">\n<head><meta charset="utf-8"><title>${escapeHtml(topic)}</title></head>\n<body>\n${html}\n</body>\n</html>\n`
  const url = URL.createObjectURL(new Blob([page], { type: "text/html" }))
  const link = document.createElement("a")
  link.href = url
  link.download = `${topic.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "").slice(0, 60) || "post"}.html`
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export default function Home() {
  const [topic, setTopic] = useState("")
  const [keywords, setKeywords] = useState("")
  const [accessCode, setAccessCode] = useState("")
  const [showCode, setShowCode] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")
  const [result, setResult] = useState<(EvaluateResponse & { topic: string; savedOn?: string }) | null>(null)
  const draftElements = useRef<Partial<Record<WriterId, HTMLDivElement | null>>>({})

  const winner = result ? pickWinner(result) : null
  const best = winner ? result?.drafts[winner] : undefined

  const handleGenerate = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!topic.trim() || loading) return
    setLoading(true)
    setError("")
    setNotice("")
    setResult(null)
    try {
      const response = await fetch("/api/evaluate/all", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          // Header values must be plain ASCII
          ...(accessCode ? { "x-access-code": encodeURIComponent(accessCode) } : {}),
        },
        body: JSON.stringify({ topic, keywords }),
      })
      const data = await response.json()
      if (!response.ok) {
        setError(data.error || "Something went wrong. Please try again.")
        if (data.code === "limit") {
          const { example } = await import("@/lib/example")
          if (example) setResult(example)
        }
        return
      }
      setResult({ ...data, topic: topic.trim() })
      if (typeof data.triesLeft === "number") {
        setNotice(`You have ${data.triesLeft} free ${data.triesLeft === 1 ? "try" : "tries"} left today.`)
      }
    } catch {
      setError("The server did not answer. Check your connection and try again.")
    } finally {
      setLoading(false)
    }
  }

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setNotice("Copied.")
    } catch {
      setNotice("Your browser did not allow copying. Select the text and copy it by hand.")
    }
  }

  const exportDraft = (id: WriterId) => {
    const element = draftElements.current[id]
    if (element && result) downloadHtml(result.topic, element.innerHTML)
  }

  return (
    <main className="min-h-screen bg-[#050505] text-white p-4 sm:p-8 font-sans">
      <div className="max-w-7xl mx-auto">

        {/* HEADER */}
        <div className="flex flex-col sm:flex-row gap-6 sm:justify-between sm:items-center mb-8 sm:mb-12 border-b border-zinc-800 pb-8">
          <div>
            <div className="flex items-center gap-2 text-orange-500 font-bold text-[10px] tracking-[.4em] mb-2 uppercase">
              <Sparkles className="w-3 h-3" /> Content Factory AI
            </div>
            <h1 className="text-4xl sm:text-5xl font-black italic tracking-tighter text-white">SEO_FORGE <span className="text-zinc-600 not-italic">Pro</span></h1>
          </div>
          <Button onClick={() => winner && exportDraft(winner)} disabled={!winner} className="h-11 rounded-full bg-orange-600 text-white hover:bg-orange-700 px-8 font-bold shadow-lg shadow-orange-900/20">
            <Download className="w-4 h-4 mr-2" /> {winner ? `Export ${nameOf(winner)} for WordPress` : "Export for WordPress"}
          </Button>
        </div>

        {/* INPUT PANEL */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8 sm:mb-12">
          <form onSubmit={handleGenerate} className="md:col-span-2 space-y-4 bg-zinc-900/20 p-5 sm:p-8 rounded-[2rem] border border-zinc-800">
            <label htmlFor="topic" className="flex items-center gap-3 text-zinc-400 mb-2 font-bold uppercase tracking-widest text-[10px]">
              <FileText className="w-4 h-4 text-orange-500" /> Blog Topic
            </label>
            <Input
              id="topic"
              maxLength={300}
              placeholder="Ex: How to start an AI career in Karachi"
              className="bg-black border-zinc-700 h-14 rounded-xl text-white placeholder:text-zinc-600 focus:border-orange-500"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
            />
            <label htmlFor="keywords" className="flex items-center gap-3 text-zinc-400 mt-6 mb-2 font-bold uppercase tracking-widest text-[10px]">
              <Search className="w-4 h-4 text-emerald-500" /> Target Keywords, separated by commas
            </label>
            <Input
              id="keywords"
              maxLength={300}
              placeholder="ai, python, remote jobs"
              className="bg-black border-zinc-700 h-14 rounded-xl text-white placeholder:text-zinc-600 focus:border-emerald-500"
              value={keywords}
              onChange={(e) => setKeywords(e.target.value)}
            />
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 text-xs text-zinc-400">
              <span>Try it free a few times a day. No code needed.</span>
              {!showCode && (
                <button type="button" onClick={() => setShowCode(true)} className="underline hover:text-white cursor-pointer">
                  I have an access code
                </button>
              )}
            </div>
            {showCode && (
              <>
                <label htmlFor="access-code" className="flex items-center gap-3 text-zinc-400 mt-6 mb-2 font-bold uppercase tracking-widest text-[10px]">
                  <Lock className="w-4 h-4 text-orange-500" /> Access Code, for unlimited use
                </label>
                <Input
                  id="access-code"
                  type="password"
                  autoComplete="current-password"
                  className="bg-black border-zinc-700 h-14 rounded-xl text-white focus:border-orange-500"
                  value={accessCode}
                  onChange={(e) => setAccessCode(e.target.value)}
                />
              </>
            )}
            <Button type="submit" disabled={loading || !topic.trim()} className="w-full mt-4 bg-white text-black h-16 rounded-xl font-black text-lg hover:bg-orange-500 hover:text-white transition-all">
              {loading ? "WRITING AND COMPARING..." : "FORGE SEO CONTENT"}
            </Button>
            {error && (
              <p role="alert" className="flex items-start gap-2 text-red-400 text-sm">
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" /> {error}
              </p>
            )}
          </form>

          <div className="bg-zinc-900/40 p-5 sm:p-8 rounded-[2rem] border border-zinc-800 flex flex-col justify-center">
            <span className="text-zinc-400 text-[10px] font-black uppercase tracking-widest italic">
              {result?.savedOn ? "Example " : ""}SEO Score{winner ? `: ${nameOf(winner)}` : ""}
            </span>
            {best?.ok ? (
              <>
                <div data-testid="score" className="text-6xl font-black italic text-orange-500 my-4">{best.seo.score}<span className="text-2xl text-zinc-500">/100</span></div>
                <ul className="pt-4 border-t border-zinc-800 space-y-3">
                  {best.seo.checks.map((check) => (
                    <li key={check.label} className={`flex items-start gap-2 text-xs ${check.passed ? "text-emerald-400" : "text-amber-400"}`}>
                      {check.passed ? <CheckCircle2 aria-label="Passed" className="w-3.5 h-3.5 mt-0.5 shrink-0" /> : <AlertCircle aria-label="Needs work" className="w-3.5 h-3.5 mt-0.5 shrink-0" />}
                      <span><span className="font-bold">{check.label}</span> <span className="text-zinc-400 break-words">({check.detail})</span></span>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <p className="text-zinc-400 text-sm mt-4">{loading ? "Measuring..." : "The score appears here after your drafts are written."}</p>
            )}
          </div>
        </div>

        <p role="status" className="text-sm text-zinc-400 min-h-5 mb-3">{notice}</p>

        {result?.savedOn && (
          <p data-testid="example" className="mb-6 rounded-2xl border border-amber-500/60 bg-amber-500/10 p-4 text-sm text-amber-200">
            <strong>Example, not your topic.</strong> This is a saved result from {result.savedOn} for the topic &quot;{result.topic}&quot;. The site wrote it with the same AI models.
          </p>
        )}

        {/* RESULTS */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {WRITERS.map(({ id, label }) => {
            const draft: Draft | undefined = result?.drafts[id]
            return (
              <Card key={id} data-testid={id} className={`bg-black rounded-[2rem] overflow-hidden min-w-0 py-0 gap-0 ${winner === id ? "ring-2 ring-orange-500" : "ring-zinc-800"}`}>
                <div className="bg-zinc-900/80 p-4 pl-6 border-b border-zinc-800 flex justify-between items-center gap-2">
                  <div className="min-w-0">
                    <h2 className="text-[11px] font-black text-orange-500 uppercase">{label}</h2>
                    {draft && <p className="text-[11px] text-zinc-400 truncate">{draft.model}</p>}
                    {draft?.ok && (
                      <p className="text-[11px] text-zinc-400">
                        {(draft.ms / 1000).toFixed(1)} s{draft.tokensPerSecond !== null && ` · ${draft.tokensPerSecond} tokens/s`} · SEO {draft.seo.score}/100
                      </p>
                    )}
                  </div>
                  {draft?.ok && (
                    <div className="flex shrink-0">
                      <Button variant="ghost" size="icon" aria-label={`Copy ${nameOf(id)}`} onClick={() => copy(draft.text)} className="text-zinc-400 hover:text-white"><Copy className="w-4 h-4" /></Button>
                      <Button variant="ghost" size="icon" aria-label={`Download ${nameOf(id)}`} onClick={() => exportDraft(id)} className="text-zinc-400 hover:text-white"><Download className="w-4 h-4" /></Button>
                    </div>
                  )}
                </div>
                <CardContent className="p-5 sm:p-8 h-[500px] overflow-y-auto">
                  {draft?.ok ? (
                    <div ref={(element) => { draftElements.current[id] = element }} className="prose prose-invert prose-orange max-w-none break-words">
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>{draft.text}</ReactMarkdown>
                    </div>
                  ) : draft ? (
                    <p className="flex items-start gap-2 text-red-400"><AlertCircle className="w-4 h-4 mt-1 shrink-0" /> {draft.error}</p>
                  ) : (
                    <p className="text-zinc-500">{loading ? "Writing..." : "Your draft will appear here."}</p>
                  )}
                </CardContent>
              </Card>
            )
          })}
        </div>

        {/* VERDICT */}
        {result && (
          <div data-testid="verdict" className="mt-8 sm:mt-12 bg-orange-700 text-white p-6 sm:p-10 rounded-[2rem] sm:rounded-[3rem] shadow-2xl flex flex-col md:flex-row gap-6 sm:gap-8 items-center border-4 border-white/10">
            <Trophy className="w-12 h-12 sm:w-16 sm:h-16 text-white shrink-0" />
            <div>
              <h2 className="text-xs font-black uppercase tracking-widest mb-2">
                {!result.verdict.ok ? "No verdict" : result.verdict.winner === "tie" ? "It is a tie" : `${nameOf(result.verdict.winner)} wins`}
              </h2>
              <p className="text-lg sm:text-2xl font-serif italic leading-snug">{result.verdict.reason}</p>
              {result.verdict.ok && <p className="text-xs mt-3">Judged by {result.verdict.model}, without knowing who wrote each draft.</p>}
            </div>
          </div>
        )}

      </div>
    </main>
  )
}
