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

## Current known state (after Phase 2 + image RAG)

- Phase 1 (security) is done: JWT check and validation in Edge Functions, RLS,
  base + security migrations, `backfill-text` removed.
- Phase 2 (core features) is done in code:
  - Text extraction runs in the browser (`lib/extract-text.ts`): PDF with
    `pdfjs-dist` (worker at `public/pdf.worker.min.mjs`), DOCX with `mammoth`,
    TXT/MD plain read. `.doc` is not supported.
  - Chunks have page numbers (PDF only) and overlap. The new `embed-chunks`
    Edge Function makes `gte-small` embeddings (384 dims) and stores chunks.
    It is a single self-contained file because it is deployed from the dashboard.
  - `chat-with-docs` uses `match_chunks` for retrieval, falls back to full
    text, streams chat over SSE, returns page citations, and uses
    `GROQ_MODEL` (default `openai/gpt-oss-120b`).
  - Summaries and translations go section by section (4500 chars x 3 sections)
    and return a `notice` when the end of a long document is left out.
  - Chat "Clear" deletes `chat_history` rows after a confirm.
- Image reading (advanced files):
  - PDF pages with pictures, pages that look like vector charts, and scanned
    PDF pages are rendered to JPEG in the browser. DOCX embedded images are
    collected with `mammoth.convertToHtml`. Up to `MAX_VISUALS` (8) pages or
    images per file. TXT, MD, and standalone image files are not image-read.
  - The browser sends each image one at a time to `chat-with-docs` action
    `describe-image`. That action calls the Groq vision model `GROQ_VISION_MODEL`
    (default `qwen/qwen3.8-27b`, preview) and returns a text description.
    Descriptions become chunks (`Visual content on page N: ...`) and are added
    to `extracted_text` under "Visual content from images".
  - If the vision model fails or is not available, the text is still indexed
    and the upload row shows a notice. If the file has no text (scanned PDF),
    the upload fails with the reason.
  - `chat-with-docs` action `ping` checks the key and both models. The Settings
    page has a "Check AI connection" button that uses it.
  - No database migration is needed for image reading.
  - Groq free-tier vision limits apply (qwen 3.8 27B: 10 requests/min,
    100/day, each image counts as 2048 input tokens, 8000 tokens/min).
- One Next config file: `next.config.js` (`next.config.mjs` was removed).
- Netlify uses Node 22 (`netlify.toml` and `package.json` engines) because
  `pdfjs-dist` 6 needs Node 22.13 or newer.
- Interface: dark blue theme in `app/globals.css`, shared sidebar with a mobile
  drawer in `app/dashboard/layout.tsx`, new landing, login, signup, and
  overview pages.
- Theme and effects:
  - Theme is `data-theme="dark"` or `"light"` on `<html>`. The default follows
    the system setting. The choice is saved in `localStorage` as
    `spacedocs-theme`. `components/theme-toggle.tsx` holds the helpers and the
    `ThemeToggle` switch (landing, login, signup, forgot-password, dashboard
    sidebar and mobile bar). Settings has an Appearance card.
  - Colors use the CSS tokens `tint`, `ink`, and `drawer` (see
    `tailwind.config.ts`). Use these tokens instead of `white/..` or `black/..`
    so both themes work.
  - `components/space-background.tsx` is one fixed canvas in the root layout
    (`-z-10`). It draws nebulas, stars, meteors, and a planet. It follows the
    theme and turns off motion for `prefers-reduced-motion`.
  - `.glass-card`, `.btn`, `.btn-primary`, and `.btn-secondary` in
    `app/globals.css` give the glossy look.
- Deploy note: manually deployed Edge Functions must be pasted as one file, so
  do not import shared files from other Edge Function folders.
- Phase 3 (accounts) is done: `/reset-password`, `/auth/confirm` route, signup
  "Check your email", Google sign-in, middleware with `@supabase/ssr`, Settings
  name/password/delete account, `delete-account` Edge Function (the only one
  that uses the service role key), shared friendly errors in `lib/errors.ts`.
- Phase 4 (interface) is done: `components/ui/*` (Button, Input, Card, Modal,
  Toast, Skeleton, EmptyState), skip link, focus trap in dialogs, aria labels,
  screen reader live regions, drag-and-drop upload, document search/sort/filter,
  delete confirms, copy/download for summaries and translations, 404 page, and a
  short getting-started guide on the overview page.
- Phase 5 is done: one `next.config.js` with security headers, ESLint,
  `npm run typecheck`, Vitest unit tests in `tests/unit`, Playwright tests in
  `tests/e2e`, CI in `.github/workflows/ci.yml`, `app/icon.svg`, metadata per
  route, draft privacy and terms pages, accurate README, and `DEPLOY.md`.
