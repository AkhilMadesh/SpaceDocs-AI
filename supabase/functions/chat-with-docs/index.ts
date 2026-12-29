import { createClient } from "npm:@supabase/supabase-js@2";

// AI actions: chat (streamed, with RAG and citations), summarize, translate,
// describe-image (vision model for charts, pictures, and scanned pages), and
// ping (checks that the Groq key and models work).
// The service role key is not used in this function.

const GROQ_API_KEY = Deno.env.get("Groq_API_Key") ?? "";
const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
const DEFAULT_GROQ_MODEL = "openai/gpt-oss-120b";
const GROQ_MODEL_NAME = (Deno.env.get("GROQ_MODEL") ?? "").trim() || DEFAULT_GROQ_MODEL;
const DEFAULT_GROQ_VISION_MODEL = "qwen/qwen3.8-27b";
const GROQ_VISION_MODEL_NAME = (Deno.env.get("GROQ_VISION_MODEL") ?? "").trim() || DEFAULT_GROQ_VISION_MODEL;

const MAX_CONTEXT = 9000;
const TOP_CHUNKS = 6;
const EMBEDDING_DIMS = 384;
const SECTION_CHARS = 4500;
const MAX_SECTIONS = 3;

const MAX_BODY_CHARS = 4_000_000;
const MAX_IMAGE_CHARS = 3_600_000;
const MAX_IMAGE_LABEL = 80;
const MAX_IMAGE_CONTEXT = 1500;
const IMAGE_DATA_URL_RE = /^data:image\/(?:jpeg|jpg|png|webp|gif);base64,/;
const MAX_MESSAGE_LENGTH = 4000;
const MAX_HISTORY_ITEMS = 50;
const MAX_HISTORY_USED = 6;
const MAX_HISTORY_CONTENT = 4000;
const MAX_HISTORY_SENT = 1200;
const DEFAULT_DAILY_LIMIT = 50;
const DEFAULT_ALLOWED_ORIGINS = ["http://localhost:3000", "http://127.0.0.1:3000"];

const ALLOWED_LANGUAGES = [
  "Spanish", "French", "German", "Italian", "Portuguese", "Russian",
  "Chinese (Simplified)", "Japanese", "Korean", "Arabic", "Hindi", "Dutch",
  "Swedish", "Turkish", "Polish", "Greek",
];

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const SYSTEM_PROMPT = `You are SpaceDocs AI, an intelligent document analysis assistant. You help users understand, summarize, translate, and analyze their documents.

When answering questions:
- Base your answers on the provided document context. If the context doesn't contain relevant information, say so honestly.
- When citing information, reference the document name and relevant section if available.
- For summaries, include key findings, important data, and conclusions.
- Be clear, accurate, and helpful. If you're unsure, say so rather than making things up.`;

const SUMMARIZE_SYSTEM = "You are an expert document analyst. Generate a comprehensive summary of the following document. Structure your response with these sections: 1) Summary (a thorough overview), 2) Key Findings (bullet points of crucial information), 3) Conclusions (main conclusions and recommendations). Be specific and reference actual content from the document.";

declare const Supabase: {
  ai: {
    Session: new (model: string) => {
      run(input: string, options?: Record<string, unknown>): Promise<number[]>;
    };
  };
};

type OriginState = string | null; // null = non-browser caller, "" = blocked origin, string = allowed origin
type ChatMessage = { role: string; content: string };
type Citation = { documentName: string; pageNumber: number | null };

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

function getDailyLimit(): number {
  const raw = Number(Deno.env.get("AI_DAILY_LIMIT") ?? DEFAULT_DAILY_LIMIT);
  if (!Number.isFinite(raw) || raw < 1) return DEFAULT_DAILY_LIMIT;
  return Math.floor(raw);
}

function isReasoningModel(model: string): boolean {
  return /gpt-oss|qwen|deepseek|r1|reason/i.test(model);
}

// One retry after a short wait when Groq rate-limits (429).
async function fetchGroq(body: Record<string, unknown>): Promise<Response> {
  const doFetch = () =>
    fetch(GROQ_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${GROQ_API_KEY}`,
      },
      body: JSON.stringify(body),
    });

  let response = await doFetch();
  if (response.status === 429) {
    const retryAfter = Number(response.headers.get("retry-after"));
    const waitMs = Number.isFinite(retryAfter) && retryAfter > 0 ? Math.min(retryAfter, 8) * 1000 : 2000;
    await response.text().catch(() => "");
    await new Promise((resolve) => setTimeout(resolve, waitMs));
    response = await doFetch();
  }
  return response;
}

function groqErrorMessage(status: number): string {
  if (status === 401 || status === 403) return "The AI service key is not valid. Check the Groq_API_Key secret in Supabase.";
  if (status === 404) return "The AI model is not available on this Groq account. Check the model secret in Supabase.";
  if (status === 429) return "The AI service is busy right now. Wait a minute and try again.";
  if (status === 400) return "The AI service rejected the request. Check the model settings.";
  return "The AI service returned an error. Please try again.";
}

async function callGroq(messages: ChatMessage[], options: { temperature?: number; maxTokens?: number } = {}) {
  if (!GROQ_API_KEY) {
    return { error: "AI service is not configured. Please contact support." };
  }

  const body: Record<string, unknown> = {
    model: GROQ_MODEL_NAME,
    messages,
    temperature: options.temperature ?? 0.7,
    max_tokens: options.maxTokens ?? 2048,
  };
  if (isReasoningModel(GROQ_MODEL_NAME)) body.reasoning_effort = "low";

  let response: Response;
  try {
    response = await fetchGroq(body);
  } catch (err) {
    console.error("Groq request failed:", err);
    return { error: "Could not reach the AI service. Please try again." };
  }

  if (!response.ok) {
    const errText = await response.text().catch(() => "");
    console.error("Groq API error:", response.status, errText.slice(0, 500));
    return { error: groqErrorMessage(response.status) };
  }

  const data = await response.json();
  const answer = data.choices?.[0]?.message?.content;
  if (typeof answer !== "string" || !answer.trim()) return { error: "No response from AI. Please try again." };
  return { answer };
}

// Vision model: describes one page image (chart, picture, scanned page). Used by
// the browser while it indexes a document. One image per request.
async function readImage(dataUrl: string, prompt: string): Promise<{ description?: string; error?: string; unavailable?: boolean; busy?: boolean }> {
  if (!GROQ_API_KEY) {
    return { error: "AI service is not configured. Add the Groq_API_Key secret in Supabase.", unavailable: true };
  }

  const body: Record<string, unknown> = {
    model: GROQ_VISION_MODEL_NAME,
    messages: [
      {
        role: "user",
        content: [
          { type: "text", text: prompt },
          { type: "image_url", image_url: { url: dataUrl } },
        ],
      },
    ],
    temperature: 0.2,
    max_completion_tokens: 900,
  };
  if (isReasoningModel(GROQ_VISION_MODEL_NAME)) body.reasoning_effort = "low";

  let response: Response;
  try {
    response = await fetchGroq(body);
  } catch (err) {
    console.error("Groq vision request failed:", err);
    return { error: "Could not reach the image reader. Please try again." };
  }

  if (!response.ok) {
    const errText = await response.text().catch(() => "");
    console.error("Groq vision API error:", response.status, errText.slice(0, 500));
    if (response.status === 400 || response.status === 404) {
      return {
        error: `The image reader model (${GROQ_VISION_MODEL_NAME}) is not available on this Groq account. Check the GROQ_VISION_MODEL secret.`,
        unavailable: true,
      };
    }
    return { error: groqErrorMessage(response.status), busy: response.status === 429 };
  }

  const data = await response.json();
  const text = data.choices?.[0]?.message?.content;
  if (typeof text !== "string" || !text.trim()) return { error: "No description received from the image reader. Please try again." };
  return { description: text.trim() };
}

// Sends a tiny request to check that the key works and the model is available.
async function pingModel(model: string): Promise<{ ok: boolean; error?: string }> {
  if (!GROQ_API_KEY) return { ok: false, error: "The Groq_API_Key secret is missing." };

  const body: Record<string, unknown> = {
    model,
    messages: [{ role: "user", content: "Reply with OK." }],
    temperature: 0,
  };
  if (isReasoningModel(model)) body.max_completion_tokens = 32;
  else body.max_tokens = 32;

  try {
    const response = await fetch(GROQ_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${GROQ_API_KEY}`,
      },
      body: JSON.stringify(body),
    });
    if (response.ok) return { ok: true };
    const errText = await response.text().catch(() => "");
    console.error("Groq ping error:", model, response.status, errText.slice(0, 300));
    if (response.status === 404) return { ok: false, error: `The model ${model} is not available on this Groq account.` };
    return { ok: false, error: groqErrorMessage(response.status) };
  } catch (err) {
    console.error("Groq ping failed:", err);
    return { ok: false, error: "Could not reach the AI service. Check the connection and try again." };
  }
}

// --- EMBEDDINGS (Supabase built-in gte-small, same model as embed-chunks) ---
let embedSession: { run(input: string, options?: Record<string, unknown>): Promise<number[]> } | null = null;

async function embedText(text: string): Promise<number[] | null> {
  try {
    if (!embedSession) embedSession = new Supabase.ai.Session("gte-small");
    const vector = await embedSession.run(text.slice(0, 2000), { mean_pool: true, normalize: true });
    if (!Array.isArray(vector) || vector.length !== EMBEDDING_DIMS) return null;
    return vector;
  } catch (err) {
    console.error("Query embedding failed:", err instanceof Error ? err.message : String(err));
    return null;
  }
}

async function searchChunks(supabase: any, embedding: number[], docId: string) {
  const args = { match_count: TOP_CHUNKS, filter_doc_id: docId };
  let { data, error } = await supabase.rpc("match_chunks", { query_embedding: embedding, ...args });
  if (error) {
    // Some PostgREST versions expect the vector as a string.
    const retry = await supabase.rpc("match_chunks", { query_embedding: JSON.stringify(embedding), ...args });
    data = retry.data;
    error = retry.error;
  }
  if (error) {
    console.error("Chunk search failed:", error.message);
    return [];
  }
  return Array.isArray(data) ? data : [];
}

// Finds the most relevant chunks (RLS: only the caller's chunks). Falls back to
// the stored full text when a document has no chunks yet.
async function retrieveContext(
  supabase: any,
  docId: string,
  docName: string,
  query: string,
  fullText: string,
): Promise<{ context: string; citations: Citation[]; mode: "chunks" | "full" }> {
  try {
    const embedding = await embedText(query);
    if (embedding) {
      const matches = await searchChunks(supabase, embedding, docId);
      const blocks: string[] = [];
      const citations: Citation[] = [];
      let used = 0;

      for (const m of matches) {
        const content = typeof m?.content === "string" ? m.content.trim() : "";
        if (!content) continue;
        const pageNumber = typeof m.page_number === "number" ? m.page_number : null;
        const header = pageNumber != null ? `[${docName}, page ${pageNumber}]` : `[${docName}]`;
        const block = `${header}\n${content}`;
        if (used + block.length > MAX_CONTEXT) break;
        blocks.push(block);
        used += block.length;
        if (!citations.some((c) => c.pageNumber === pageNumber)) {
          citations.push({ documentName: docName, pageNumber });
        }
      }

      if (blocks.length > 0) {
        return { context: blocks.join("\n\n"), citations, mode: "chunks" };
      }
    }
  } catch (err) {
    console.error("Retrieval error:", err instanceof Error ? err.message : String(err));
  }

  const fallback = fullText.slice(0, MAX_CONTEXT).trim();
  return {
    context: fallback,
    citations: fallback ? [{ documentName: docName, pageNumber: null }] : [],
    mode: "full",
  };
}

// Splits long text into at most MAX_SECTIONS pieces. Text after the last piece
// is left out, and leftOutChars reports how much.
function splitSections(text: string): { sections: string[]; leftOutChars: number } {
  const clean = text.replace(/\r\n?/g, "\n");
  const sections: string[] = [];
  let start = 0;

  while (start < clean.length && sections.length < MAX_SECTIONS) {
    let end = Math.min(start + SECTION_CHARS, clean.length);
    if (end < clean.length) {
      const minCut = start + Math.floor(SECTION_CHARS * 0.6);
      const window = clean.slice(minCut, end);
      const paragraph = window.lastIndexOf("\n\n");
      const line = window.lastIndexOf("\n");
      const sentence = window.lastIndexOf(". ");
      const cut = Math.max(paragraph, line, sentence);
      if (cut >= 0) end = minCut + cut + 1;
    }
    const piece = clean.slice(start, end).trim();
    if (piece) sections.push(piece);
    start = end;
  }

  return { sections, leftOutChars: Math.max(0, clean.length - start) };
}

function longDocNotice(leftOutChars: number): string | undefined {
  if (leftOutChars <= 0) return undefined;
  return `This document is long. The last ${leftOutChars} characters were left out of this result. For full results, split the document and upload the parts.`;
}

// Counts today's AI results for this user. The client is scoped to the user's
// token, so RLS limits every count to the caller's own rows.
async function checkDailyLimit(supabase: any, userId: string) {
  const limit = getDailyLimit();
  const dayStart = new Date();
  dayStart.setUTCHours(0, 0, 0, 0);
  const since = dayStart.toISOString();

  const [chats, summaries, translations] = await Promise.all([
    supabase.from("chat_history").select("id", { count: "exact", head: true }).eq("user_id", userId).gte("created_at", since),
    supabase.from("summaries").select("id", { count: "exact", head: true }).eq("user_id", userId).gte("created_at", since),
    supabase.from("translations").select("id", { count: "exact", head: true }).eq("user_id", userId).gte("created_at", since),
  ]);

  if (chats.error || summaries.error || translations.error) {
    console.error("Daily limit check failed:", chats.error?.message, summaries.error?.message, translations.error?.message);
    return { allowed: true, limit };
  }

  const used = (chats.count ?? 0) + (summaries.count ?? 0) + (translations.count ?? 0);
  return { allowed: used < limit, limit };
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
    // --- AUTH: verify the caller's JWT. No token, no service. ---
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
    // The service role key is not used in this function.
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
      return json({ error: "Request is too large." }, 413, origin);
    }

    let body: Record<string, unknown>;
    try {
      const parsed = JSON.parse(rawBody);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("not an object");
      body = parsed as Record<string, unknown>;
    } catch {
      return json({ error: "Invalid request body." }, 400, origin);
    }

    const { action, message, documentId, targetLanguage, history, image, pageNumber, label, context } = body;

    if (
      action !== "chat" && action !== "summarize" && action !== "translate" &&
      action !== "describe-image" && action !== "ping"
    ) {
      return json({ error: "Unknown action. Use chat, summarize, translate, describe-image, or ping." }, 400, origin);
    }

    // --- PING: check that the Groq key and both models work ---
    if (action === "ping") {
      const [text, vision] = await Promise.all([pingModel(GROQ_MODEL_NAME), pingModel(GROQ_VISION_MODEL_NAME)]);
      return json(
        {
          keyConfigured: Boolean(GROQ_API_KEY),
          textModel: GROQ_MODEL_NAME,
          textOk: text.ok,
          textError: text.error,
          visionModel: GROQ_VISION_MODEL_NAME,
          visionOk: vision.ok,
          visionError: vision.error,
        },
        200,
        origin,
      );
    }

    let docId: string | null = null;
    if (documentId !== undefined && documentId !== null && documentId !== "") {
      if (typeof documentId !== "string" || !UUID_RE.test(documentId)) {
        return json({ error: "Invalid document ID." }, 400, origin);
      }
      docId = documentId;
    }

    let cleanMessage = "";
    if (action === "chat") {
      if (typeof message !== "string" || message.trim().length === 0) {
        return json({ error: "Message is required." }, 400, origin);
      }
      cleanMessage = message.trim();
      if (cleanMessage.length > MAX_MESSAGE_LENGTH) {
        return json(
          { error: `Message is too long. Keep it under ${MAX_MESSAGE_LENGTH} characters.` },
          400,
          origin,
        );
      }
    }

    const cleanHistory: Array<{ role: "user" | "assistant"; content: string }> = [];
    if (history !== undefined && history !== null) {
      if (!Array.isArray(history)) {
        return json({ error: "History must be a list." }, 400, origin);
      }
      if (history.length > MAX_HISTORY_ITEMS) {
        return json({ error: "History is too long." }, 400, origin);
      }
      for (const item of history) {
        if (!item || typeof item !== "object" || Array.isArray(item)) {
          return json({ error: "Each history item must have a role and content." }, 400, origin);
        }
        const role = (item as Record<string, unknown>).role;
        const content = (item as Record<string, unknown>).content;
        if (role !== "user" && role !== "assistant") {
          return json({ error: "History roles must be user or assistant." }, 400, origin);
        }
        if (typeof content !== "string" || content.trim().length === 0 || content.length > MAX_HISTORY_CONTENT) {
          return json({ error: "History content is invalid." }, 400, origin);
        }
        cleanHistory.push({ role, content });
      }
    }

    if (action !== "chat" && !docId) {
      return json({ error: "Please select a document first." }, 400, origin);
    }

    if (action === "translate") {
      if (typeof targetLanguage !== "string" || !ALLOWED_LANGUAGES.includes(targetLanguage)) {
        return json({ error: "Please choose a supported target language." }, 400, origin);
      }
    }

    let cleanImage = "";
    let imagePage: number | null = null;
    let imageLabel = "";
    let imageContext = "";
    if (action === "describe-image") {
      if (typeof image !== "string" || image.length > MAX_IMAGE_CHARS || !IMAGE_DATA_URL_RE.test(image)) {
        return json({ error: "The image is missing, not supported, or too large." }, 400, origin);
      }
      cleanImage = image;
      if (pageNumber !== undefined && pageNumber !== null) {
        if (typeof pageNumber !== "number" || !Number.isInteger(pageNumber) || pageNumber < 1 || pageNumber > 100_000) {
          return json({ error: "Invalid page number." }, 400, origin);
        }
        imagePage = pageNumber;
      }
      if (typeof label === "string") imageLabel = label.replace(/\s+/g, " ").trim().slice(0, MAX_IMAGE_LABEL);
      if (typeof context === "string") imageContext = context.slice(0, MAX_IMAGE_CONTEXT);
    }

    // --- DAILY LIMIT ---
    const limitCheck = await checkDailyLimit(supabase, user.id);
    if (!limitCheck.allowed) {
      return json(
        { error: `You reached your daily AI limit of ${limitCheck.limit} requests. Please try again tomorrow.` },
        429,
        origin,
      );
    }

    // --- LOAD DOCUMENT (RLS: only the caller's own rows are visible) ---
    let documentName = "";
    let documentContext = "";
    if (docId) {
      const { data: doc, error: docError } = await supabase
        .from("documents")
        .select("name, extracted_text")
        .eq("id", docId)
        .maybeSingle();

      if (docError) {
        console.error("DB error fetching document:", docError.message);
        return json({ error: "Could not load the document. Please try again." }, 500, origin);
      }
      if (!doc) {
        // Do not reveal whether the document exists for another user.
        return json({ error: "Document not found." }, 404, origin);
      }
      documentName = doc.name ?? "";
      documentContext = (doc.extracted_text ?? "").toString();
    }

    // --- DESCRIBE IMAGE (vision model, used while a document is indexed) ---
    if (action === "describe-image") {
      const where = imagePage != null ? `page ${imagePage}` : imageLabel || "an embedded image";
      const lines = [
        "You read one page or image from a document so that it can be searched later.",
        `Location: ${where}.`,
      ];
      if (imageContext.trim()) lines.push(`Text on this page, for context:\n${imageContext.trim()}`);
      lines.push(
        "",
        "Describe the visual content in plain text. Include charts, graphs, tables, diagrams, maps, photos, and text that appears inside images.",
        "For charts and graphs, give the title, axis labels, units, key values, trends, and comparisons. Copy important numbers exactly as shown.",
        "Do not guess values that you cannot see. If there is no visual content, reply: No visual content.",
        "Keep the answer under 250 words.",
      );
      const result = await readImage(cleanImage, lines.join("\n"));
      if (result.error) {
        const status = result.unavailable ? 503 : result.busy ? 429 : 502;
        return json(
          { error: result.error, ...(result.unavailable ? { code: "vision_unavailable" } : {}) },
          status,
          origin,
        );
      }
      return json({ description: result.description }, 200, origin);
    }

    // --- CHAT (streamed over Server-Sent Events) ---
    if (action === "chat") {
      let sources: { context: string; citations: Citation[]; mode: "chunks" | "full" } = {
        context: "",
        citations: [],
        mode: "full",
      };
      if (docId) {
        sources = await retrieveContext(supabase, docId, documentName, cleanMessage, documentContext);
        if (!sources.context) {
          return json({ error: "This document has no extracted text yet. Wait until it is ready, then try again." }, 400, origin);
        }
      }

      const messages: ChatMessage[] = [{ role: "system", content: SYSTEM_PROMPT }];
      if (docId) {
        messages.push({
          role: "system",
          content: `You are answering questions about the user's document "${documentName}". Use the sources below. Each source starts with a label in square brackets that shows the document name and page number. When you use information from a source, mention the page number in parentheses, for example (page 3). If the sources do not contain the answer, say that clearly. Do not invent facts that are not in the sources.\n\nSources:\n\n${sources.context}`,
        });
      }
      for (const h of cleanHistory.slice(-MAX_HISTORY_USED)) {
        const content = h.content.length > MAX_HISTORY_SENT ? `${h.content.slice(0, MAX_HISTORY_SENT)}…` : h.content;
        messages.push({ role: h.role, content });
      }
      messages.push({ role: "user", content: cleanMessage });

      if (!GROQ_API_KEY) {
        return json({ error: "AI service is not configured. Please contact support." }, 500, origin);
      }

      const groqBody: Record<string, unknown> = {
        model: GROQ_MODEL_NAME,
        messages,
        temperature: 0.6,
        max_tokens: 2048,
        stream: true,
      };
      if (isReasoningModel(GROQ_MODEL_NAME)) groqBody.reasoning_effort = "low";

      let groqResponse: Response;
      try {
        groqResponse = await fetchGroq(groqBody);
      } catch (err) {
        console.error("Groq stream request failed:", err);
        return json({ error: "Could not reach the AI service. Please try again." }, 502, origin);
      }

      if (!groqResponse.ok || !groqResponse.body) {
        const errText = await groqResponse.text().catch(() => "");
        console.error("Groq API error:", groqResponse.status, errText.slice(0, 500));
        return json({ error: groqErrorMessage(groqResponse.status) }, 502, origin);
      }

      const encoder = new TextEncoder();
      const stream = new ReadableStream({
        async start(controller) {
          const send = (payload: Record<string, unknown>) => {
            controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`));
          };

          let answer = "";
          try {
            const reader = groqResponse.body!.getReader();
            const decoder = new TextDecoder();
            let buffer = "";

            while (true) {
              const { done, value } = await reader.read();
              if (done) break;
              buffer += decoder.decode(value, { stream: true });

              let newline: number;
              while ((newline = buffer.indexOf("\n")) !== -1) {
                const line = buffer.slice(0, newline).trim();
                buffer = buffer.slice(newline + 1);
                if (!line.startsWith("data:")) continue;
                const payload = line.slice(5).trim();
                if (!payload || payload === "[DONE]") continue;
                try {
                  const parsed = JSON.parse(payload);
                  const delta = parsed.choices?.[0]?.delta?.content;
                  if (typeof delta === "string" && delta) {
                    answer += delta;
                    send({ delta });
                  }
                } catch {
                  // ignore partial or non-JSON lines
                }
              }
            }

            if (!answer.trim()) {
              send({ error: "No response from AI. Please try again." });
            } else {
              // Save history with the citations that were shown under the answer.
              const citations = sources.citations.length > 0 ? sources.citations : null;
              const { error: insertError } = await supabase.from("chat_history").insert({
                document_id: docId,
                user_id: user.id,
                question: cleanMessage,
                answer,
                citations,
              });
              if (insertError) console.error("Could not save chat history:", insertError.message);

              send({
                done: true,
                answer,
                documentName,
                citations: sources.citations,
                mode: sources.mode,
              });
            }
          } catch (err) {
            console.error("Stream error:", err);
            send({ error: "The connection was interrupted. Please try again." });
          } finally {
            controller.enqueue(encoder.encode("data: [DONE]\n\n"));
            controller.close();
          }
        },
      });

      return new Response(stream, {
        status: 200,
        headers: {
          ...corsHeaders(origin),
          "Content-Type": "text/event-stream; charset=utf-8",
          "Cache-Control": "no-cache",
          "Connection": "keep-alive",
        },
      });
    }

    // --- SUMMARIZE (section by section for long documents) ---
    if (action === "summarize") {
      const { sections, leftOutChars } = splitSections(documentContext);
      if (sections.length === 0) {
        return json({ error: "This document has no extracted text yet." }, 400, origin);
      }
      const notice = longDocNotice(leftOutChars);
      let answer = "";

      if (sections.length === 1) {
        const result = await callGroq(
          [
            { role: "system", content: SUMMARIZE_SYSTEM },
            { role: "user", content: `Document: "${documentName}"\n\n${sections[0]}` },
          ],
          { temperature: 0.5, maxTokens: 2048 },
        );
        if (result.error) return json({ error: result.error }, 502, origin);
        answer = result.answer!;
      } else {
        const partSummaries: string[] = [];
        for (let i = 0; i < sections.length; i++) {
          const part = await callGroq(
            [
              { role: "system", content: "You summarize one part of a longer document. Keep the key facts, findings, numbers, and names. Use short bullet points and plain text. Do not write a conclusion for the whole document." },
              { role: "user", content: `Document: "${documentName}" — part ${i + 1} of ${sections.length}\n\n${sections[i]}` },
            ],
            { temperature: 0.4, maxTokens: 700 },
          );
          if (part.error) return json({ error: part.error }, 502, origin);
          partSummaries.push(part.answer!);
        }
        const combined = partSummaries.map((s, i) => `Part ${i + 1}:\n${s}`).join("\n\n");
        const final = await callGroq(
          [
            { role: "system", content: SUMMARIZE_SYSTEM },
            { role: "user", content: `Document: "${documentName}"\n\nThese are summaries of consecutive parts of the document, from start to end. Use them to write the full summary.\n\n${combined}` },
          ],
          { temperature: 0.5, maxTokens: 2048 },
        );
        if (final.error) return json({ error: final.error }, 502, origin);
        answer = final.answer!;
      }

      const { data: saved, error: saveError } = await supabase.from("summaries").insert({
        document_id: docId,
        user_id: user.id,
        summary_text: answer,
      }).select("id").single();
      if (saveError) console.error("Could not save summary:", saveError.message);

      return json(
        { answer, summaryId: saved?.id, notice, truncated: leftOutChars > 0, leftOutChars },
        200,
        origin,
      );
    }

    // --- TRANSLATE (section by section for long documents) ---
    if (action === "translate") {
      const language = targetLanguage as string;
      const { sections, leftOutChars } = splitSections(documentContext);
      if (sections.length === 0) {
        return json({ error: "This document has no extracted text yet." }, 400, origin);
      }
      const notice = longDocNotice(leftOutChars);
      let answer = "";

      if (sections.length === 1) {
        const result = await callGroq(
          [
            { role: "system", content: `You are an expert translator. Translate the following document content into ${language}. Preserve the meaning, tone, and structure of the original text. Maintain any technical terms, names, or proper nouns appropriately for the target language.` },
            { role: "user", content: `Document: "${documentName}"\n\n${sections[0]}` },
          ],
          { temperature: 0.3, maxTokens: 2048 },
        );
        if (result.error) return json({ error: result.error }, 502, origin);
        answer = result.answer!;
      } else {
        const parts: string[] = [];
        for (let i = 0; i < sections.length; i++) {
          const part = await callGroq(
            [
              { role: "system", content: `You are an expert translator. Translate the following part of a document into ${language}. Preserve the meaning, tone, and structure. Maintain technical terms, names, or proper nouns appropriately for the target language. Output only the translation.` },
              { role: "user", content: `Document: "${documentName}" — part ${i + 1} of ${sections.length}\n\n${sections[i]}` },
            ],
            { temperature: 0.3, maxTokens: 1400 },
          );
          if (part.error) return json({ error: part.error }, 502, origin);
          parts.push(part.answer!);
        }
        answer = parts.join("\n\n");
      }

      const { data: saved, error: saveError } = await supabase.from("translations").insert({
        document_id: docId,
        user_id: user.id,
        target_language: language,
        translated_text: answer,
      }).select("id").single();
      if (saveError) console.error("Could not save translation:", saveError.message);

      return json(
        { answer, translationId: saved?.id, notice, truncated: leftOutChars > 0, leftOutChars },
        200,
        origin,
      );
    }

    return json({ error: "Unknown action. Use chat, summarize, or translate." }, 400, origin);
  } catch (err) {
    console.error("Edge function error:", err);
    return json({ error: "An unexpected error occurred. Please try again." }, 500, origin);
  }
});
