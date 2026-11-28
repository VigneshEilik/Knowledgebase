# Knowbase: AI knowledge base for teams

Teams upload PDFs, Word and Excel files to a shared workspace and ask questions in plain language.
Answers stream in with citations to the exact file, page or sheet.

```
Vercel (Next.js)  ──►  Render (FastAPI)  ──►  Supabase Postgres + pgvector
  landing, auth,         parse → chunk →         workspaces, members, invites,
  chat, documents,       embed (fastembed,       documents, chunks, chats
  members, settings      on the server)
                              │
                              └─ top-k chunks (PII masked) ──► Groq ──► streamed answer + sources
```

**What leaves your servers:** only the top-k retrieved passages for each question, sent to Groq with
emails, phone numbers and ID numbers masked. Embeddings are computed on the backend; no embedding API sees your files.

## Features

**Product**
- Landing page, sign up / sign in / forgot & reset password, dark mode, responsive
- Workspaces (multi-tenant) with roles: **owner**, **admin**, **member**, plus email invites
  (an invited person joins automatically when they sign up or sign in with that email)
- Documents: drag-and-drop multi-upload with progress, background indexing (Indexing → Ready / Failed),
  search & filters, **Shared** (whole workspace, admins only) or **Private** (uploader only)
- Chat: streaming answers, Markdown, clickable citation chips, sources panel, conversation history,
  follow-up questions that understand context, stop / retry / copy

**RAG**
- PDF, DOCX, XLSX/XLSM, CSV parsing; Excel rows become `Column: value` text and are never split mid-row
- Hybrid retrieval (pgvector cosine + Postgres full-text) merged with Reciprocal Rank Fusion
- Follow-up questions rewritten into standalone search queries (fast Groq model)
- If nothing relevant is found, the LLM is not called

**Security**
- Every query is filtered by workspace membership + document visibility in SQL, before the LLM
- RLS enabled on all tables with no policies, so the browser cannot read data via Supabase's REST API
- PII masking before generation, prompt-injection guard in the system prompt
- Per-user rate limits (chat / upload), upload size and file-signature checks

## Project structure

```
backend/
  app/
    main.py                 FastAPI app, CORS, startup tasks
    config.py               settings (env vars)
    auth.py                 verifies Supabase access token
    workspace.py            X-Workspace-Id → membership + role check
    ratelimit.py            per-user sliding-window limiter
    routers/                account (/me, /workspaces) · workspace (members, invites)
                            documents · conversations · chat (/chat/stream, SSE)
    repositories/           workspaces.py · documents.py (search + ACL) · conversations.py
    ingestion/              parsers.py · chunker.py · pipeline.py (background indexing)
    retrieval/              embedder.py (fastembed) · retriever.py (hybrid RRF)
    generation/             redactor.py · prompts.py · groq_client.py (streaming + query rewrite)
  sql/schema.sql            full schema for a fresh project
  sql/migrations/           002_poc_to_saas.sql (upgrade from the POC schema; already applied to your DB)
  tests/                    offline unit tests
frontend/
  app/page.tsx              landing page
  app/(auth)/               login · signup · forgot-password · reset-password
  app/(app)/                chat · chat/[id] · documents · members · settings
  components/ui/            button, input, dialog, dropdown, badges, cards…
  components/app/           AppShell, Sidebar, WorkspaceSwitcher, UserMenu
  components/chat/          ChatView, MessageItem, Markdown, Composer, SourcesPanel
  components/documents/     UploadZone
  lib/                      api.ts (REST + SSE), workspace.tsx, supabase.ts, theme, toast
render.yaml                 Render blueprint
```

## Setup

### 1. Supabase
1. Create a project → **SQL Editor** → run [`backend/sql/schema.sql`](backend/sql/schema.sql).
2. **Authentication → URL Configuration**: set Site URL to your frontend URL and add
   `https://YOUR-APP.vercel.app/**` (and `http://localhost:3000/**`) to Redirect URLs. Confirmation and
   password-reset emails link back here.
3. Keys: Project URL + publishable/anon key (Connect → API keys), and the **Transaction pooler**
   connection string (port 6543) with your DB password (percent-encode special characters: `@`→`%40`, `#`→`%23`).

### 2. Groq
Create an API key at console.groq.com. Check the model names your key can use (`GROQ_MODEL`, `GROQ_FAST_MODEL`).

### 3. Run locally
```bash
# backend (Python 3.11+)
cd backend
python -m venv .venv && .venv\Scripts\activate      # macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
copy .env.example .env                               # fill in keys
uvicorn app.main:app --reload --port 8000

# frontend (Node 20+)
cd frontend
npm install
copy .env.local.example .env.local                   # fill in keys
npm run dev                                          # http://localhost:3000
```
Tests: `cd backend && python -m pytest -q`

## Deploy (Render + Vercel, free tiers)

### 1. Backend → Render
1. render.com → sign in with GitHub → **New + → Blueprint** → select this repo. Render reads [`render.yaml`](render.yaml).
2. Fill in the environment variables:

   | Variable | Value |
   |---|---|
   | `GROQ_API_KEY` | Groq API key |
   | `SUPABASE_URL` | `https://YOUR-PROJECT.supabase.co` |
   | `SUPABASE_ANON_KEY` | Supabase publishable / anon key |
   | `DATABASE_URL` | Supabase **Transaction pooler** URL (port 6543), password percent-encoded |
   | `ALLOWED_ORIGINS` | `http://localhost:3000` for now (updated in step 3) |

3. **Apply**, wait for **Live** (~5 min), then open `https://YOUR-BACKEND.onrender.com/health` → `{"status":"ok"}`.

### 2. Frontend → Vercel
1. vercel.com → **Add New → Project** → import this repo → **Root Directory: `frontend`**.
2. Environment variables:

   | Variable | Value |
   |---|---|
   | `NEXT_PUBLIC_SUPABASE_URL` | `https://YOUR-PROJECT.supabase.co` |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase publishable / anon key |
   | `NEXT_PUBLIC_API_URL` | Render URL, no trailing slash |
   | `NEXT_PUBLIC_APP_NAME` | *(optional)* product name, default "Knowbase" |

3. **Deploy** and copy the Vercel URL.

### 3. Connect them
- **Render → Environment:** `ALLOWED_ORIGINS=https://YOUR-APP.vercel.app,http://localhost:3000` (exact URL, no trailing slash).
- **Supabase → Authentication → URL Configuration:** Site URL = your Vercel URL; Redirect URLs =
  `https://YOUR-APP.vercel.app/**` and `http://localhost:3000/**`.
- **Supabase → Authentication → Sign In / Providers → Email:** keep **Confirm email** on in production.

### 4. Verify
Sign up → confirm email → upload a PDF (Indexing → Ready) → ask a question (streamed answer with citations) →
invite a second email and check it sees shared documents but not your private ones.

After that, every `git push` to `main` redeploys both Render and Vercel automatically.

### Troubleshooting

| Symptom | Fix |
|---|---|
| "Can't reach the server" | Render free instances sleep; the first request takes 30–60 s. Otherwise check `NEXT_PUBLIC_API_URL`. |
| CORS error in the browser console | `ALLOWED_ORIGINS` must exactly match the Vercel URL (https, no trailing `/`). |
| Changed a Vercel env var, nothing changed | `NEXT_PUBLIC_*` values are build-time: **Deployments → Redeploy**. |
| `password authentication failed` | Wrong DB password, or special characters not encoded (`@`→`%40`, `#`→`%23`, `%`→`%25`). |
| `Network is unreachable` (IPv6) | Use the **Transaction pooler** string, not "Direct connection". |
| Out of memory / restarts on Render | Free plan has 512 MB; upload smaller files or use a paid instance. |
| Email links open localhost | Set the Supabase **Site URL** to the Vercel URL. |
| Supabase stops responding | Free projects pause after ~7 idle days; click **Restore** in the dashboard. |

## Configuration (backend)

| Variable | Default | Notes |
|---|---|---|
| `GROQ_MODEL` | `openai/gpt-oss-120b` | Answer generation |
| `GROQ_FAST_MODEL` | `openai/gpt-oss-20b` | Rewrites follow-up questions |
| `TOP_K` | 5 | Passages sent to the LLM per question |
| `HISTORY_TURNS` | 6 | Previous messages used for follow-ups |
| `CHUNK_SIZE` / `CHUNK_OVERLAP` | 1200 / 150 | Characters |
| `CHAT_RATE_PER_MINUTE` / `UPLOAD_RATE_PER_MINUTE` | 20 / 30 | Per user |
| `MAX_UPLOAD_MB` | 10 | |
| `REDACT_PII` | true | Mask sensitive values before calling Groq |
| `EMBEDDING_MODEL` / `EMBEDDING_DIM` | `BAAI/bge-small-en-v1.5` / 384 | Changing requires updating `vector(384)` and re-indexing |

## Production notes & roadmap
- **Scale:** background indexing and rate limits are in-process. With more than one backend instance, move
  them to a queue (e.g. Redis + RQ/Celery) and Redis-based limits.
- **Hosting:** Render's free plan sleeps and has ~512 MB RAM. Use a paid instance for real users.
- **Invite emails:** invites are stored and auto-accepted on sign-in, but no email is sent. Add an email provider
  (Resend, SendGrid) to notify invitees.
- **Billing:** not included. Add Stripe subscriptions per workspace when you're ready to charge.
- **Not yet supported:** OCR for scanned PDFs, `.doc`/`.xls`, storing original files for download,
  numeric aggregation over Excel (totals/averages), SSO, audit logs, evaluation suite.
