# SEO_FORGE Pro

SEO_FORGE Pro writes the same blog post with two AI models, shows the drafts side by side, and asks a third AI model which one reads better.

## What it does

- Takes a blog topic and target keywords
- Writes one draft with Google Gemini and one with GPT-OSS 120B on Groq
- Picks a winner with a separate judge model, which reads both drafts without knowing who wrote them
- Gives each draft an SEO score out of 100, with the reasons
- Shows how long each model took and its tokens per second
- Exports the winning draft as an HTML file, ready to paste into WordPress, Webflow or Shopify. You can also copy or download either draft

## Tech stack

| Layer | Technology |
| :--- | :--- |
| App and API | Next.js 16 (App Router and API routes), React 19, TypeScript |
| Styling | Tailwind CSS 4, shadcn/ui, Lucide icons |
| Writers | `gemini-3.5-flash-lite` (Google), `openai/gpt-oss-120b` (Groq) |
| Judge | `qwen/qwen3.8-27b` (Groq), with `openai/gpt-oss-20b` as a backup |
| Tests | Vitest |

There is no separate backend. The API runs inside the Next.js app.

## Run it on your computer

You need Node.js 22 or newer, a [Gemini API key](https://aistudio.google.com/apikey) and a [Groq API key](https://console.groq.com/keys).

```bash
cd frontend
npm install
```

Copy `frontend/env.example` to `frontend/.env.local` and add your two keys. Never commit `.env.local`.

```bash
npm run dev
```

Open http://localhost:3000.

## Settings

| Name | Needed | Purpose |
| :--- | :--- | :--- |
| `GOOGLE_API_KEY` | Yes | Gemini API key |
| `GROQ_API_KEY` | Yes | Groq API key, for the second draft and the judge |
| `APP_ACCESS_CODE` | On a public site | Visitors must enter this code, so strangers cannot use up your API keys. Without it, a public site stays locked |
| `GEMINI_MODEL`, `GROQ_MODEL`, `JUDGE_MODEL` | No | Use other models, for example when one is retired |

## How the SEO score works

The score is measured from the text: your keywords are used, one is in a heading, none is overused (over 3%), there is one main title, at least 2 sections, at least 600 words, and sentences average 25 words or fewer. Without keywords, only the last four count.

It checks good writing habits. It does not predict your position in Google.

## API

`POST /api/evaluate/all`

```json
{ "topic": "How to start an AI career in Karachi", "keywords": "ai, python" }
```

Send the access code, URL-encoded, in the `x-access-code` header. The reply has both drafts with their scores and speed, and the verdict.

## Tests

```bash
cd frontend
npm test
```

There are 27 tests for the score, the access code, the judge and the API. They use stand-ins for the AI models, so they need no keys.

## Deploy to Vercel

Import the repository, set the **Root Directory** to `frontend`, and add `GOOGLE_API_KEY`, `GROQ_API_KEY` and a long, random `APP_ACCESS_CODE` as environment variables.

## Known limits

- AI drafts can contain mistakes. Check the facts before you publish.
- Everyone shares one access code. There are no user accounts, and there is no limit on wrong guesses, so use a long code.
- Drafts are not saved. They are gone when you close the page.
- The judge is a Groq preview model, which can change or be retired at short notice.
