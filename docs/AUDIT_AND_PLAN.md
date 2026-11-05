# Chalpy AI — Production Audit & Fix Plan

Audit date: 2026-11-05. Scope: whole repo (Next.js 16 app, API routes, Prisma schema, embed widget, landing site).
Baseline: `tsc --noEmit` passes; ESLint reports 52 errors / 29 warnings (mostly `any`).

Severity: **P0** = security hole or core feature broken on live · **P1** = feature broken / wrong behaviour · **P2** = UX, responsiveness, polish.

---

## 1. Root causes (why it "doesn't work properly on live")

1. **There are no real workspaces.** `store/WorkspaceContext.tsx:10` hardcodes `workspace-1` for *every* user. All users share the same chatbots, files and guardrails. The DB has no `Workspace` model or user→data ownership.
2. **No API route checks who is calling.** Every `/api/*` route trusts a `workspaceId` query param. Anyone on the internet can list, edit or delete any chatbot, file or guardrail, and can download private knowledge files.
3. **The owner's LLM API key leaks to every website visitor.** The public widget calls `GET /api/chatbots/[id]`, which returns `apiKey` in plaintext (and `ChatWidget.tsx:67` even `console.log`s it). The landing page claims "AES-256 encrypted, never exposed on frontend" — untrue today.
4. **Vector search is broken.** `lib/chat-handler.ts:46` computes `distance < 0.8 AS distance` (a boolean) and orders by it, so retrieval returns arbitrary chunks. It's also built with string concatenation (SQL injection via `knowledgeIds`/`workspaceId`).
5. **Indexing is fire-and-forget across HTTP.** `/api/upload` calls `fetch(NEXTAUTH_URL/api/index-document)`. On Vercel this fails or times out silently (wrong URL, cold start, function timeout), so files stay `processing` forever and status never becomes `failed`.
6. **The playground doesn't test the real bot.** `useChat.sendMessage` never sends provider/model/apiKey, so `/api/chat` always falls back to the server's own `GROQ_API_KEY` — which is also an open, unauthenticated proxy to your Groq key.
7. **Tailwind v4 theme isn't wired.** `globals.css` has no `@theme`/`@config`, so `bg-card`, `text-foreground`, `border-border`, `text-muted-foreground`, `bg-primary`, etc. generate no CSS. Pages compensate with hardcoded `bg-gray-800`/`text-white`, which is why styling is inconsistent.
8. **Embed widget blocks the host site.** `public/widget.min.js` injects a fixed, transparent 320×440 iframe that swallows clicks even when the chat is closed, never resizes, has no mobile full-screen mode, and hardcodes `chalpy-ai.vercel.app`.

---

## 2. Findings by module

### Backend / data (P0–P1)
| # | Sev | Issue | Where |
|---|---|---|---|
| B1 | P0 | No auth on any API route; trusts client `workspaceId` | `app/api/**` |
| B2 | P0 | No Workspace model; mock workspace for all users | `prisma/schema.prisma`, `store/WorkspaceContext.tsx` |
| B3 | P0 | `apiKey` stored plaintext and returned to public widget | `schema.prisma:184`, `api/chatbots/[id]/route.ts`, `ChatWidget.tsx:31,67` |
| B4 | P0 | SQL injection: raw string SQL in chat + indexing | `lib/chat-handler.ts:43-52`, `api/index-document/route.ts:59-69` |
| B5 | P0 | `/api/chat` uses server `GROQ_API_KEY` for anyone | `api/chat/route.ts:11` |
| B6 | P0 | Upload/delete/index endpoints don't check file ownership; delete by arbitrary IDs | `api/upload/*`, `api/index-document` |
| B7 | P1 | Vector distance returns boolean; ordering meaningless | `lib/chat-handler.ts:46` |
| B8 | P1 | Indexing via self-HTTP call; no `failed` status; no retry | `api/upload/route.ts:56` |
| B9 | P1 | Conversation memory ignored (`history` never passed to any provider) | `lib/ai-router.ts` |
| B10 | P1 | Guardrails stored but never applied to the prompt | `lib/chat-handler.ts` |
| B11 | P1 | Chatbot's own `systemPrompt`/`role` never used in the prompt | `lib/chat-handler.ts:71` |
| B12 | P1 | Bot with no knowledge files returns 400 — can't chat at all | `lib/chat-handler.ts:18` |
| B13 | P1 | `status` (draft/active/paused) not enforced for public chat | `api/public/chat/[chatbotId]` |
| B14 | P1 | Provider errors (bad key, rate limit) crash the stream with no message | `lib/chat-handler.ts:112` |
| B15 | P1 | Chatbot PUT: guardrail IDs not scoped to workspace; config update not scoped | `api/chatbots/[id]/route.ts` |
| B16 | P1 | `findUnique` with non-unique `workspaceId` filter; 404 checked after use | `api/chatbots/[id]`, `api/guardrails/[id]` |
| B17 | P1 | Chunk→File relation has no cascade; Configuration orphan cleanup manual | `schema.prisma:104,138` |
| B18 | P1 | `/api/reset` returns 200 on invalid token; no password min-length server-side | `api/reset/route.ts` |
| B19 | P1 | Register/forgot: no rate limit, email not normalised, HTML injection in emails (`name` unescaped) | `api/register`, `lib/constants.ts htmlTemplate` |
| B20 | P1 | `/invalid` page doesn't exist (verify/reset redirect there) | `(auth)/verify`, `(auth)/reset` |
| B21 | P1 | Logout never calls `signOut()`; no logout button anywhere | `store/AuthContext.tsx:139` |
| B22 | P1 | OAuth users with an existing email account hit `OAuthAccountNotLinked` with no message | `lib/auth.ts` |
| B23 | P2 | Prisma logs every query in production | `lib/prisma.ts:10` |
| B24 | P2 | Dead code: `/api/vector-search`, `lib/vector-search.ts` (Supabase RPC not used) | |
| B25 | P2 | `.md` uploads rejected (browsers send empty MIME); `cleanPdfText` strips all non-ASCII | `api/upload`, `lib/constants.ts:490` |
| B26 | P2 | Upload filename not sanitised in storage path | `api/upload/route.ts:27` |
| B27 | P2 | Outdated/invalid model IDs (e.g. `claude-3-sonnet`); "Groq" labelled "X AI" with Grok icon | `lib/constants.ts:174,204` |

### Dashboard app (P1–P2)
| # | Sev | Issue | Where |
|---|---|---|---|
| F1 | P1 | Create/Save don't await API; success toast shows even on failure; redirect before save completes | `hooks/useChatbot.tsx:173-206`, `chatbot/[id]/page.tsx:63` |
| F2 | P1 | After creating, Deploy step shows `data-bot-id="new"` and Playground link `/chatbot/new/playground` | `chatbot/[id]/page.tsx:346,401` |
| F3 | P1 | Editing a bot: AI model step shows default Groq model, not saved one; changing provider keeps old model | `AIModelStep.tsx:19-34` |
| F4 | P1 | Guardrails/knowledge lists load once on mount; never refresh; guardrail list never clears to empty | `useGuardrails.tsx:22,38`, `useKnowledgeBase.tsx:70` |
| F5 | P1 | Knowledge base: status (processing/ready/failed) never shown; progress bar hardcoded 55% on every row; skeleton hides list during upload | `knowledge-base/page.tsx` |
| F6 | P1 | Guardrail create/update/delete toast success before request finishes | `guardrails/page.tsx:46-69` |
| F7 | P1 | Settings page is entirely fake (no save, fake billing, fake API key) | `settings/page.tsx` |
| F8 | P1 | Dashboard stats & charts are hardcoded mock data | `dashboard/page.tsx:17-43` |
| F9 | P1 | Chatbot delete has no confirmation | `ChatbotCard.tsx:43` |
| F10 | P1 | Playground "Reset" clears greeting too; tokens show for stale message; memory badge always green | `playground/page.tsx`, `useChat.tsx:313` |
| F11 | P1 | `useChat` sends stale `messages` (closure) as history; `__META__` split breaks if marker spans chunks | `hooks/useChat.tsx:51,114` |
| F12 | P1 | System-prompt constraint chips: removing a chip doesn't remove its text | `SystemPromptStep.tsx:63` |
| F13 | P1 | ThemeCustomizer logo previews don't resync on async load; base64 logos stored in DB uncapped | `ThemeCustomizer.tsx:25-54` |
| F14 | P2 | Theme toggle exists but is never rendered; no working light mode | `ThemeToggle.tsx`, `globals.css` |
| F15 | P2 | `SidebarProvider` created per page → sidebar remounts/flashes on every navigation | `SidebarContainer.tsx` |
| F16 | P2 | No user menu (name/avatar/logout) in sidebar; workspace name overflows collapsed rail | `AppSidebar.tsx` |
| F17 | P2 | Lots of duplicated logic (two near-identical stream readers in `useChat`) | `hooks/useChat.tsx` |

### Embed widget (P0–P1)
| # | Sev | Issue | Where |
|---|---|---|---|
| W1 | P0 | Widget fetches full private bot record (API key, system prompt, all workspace files) | `ChatWidget.tsx:31` |
| W2 | P1 | Transparent iframe blocks host page clicks when closed; never resizes | `public/widget.min.js` |
| W3 | P1 | `data-position` (script) and `theme.position` (DB) conflict | `widget.min.js`, `ChatWidget.tsx:78` |
| W4 | P1 | Send guard `!input.trim() && isMsgLoading` should be `||` → empty/double sends | `ChatWidget.tsx:50` |
| W5 | P1 | Crashes if `configuration` is null; no loading/error state | `ChatWidget.tsx:66` |
| W6 | P1 | Embed page wraps `WorkspaceProvider` → fires dashboard API calls on every visitor page load | `app/providers.tsx`, `v1/embed/page.tsx` |
| W7 | P1 | `isValidColor` uses browser-only `CSS.supports` (throws during SSR) | `lib/constants.ts:447` |
| W8 | P1 | Hardcoded domain `chalpy-ai.vercel.app` in script & deploy step | `widget.min.js`, `lib/constants.ts:281` |
| W9 | P2 | Mobile: no full-screen mode; 11px input triggers iOS zoom; ~22px tap targets; message animation delay grows with count (`i*0.15`) | `ChatWidget.tsx` |
| W10 | P2 | Dynamic Tailwind classes `w-${n}` never generated; links open inside iframe | `ChatWidget.tsx:73`, `MarkdownRenderer.tsx` |
| W11 | P2 | Embed has no CSP `frame-ancestors`; `X-Frame-Options: ALLOWALL` is invalid and set on wrong path (`/embed` not `/v1/embed`) | `next.config.ts` |

### Responsiveness (P2) — targets 360px+
- `PageHeader` title/actions row doesn't wrap (all pages).
- Chatbot editor header + nav buttons row overflows ("Previous / 6/6 / Playground / Save").
- `StepIndicator` 6 steps don't fit at 360px — needs horizontal scroll or compact mode.
- Settings `grid-cols-2` and 4-tab `TabsList` overflow.
- AI model provider cards fixed 180×180.
- ThemeCustomizer rows (`flex gap-5`, size/upload row) squeeze.
- Playground fixed `h-[600px]` + side panel stacks under chat on mobile with the chat cut off.
- Chatbot list skeleton `w-120` overflows.
- Footer row doesn't stack; Navbar hamburger 24px; FinalCTA padding too large.
- `main` has no `min-w-0` → wide code blocks push page horizontally.

### Landing site (P2)
- Dead `#demo` links; "Get Started" goes to `/dashboard` on desktop but `/auth` on mobile.
- Customization section looks interactive but isn't.
- Claims not backed by code (AES-256, URL ingestion, invented stats) — fix the code or soften copy.
- No SEO basics: Open Graph image, `metadataBase`, sitemap/robots.

---

## 3. Fix plan (in order)

**Phase 1 — Security & data foundation (P0)**
1. Add `Workspace` (+ `ownerId`) model; auto-create a workspace per user on first sign-in; replace the mock with the session's workspace.
2. Add `requireWorkspace()` server helper (getServerSession → workspace). Every dashboard API route derives `workspaceId` from the session, ignoring client params. Scope every query/update/delete by workspace.
3. Encrypt chatbot API keys (AES-256-GCM with `ENCRYPTION_KEY`); never return them to the client (return `hasApiKey` + masked last 4 chars; keep existing key if field left blank on edit).
4. New public endpoint `GET /api/public/bot/[id]` returning only safe widget fields (name, theme, launcher, status). Widget uses it.
5. Parameterised SQL (`$queryRaw` tagged template) for vector search and chunk insert.
6. Remove server-key fallback from `/api/chat`; playground chats via the bot's own config, auth-required.
7. Basic rate limiting on public chat, register, forgot, resend.
8. Escape all values in email template; normalise emails; validate passwords server-side; real `/invalid` page.

**Phase 2 — Core flows working end-to-end (P1)**
9. Fix vector search (real cosine distance, top-k, threshold), use bot's system prompt + role + tone + guardrails + memory history in all 7 providers; graceful provider errors streamed as a readable message.
10. Indexing runs in-process (`after()`/awaited in upload route) with `processing → ready | failed`; UI polls status and offers Retry.
11. Allow chatting without knowledge files (general bot honouring system prompt) instead of hard 400.
12. Enforce `active` status for public widget; draft/paused show a friendly message.
13. Chatbot create/edit: await saves, real error toasts, redirect to the new bot's Deploy step with real ID; AI model step reflects saved values; reset model on provider change; update model list to current IDs.
14. Rewrite `useChat` (single stream parser, functional history, robust `__META__` handling); playground reset keeps greeting.
15. Knowledge base: per-file status badges, real upload progress, rename-safe storage paths, `.md` MIME fallback.
16. Guardrails & delete flows: await API, confirmation dialogs, optimistic update with rollback.
17. Logout via `signOut()`; user menu in sidebar; OAuth account-linking error message.

**Phase 3 — Embed widget rewrite**
18. New `widget.js`: derives host from its own `src` (no hardcoded domain); iframe sized to launcher when closed and to panel when open via `postMessage`; full-screen on mobile (<480px); respects saved position; `async`/`defer` safe; no console noise.
19. Embed page: no dashboard providers, server-safe colour validation, loading/error/offline states, 16px input, 44px tap targets, links open in new tab, proper `Content-Security-Policy: frame-ancestors *` header on `/v1/embed/*`.

**Phase 4 — UI system & responsiveness**
20. Wire Tailwind v4 `@theme inline` tokens to the CSS variables; replace hardcoded gray/white classes with tokens; add proper light theme and render the theme toggle (persisted).
21. Move `SidebarProvider` into a `(dashboard)/layout.tsx` (no remounts) with `min-w-0`.
22. Responsive pass on every page listed in "Responsiveness" above (360 / 768 / 1024 / 1440).
23. Accessibility: labels/`htmlFor`, `aria-label` on icon buttons, keyboard-reachable chips/upload buttons.

**Phase 5 — Honest dashboard, settings, landing**
24. Dashboard: real counts (bots, files, guardrails, active bots) and a message counter (add `MessageLog` table written by public chat) instead of fake charts.
25. Settings: working profile name update + change password; remove fake billing/API-key sections (or mark "Coming soon").
26. Landing: fix dead links, consistent CTA (`/auth` or `/dashboard` by session), align copy with real features, metadata/OG/robots/sitemap.

**Phase 6 — Hardening & verification**
27. Prisma: cascades, indexes, `log` only in dev; remove dead code (`vector-search`), unused deps.
28. Fix lint errors; `next build` clean.
29. Run the app locally and click through every flow at mobile + desktop widths; test the embed snippet on a plain HTML page.

### Required from you before/while deploying
- New env vars: `ENCRYPTION_KEY` (32-byte hex) and optionally `NEXT_PUBLIC_APP_URL`.
- Run `prisma db push` (or migrate) against the production DB after Phase 1 — it adds the `Workspace` table and new columns. Existing data in `workspace-1` will be migrated to the first user who signs in (or to an email you specify).
- Existing stored chatbot API keys are plaintext; they will be encrypted on first save, or via a one-off script I'll include.

---

## Progress log

### Phase 1 — done and verified (2026-11-05)
- Real per-user `Workspace` (auto-created on first dashboard load). Legacy `workspace-1` data goes to `LEGACY_WORKSPACE_OWNER_EMAIL` if set (not to "whoever signs in first").
- Every dashboard API route uses `requireWorkspace()` (`lib/session.ts`); client `workspaceId` params are ignored.
- Chatbot API keys encrypted with AES-256-GCM (`lib/crypto.ts`); API returns only `hasApiKey` + `apiKeyPreview`. Blank key on edit keeps the saved key; switching provider requires a new key.
- Widget uses `GET /api/public/bot/[id]` (theme only) and `POST /api/public/chat/[id]` (rate-limited, bot id from URL).
- Parameterised SQL for vector search + chunk insert; cosine distance ordering (`lib/indexing.ts`).
- Indexing runs in-process via `after()`; files end `ready` or `failed`; `/api/index-document` is now an authenticated retry.
- `/api/chat` requires login and uses the bot's own provider/model/key, system prompt, role, tone, guardrails and memory. No server-key fallback.
- Auth: generic "incorrect email or password", verified-check after password, case-insensitive email, 8-char minimum, rate limits, escaped email templates, `/invalid` page, working `signOut`.
- Removed unauthenticated `/api/vector-search`.
- `WorkspaceProvider` moved to `app/(dashboard)/layout.tsx` (landing/auth/embed no longer fire dashboard requests).

**Verification:** `prisma db push` applied (additive: `Workspace` table, 2 indexes, cascade FKs). `next build` passes. A 25-check end-to-end script (temporary user, removed afterwards) passed signed-in/out access, cross-workspace isolation, key encryption, safe public endpoints, playground + widget chat, memory, upload → final status, and deletes.

**Found during testing (fixed):** chatbot update/delete used interactive transactions that exceeded Prisma's 5s limit on the ~1s-per-query Supabase link → switched to batched transactions. Groq's `llama-3.1-8b-instant` (the app default) is retired → model lists updated to IDs confirmed live (Groq: `openai/gpt-oss-20b`, `openai/gpt-oss-120b`, `qwen/qwen3.8-27b`; OpenAI list checked against the account). Embedding client no longer retries for ~100s on provider errors.

**External blockers (not code):**
- HuggingFace Inference returns "Purchase pre-paid credits" → every upload ends `failed` and no knowledge is retrieved. Likely a main cause of the live app "not working".
- The OpenAI key is valid but has `credit_balance_exhausted`, so it can't replace HF without topping up.
- Deploy tip: put the Vercel functions in the same region as Supabase (`ap-southeast-1` → Vercel `sin1`); each query currently costs ~1s round-trip from elsewhere.

### Free-to-run change (2026-11-05)
Goal: the app must cost nothing to operate (portfolio project).
- **Embeddings now run locally** (`lib/embeddings.ts`): `Xenova/bge-small-en-v1.5` via `@huggingface/transformers` + ONNX Runtime — same model and 384 dims as before, no API key, no credits, no rate limits. Model (~34MB) downloads from the HF Hub on first use and is cached (`/tmp` on Vercel). Queries use bge's retrieval prefix.
- Removed `@langchain/community` and `@huggingface/inference` (only used for paid embeddings; `@langchain/community` also caused an npm peer-dependency conflict). `HUGGINGFACE_API_KEY` is no longer used.
- `next.config.ts`: ONNX packages kept external; only Linux x64 binaries are shipped (~45MB; all platforms ~290MB would exceed Vercel's 250MB limit) and explicitly traced into the 4 routes that embed text.
- Groq listed first with a "Free tier" badge and key link; it's the default provider (`openai/gpt-oss-20b`).
- Running cost: Vercel Hobby + Supabase Free + Resend Free + local embeddings = $0. Chatbot owners bring their own LLM key (Groq is free).
- Verified: 25/25 end-to-end checks incl. upload → `ready` → grounded answer from the document.
- Trade-off: the first request on a cold serverless instance spends a few seconds loading the model.

### Phase 2 — done and verified (2026-11-05)
- **Knowledge base:** per-file status badges (Indexing / Ready / Failed), auto-refresh while indexing, Retry for failed files with a clear reason ("couldn't read any text…", HTTP 422), real upload progress, no fake placeholder rows, delete confirmation with optimistic removal + rollback, extension-based type check, keyboard-accessible drop zone.
- **Chatbot editor:** creating a bot lands on its Deploy step with the real embed code (no more `data-bot-id="new"`); the save button shows "Saving…" instead of blanking the page; failed saves keep the user's input; embed snippet uses the current origin; removed the fake "API token" panel; new bots default to `active`.
- **Status enforced:** draft/paused bots are hidden in the widget and `/api/public/chat` returns 403; the owner's playground still works. Deploy step shows a warning with "Set active".
- **Guardrails:** create/update/delete wait for the API, toasts reflect the real result, dialog stays open on failure, delete confirmation.
- **Chatbot card:** delete confirmation, real provider/model label (removed fake "1.2k conversations"), no link-inside-button markup.
- **System prompt:** constraint chips are read from the prompt (persist after reload) and removing one removes its line; persona templates ask before replacing an existing prompt; real buttons instead of clickable badges.
- **Theme:** logo previews follow the saved theme; logo uploads limited to image types under 250KB.
- **Playground:** correct memory badge, token card only after a reply, Edit shortcut, mobile layout (chat no longer cut off), source list shows indexing state.
- **Auth/navigation:** Google/GitHub sign-in now returns to `/dashboard` (it used to land back on `/auth`); signed-in users visiting `/auth` go to the dashboard; `?verified=true` and NextAuth `?error=` codes show readable messages; sidebar account menu with Settings + Sign out.
- **Layout:** shared `main` gets `min-w-0` (fixed the editor rendering at 570px on a 375px phone); compact step indicator on mobile; page headers wrap.
- **Verified:** typecheck + build pass; 25/25 API end-to-end checks; browser walkthrough at 375px and desktop (knowledge base, retry, delete confirm, chatbot list, deploy step, set active → save → public widget answers, prompt chips, account menu, sign out, OAuth error toast). All test data removed.

### Phase 3 — done and verified (2026-11-05)
- **Loader (`public/widget.min.js`) rewritten:** host derived from the script's own URL (no hardcoded domain); one iframe per bot (duplicate snippets ignored); iframe is launcher-sized (76px) while closed so the host page stays clickable, 380×640 panel when open, full-screen on phones (<480px) with host scroll locked; follows the saved position; inactive/unknown bots never appear; Escape on the host page closes the chat; messages checked by origin + source. Old snippets (`data-background`, `data-position`) keep working.
- **Widget (`ChatWidget`) rewritten:** reports its needed size to the loader; theme colours/gradient/fonts validated before use (no `url()` injection); light/dark-aware bubbles; online/offline state; 16px input (no iOS zoom); 40px tap targets; aria labels, `role=dialog`, Escape to close; safe-area padding on phones; message animation no longer delays by index; links open in a new tab; "Powered by Chalpy AI" link.
- **Embed route:** skips global providers (no NextAuth session polling, auth context or toasts on customer sites); transparent page; `noindex`.
- **Headers:** `/v1/embed/*` → `frame-ancestors *`; every other route → `X-Frame-Options: DENY` + `frame-ancestors 'none'` (clickjacking protection) + `nosniff`; loader cached 5 min; public bot config `max-age=0, s-maxage=30` so design changes show up quickly.
- **Verified** on a plain HTML page served from another origin: host buttons next to the closed launcher stay clickable; open → 380×640; chat answered with a markdown link; close shrinks back to 76px; phone width → full-screen + scroll lock, close restores; saved position (top-left) overrides `data-position`; draft bot stays hidden; headers checked with curl; 25/25 API checks; build passes. Test data removed.

### Phase 4 — done and verified (2026-11-05)
- **Root cause fixed:** none of the theme utilities (`bg-card`, `bg-popover`, `bg-sidebar`, `text-muted-foreground`, …) were being generated, because Tailwind v4 had no `@theme` mapping and the v3 `tailwind.config.ts` is ignored. Cards, menus and the mobile sidebar drawer had no surface colour. Added `@theme inline` tokens, a class-based `dark` variant and the `tw-animate-css` import (dialog/menu animations). Removed the dead v3 config and `tailwindcss-animate`.
- **Light + dark themes** with a header toggle; choice saved in localStorage and applied by an inline `<head>` script before paint (no flash); dark is the default. Toasts follow the theme. Landing and auth pages keep the dark brand look in both modes; the embed page forces a neutral `color-scheme` so it stays transparent on any site.
- **~400 hard-coded gray/white classes** in the dashboard replaced with tokens (script + manual review); status colours get darker shades in light mode; shared UI primitives (dialog, select, tabs, switch, slider, popover, menus) use popover/muted/accent tokens.
- **Dashboard shell:** sidebar provider moved to `app/(dashboard)/layout.tsx` (no remount/flash between pages; collapsed state remembered); sticky top bar with sidebar toggle, mobile logo and theme toggle; content max-width; mobile drawer closes after navigating.
- **Responsive:** content-aware card grids (no more 220px cards beside the sidebar), editor/theme grids switch to 2 columns only at `xl`, AI provider tiles responsive, page frame clips transient horizontal overflow.
- **Accessibility:** labels/aria for every control the scan found (tone/status/model selects, memory/guardrail switches, colour pickers + hex fields, sliders, preview and playground inputs/buttons); provider tiles expose `aria-pressed`.
- **Verified:** light and dark checked on chatbot list, editor (incl. theme customizer), knowledge base, playground (markdown reply); no horizontal overflow at 360px on dashboard, chatbot list, editor, playground, guardrails, knowledge base, landing; settings still overflows (rewritten in Phase 5); mobile drawer opens with a solid background and closes on navigation; accessibility scan clean on editor, guardrails, knowledge base, playground; clickjacking header confirmed (even same-origin framing is blocked); 25/25 API checks; build passes; test data removed.

### Phase 5 — done and verified (2026-11-05)
- **Usage tracking:** new `MessageLog` table (one row per answered message: bot, source widget/playground, random conversation id, estimated tokens; no message text). Written after each reply streams; failures never affect the chat. Pushed to the database (additive: 1 table, 2 indexes, FK) and verified: widget + playground messages counted, 2 conversations distinguished, tokens recorded, dashboard charts live.
- **Dashboard:** real totals (chatbots/active, documents ready, guardrails), messages and conversations for the last 7 days with change vs the previous 7, theme-aware charts with empty states, "Getting started" checklist until the workspace is set up, per-bot weekly message counts on chatbot cards (dashboard + chatbot list). New `GET /api/stats`.
- **Settings rebuilt (no more fake billing/API keys):** profile name (session updates live), workspace rename, light/dark appearance, change password (or set one for Google/GitHub accounts), real usage numbers, delete account with type-your-email confirmation (removes storage files, bots, documents, vectors, usage, workspace, user). New `GET/PATCH/DELETE /api/account`, `POST /api/account/password`, `PATCH /api/workspace`.
- **Landing:** no dead `#demo` links; optional live demo (`NEXT_PUBLIC_DEMO_BOT_ID` embeds a real bot and "Try the live demo" opens it via the new `window.ChalpyWidget.open()`; otherwise "See how it works"); "Get started" always goes to `/auth` (signed-in users land on the dashboard); honest copy (no URL ingestion, no "satisfaction" analytics, no invented performance stats, "free to use / bring your own key"); customization showcase now actually works (colour, font, position); 40px menu button, menu closes on tap, full-width hero buttons and stacked footer on phones.
- **SEO:** `metadataBase`, title template with per-page titles, Open Graph/Twitter cards with `thumbnail.png`, theme-color, `robots.txt` (private areas disallowed), `sitemap.xml`.
- **Bug found and fixed:** the auth middleware redirected every public file (robots.txt, sitemap.xml, images) to `/auth` for signed-out visitors, which also broke social previews. Matcher now skips any path with a file extension; protected pages still redirect (verified with curl).
- **Verified:** dashboard degrades cleanly without the table; chat still works; settings at 360px (was 426px) — rename, workspace rename, wrong/short/correct password, sign-in with the new password, delete account via UI (signed out, all data gone); landing has no dead links or overflow at 360px; robots/sitemap/OG image reachable; 25/25 API checks; build passes.

### Phase 6 — done and verified (2026-11-05)
- **Security updates:** Next.js 16.0.7 → **16.4.3** (fixes critical RCE advisories in the image optimizer / `use cache`, several middleware-bypass and DoS issues); `npm audit fix` for next-auth, axios and transitive packages. Production advisories 19 → 4. Remaining: `next-auth` v4's bundled `@auth/core`/`cookie` (the critical one is in the Email magic-link provider, not used here) and `csv-parse` (`columns` option, not used; fix needs a major upgrade).
- **Bug fixed:** a session whose user was deleted (e.g. account deleted on another device) made every API return 500 (foreign-key error creating a workspace). Now returns `401 SESSION_EXPIRED` and the dashboard signs out cleanly.
- **Document text quality:** `cleanText` no longer flattens newlines (paragraph-aware chunking works again) and `cleanPdfText` no longer strips accented/non-English characters.
- **Lint:** 81 problems at the start of the project → **0** (`npm run lint`), including the stricter rules in eslint-config-next 16.4: typed APIs instead of `any`, no setState copies in effects (settings form keeps only unsaved drafts), no ref writes during render, pure render in the sidebar skeleton.
- **Dead code removed:** unused hooks (`useBrowserStorage`, `useIsMobile`, `useOnlineStatus`), the unused tabs component, `DEPLOYED_URL`/`defaultAIModel`/`removeNoise` constants, 9 unused types, `@types/bcrypt` and `@types/nodemailer`.
- **Sign-in form:** labels linked to inputs, autocomplete hints, show-password button label, 8-character hint on sign-up, readable social-button hover, clearer "check your inbox" screen.
- **Preview:** launcher logo sized correctly (dynamic Tailwind classes replaced).
- **README** rewritten: features, stack, architecture diagram, Supabase setup (pgvector + bucket), env vars, embed usage, Vercel deployment.
- **Verified on Next 16.4.3:** typecheck, lint 0, build; 25/25 API checks; all pages render server- and client-side; robots/sitemap/OG/widget public, dashboard pages protected; embed on a separate-origin page (76px closed, `ChalpyWidget.open()` → 380×640, host Escape closes); deleted-user session → 401 → signed out; database left clean.

### Deployment fix (2026-11-05)
- **Vercel build failure reproduced** (fresh clone, `npm ci --ignore-scripts` like Vercel's newer npm, no env vars): `next build` imports every API route while collecting page data, and `lib/mail.ts` / `lib/supabase.ts` created their clients at import time, so a missing `RESEND_API_KEY` or Supabase variable for that deployment (e.g. Preview deployments when variables are scoped to Production) crashed the whole build.
- **Fix:** Resend and Supabase clients are created on first use. Missing Resend config now just logs and skips the email; missing Supabase config throws a clear error only when storage is used. Build verified with zero env vars.
- The `install-scripts ... not yet covered by allowScripts` warnings are harmless here: `npm run build` runs `prisma generate` itself, and onnxruntime-node's script only installs optional extras (GPU builds). Largest functions ≈ 96 MB (limit 250 MB).

### Product upgrade: builder, conversations, quality analytics (2026-11-05) — done and verified
- **Builder never loses work:** autosaved draft per chatbot (localStorage, API key excluded), restored on return with a "Restored your unsaved changes · Discard / Keep editing" banner and a "Draft saved" indicator; cleared on save.
- **No more leaving the builder:** Guardrails step creates guardrails inline (dialog + 6 one-click templates, auto-enabled for the bot); Knowledge step uploads inline (drag & drop, progress, live indexing status, search, new files auto-selected).
- **Conversation starters:** per-bot welcome message + up to 4 suggested questions (chips) in the widget, playground and live preview.
- **Quality signals per answer:** response time, document passages used, answered vs. "didn't know" (no relevant passages or a don't-know reply), visitor 👍/👎 (`POST /api/public/feedback`), optional transcript (`saveTranscripts`, on by default, per bot; widget shows "Chats may be saved to improve answers").
- **Conversations inbox** (`/conversations`): grouped conversations, filters (bot, 7/30/90 days, needs attention, rated helpful), question search, transcript view with badges and a shortcut to add documents for unanswered questions.
- **Dashboard:** answer quality (satisfaction, answer rate, avg response time) and Knowledge gaps (recurring unanswered questions, linked to the inbox). Usage older than 90 days is pruned automatically to stay within free database limits.
- **DB change (additive, applied):** `Chatbot.saveTranscripts`, `Configuration.welcomeMessage/suggestedQuestions`, `MessageLog.question/answer/latencyMs/answered/sourcesUsed/feedback` + index.
- **Bug found and fixed:** a user's first dashboard visit fires several API calls at once and each could create a workspace (the real account got two, 0.6 s apart; data stayed in the oldest, which the app always uses). Creation now takes a per-user Postgres advisory lock; 8 concurrent first requests → exactly 1 workspace (3/3 runs).
- **Verified:** 25/25 core API checks, 24/24 new checks (quality signals, feedback, transcripts on/off, conversations API, stats quality and gaps); browser: draft save/restore/discard, inline guardrail template, inline upload auto-selected, starters in builder/playground/widget, widget 👍 and unanswered flow at phone width, Conversations page desktop + 360px, dashboard quality and gaps.

### Deployment fix: function size (2026-11-05)
- **Symptom:** Vercel rejected `api/chat` at 376 MB (limit 250 MB).
- **Cause:** on Linux x64, `onnxruntime-node`'s install script downloads NVIDIA CUDA/TensorRT GPU libraries by default (`linux/x64: ['cuda12']`) into the folder `next.config.ts` shipped with the embedding routes. Vercel functions are CPU-only, so this was dead weight. (Windows builds never download them, which is why local traces showed ~96 MB.)
- **Fix:** ship exactly the two CPU files (`onnxruntime_binding.node`, `libonnxruntime.so*`) and exclude `libonnxruntime_providers_*` for all routes; `.npmrc` sets `onnxruntime-node-install=skip` so the download doesn't happen at all (verified npm passes it to the script and the script reads it as skip). Verified with placeholder GPU files present: they are not traced; embedding routes ≈ 96 MB locally (~105 MB expected on Linux).
