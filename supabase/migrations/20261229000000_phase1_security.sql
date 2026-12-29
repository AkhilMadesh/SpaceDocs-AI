/*
# Phase 1 security migration

Runs AFTER the existing migrations:
- 20260701000000_base_schema.sql
- 20260722174903_rag_pipeline.sql
- 20260723090254_add_favorites_collections_realtime.sql

Idempotent and additive. Safe to run again and safe on existing tables and policies.
It never drops tables.

Contents:
1. public.profiles table (name, avatar_url, preferred_language, theme)
   - created automatically for every new signup by a trigger on auth.users
   - existing users get a profile row (ON CONFLICT DO NOTHING)
2. match_chunks now returns only the caller's chunks
3. Trigger: deleting a document row removes its storage.objects record
*/

-- 1. profiles ----------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  name text,
  avatar_url text,
  preferred_language text NOT NULL DEFAULT 'en',
  theme text NOT NULL DEFAULT 'dark',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Add missing columns if the table already exists.
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS name text;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS avatar_url text;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS preferred_language text;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS theme text;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS created_at timestamptz;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS updated_at timestamptz;

ALTER TABLE public.profiles ALTER COLUMN preferred_language SET DEFAULT 'en';
ALTER TABLE public.profiles ALTER COLUMN theme SET DEFAULT 'dark';
ALTER TABLE public.profiles ALTER COLUMN created_at SET DEFAULT now();
ALTER TABLE public.profiles ALTER COLUMN updated_at SET DEFAULT now();

-- Allowed theme values. NOT VALID keeps old rows untouched.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'profiles_theme_check'
      AND conrelid = 'public.profiles'::regclass
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_theme_check
      CHECK (theme IN ('light', 'dark', 'system')) NOT VALID;
  END IF;
END $$;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "profiles_select_own" ON public.profiles;
CREATE POLICY "profiles_select_own" ON public.profiles
  FOR SELECT TO authenticated
  USING (auth.uid() = id);

DROP POLICY IF EXISTS "profiles_insert_own" ON public.profiles;
CREATE POLICY "profiles_insert_own" ON public.profiles
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "profiles_update_own" ON public.profiles;
CREATE POLICY "profiles_update_own" ON public.profiles
  FOR UPDATE TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "profiles_delete_own" ON public.profiles;
CREATE POLICY "profiles_delete_own" ON public.profiles
  FOR DELETE TO authenticated
  USING (auth.uid() = id);

-- Create a profile row on signup.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, name)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', '')
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;

-- Give existing users a profile row. Does not overwrite an existing row.
INSERT INTO public.profiles (id, name)
SELECT
  u.id,
  COALESCE(u.raw_user_meta_data->>'full_name', u.raw_user_meta_data->>'name', '')
FROM auth.users u
ON CONFLICT (id) DO NOTHING;

-- 2. match_chunks: caller's chunks only --------------------------------------

CREATE OR REPLACE FUNCTION public.match_chunks(
  query_embedding vector(384),
  match_count integer DEFAULT 5,
  filter_doc_id uuid DEFAULT NULL
)
RETURNS TABLE (
  id uuid,
  document_id uuid,
  chunk_index integer,
  content text,
  page_number integer,
  similarity float
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public, extensions
AS $$
  SELECT
    dc.id,
    dc.document_id,
    dc.chunk_index,
    dc.content,
    dc.page_number,
    1 - (dc.embedding <=> query_embedding) AS similarity
  FROM public.document_chunks dc
  JOIN public.documents d ON d.id = dc.document_id
  WHERE dc.user_id = auth.uid()
    AND d.user_id = auth.uid()
    AND dc.embedding IS NOT NULL
    AND (filter_doc_id IS NULL OR dc.document_id = filter_doc_id)
  ORDER BY dc.embedding <=> query_embedding
  LIMIT GREATEST(LEAST(COALESCE(match_count, 5), 50), 1);
$$;

REVOKE ALL ON FUNCTION public.match_chunks(vector, integer, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.match_chunks(vector, integer, uuid) TO authenticated;

-- 3. Delete the storage.objects record when a document row is deleted --------
-- The app's delete button first removes the real file through the Storage API.
-- This trigger is a safety net for deletes made directly in SQL or by cascade.

CREATE OR REPLACE FUNCTION public.delete_document_file()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF OLD.storage_path IS NOT NULL AND OLD.storage_path <> '' THEN
    DELETE FROM storage.objects
    WHERE bucket_id = 'documents'
      AND name = OLD.storage_path;
  END IF;
  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS delete_document_file_trigger ON public.documents;
CREATE TRIGGER delete_document_file_trigger
  AFTER DELETE ON public.documents
  FOR EACH ROW EXECUTE FUNCTION public.delete_document_file();

REVOKE ALL ON FUNCTION public.delete_document_file() FROM PUBLIC, anon, authenticated;
