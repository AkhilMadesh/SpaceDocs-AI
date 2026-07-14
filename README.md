<div align="center">

# 🛰️ SpaceDocs AI

### *A conversational document-intelligence platform — chat with your PDFs, DOCX, TXT & PPTX files.*

A Next.js web application where users sign up, upload documents, and ask an AI questions about them. The frontend is fully built; document chat is wired to a live Gemini-powered backend, while summaries, translation, collections, and analytics currently ship as UI-ready placeholders.

[![Next.js](https://img.shields.io/badge/Next.js-14.2.5-black?style=flat-square&logo=next.js&logoColor=white)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-18.3.1-61DAFB?style=flat-square&logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.5-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Supabase](https://img.shields.io/badge/Supabase-Auth%20%7C%20DB%20%7C%20Storage-3ECF8E?style=flat-square&logo=supabase&logoColor=white)](https://supabase.com/)
[![Gemini](https://img.shields.io/badge/Gemini-1.5%20Flash-4285F4?style=flat-square&logo=googlegemini&logoColor=white)](https://ai.google.dev/)
[![Tailwind](https://img.shields.io/badge/TailwindCSS-3.4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![License](https://img.shields.io/badge/License-MIT-green?style=flat-square)](#-license)

</div>

<br/>

> **Stack at a glance:** Next.js (App Router) frontend → Supabase (Auth, Postgres, Storage) → Supabase Edge Function → Google Gemini API

---

## 📖 Table of Contents

- [What This Actually Is](#-what-this-actually-is)
- [Features — Live vs. Planned](#-features--live-vs-planned)
- [Tech Stack](#️-tech-stack)
- [Architecture](#️-architecture)
- [Folder Structure](#-folder-structure)
- [Data Model](#-data-model)
- [Setup & Installation](#️-setup--installation)
- [Environment Variables](#-environment-variables)
- [Deployment](#️-deployment)
- [Known Limitations](#️-known-limitations)
- [Roadmap](#-roadmap)
- [License](#-license)

---

## 🧩 What This Actually Is

SpaceDocs AI is a **Next.js 14 App Router** application backed by **Supabase** (authentication, Postgres database, and file storage) and a single **Supabase Edge Function** that proxies chat questions to the **Gemini 1.5 Flash** API.

The landing page markets a full document-intelligence suite (OCR, 16+ language translation, multi-document comparison, flashcards, quizzes, deep search). Today, two things are genuinely functional end-to-end:

1. **Document management** — drag-and-drop upload to Supabase Storage, with metadata rows written to a `documents` table, list/search/download/delete.
2. **AI Chat** — a chat UI that (optionally) attaches one uploaded document's extracted text as context and forwards the question to a Supabase Edge Function, which calls the Gemini API and returns a plain-text answer.

Everything else in the sidebar (Summaries, Translations, Collections, History, Favorites, Analytics) is currently a styled **empty-state placeholder page** — the UI shell exists, the underlying logic does not yet.

---

## ✨ Features — Live vs. Planned

<table>
<tr><th width="34%">✅ Implemented</th><th width="33%">🧱 UI Shell Only</th><th width="33%">📝 Marketed on Landing Page (not yet built)</th></tr>
<tr valign="top"><td>

- Email/password sign up, login, forgot-password (Supabase Auth)
- Session persistence & protected `/dashboard/*` routes
- Drag-and-drop file upload (PDF/DOCX/TXT/PPTX/MD, 100MB cap) to Supabase Storage
- Document list — search, download (signed URL), delete
- AI Chat: ask a question, optionally attach one document, get a Gemini-generated answer
- Responsive sidebar/dashboard shell with collapsible mobile nav

</td><td>

- Summaries page (empty state)
- Translations page (empty state)
- Collections page (empty state)
- History page (empty state)
- Favorites page (empty state)
- Analytics page (static zeroed stat cards)
- Settings page (profile/notification form — not persisted)

</td><td>

- OCR for scanned PDFs
- Vector embeddings & semantic retrieval (RAG with citations/confidence scores)
- 16+ language document translation
- Multi-document side-by-side comparison
- Flashcard & quiz generation
- Meeting-minutes / blog-post conversion
- Deep search across all documents

</td></tr>
</table>

---

## 🛠️ Tech Stack

| Layer | Technology | Purpose |
|---|---|---|
| ⚛️ **Framework** | Next.js 14.2.5 (App Router) | Routing, SSR/CSR pages |
| 🖥️ **UI** | React 18.3, TypeScript 5.5 | Component logic & type safety |
| 🎨 **Styling** | Tailwind CSS 3.4, custom CSS (`globals.css`) | Utility-first styling, glassmorphism theme |
| 🧩 **Icons** | lucide-react | Icon set used across all pages |
| 🔐 **Auth** | Supabase Auth (`@supabase/supabase-js`) | Email/password auth, session management |
| 🗄️ **Database** | Supabase Postgres | `documents` table (metadata) |
| 📦 **File Storage** | Supabase Storage | Raw uploaded files, signed download URLs |
| ⚡ **Backend Logic** | Supabase Edge Function (Deno) | `chat-with-docs` — proxies to Gemini |
| 🤖 **LLM** | Google Gemini 1.5 Flash (REST API) | Answer generation |
| ☁️ **Hosting** | Netlify (`netlify.toml` + `@netlify/plugin-nextjs`) | Frontend deployment target |

---

## 🏗️ Architecture

```mermaid
flowchart TD
    U[👤 User Browser] -->|Sign up / Login| A[🔐 Supabase Auth]
    U -->|Drag & drop file| S[📦 Supabase Storage<br/>documents bucket]
    U -->|Insert metadata| D[(🗄️ Supabase Postgres<br/>documents table)]
    U -->|Ask a question<br/>+ optional doc context| F[⚡ Edge Function<br/>chat-with-docs]
    F -->|REST call w/ prompt| G[🤖 Gemini 1.5 Flash API]
    G -->|Generated answer| F
    F -->|JSON answer| U

    D -.->|list / search / download / delete| U
    S -.->|signed URL| U

    style A fill:#3ECF8E,color:#000
    style S fill:#3ECF8E,color:#000
    style D fill:#3ECF8E,color:#000
    style F fill:#1C3C3C,color:#fff
    style G fill:#4285F4,color:#fff
```

<details>
<summary><b>📋 Step-by-step flow</b></summary>

1. **Auth** — User signs up/logs in via Supabase Auth (`lib/supabase.ts`, `lib/auth-context.tsx`). Session state is exposed app-wide through a React context and guards every `/dashboard/*` route.
2. **Upload** — On the Documents page, files are dragged/dropped or browsed. Each file is streamed directly to a Supabase Storage bucket (`documents/<user_id>/<timestamp>-<filename>`), and a corresponding row (`name`, `storage_path`, `file_type`, `file_size`, `status`) is inserted into the `documents` Postgres table.
3. **List & manage** — The Documents page queries the `documents` table (scoped to the logged-in user via Supabase Row Level Security) to render the file list, support search-by-name, generate 60-second signed download URLs, and delete both the storage object and DB row.
4. **Chat** — On the Chat page, the user optionally attaches one uploaded document (via the paperclip picker) as context and types a question.
5. **Edge Function call** — The frontend POSTs `{ question, documentText }` to the `chat-with-docs` Supabase Edge Function, authenticated with the Supabase anon key.
6. **Prompt construction** — The Deno edge function builds a single prompt: if `documentText` is present, it instructs Gemini to answer strictly from that document's text; otherwise it falls back to a generic assistant prompt.
7. **Generation** — The function calls `generativelanguage.googleapis.com`'s `gemini-1.5-flash:generateContent` endpoint with the constructed prompt and returns the first candidate's text.
8. **Display** — The answer (or a friendly error message if the Gemini key is missing/the call fails) is rendered in the chat thread.

> ⚠️ Note: there is currently **no chunking, embedding, or vector search step** — the entire extracted document text is passed directly in the prompt. This works for short documents but is not yet a true RAG pipeline (see [Roadmap](#-roadmap)).

</details>

---

## 📁 Folder Structure

```text
SpaceDocs-AI-main/
│
├── app/
│   ├── page.tsx                        # Public landing page (marketing/feature grid/FAQ)
│   ├── layout.tsx                      # Root layout, wraps app in AuthProvider
│   ├── globals.css                     # Theme tokens, glass-card/space-bg utility classes
│   │
│   ├── login/page.tsx                  # Login form (Supabase Auth)
│   ├── signup/page.tsx                 # Signup form (Supabase Auth)
│   ├── forgot-password/page.tsx        # Password reset request form
│   │
│   └── dashboard/
│       ├── layout.tsx                  # Sidebar + topbar shell, route guard, sign-out
│       ├── page.tsx                    # Dashboard home (stat cards, quick-tool tiles)
│       ├── documents/page.tsx          # ✅ Upload / list / search / download / delete
│       ├── chat/page.tsx               # ✅ AI Chat UI, calls chat-with-docs function
│       ├── summaries/page.tsx          # 🧱 Placeholder
│       ├── translations/page.tsx       # 🧱 Placeholder
│       ├── collections/page.tsx        # 🧱 Placeholder
│       ├── history/page.tsx            # 🧱 Placeholder
│       ├── favorites/page.tsx          # 🧱 Placeholder
│       ├── analytics/page.tsx          # 🧱 Static zeroed stats
│       └── settings/page.tsx           # 🧱 Profile/notification form (not persisted)
│
├── components/
│   └── logo.tsx                        # SaturnLogo SVG brand mark
│
├── lib/
│   ├── supabase.ts                     # Supabase client init (URL + anon key)
│   └── auth-context.tsx                # React context: user, session, loading, signOut
│
├── supabase/
│   └── functions/
│       └── chat-with-docs/index.ts     # Deno Edge Function → Gemini 1.5 Flash proxy
│
├── components.json                     # shadcn/ui-style component config
├── tailwind.config.ts                  # Tailwind theme extensions
├── postcss.config.js
├── next.config.js                      # ESLint-on-build disabled, unoptimized images
├── netlify.toml                        # Netlify build config (@netlify/plugin-nextjs)
├── tsconfig.json
├── package.json
└── package-lock.json
```

---

## 🗄️ Data Model

The only table referenced in code is `documents` (schema inferred from usage — no migration files are checked into this repo, so it was provisioned directly in the Supabase dashboard):

| Column | Type | Notes |
|---|---|---|
| `id` | uuid | Primary key |
| `name` | text | Original filename |
| `storage_path` | text | Path inside the `documents` Storage bucket |
| `file_type` | text | Extension (`pdf`, `docx`, `txt`, `pptx`, `md`) |
| `file_size` | bigint | Bytes |
| `status` | text | e.g. `uploaded` |
| `extracted_text` | text \| null | Used as chat context when a document is attached |
| `created_at` | timestamptz | Used for sort order & relative-time display |

> There is no code path in this repo that populates `extracted_text` after upload — text extraction from the raw file is a gap to fill in (see [Roadmap](#-roadmap)).

---

## ⚙️ Setup & Installation

### Prerequisites

- Node.js 18+ and npm
- A [Supabase](https://supabase.com/) project (Auth + Postgres + Storage enabled)
- A `documents` Storage bucket and a `documents` table matching the [Data Model](#-data-model) above
- A [Google AI Studio](https://aistudio.google.com/) Gemini API key

### Install

```bash
git clone <your-repo-url>
cd SpaceDocs-AI-main
npm install
```

### Configure environment variables

Create a `.env.local` file in the project root:

```bash
NEXT_PUBLIC_SUPABASE_URL=your-supabase-project-url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
```

> ⚠️ `lib/supabase.ts` currently ships with a **hardcoded fallback URL and anon key**. Replace these with your own project's credentials before deploying anywhere public — don't rely on the fallback.

### Configure the Edge Function secret

The `chat-with-docs` function reads `GEMINI_API_KEY` from its own environment (set as a Supabase Edge Function secret, not in `.env.local`):

```bash
supabase secrets set GEMINI_API_KEY=your-gemini-api-key
```

### Deploy the Edge Function

```bash
supabase functions deploy chat-with-docs
```

### Run locally

```bash
npm run dev
```

The app will be available at:

```text
http://localhost:3000
```

### Other scripts

```bash
npm run build   # Production build
npm run start   # Serve the production build
npm run lint    # Next.js ESLint
```

---

## 🔑 Environment Variables

| Variable | Where it's used | Required |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | `lib/supabase.ts` (frontend) | Yes (has an insecure fallback — override it) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | `lib/supabase.ts` (frontend) | Yes (has an insecure fallback — override it) |
| `GEMINI_API_KEY` | `supabase/functions/chat-with-docs/index.ts` (Edge Function) | Yes — set via `supabase secrets set`, not in `.env.local` |

---

## ☁️ Deployment

This repo is pre-configured for **Netlify**:

```toml
[build]
command = "npx next build"
publish = ".next"

[[plugins]]
package = "@netlify/plugin-nextjs"
```

Steps:
1. Push the repo to GitHub.
2. Connect it in Netlify, set the two `NEXT_PUBLIC_*` env vars in the Netlify dashboard.
3. Deploy the Supabase Edge Function separately (`supabase functions deploy chat-with-docs`) and set its `GEMINI_API_KEY` secret in the Supabase dashboard — Netlify does not manage this part.

---

## ⚠️ Known Limitations

- 🚫 No text-extraction pipeline is wired up yet — `extracted_text` must currently be populated some other way for chat context to work.
- 🚫 No chunking, embeddings, or vector search — the whole document text goes straight into the Gemini prompt, so very long documents can exceed context limits.
- 🚫 No source citations or confidence scores are returned by the chat function, despite the landing page copy describing them.
- 🚫 Summaries, Translations, Collections, History, Favorites, and Analytics are visual placeholders with no backing logic.
- 🚫 Settings page fields are local React state only — nothing is persisted to Supabase.
- 🔓 `lib/supabase.ts` ships with a hardcoded fallback project URL/anon key that should be removed before any public deployment.
- 🗃️ No SQL migration files are included in the repo — the `documents` table/bucket must be created manually to match the shape the code expects.

---

## 🔭 Roadmap

- [ ] Add a real text-extraction step on upload (PyMuPDF/pdf-parse/mammoth-style parsing) that populates `extracted_text`
- [ ] Introduce chunking + embeddings + a vector store (pgvector, ChromaDB, or a managed store) for true RAG instead of whole-document prompting
- [ ] Return source citations and a confidence score alongside chat answers
- [ ] Build out Summaries (short/medium/detailed + key insights) as a real feature
- [ ] Build out Translations (16+ languages, layout-preserving)
- [ ] Build out multi-document Compare/QA
- [ ] Add OCR for scanned PDFs
- [ ] Persist Settings (profile, notification preferences) to Supabase
- [ ] Wire up Analytics with real usage counts
- [ ] Add SQL migration files to version-control the `documents` schema and RLS policies
- [ ] Remove hardcoded Supabase fallback credentials from `lib/supabase.ts`

---

## 📄 License

This project is licensed under the **MIT License** — see the [LICENSE](LICENSE) file for details.

---

<div align="center">

**⭐ If you found this project useful, consider starring the repository!**

</div>
