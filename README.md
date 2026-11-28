<div align="center">

# KnowledgeBase

**A multi-tenant AI knowledge base (RAG SaaS). Teams upload PDFs, Word and Excel files and get
accurate, cited answers in seconds.**

[**Live demo →**](https://knowledgebase-six-sepia.vercel.app)

[![CI](https://github.com/VigneshEilik/Knowledgebase/actions/workflows/ci.yml/badge.svg)](https://github.com/VigneshEilik/Knowledgebase/actions/workflows/ci.yml)

![Python](https://img.shields.io/badge/Python-3.11-3776AB?logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-009688?logo=fastapi&logoColor=white)
![Next.js](https://img.shields.io/badge/Next.js-15-000000?logo=nextdotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-pgvector-4169E1?logo=postgresql&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-Auth_%2B_DB-3FCF8E?logo=supabase&logoColor=white)
![Groq](https://img.shields.io/badge/LLM-Groq-F55036)

<img src="docs/screenshots/landing.png" alt="KnowledgeBase landing page" width="860" />

</div>

---

## Overview

Companies keep policies, handbooks, contracts and spreadsheets spread across folders, and finding an answer
means opening file after file. **KnowledgeBase** is a full-stack SaaS application that indexes those documents
and lets a team ask questions in plain language. Every answer **streams in real time** and **cites the exact
file, page or sheet** it came from.

I built it end to end as an AI/ML engineer: the RAG and LLM pipeline first (parsing, embeddings, hybrid
retrieval, grounded generation, cost optimisation), then the multi-tenant backend, database design, security
model, UI/UX and cloud deployment around it. It started as a proof of concept and became a production-style SaaS with workspaces,
roles, invitations, chat history, usage analytics and an admin console.

| | |
|---|---|
| **Live app** | https://knowledgebase-six-sepia.vercel.app |
| **Frontend** | Next.js 15 · React 19 · TypeScript · Tailwind CSS 4, deployed on Vercel |
| **Backend** | Python · FastAPI · Server-Sent Events, deployed on Render |
| **Data** | Supabase Postgres + pgvector · Supabase Auth |
| **AI** | Local embeddings (fastembed / BGE) · Groq LLMs (gpt-oss-120b / gpt-oss-20b) |

---

## Key features

**For end users**
- 📄 **Upload PDF, Word, Excel and CSV**: drag and drop, several files at once, live progress and indexing status
- 💬 **Chat with your documents**: streaming answers, Markdown formatting, clickable `[1]` citation chips that open the source passage
- 🧠 **Conversational memory**: follow-up questions like *"and for interns?"* are understood in context
- 🗂️ **Chat history**: conversations are saved, renamed automatically and can be deleted
- 🌗 **Polished UI**: landing page, auth flows, responsive layout and a light/dark theme

**For teams (multi-tenant SaaS)**
- 🏢 **Workspaces** with **owner / admin / member** roles and email invitations
- 🔒 **Document visibility**: *shared with the workspace* or *private to the uploader*
- 📊 **AI usage per workspace**: input and output tokens per member and per day

**For the platform operator**
- 🛡️ **Admin console**: every registered user (name, company, workspaces, sign-up and last sign-in), every
  workspace (owner, members, documents, chats) and **token consumption per workspace**, with a daily chart
  and CSV export

<p align="center">
  <img src="docs/screenshots/sign-in.png" alt="Sign-in page" width="49%" />
  <img src="docs/screenshots/sign-up-dark.png" alt="Sign-up page in dark mode" width="49%" />
</p>

---

## Architecture

```mermaid
flowchart LR
    U[User browser] -->|Next.js app| FE[Vercel<br/>Next.js 15 frontend]
    FE -->|JWT + workspace id<br/>REST / SSE| BE[Render<br/>FastAPI backend]
    FE -->|sign up / sign in| AUTH[Supabase Auth]
    BE -->|verify token| AUTH
    BE -->|SQL: tenancy, chunks,<br/>vectors, chats, usage| DB[(Supabase Postgres<br/>+ pgvector)]
    BE -->|top-k passages,<br/>PII-masked| LLM[Groq LLM]

    subgraph BE_INTERNAL[Backend pipeline]
      P[Parse PDF/DOCX/XLSX] --> C[Chunk] --> E[Embed locally<br/>fastembed BGE-small]
    end
```

### How a question is answered

1. **Authorise:** verify the Supabase JWT and check workspace membership (`X-Workspace-Id`).
2. **Rewrite:** a fast LLM turns a follow-up into a standalone search query using the chat history.
3. **Retrieve (hybrid):** pgvector cosine search **plus** Postgres full-text search, merged with
   **Reciprocal Rank Fusion**. Access rules are applied **inside the SQL**, so the LLM never sees a passage
   the user isn't allowed to read.
4. **Protect:** mask emails, phone numbers, ID and account numbers in the retrieved text.
5. **Generate:** stream the answer from Groq over **Server-Sent Events**, citing sources as `[n]`.
6. **Record:** save the conversation, keep only the cited sources, and log token usage for analytics.

If nothing relevant is found, the LLM isn't called at all, which saves cost and prevents made-up answers.

---

## Engineering highlights

These are the design decisions I'd point a reviewer to:

| Area | What I did and why |
|---|---|
| **Retrieval quality** | Hybrid search (vectors + keyword) with RRF. Embeddings catch meaning; full-text catches exact IDs and codes (e.g. `EMP-1042`). Each chunk is embedded with its source context ("contextual chunking"). |
| **Spreadsheet handling** | Excel rows are converted into self-describing text (`Column: value; …`) and are never split mid-row, so tabular data stays answerable. |
| **Data privacy** | Documents are embedded **on the server** (no embedding API). Only the top-k passages go to the LLM, after PII masking. A prompt-injection guard treats documents as data, not instructions. |
| **Multi-tenant security** | Tenancy and visibility are enforced in every SQL query. Row-Level Security is enabled with no policies, so Supabase's public API can't read tables from the browser. |
| **Streaming UX** | FastAPI streams SSE events (`meta → delta → done`). The client parses the stream with `fetch` + `ReadableStream`, supports **Stop**, and saves partial answers. |
| **Reliability on small servers** | Diagnosed production out-of-memory crashes during parallel uploads; fixed them with serialised background indexing, smaller ONNX batches and a single inference thread, and on restart documents left mid-indexing are marked as failed. |
| **Cost optimisation** | Measured token usage per call and tuned the model's reasoning effort: follow-up rewrites dropped from **~180 to ~30 output tokens** with equal or better results. |
| **Observability** | Every LLM call records input, output and reasoning tokens per workspace and user; a dependency-free SVG chart shows daily usage, with a table view for accessibility. |
| **Abuse protection** | Per-user rate limits, upload size limits, file-signature checks (renamed or corrupt files are rejected) and email-verified sign-up. |
| **Database evolution** | Versioned SQL migrations moved the live POC schema to the multi-tenant schema **without losing existing data**. |

---

## Tech stack

| Layer | Technologies |
|---|---|
| **Frontend** | Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS 4, react-markdown, lucide-react |
| **Backend** | Python 3.11, FastAPI, Pydantic v2, psycopg 3 (connection pooling), Server-Sent Events |
| **AI / RAG** | fastembed (ONNX, `BAAI/bge-small-en-v1.5`), pgvector (HNSW index), Postgres full-text search, Groq API |
| **Document parsing** | pdfplumber, python-docx, pandas + openpyxl |
| **Auth and data** | Supabase Auth (email + password, confirmation, password reset), Supabase Postgres |
| **DevOps** | GitHub Actions CI, Vercel (frontend), Render Blueprint as infrastructure-as-code (backend), auto-deploy on push to `main`, custom SMTP for auth emails |
| **Testing** | pytest unit tests (parsing, chunking, PII masking), plus end-to-end API checks against Supabase + Groq during development |

---

## Data model

```mermaid
erDiagram
    workspaces ||--o{ workspace_members : has
    workspaces ||--o{ workspace_invites : has
    workspaces ||--o{ documents : contains
    documents  ||--o{ chunks : "split into"
    workspaces ||--o{ conversations : has
    conversations ||--o{ messages : contains
    workspaces ||--o{ usage_events : "billed to"

    chunks {
      vector embedding "384-dim, HNSW"
      tsvector content_tsv "full-text"
      text visibility "private | workspace"
    }
    usage_events {
      int input_tokens
      int output_tokens
      int reasoning_tokens
    }
```

---

## API overview

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/me` | Current user and workspaces (auto-accepts pending invites) |
| `POST` | `/workspaces` | Create a workspace |
| `GET / POST / DELETE` | `/documents` | List, upload (background indexing), delete |
| `POST` | `/chat/stream` | Ask a question; streamed SSE answer with sources |
| `GET / PATCH / DELETE` | `/conversations/{id}` | Chat history |
| `GET / POST / PATCH / DELETE` | `/workspace/members`, `/workspace/invites` | Team management |
| `GET` | `/workspace/usage` | Workspace token usage (owners/admins) |
| `GET` | `/admin/overview` | Platform-wide users, workspaces and usage (platform admins) |

Interactive docs are available at `/docs` (OpenAPI / Swagger) when the backend is running.

---

## Project structure

```
backend/
  app/
    main.py              FastAPI app, CORS, startup tasks
    auth.py              Supabase JWT verification
    workspace.py         tenant context + role checks
    routers/             account · workspace · documents · conversations · chat (SSE) · admin
    repositories/        SQL data access: workspaces, documents (search + ACL), conversations, usage, admin
    ingestion/           parsers · chunker · background pipeline
    retrieval/           local embedder · hybrid retriever (RRF)
    generation/          PII redactor · prompts · Groq client (streaming, query rewrite)
  sql/                   schema.sql + versioned migrations
  tests/                 unit tests
frontend/
  app/                   landing · (auth) sign-in/up/reset · (app) chat, documents, members, settings, admin
  components/            UI kit · app shell · chat · documents · usage chart
  lib/                   typed API client (REST + SSE), workspace state, theme, toasts
render.yaml              infrastructure-as-code for the backend
```

---

## CI/CD

```mermaid
flowchart LR
    A[git push / pull request] --> B[GitHub Actions CI]
    B --> C[Backend: ruff lint → pytest → import check]
    B --> D[Frontend: npm ci → tsc type check → next build]
    C & D -->|all green| E[Render: deploy API]
    C & D -->|all green| F[Vercel: deploy web app]
```

- **Continuous integration:** [`.github/workflows/ci.yml`](.github/workflows/ci.yml) runs on every push and pull request
  to `main`. Two parallel jobs with dependency caching, no secrets required.
- **Continuous deployment:** Render (backend, defined in [`render.yaml`](render.yaml)) and Vercel (frontend) deploy
  automatically from `main`.
- **Code quality:** [`ruff`](backend/ruff.toml) for linting and import order, strict TypeScript, pytest.

---

## Run locally

**Prerequisites:** Python 3.11+, Node.js 20+, a Supabase project and a Groq API key.

```bash
# 1. Database: run backend/sql/schema.sql in the Supabase SQL editor

# 2. Backend
cd backend
python -m venv .venv
.venv\Scripts\python -m pip install -r requirements.txt     # macOS/Linux: .venv/bin/python
copy .env.example .env                                        # fill in your keys
.venv\Scripts\python -m uvicorn app.main:app --reload --port 8000

# 3. Frontend (second terminal)
cd frontend
npm install
copy .env.local.example .env.local                            # fill in your keys
npm run dev                                                   # http://localhost:3000

# Tests
cd backend && .venv\Scripts\python -m pytest -q
```

<details>
<summary><b>Environment variables</b></summary>

**Backend (`backend/.env`)**

| Variable | Description |
|---|---|
| `GROQ_API_KEY` | Groq API key |
| `GROQ_MODEL` / `GROQ_FAST_MODEL` | Answer model / follow-up rewrite model |
| `GROQ_REASONING_EFFORT` | `low` (default), `medium` or `high` for gpt-oss models |
| `SUPABASE_URL` / `SUPABASE_ANON_KEY` | Supabase project URL and publishable key |
| `DATABASE_URL` | Supabase transaction-pooler connection string (port 6543) |
| `ALLOWED_ORIGINS` | Frontend URLs allowed by CORS |
| `PLATFORM_ADMIN_EMAILS` | Emails that can open the admin console |
| `TOP_K`, `CHUNK_SIZE`, `MAX_UPLOAD_MB`, `REDACT_PII`, … | Retrieval and safety tuning (see `app/config.py`) |

**Frontend (`frontend/.env.local`)**

| Variable | Description |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase project URL and publishable key |
| `NEXT_PUBLIC_API_URL` | Backend URL |
| `NEXT_PUBLIC_APP_NAME` | Product name shown in the UI |

</details>

<details>
<summary><b>Deployment (Render + Vercel)</b></summary>

1. **Backend → Render:** New → Blueprint → select this repo (reads `render.yaml`) → set the backend env vars.
2. **Frontend → Vercel:** import the repo with **Root Directory = `frontend`** → set the frontend env vars.
3. Set `ALLOWED_ORIGINS` on Render to the Vercel URL, and in Supabase → Authentication → URL Configuration set
   the Site URL and Redirect URLs to the Vercel domain.
4. Configure custom SMTP in Supabase for confirmation and password-reset emails.

Every push to `main` redeploys both services automatically.

</details>

---

## Roadmap

- [ ] Platform-admin actions: suspend / reactivate / delete workspaces
- [ ] Plans and quotas per workspace (documents, storage, monthly tokens) with Stripe billing
- [ ] Invitation emails and SSO (Google / Microsoft)
- [ ] OCR for scanned PDFs; `.doc` / `.xls` support; download of original files
- [ ] Cross-encoder re-ranking and an automated RAG evaluation suite
- [ ] Background job queue (Redis) for horizontal scaling

---

## About me

I'm **Vignesh**, an **AI/ML Engineer** who builds production LLM applications: retrieval-augmented
generation, embeddings and vector search, and the systems that serve them reliably. This project shows my
ability to:

- **design an end-to-end RAG pipeline**: document parsing, chunking strategy, local embedding inference
  (ONNX / BGE), vector indexing with pgvector (HNSW) and LLM answer generation with grounded citations
- **improve retrieval quality**: hybrid dense + sparse search fused with Reciprocal Rank Fusion, contextual
  chunking, structure-aware handling of tabular data, and LLM-based query rewriting for multi-turn chat
- **make LLMs safe and trustworthy**: answers grounded only in retrieved context, citation enforcement,
  "no answer" fallbacks, PII masking and prompt-injection guards
- **optimise inference cost and performance**: token-usage instrumentation per call, reasoning-effort tuning
  (~6× fewer output tokens on query rewrites), and memory-bounded embedding inference on a 512 MB server
- **take AI to production**: FastAPI streaming services, multi-tenant data isolation, monitoring dashboards and
  cloud deployment (Render, Vercel, Supabase), plus a full-stack Next.js product around the model

📫 GitHub: [@VigneshEilik](https://github.com/VigneshEilik)
<!-- Add your LinkedIn / portfolio / email here, e.g.:
💼 LinkedIn: https://www.linkedin.com/in/your-profile
-->

If you're a recruiter or hiring manager and would like a walkthrough of the code or a demo account, feel free to reach out.
