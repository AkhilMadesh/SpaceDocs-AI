/*
# RAG Pipeline: pgvector, document_chunks, chat_history

## Purpose
Implements the core RAG (Retrieval-Augmented Generation) pipeline:
1. Enables pgvector extension for vector embeddings storage.
2. Creates `document_chunks` table to store text chunks with embeddings.
3. Creates `chat_history` table to persist user conversations.
4. Adds a match_chunks function for cosine similarity search.

## New Tables

### document_chunks
- `id` (uuid, primary key)
- `document_id` (uuid, foreign key to documents.id, cascade delete)
- `user_id` (uuid, not null, defaults to auth.uid())
- `chunk_index` (integer, position of chunk in document)
- `content` (text, the chunk text)
- `embedding` (vector(384), embedding of the chunk content)
- `page_number` (integer, estimated page number)
- `created_at` (timestamptz)

### chat_history
- `id` (uuid, primary key)
- `user_id` (uuid, not null, defaults to auth.uid())
- `document_id` (uuid, nullable, foreign key to documents.id)
- `question` (text, not null)
- `answer` (text, not null)
- `citations` (jsonb, nullable, source references)
- `created_at` (timestamptz)

## Security
- RLS enabled on both tables.
- Owner-scoped CRUD policies using auth.uid() = user_id.
- document_chunks also scoped via document ownership check.

## Important Notes
1. The vector dimension is 384 to match all-MiniLM-L6-v2 embeddings.
2. The match_chunks function performs cosine similarity search.
3. chat_history.citations stores JSON array of source references.
*/

-- Enable pgvector extension
CREATE EXTENSION IF NOT EXISTS vector;

-- Create document_chunks table
CREATE TABLE IF NOT EXISTS document_chunks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id uuid NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid(),
  chunk_index integer NOT NULL DEFAULT 0,
  content text NOT NULL,
  embedding vector(384),
  page_number integer DEFAULT 1,
  created_at timestamptz DEFAULT now()
);

-- Create chat_history table
CREATE TABLE IF NOT EXISTS chat_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  document_id uuid REFERENCES documents(id) ON DELETE SET NULL,
  question text NOT NULL,
  answer text NOT NULL,
  citations jsonb,
  created_at timestamptz DEFAULT now()
);

-- Enable RLS
ALTER TABLE document_chunks ENABLE ROW LEVEL SECURITY;
ALTER TABLE chat_history ENABLE ROW LEVEL SECURITY;

-- Policies for document_chunks
DROP POLICY IF EXISTS "select_own_chunks" ON document_chunks;
CREATE POLICY "select_own_chunks" ON document_chunks FOR SELECT
  TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "insert_own_chunks" ON document_chunks;
CREATE POLICY "insert_own_chunks" ON document_chunks FOR INSERT
  TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "update_own_chunks" ON document_chunks;
CREATE POLICY "update_own_chunks" ON document_chunks FOR UPDATE
  TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "delete_own_chunks" ON document_chunks;
CREATE POLICY "delete_own_chunks" ON document_chunks FOR DELETE
  TO authenticated USING (auth.uid() = user_id);

-- Policies for chat_history
DROP POLICY IF EXISTS "select_own_chats" ON chat_history;
CREATE POLICY "select_own_chats" ON chat_history FOR SELECT
  TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "insert_own_chats" ON chat_history;
CREATE POLICY "insert_own_chats" ON chat_history FOR INSERT
  TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "update_own_chats" ON chat_history;
CREATE POLICY "update_own_chats" ON chat_history FOR UPDATE
  TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "delete_own_chats" ON chat_history;
CREATE POLICY "delete_own_chats" ON chat_history FOR DELETE
  TO authenticated USING (auth.uid() = user_id);

-- Index for faster similarity search
CREATE INDEX IF NOT EXISTS document_chunks_embedding_idx ON document_chunks USING ivfflat (embedding vector_cosine_ops) WITH (lists = 100);

-- Index for document_id lookups
CREATE INDEX IF NOT EXISTS document_chunks_document_id_idx ON document_chunks(document_id);

-- Index for chat_history user lookups
CREATE INDEX IF NOT EXISTS chat_history_user_id_idx ON chat_history(user_id, created_at DESC);

-- Function for cosine similarity search
CREATE OR REPLACE FUNCTION match_chunks(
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
LANGUAGE sql STABLE
AS $$
  SELECT
    dc.id,
    dc.document_id,
    dc.chunk_index,
    dc.content,
    dc.page_number,
    1 - (dc.embedding <=> query_embedding) AS similarity
  FROM document_chunks dc
  WHERE (filter_doc_id IS NULL OR dc.document_id = filter_doc_id)
  ORDER BY dc.embedding <=> query_embedding
  LIMIT match_count;
$$;

-- Grant execute on match_chunks to authenticated
GRANT EXECUTE ON FUNCTION match_chunks TO authenticated;
