# Deploy guide — SpaceDocs AI

Follow these steps in order. Replace `<site>` with your Netlify URL (for example
`https://spacedocs-ai.netlify.app`) and `<project-ref>` with your Supabase project ref.

## 1. Netlify environment variables

Netlify > Site configuration > Environment variables. Add these for **all** deploy contexts:

| Variable | Value |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | `https://<project-ref>.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Your Supabase anon (public) key |

Never add the Groq key or the service role key here. They belong only in Supabase
Edge Function secrets (step 4).

The build uses Node 22 (`netlify.toml` and `package.json`). Keep the
`@netlify/plugin-nextjs` plugin. Then trigger a deploy.

## 2. Supabase Auth URLs

Supabase dashboard > Authentication > URL Configuration:

1. **Site URL:** `https://<site>`
2. **Redirect URLs** — add each one:
   - `https://<site>/auth/confirm`
   - `https://<site>/reset-password`
   - `http://localhost:3000/auth/confirm` (for local work)
   - `http://localhost:3000/reset-password` (for local work)

The app sends signup and reset emails to `/auth/confirm`. That route turns the
link into a session, then goes to the dashboard or to `/reset-password`.

## 3. Google sign-in (optional)

Google Cloud console:

1. Create or pick a project, then open **APIs & Services > OAuth consent screen**.
   Choose External, add the app name, your email, and the domain of your site.
2. Open **Credentials > Create credentials > OAuth client ID > Web application**.
3. **Authorized JavaScript origins:** `https://<site>` and `http://localhost:3000`.
4. **Authorized redirect URIs:** `https://<project-ref>.supabase.co/auth/v1/callback`.
5. Copy the Client ID and Client secret.

Supabase dashboard > Authentication > Providers > Google:

1. Turn the Google provider on.
2. Paste the Client ID and Client secret.
3. Save.

The "Continue with Google" button appears on login and signup. If the provider is
off, the button shows a friendly message and email sign-in still works.

## 4. Database migrations

Supabase dashboard > SQL Editor (or `supabase db push`). Run the files in
`supabase/migrations` in name order. Each file is safe to run again:

1. `20260701000000_base_schema.sql` — tables, private `documents` bucket, RLS,
   file limits.
2. `20260722174903_rag_pipeline.sql` — chunks, chat history, `match_chunks`.
3. `20260723090254_add_favorites_collections_realtime.sql` — favorites, collections,
   summaries, translations.
4. `20261229000000_phase1_security.sql` — profiles table and signup trigger, safer
   `match_chunks`, storage cleanup trigger.

No migration is needed for the account settings, theme, or delete-account work.

## 5. Edge Function secrets

Supabase dashboard > Edge Functions > Manage secrets (or `supabase secrets set`):

| Secret | Value |
| --- | --- |
| `Groq_API_Key` | Your Groq API key |
| `GROQ_MODEL` | `openai/gpt-oss-120b` (default) |
| `GROQ_VISION_MODEL` | `qwen/qwen3.8-27b` (default) |
| `ALLOWED_ORIGINS` | `https://<site>,http://localhost:3000` |
| `AI_DAILY_LIMIT` | `50` (default) |

`SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` are added by
Supabase for you. Do not set them yourself.

## 6. Edge Functions

Each folder in `supabase/functions` is one self-contained file. Create the function
in the Supabase dashboard (Edge Functions > Deploy a new function > paste the
contents of `index.ts`), then turn **Verify JWT** off for it: the function checks
the token itself so it can use the user's own token.

| Function | File | Notes |
| --- | --- | --- |
| `chat-with-docs` | `supabase/functions/chat-with-docs/index.ts` | Redeploy after code changes |
| `embed-chunks` | `supabase/functions/embed-chunks/index.ts` | Makes `gte-small` embeddings |
| `delete-account` | `supabase/functions/delete-account/index.ts` | New. Deletes files, data, and the auth user |

After deploy, open Settings > **Check AI connection**. It must show that the text
model works.

## 7. Check list after deploy

1. Sign up with a new email. Confirm the email if confirmation is on.
2. Sign in, open Documents, drag a PDF or TXT file onto the upload box.
3. Wait for the row to say Ready.
4. Open Chat, pick the document, ask a question, and check the page sources.
5. Open Settings and change your name.
6. Try the theme switch in the top bar.
7. Open a second account and confirm it cannot see the first account's documents.
8. Delete a test document, or delete the test account in Settings.
