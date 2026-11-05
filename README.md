# 🌩️ Chalpy AI — AI chatbots trained on your data

Chalpy AI lets anyone build a branded AI chatbot that answers from their own documents, powered by the AI model they choose, and embed it on any website with one line of code.

![Chalpy AI](./public/thumbnail.png)

**Free to run:** document search uses a local embedding model (no paid API), and each chatbot uses its owner's own AI key — Groq has a free tier. Hosting fits the free plans of Vercel, Supabase and Resend.

---

## ✨ Features

- **Knowledge base (RAG)** — upload PDF, Word, TXT, CSV or Markdown files. They are split into chunks, embedded with `bge-small-en-v1.5` (runs locally via ONNX) and stored in Postgres + pgvector. Answers are grounded in the most relevant passages.
- **Bring your own model** — Groq, OpenAI, Anthropic Claude, Google Gemini, Mistral, DeepSeek or Llama (via OpenRouter). Keys are **AES-256-GCM encrypted at rest** and never sent to the browser.
- **Six-step chatbot builder** — identity & tone, model, system prompt (persona templates, constraints, response formats), guardrails, knowledge, deploy.
- **Guardrails** — reusable rules injected into every conversation.
- **Full theming** — colours, gradient header, font, radius, logo, launcher icon/size, position, with a live preview.
- **Embeddable widget** — one `<script>` tag. The iframe is only as big as the launcher while closed (never blocks the host page), grows into a panel when opened and goes full-screen on phones.
- **Playground** — test a bot with its saved settings, see sources and token usage.
- **Dashboard** — real message and conversation stats for the last 7 days, per-bot counts, getting-started checklist.
- **Accounts** — email/password with verification and password reset, Google and GitHub sign-in, profile & workspace settings, account deletion.
- **Light & dark themes**, responsive down to 360px, keyboard and screen-reader friendly.

## 🧱 Tech stack

| Area | Tech |
| --- | --- |
| App | Next.js 16 (App Router), React 19, TypeScript |
| UI | Tailwind CSS v4, shadcn/ui (Radix), Motion, Recharts |
| Auth | NextAuth (credentials, Google, GitHub), bcrypt, JWT sessions |
| Data | PostgreSQL (Supabase) + pgvector, Prisma ORM |
| Files | Supabase Storage |
| AI | OpenAI, Anthropic, Google, Groq SDKs (streaming); `@huggingface/transformers` for local embeddings |
| Email | Resend |

## 🏗️ How it works

```mermaid
flowchart LR
    subgraph Dashboard
      U[Owner] -->|upload| UP[/api/upload/]
      U -->|configure| CB[/api/chatbots/]
    end
    UP --> ST[(Supabase Storage)]
    UP -->|after response| IDX[Extract → chunk → embed locally]
    IDX --> PG[(Postgres + pgvector)]

    subgraph Customer website
      V[Visitor] --> W[widget.min.js] --> IF[iframe /v1/embed/:id]
    end
    IF -->|GET theme| PB[/api/public/bot/:id/]
    IF -->|message| PC[/api/public/chat/:id/]
    PC -->|embed question, top-k search| PG
    PC -->|system prompt + guardrails + context| LLM[(Owner's AI provider)]
    LLM -->|stream| IF
```

- Every dashboard API route derives the workspace from the signed-in session — never from client input.
- The public widget endpoints only expose theme data; keys, prompts and files stay server-side. Public chat is rate-limited per visitor and per bot.
- Usage is logged as counts only (no message text) for the dashboard.

## 🚀 Run locally

**Requirements:** Node.js 20+, a free [Supabase](https://supabase.com) project, a free [Resend](https://resend.com) account (for verification emails).

1. **Clone and install**
   ```bash
   git clone https://github.com/Nikhil1602/chalpy-ai.git
   cd chalpy-ai
   npm install
   ```

2. **Supabase setup**
   - In the SQL editor run: `create extension if not exists vector;`
   - In Storage, create a **private** bucket named `knowledge-base`.

3. **Environment** — copy `.env.example` to `.env` and fill it in:

   | Variable | Purpose |
   | --- | --- |
   | `DATABASE_URL`, `DIRECT_URL` | Supabase Postgres connection strings |
   | `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | Storage access (server only) |
   | `NEXTAUTH_SECRET`, `NEXTAUTH_URL` | Auth (`NEXTAUTH_URL` = your app URL) |
   | `GOOGLE_CLIENT_ID/SECRET`, `GITHUB_CLIENT_ID/SECRET` | Optional social sign-in |
   | `RESEND_API_KEY`, `RESEND_FROM` | Verification and reset emails |
   | `ENCRYPTION_KEY` | Encrypts stored AI keys. Generate with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`. **Use the same value everywhere that shares the database.** |
   | `NEXT_PUBLIC_DEMO_BOT_ID` | Optional: an active bot shown as a live demo on the landing page |

4. **Create the tables and start**
   ```bash
   npx prisma db push
   npm run dev
   ```
   Open http://localhost:3000, sign up, upload a document, create a chatbot (a free Groq key works) and try it in the playground.

> The first document upload or chat downloads the ~34 MB embedding model once and caches it.

## 🌐 Embed a chatbot

From the chatbot's **Deploy** step, copy the snippet and paste it before `</body>`:

```html
<script src="https://YOUR-APP/widget.min.js" data-bot-id="BOT_ID" async></script>
```

Optional: open the chat from your own button with `window.ChalpyWidget.open("BOT_ID")`. The bot must be **Active** to appear.

## ☁️ Deploy (Vercel)

1. Import the repo in Vercel and add the same environment variables (`NEXTAUTH_URL` = your production URL, same `ENCRYPTION_KEY`).
2. Set the function region close to your database (e.g. Supabase `ap-southeast-1` → Vercel `sin1`).
3. Add your production URL to the Google/GitHub OAuth callback settings: `https://YOUR-APP/api/auth/callback/google` and `.../github`.

`next.config.ts` ships only the Linux ONNX runtime with the routes that embed text, keeping functions well under Vercel's 250 MB limit.

## 📜 Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run build` | Generate the Prisma client and build for production |
| `npm run start` | Run the production build |
| `npm run lint` | ESLint |

## 📁 Project structure

```
app/
  (auth)/          sign-in, verify, reset, invalid-link pages
  (dashboard)/     dashboard, chatbot builder & playground, guardrails, knowledge base, settings
  api/             REST routes (session-scoped) + api/public/* for the widget
  v1/embed/        the page rendered inside the widget iframe
components/        landing, dashboard, chatbot builder, widget, shadcn/ui
hooks/  store/     client data hooks and contexts
lib/               auth, encryption, RAG pipeline, AI provider router, rate limiting
prisma/            database schema
public/widget.min.js  the embed loader
docs/AUDIT_AND_PLAN.md  production-readiness audit and change log
```

---

Made by [Nikhil Barot](https://github.com/Nikhil1602) · [LinkedIn](https://www.linkedin.com/in/nikhil-barot-508968223/)
