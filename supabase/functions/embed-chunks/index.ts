import { createClient } from "npm:@supabase/supabase-js@2";

// Makes embeddings for document chunks with Supabase's built-in gte-small
// model (384 dimensions) and stores them in document_chunks.
// The service role key is not used in this function.

const MAX_BODY_CHARS = 8_000_000;
const MAX_CHUNKS = 2000;
const MAX_CHUNK_CHARS = 2000;
const MAX_PAGES = 100_000;
const EMBEDDING_DIMS = 384;
const INSERT_BATCH = 100;
const EMBED_CONCURRENCY = 4;

const DEFAULT_ALLOWED_ORIGINS = ["http://localhost:3000", "http://127.0.0.1:3000"];
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

declare const Supabase: {
  ai: {
    Session: new (model: string) => {
      run(input: string, options?: Record<string, unknown>): Promise<number[]>;
    };
  };
};

type OriginState = string | null; // null = non-browser caller, "" = blocked origin, string = allowed origin

function getAllowedOrigins(): string[] {
  const configured = (Deno.env.get("ALLOWED_ORIGINS") ?? "")
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean);
  return configured.length > 0 ? configured : DEFAULT_ALLOWED_ORIGINS;
}

function readOrigin(req: Request): OriginState {
  const origin = req.headers.get("origin");
  if (origin === null) return null;
  return getAllowedOrigins().includes(origin) ? origin : "";
}

function corsHeaders(origin: OriginState): Record<string, string> {
  const headers: Record<string, string> = {
    "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
  if (origin) headers["Access-Control-Allow-Origin"] = origin;
  return headers;
}

function json(body: unknown, status: number, origin: OriginState) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(origin), "Content-Type": "application/json" },
  });
}

let embedSession: { run(input: string, options?: Record<string, unknown>): Promise<number[]> } | null = null;
function getEmbedSession() {
  if (!embedSession) embedSession = new Supabase.ai.Session("gte-small");
  return embedSession;
}

Deno.serve(async (req: Request) => {
  const origin = readOrigin(req);

  if (req.method === "OPTIONS") {
    if (origin === "") return new Response(null, { status: 403, headers: { Vary: "Origin" } });
    return new Response(null, { status: 204, headers: corsHeaders(origin) });
  }

  if (origin === "") {
    console.error("Blocked request from origin not in ALLOWED_ORIGINS");
    return json({ error: "This site is not allowed to use this service." }, 403, null);
  }

  if (req.method !== "POST") {
    return json({ error: "Method not allowed." }, 405, origin);
  }

  try {
    // --- AUTH ---
    const authHeader = req.headers.get("Authorization") ?? "";
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
    if (!token) {
      return json({ error: "You must be signed in to use this feature." }, 401, origin);
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
    if (!supabaseUrl || !supabaseAnonKey) {
      console.error("Missing SUPABASE_URL or SUPABASE_ANON_KEY in Edge Function secrets");
      return json({ error: "The service is not configured. Please contact support." }, 500, origin);
    }

    // Client scoped to the user's token. RLS applies to every query below.
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: `Bearer ${token}` } },
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    if (authError || !user) {
      return json({ error: "Your session is not valid. Please sign in again." }, 401, origin);
    }

    // --- VALIDATE INPUT ---
    const rawBody = await req.text();
    if (rawBody.length > MAX_BODY_CHARS) {
      return json({ error: "This document is too long to index." }, 413, origin);
    }

    let body: Record<string, unknown>;
    try {
      const parsed = JSON.parse(rawBody);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("not an object");
      body = parsed as Record<string, unknown>;
    } catch {
      return json({ error: "Invalid request body." }, 400, origin);
    }

    const { documentId, chunks } = body;

    if (typeof documentId !== "string" || !UUID_RE.test(documentId)) {
      return json({ error: "Invalid document ID." }, 400, origin);
    }
    if (!Array.isArray(chunks) || chunks.length === 0) {
      return json({ error: "No text chunks to index." }, 400, origin);
    }
    if (chunks.length > MAX_CHUNKS) {
      return json({ error: "This document is too long to index." }, 413, origin);
    }

    const cleanChunks: Array<{ index: number; content: string; pageNumber: number | null }> = [];
    for (const raw of chunks) {
      if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
        return json({ error: "Each text chunk must be an object." }, 400, origin);
      }
      const item = raw as Record<string, unknown>;

      const index = item.index;
      if (typeof index !== "number" || !Number.isInteger(index) || index < 0 || index >= MAX_CHUNKS) {
        return json({ error: "Invalid chunk index." }, 400, origin);
      }

      const content = item.content;
      if (typeof content !== "string") {
        return json({ error: "Each text chunk needs content." }, 400, origin);
      }
      const trimmed = content.trim();
      if (!trimmed || trimmed.length > MAX_CHUNK_CHARS) {
        return json({ error: "A text chunk is empty or too long." }, 400, origin);
      }

      let pageNumber: number | null = null;
      if (item.pageNumber !== null && item.pageNumber !== undefined) {
        const page = item.pageNumber;
        if (typeof page !== "number" || !Number.isInteger(page) || page < 1 || page > MAX_PAGES) {
          return json({ error: "Invalid page number." }, 400, origin);
        }
        pageNumber = page;
      }

      cleanChunks.push({ index, content: trimmed, pageNumber });
    }

    // --- CHECK DOCUMENT OWNERSHIP (RLS hides other users' rows) ---
    const { data: doc, error: docError } = await supabase
      .from("documents")
      .select("id")
      .eq("id", documentId)
      .maybeSingle();

    if (docError) {
      console.error("DB error checking document:", docError.message);
      return json({ error: "Could not load the document. Please try again." }, 500, origin);
    }
    if (!doc) {
      return json({ error: "Document not found." }, 404, origin);
    }

    // --- REPLACE OLD CHUNKS ---
    const { error: clearError } = await supabase
      .from("document_chunks")
      .delete()
      .eq("document_id", documentId);
    if (clearError) {
      console.error("Could not clear old chunks:", clearError.message);
      return json({ error: "Could not prepare the document for search. Please try again." }, 500, origin);
    }

    // --- MAKE EMBEDDINGS ---
    const session = getEmbedSession();
    const rows: Array<{
      document_id: string;
      user_id: string;
      chunk_index: number;
      content: string;
      page_number: number | null;
      embedding: string;
    }> = new Array(cleanChunks.length);

    let nextIndex = 0;
    let embedFailed = false;

    async function worker() {
      while (!embedFailed) {
        const i = nextIndex++;
        if (i >= cleanChunks.length) return;
        const chunk = cleanChunks[i];
        try {
          const embedding = await session.run(chunk.content, { mean_pool: true, normalize: true });
          if (!Array.isArray(embedding) || embedding.length !== EMBEDDING_DIMS) {
            throw new Error("unexpected embedding size");
          }
          rows[i] = {
            document_id: documentId,
            user_id: user!.id,
            chunk_index: chunk.index,
            content: chunk.content,
            page_number: chunk.pageNumber,
            embedding: JSON.stringify(embedding),
          };
        } catch (err) {
          embedFailed = true;
          console.error("Embedding failed:", err instanceof Error ? err.message : String(err));
          return;
        }
      }
    }

    await Promise.all(Array.from({ length: EMBED_CONCURRENCY }, () => worker()));

    if (embedFailed || rows.some((r) => !r)) {
      return json({ error: "Could not create the search index. Please try again." }, 500, origin);
    }

    // --- STORE CHUNKS ---
    for (let i = 0; i < rows.length; i += INSERT_BATCH) {
      const { error: insertError } = await supabase
        .from("document_chunks")
        .insert(rows.slice(i, i + INSERT_BATCH));
      if (insertError) {
        console.error("Could not save chunks:", insertError.message);
        await supabase.from("document_chunks").delete().eq("document_id", documentId);
        return json({ error: "Could not save the search index. Please try again." }, 500, origin);
      }
    }

    return json({ count: rows.length }, 200, origin);
  } catch (err) {
    console.error("Edge function error:", err);
    return json({ error: "An unexpected error occurred. Please try again." }, 500, origin);
  }
});
