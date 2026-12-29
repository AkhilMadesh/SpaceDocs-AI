# AGENTS.md — Rules for SpaceDocs AI

These rules apply to every change in this repository.

## Stack (do not change)

- Next.js 14 (App Router), React 18, TypeScript, Tailwind CSS, lucide-react
- Supabase: Postgres, Auth, Storage, Realtime, Edge Functions, pgvector
- Groq for the LLM
- Netlify for hosting

Do not rewrite the project from scratch. Extend what exists.

## Read first

Read the whole repository before you change it. The README describes some things
that are not in the code (for example `lib/extract-text.ts`). Trust the code, not
the README.

## Working method

1. Before each phase, list the files you will change and why. Then implement.
2. After each phase, run `npm run build`. Fix all errors. Tell the user how to
   test the phase manually.
3. Do not show features in the UI that do not work.

## Secrets

- Never put secrets in code or in `NEXT_PUBLIC_` variables.
- The Groq key and the Supabase service role key live only in Edge Function
  secrets.
- Client code uses only `NEXT_PUBLIC_SUPABASE_URL` and
  `NEXT_PUBLIC_SUPABASE_ANON_KEY`.

## Database

- Never drop or reset database tables.
- Put every schema change in a new migration file. Do not edit old migrations.
- Tell the user before they run a migration.
- The base migration must run first and be idempotent (safe to run again).
- `match_chunks` must return only the caller's chunks.
- Deleting a document must also delete its file in Storage.

## Edge Functions

- Verify the caller's JWT. Reject anonymous requests with 401.
- Use a Supabase client scoped to the user's token so RLS applies. Do not use
  the service role key for user data unless there is no other way.
- Take `user_id` from the verified token only.
- Confirm the document belongs to the caller.
- Validate all input. Limit CORS to the site and localhost.

## Current known state (after Phase 2)

- Phase 1 (security) is done: JWT check and validation in Edge Functions, RLS,
  base + security migrations, `backfill-text` removed.
- Phase 2 (core features) is done in code:
  - Text extraction runs in the browser (`lib/extract-text.ts`): PDF with
    `pdfjs-dist` (worker at `public/pdf.worker.min.mjs`), DOCX with `mammoth`,
    TXT/MD plain read. Scanned PDFs get a clear error. `.doc` is not supported.
  - Chunks have page numbers (PDF only) and overlap. The new `embed-chunks`
    Edge Function makes `gte-small` embeddings (384 dims) and stores chunks.
    It is a single self-contained file because it is deployed from the dashboard.
  - `chat-with-docs` uses `match_chunks` for retrieval, falls back to full
    text, streams chat over SSE, returns page citations, and uses
    `GROQ_MODEL` (default `openai/gpt-oss-120b`).
  - Summaries and translations go section by section (4500 chars x 3 sections)
    and return a `notice` when the end of a long document is left out.
  - Chat "Clear" deletes `chat_history` rows after a confirm.
- `next.config.js` and `next.config.mjs` still both exist (Phase 5).
- Deploy note: manually deployed Edge Functions must be pasted as one file, so
  do not import shared files from other Edge Function folders.
