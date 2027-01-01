# SpaceDocs AI

SpaceDocs AI is a document workspace. Upload PDF, Word, TXT, or Markdown files and
chat with them, summarize them, and translate them. Answers come with page sources.
The image reader also reads charts, pictures, and scanned pages.

Live stack: Next.js 14 (App Router), React 18, TypeScript, Tailwind CSS,
lucide-react, Supabase (Postgres, Auth, Storage, Realtime, Edge Functions,
pgvector), Groq (openai/gpt-oss-120b and qwen/qwen3.8-27b vision), and Netlify.

> Screenshot placeholders — replace with real images before you share the repo:
>
> - `docs/screenshots/landing-dark.png` — landing page, dark mode
> - `docs/screenshots/landing-light.png` — landing page, light mode
> - `docs/screenshots/documents.png` — documents page with an upload in progress
> - `docs/screenshots/chat.png` — chat with an answer and page sources
> - `docs/screenshots/settings.png` — settings page

## Features

- **Chat with citations** — answers stream as they are written. Each answer lists the
  document and page numbers it used. Chat history is saved and can be cleared.
- **Image reading** — up to 8 pages or pictures per file are described by a vision
  model and added to the search index.
- **Summaries** — short summaries with key points, numbers, and conclusions. Long
  documents go section by section, and the app tells you if text was left out.
- **Translations** — 16 languages, with the same section-by-section handling.
- **Collections and favorites** — group documents and star the ones you use often.
- **Search, sort, and filter** — find documents by name, status, or type.
- **Copy and download** — copy or download summaries and translations.
- **Accounts** — email sign-up with a "Check your email" step, Google sign-in,
  password reset, change password, edit name, and delete account. Files and data
  are removed with the account.
- **Light and dark mode** — the switch is on every page and the choice is saved.
- **Space background** — a live starfield with nebulas, meteors, and a planet.
  Motion turns off when the system asks for reduced motion.
- **Accessible interface** — linked labels, focus rings, keyboard dialogs, screen
  reader announcements, a skip link, and a layout that works from 360px wide.
- **Private by design** — row-level security limits each account to its own rows and
  files. The Groq key and service role key live only in Edge Function secrets.

File types: PDF, DOCX, TXT, MD. Each file can be up to 20 MB. `.doc` is not supported.

## Architecture

```
Browser (Next.js client pages)
  ├─ reads text in the browser: pdfjs-dist (PDF), mammoth (DOCX), plain read (TXT/MD)
  ├─ renders page images for the vision reader
  ├─ uploads the file to Supabase Storage (bucket `documents`, folder = user id)
  ├─ saves the row to `documents`
  ├─ asks `chat-with-docs` (describe-image) to describe each image
  └─ asks `embed-chunks` to embed and store chunks (gte-small, 384 dims)

Edge Functions (Supabase)
  ├─ chat-with-docs  — JWT check, RLS client, chat/summarize/translate/ping/describe-image
  ├─ embed-chunks    — JWT check, gte-small embeddings, stores chunks
  └─ delete-account  — JWT check, removes files, data, and the auth user

Middleware (Next.js, @supabase/ssr)
  ├─ protects /dashboard
  └─ sends signed-in users away from /login and /signup
```

### Database diagram

```mermaid
erDiagram
    auth_users ||--o| profiles : "id"
    auth_users ||--o{ documents : "user_id"
    auth_users ||--o{ collections : "user_id"
    auth_users ||--o{ chat_history : "user_id"
    auth_users ||--o{ summaries : "user_id"
    auth_users ||--o{ translations : "user_id"
    collections ||--o{ documents : "collection_id"
    documents ||--o{ document_chunks : "document_id"
    documents ||--o{ chat_history : "document_id"
    documents ||--o{ summaries : "document_id"
    documents ||--o{ translations : "document_id"

    profiles { uuid id PK, text name, text avatar_url, text preferred_language, text theme }
    documents { uuid id PK, uuid user_id, text name, text storage_path, text file_type, bigint file_size, text extracted_text, text status, boolean favorite, uuid collection_id }
    document_chunks { uuid id PK, uuid document_id, uuid user_id, int chunk_index, text content, int page_number, vector embedding }
    chat_history { uuid id PK, uuid user_id, uuid document_id, text question, text answer, jsonb citations }
    collections { uuid id PK, uuid user_id, text name }
    summaries { uuid id PK, uuid user_id, uuid document_id, text summary_text }
    translations { uuid id PK, uuid user_id, uuid document_id, text target_language, text translated_text }
```

## Local setup

1. Install Node 22.13 or newer.
2. `npm install`
3. Copy `.env.example` to `.env.local` and fill in:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
4. Run the migrations in `supabase/migrations` in name order. See `DEPLOY.md`.
5. Deploy the Edge Functions and set their secrets. See `DEPLOY.md`.
6. `npm run dev` and open `http://localhost:3000`.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run build` | Production build |
| `npm run lint` | ESLint with next/core-web-vitals |
| `npm run typecheck` | TypeScript check, no emit |
| `npm test` | Unit tests for chunking and validation with Vitest |
| `npm run test:e2e` | Browser tests with Playwright |

The browser tests in `tests/e2e` need a running app and a real Supabase project.
Set `PLAYWRIGHT_BASE_URL`, `E2E_EMAIL`, and `E2E_PASSWORD` to run the account, upload,
and chat tests. Without them those tests skip.

## Deploy

See [DEPLOY.md](DEPLOY.md) for numbered steps: Netlify variables, Supabase Auth
URLs, Google sign-in setup, migrations, Edge Function secrets and deployment, and a
post-deploy check list.

## Known limits

- `.doc` files are not supported. Convert to `.docx`.
- The vision reader uses a Groq preview model with free-tier limits: 10 requests per
  minute and 100 per day. If it is busy, the text is still indexed.
- The search index keeps the first 2,000 chunks of a document.
- Summaries and translations cover up to 3 sections of 4,500 characters. The app
  tells you when more text was left out.
- A daily AI limit applies per user. The default is 50 requests and `AI_DAILY_LIMIT`
  changes it.
