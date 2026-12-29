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

## Current known state (as of the start of the hardening work)

- `chat-with-docs` has no user check and uses the service role key.
- `backfill-text` processes every user's documents with no auth check.
- `lib/api.ts` falls back to the anon key when there is no session.
- No migration creates the `documents` table or the `documents` storage bucket.
- `lib/extract-text.ts` is mentioned in the README but does not exist.
- Both `next.config.js` and `next.config.mjs` exist.
