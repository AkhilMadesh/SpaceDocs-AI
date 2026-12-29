<div align="center">

# 🛰️ SpaceDocs AI

### *Upload, chat, summarize, and translate your documents — powered by AI.*

A full-stack **Next.js + Supabase** application that turns any uploaded document into an interactive, conversational knowledge base — with chat, AI summaries, multi-language translation, and usage analytics, all backed by a real-time Postgres database.

[![Next.js](https://img.shields.io/badge/Next.js-14.2-000000?style=flat-square&logo=next.js&logoColor=white)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-18.3-61DAFB?style=flat-square&logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Supabase](https://img.shields.io/badge/Supabase-Postgres%20%2B%20Auth-3ECF8E?style=flat-square&logo=supabase&logoColor=white)](https://supabase.com/)
[![pgvector](https://img.shields.io/badge/pgvector-Embeddings-4B0082?style=flat-square)](https://github.com/pgvector/pgvector)
[![Tailwind](https://img.shields.io/badge/TailwindCSS-3.4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Status](https://img.shields.io/badge/Status-Active%20Development-yellow?style=flat-square)](#)
[![PRs Welcome](https://img.shields.io/badge/PRs-Welcome-brightgreen?style=flat-square)](#)

</div>

<br/>

---

## 🧩 Problem Statement

> Documents — reports, papers, manuals — pile up faster than anyone can read them. Keyword search fails when you don't know the exact wording, and generic chatbots can't ground their answers in *your* files.

**SpaceDocs AI** lets users upload their own documents and immediately chat with them, generate structured summaries, translate them into 16+ languages, and track usage across a personal dashboard — all backed by authenticated, per-user storage in Supabase.

### 🎯 Motivation

- Documents arrive in inconsistent formats (PDF, TXT, Markdown) with no shared structure.
- Reading an entire document just to answer one question wastes time.
- Generic LLM chat has no memory of *which* document you're asking about.
- There's no lightweight, self-hostable app that combines chat + summarize + translate + analytics in one dashboard.

### ✅ Objectives

| # | Objective |
|---|-----------|
| 1 | Provide secure, per-user document upload and storage via Supabase Auth + Storage |
| 2 | Extract text from PDF/TXT/MD files client-side and store it for AI processing |
| 3 | Ground every chat answer in the selected document's actual content |
| 4 | Generate structured AI summaries (overview, key findings, conclusions) |
| 5 | Translate documents into 16+ languages while preserving structure and meaning |
| 6 | Organize documents with collections and favorites |
| 7 | Surface usage analytics and real-time activity across the dashboard |

---

## ✨ Features

<table>
<tr><td>

- 📄 Upload PDF, TXT, and MD documents
- 🔍 Client-side PDF text extraction (pdf.js)
- 🗂️ Collections for organizing documents
- ⭐ Favorite documents for quick access
- 🔐 Full auth flow (sign up, login, forgot password)
- ⚡ Real-time dashboard updates (Supabase Realtime)

</td><td>

- 💬 Conversational chat grounded in a selected document
- 🕓 Persistent chat history per user
- 📝 AI-generated summaries (overview, findings, conclusions)
- 🌐 Translation into 16+ languages
- 📊 Analytics on documents, chats, summaries & translations
- 🖥️ Clean, responsive dark dashboard UI

</td></tr>
</table>

---

## 🛠️ Tech Stack

| Layer | Technology | Purpose |
|---|---|---|
| ⚛️ **Framework** | Next.js 14 (App Router) | Pages, routing, SSR/CSR |
| 🎨 **Frontend** | React 18 + TypeScript | UI components & logic |
| 💅 **Styling** | Tailwind CSS + shadcn/ui | Utility-first styling & UI primitives |
| 🗄️ **Backend** | Supabase (Postgres) | Database, Auth, Storage, Realtime |
| 🧬 **Vector Search** | pgvector | Embedding storage & cosine similarity search |
| ⚙️ **Serverless Logic** | Supabase Edge Functions (Deno) | Chat, summarize, translate, text backfill |
| 🤖 **LLM** | Groq (Llama 3.3 70B) | Answer generation, summaries, translation |
| 📄 **PDF Parsing** | pdf.js (client-side) | In-browser text extraction |
| ☁️ **Deployment** | Netlify (`@netlify/plugin-nextjs`) | Hosting & CI build |
| 🔧 **Version Control** | Git + GitHub | Source control & collaboration |

---

## 🏗️ Architecture

```mermaid
flowchart TD
    A[👤 User] -->|Uploads document| B[📄 Client-side text extraction<br/>pdf.js]
    B --> C[(🗄️ Supabase Storage<br/>+ documents table)]
    A -->|Asks question / summarizes / translates| D[⚙️ Edge Function<br/>chat-with-docs]
    C --> D
    D --> E[🤖 Groq LLM<br/>Llama 3.3 70B]
    E --> F[📝 Answer / Summary / Translation]
    F --> G[(🗄️ chat_history / summaries / translations)]
    G -->|Realtime| H[🖥️ Dashboard UI]
    H --> A

    style A fill:#4B8BBE,color:#fff
    style C fill:#3ECF8E,color:#000
    style E fill:#FF4B4B,color:#fff
    style H fill:#1C3C3C,color:#fff
```

<details>
<summary><b>📋 Step-by-step flow</b></summary>

1. **Sign up / Sign in** — User authenticates via Supabase Auth (email/password).
2. **Upload** — User uploads a PDF, TXT, or MD file from the Documents page.
3. **Extraction** — For PDFs, text is extracted in the browser using pdf.js; TXT/MD is read directly. A `backfill-text` Edge Function can also extract text server-side for documents missing it.
4. **Storage** — The file lands in Supabase Storage; a matching row is written to the `documents` table with `extracted_text`, `status`, and metadata.
5. **Chat** — The user picks a document and asks a question; the `chat-with-docs` Edge Function sends the document context + conversation history to the Groq LLM.
6. **Summarize / Translate** — The same Edge Function handles `summarize` and `translate` actions, storing results in the `summaries` and `translations` tables.
7. **Organize** — Documents can be starred as favorites or grouped into user-defined collections.
8. **Live dashboard** — Supabase Realtime subscriptions keep the Overview and Analytics pages in sync as new documents, chats, summaries, and translations are created.

</details>

---

## 📁 Folder Structure

```text
SpaceDocs-AI-main/
│
├── app/
│   ├── page.tsx                     # Landing page
│   ├── login/page.tsx                # Sign in
│   ├── signup/page.tsx               # Sign up
│   ├── forgot-password/page.tsx      # Password reset
│   └── dashboard/
│       ├── layout.tsx                 # Auth-gated sidebar shell
│       ├── page.tsx                   # Overview (live stats)
│       ├── documents/page.tsx         # Upload, favorite, collection assignment
│       ├── chat/page.tsx              # Document-grounded chat
│       ├── summaries/page.tsx         # AI summaries
│       ├── translations/page.tsx      # AI translations (16+ languages)
│       ├── analytics/page.tsx         # Usage analytics
│       ├── collections/page.tsx       # Document collections
│       ├── favorites/page.tsx         # Starred documents
│       ├── history/page.tsx           # Chat history
│       └── settings/page.tsx          # Account settings
│
├── components/
│   └── logo.tsx                     # SaturnLogo brand mark
│
├── lib/
│   ├── api.ts                       # callAI() — client wrapper for the Edge Function
│   ├── auth-context.tsx              # Supabase auth React context
│   ├── extract-text.ts               # pdf.js extraction, chunking, embeddings
│   └── supabase.ts                   # Supabase client init
│
├── supabase/
│   ├── functions/
│   │   ├── chat-with-docs/index.ts   # chat / summarize / translate (Groq)
│   │   └── backfill-text/index.ts    # Server-side PDF text extraction
│   └── migrations/
│       ├── 20260722174903_rag_pipeline.sql                       # pgvector, document_chunks, chat_history
│       └── 20260723090254_add_favorites_collections_realtime.sql # collections, summaries, translations, realtime
│
├── package.json
├── next.config.js / next.config.mjs
├── tailwind.config.ts
├── components.json                  # shadcn/ui config
└── netlify.toml                     # Netlify build config
```

---

## ⚙️ Installation Guide

### 📋 Prerequisites

| Requirement | Version / Notes |
|---|---|
| Node.js | 22.13 or higher (Netlify uses Node 22 from `netlify.toml`) |
| npm | Latest |
| Git | Any recent version |
| Supabase project | With `pgvector` extension enabled |
| Groq API key | Used by the `chat-with-docs` Edge Function |

### 🔑 Environment Variables

Create a `.env.local` file in the project root:

```env
NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
```

> ⚠️ **Never commit your `.env.local` file.** It is already covered by `.gitignore`.

The Groq API key is configured separately as a Supabase Edge Function secret (`Groq_API_Key`), not as a client-side environment variable.

### 🚀 Setup Instructions

```bash
# 1️⃣ Clone the repository
git clone https://github.com/<your-username>/spacedocs-ai.git
cd spacedocs-ai

# 2️⃣ Install dependencies
npm install

# 3️⃣ Configure environment variables
cp .env.example .env.local   # then fill in your Supabase URL & anon key

# 4️⃣ Apply database migrations to your Supabase project
#    (via the Supabase CLI or dashboard SQL editor)
supabase db push

# 5️⃣ Deploy the Edge Functions
supabase functions deploy chat-with-docs
supabase functions deploy backfill-text
```

### ▶️ Running Locally

```bash
npm run dev
```

The app will be available at:

```text
http://localhost:3000
```

### 🌩️ Useful Commands

```bash
# Production build
npm run build

# Start the production build
npm start

# Lint the project
npm run lint
```

---

## 🧠 How It Works

### 💬 How Chat Works

> Each chat message is scoped to a single selected document. The `chat-with-docs` Edge Function loads that document's `extracted_text`, trims it to a context budget, and sends it to the LLM alongside the conversation history.

1. The client sends `{ action: 'chat', message, documentId, history }` to the Edge Function.
2. The function fetches the document's `extracted_text` from Postgres and truncates it to a safe context length.
3. A system prompt plus the last 6 turns of history plus the new message are sent to Groq's `llama-3.3-70b-versatile` model.
4. The answer is returned to the client and logged to `chat_history`.

### 📝 How Summarization Works

> Summarize sends the full document context to the LLM with a prompt asking for a structured **Summary → Key Findings → Conclusions** response, then persists the result to the `summaries` table.

### 🌐 How Translation Works

> Translate sends the document context plus a target language to the LLM with instructions to preserve meaning, tone, and technical terms. Results are saved to the `translations` table, scoped per user and per document.

### 🗄️ Database Schema (Supabase / Postgres)

| Table | Purpose |
|---|---|
| `documents` | Uploaded file metadata, extracted text, favorite flag, collection assignment |
| `document_chunks` | Chunked text + `vector(384)` embeddings for similarity search (`match_chunks`) |
| `chat_history` | Per-user question/answer log, optionally scoped to a document |
| `summaries` | AI-generated summary text per document |
| `translations` | AI-generated translation text per document + target language |
| `collections` | User-defined folders for grouping documents |

All tables have **Row Level Security** enabled with owner-scoped policies (`auth.uid() = user_id`), and `documents`, `chat_history`, `summaries`, and `translations` are added to the `supabase_realtime` publication so the dashboard updates live.

### 🧬 Vector Search (pgvector)

> `document_chunks` stores 384-dimensional embeddings (matching `all-MiniLM-L6-v2`) alongside chunk text and metadata. A `match_chunks` Postgres function performs cosine similarity search via an `ivfflat` index, returning the top-k most relevant chunks for a query embedding.

```sql
SELECT * FROM match_chunks(
  query_embedding := '[...]'::vector(384),
  match_count := 5,
  filter_doc_id := 'document-uuid-here'
);
```

---

## ⚠️ Known Limitations

- 📄 Client-side PDF extraction depends on `pdf.js`/`@xenova/transformers`, which aren't currently declared in `package.json` dependencies — they need to be installed for text extraction and embeddings to work reliably.
- 🌐 Scanned PDFs, and pictures or charts in PDF and DOCX files, are read by a Groq vision model during upload. Up to 8 pages or images per file are read on the free tier. Standalone image files, `.doc`, and `.pptx` are not supported yet.
- 🔑 The Groq API key must be configured as an Edge Function secret; without it, chat/summarize/translate return a "not configured" error.
- 🧮 `document_chunks` and `match_chunks` exist in the schema but aren't yet wired into the chat flow — chat currently uses the full `extracted_text`, not chunked retrieval.

---

## 🔭 Future Improvements

- [ ] Wire up `document_chunks` + `match_chunks` for true chunked retrieval instead of full-document context
- [x] Vision/OCR reading for scanned PDFs, pictures, and charts (first 8 pages or images per file)
- [ ] Reranking layer for retrieved chunks
- [ ] Multi-document comparison view
- [ ] Shareable document links between users
- [ ] Usage quotas / rate limiting per user

---

## 🙏 Acknowledgements

- **Supabase** for Postgres, Auth, Storage, Realtime, and Edge Functions.
- **Groq** for fast LLM inference (Llama 3.3 70B).
- **pgvector** and **pdf.js** open-source projects.
- **shadcn/ui** and **lucide-react** for UI primitives and icons.

---

<div align="center">

**⭐ If you found this project useful, consider starring the repository!**

</div>
