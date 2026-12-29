import { createClient } from "npm:@supabase/supabase-js@2";

const GROQ_API_KEY = Deno.env.get("Groq_API_Key") ?? "";
const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
const MAX_CONTEXT = 12000;

const MAX_BODY_CHARS = 100_000;
const MAX_MESSAGE_LENGTH = 4000;
const MAX_HISTORY_ITEMS = 50;
const MAX_HISTORY_USED = 6;
const MAX_HISTORY_CONTENT = 4000;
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

function getDailyLimit(): number {
  const raw = Number(Deno.env.get("AI_DAILY_LIMIT") ?? DEFAULT_DAILY_LIMIT);
  if (!Number.isFinite(raw) || raw < 1) return DEFAULT_DAILY_LIMIT;
  return Math.floor(raw);
}

async function callGroq(messages: Array<{ role: string; content: string }>, temperature = 0.7) {
  if (!GROQ_API_KEY) {
    return { error: "AI service is not configured. Please contact support." };
  }

  const response = await fetch(GROQ_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${GROQ_API_KEY}`,
    },
    body: JSON.stringify({
      model: "llama-3.3-70b-versatile",
      messages,
      temperature,
      max_tokens: 2048,
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    console.error("Groq API error:", response.status, errText);
    return { error: "The AI service returned an error. Please try again." };
  }

  const data = await response.json();
  const answer = data.choices?.[0]?.message?.content;
  if (!answer) return { error: "No response from AI. Please try again." };
  return { answer };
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

    const { action, message, documentId, targetLanguage, history } = body;

    if (action !== "chat" && action !== "summarize" && action !== "translate") {
      return json({ error: "Unknown action. Use chat, summarize, or translate." }, 400, origin);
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
      documentContext = (doc.extracted_text ?? "").slice(0, MAX_CONTEXT);
      if (!documentContext.trim()) {
        return json(
          { error: "This document has no extracted text yet. Wait until it is ready, or upload a text-based file." },
          400,
          origin,
        );
      }
    }

    // --- CHAT ---
    if (action === "chat") {
      const messages: Array<{ role: string; content: string }> = [
        { role: "system", content: SYSTEM_PROMPT },
      ];

      if (documentContext) {
        messages.push({
          role: "system",
          content: `The user has uploaded a document titled "${documentName}". Here is the content:\n\n---\n${documentContext}\n---\n\nUse this content to answer the user's questions. Always reference this document when providing answers.`,
        });
      }

      for (const h of cleanHistory.slice(-MAX_HISTORY_USED)) {
        messages.push({ role: h.role, content: h.content });
      }
      messages.push({ role: "user", content: cleanMessage });

      const result = await callGroq(messages);
      if (result.error) {
        return json({ error: result.error }, 502, origin);
      }

      // Log every chat (also general chat with no document) so the daily limit
      // counts all AI requests. user_id comes from the verified token only.
      const { error: insertError } = await supabase.from("chat_history").insert({
        document_id: docId,
        user_id: user.id,
        question: cleanMessage,
        answer: result.answer,
      });
      if (insertError) console.error("Could not save chat history:", insertError.message);

      return json({ answer: result.answer, documentName }, 200, origin);
    }

    // --- SUMMARIZE ---
    if (action === "summarize") {
      const messages: Array<{ role: string; content: string }> = [
        { role: "system", content: "You are an expert document analyst. Generate a comprehensive summary of the following document. Structure your response with these sections: 1) Summary (a thorough overview), 2) Key Findings (bullet points of crucial information), 3) Conclusions (main conclusions and recommendations). Be specific and reference actual content from the document." },
        { role: "user", content: `Document: "${documentName}"\n\n${documentContext}` },
      ];

      const result = await callGroq(messages, 0.5);
      if (result.error) {
        return json({ error: result.error }, 502, origin);
      }

      const { data: saved, error: saveError } = await supabase.from("summaries").insert({
        document_id: docId,
        user_id: user.id,
        summary_text: result.answer,
      }).select("id").single();
      if (saveError) console.error("Could not save summary:", saveError.message);

      return json({ answer: result.answer, summaryId: saved?.id }, 200, origin);
    }

    // --- TRANSLATE ---
    if (action === "translate") {
      const messages: Array<{ role: string; content: string }> = [
        { role: "system", content: `You are an expert translator. Translate the following document content into ${targetLanguage}. Preserve the meaning, tone, and structure of the original text. Maintain any technical terms, names, or proper nouns appropriately for the target language.` },
        { role: "user", content: `Document: "${documentName}"\n\n${documentContext}` },
      ];

      const result = await callGroq(messages, 0.3);
      if (result.error) {
        return json({ error: result.error }, 502, origin);
      }

      const { data: saved, error: saveError } = await supabase.from("translations").insert({
        document_id: docId,
        user_id: user.id,
        target_language: targetLanguage,
        translated_text: result.answer,
      }).select("id").single();
      if (saveError) console.error("Could not save translation:", saveError.message);

      return json({ answer: result.answer, translationId: saved?.id }, 200, origin);
    }

    return json({ error: "Unknown action. Use chat, summarize, or translate." }, 400, origin);
  } catch (err) {
    console.error("Edge function error:", err);
    return json({ error: "An unexpected error occurred. Please try again." }, 500, origin);
  }
});
