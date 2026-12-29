/*
# Base schema: documents table, private storage bucket, storage RLS

Runs BEFORE 20260722174903_rag_pipeline.sql and 20260723090254_add_favorites_collections_realtime.sql.

Idempotent and additive. Safe on a database that already has the documents table,
the documents bucket, or some of these policies. It never drops objects and never
changes the type of an existing column.

Contents:
1. public.documents table (created if missing, missing columns added)
2. RLS on public.documents: users can only read and change their own rows
3. Private storage bucket "documents" with a 20 MB limit and allowed file types
4. Storage policies: users can only access files in a folder named with their user ID
*/

-- 1. documents table ---------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  storage_path text NOT NULL,
  file_type text NOT NULL DEFAULT '',
  file_size bigint NOT NULL DEFAULT 0,
  extracted_text text,
  status text NOT NULL DEFAULT 'uploaded',
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Add any missing column on an existing table. Existing columns are left as they are.
ALTER TABLE public.documents ADD COLUMN IF NOT EXISTS id uuid;
ALTER TABLE public.documents ADD COLUMN IF NOT EXISTS user_id uuid;
ALTER TABLE public.documents ADD COLUMN IF NOT EXISTS name text;
ALTER TABLE public.documents ADD COLUMN IF NOT EXISTS storage_path text;
ALTER TABLE public.documents ADD COLUMN IF NOT EXISTS file_type text;
ALTER TABLE public.documents ADD COLUMN IF NOT EXISTS file_size bigint;
ALTER TABLE public.documents ADD COLUMN IF NOT EXISTS extracted_text text;
ALTER TABLE public.documents ADD COLUMN IF NOT EXISTS status text;
ALTER TABLE public.documents ADD COLUMN IF NOT EXISTS created_at timestamptz;

-- Defaults for new rows only. Existing rows are not changed.
ALTER TABLE public.documents ALTER COLUMN id SET DEFAULT gen_random_uuid();
ALTER TABLE public.documents ALTER COLUMN user_id SET DEFAULT auth.uid();
ALTER TABLE public.documents ALTER COLUMN file_type SET DEFAULT '';
ALTER TABLE public.documents ALTER COLUMN file_size SET DEFAULT 0;
ALTER TABLE public.documents ALTER COLUMN status SET DEFAULT 'uploaded';
ALTER TABLE public.documents ALTER COLUMN created_at SET DEFAULT now();

CREATE INDEX IF NOT EXISTS idx_documents_user_created ON public.documents (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_documents_storage_path ON public.documents (storage_path);

-- 2. RLS on documents --------------------------------------------------------

ALTER TABLE public.documents ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "documents_select_own" ON public.documents;
CREATE POLICY "documents_select_own" ON public.documents
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "documents_insert_own" ON public.documents;
CREATE POLICY "documents_insert_own" ON public.documents
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "documents_update_own" ON public.documents;
CREATE POLICY "documents_update_own" ON public.documents
  FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "documents_delete_own" ON public.documents;
CREATE POLICY "documents_delete_own" ON public.documents
  FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

-- 3. Private storage bucket --------------------------------------------------

-- Creates the bucket if missing. If it exists, it is made private and gets the limits.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'documents',
  'documents',
  false,
  20971520, -- 20 MB
  ARRAY[
    'application/pdf',
    'text/plain',
    'text/markdown',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ]
)
ON CONFLICT (id) DO UPDATE
SET public = false,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

-- 4. Storage policies --------------------------------------------------------
-- Files must live in a folder named with the user's ID: "<user_id>/<file>".

DROP POLICY IF EXISTS "documents_storage_select_own" ON storage.objects;
CREATE POLICY "documents_storage_select_own" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'documents'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "documents_storage_insert_own" ON storage.objects;
CREATE POLICY "documents_storage_insert_own" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'documents'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "documents_storage_update_own" ON storage.objects;
CREATE POLICY "documents_storage_update_own" ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'documents'
    AND (storage.foldername(name))[1] = auth.uid()::text
  )
  WITH CHECK (
    bucket_id = 'documents'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "documents_storage_delete_own" ON storage.objects;
CREATE POLICY "documents_storage_delete_own" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'documents'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );
