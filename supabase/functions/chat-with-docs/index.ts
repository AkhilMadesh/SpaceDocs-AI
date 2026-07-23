import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

const GROQ_API_KEY = Deno.env.get("Groq_API_Key") ?? "";
const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
const MAX_CONTEXT = 12000;

const SYSTEM_PROMPT = `You are SpaceDocs AI, an intelligent document analysis assistant. You help users understand, summarize, translate, and analyze their documents.

When answering questions:
- Base your answers on the provided document context. If the context doesn't contain relevant information, say so honestly.
- When citing information, reference the document name and relevant section if available.
- For summaries, include key findings, important data, and conclusions.
- Be clear, accurate, and helpful. If you're unsure, say so rather than making things up.`;

interface ChatRequest {
  action: "chat" | "summarize" | "translate";
  message?: string;
  documentId?: string;
  targetLanguage?: string;
  history?: Array<{ role: string; content: string }>;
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

async function fetchDocument(supabase: any, documentId: string) {
  const { data, error } = await supabase
    .from("documents")
    .select("name, extracted_text, user_id")
    .eq("id", documentId)
    .maybeSingle();

  if (error) {
    console.error("DB error fetching document:", error.message);
    return null;
  }
  return data;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const body: ChatRequest = await req.json();
    const { action, message, documentId, targetLanguage, history = [] } = body;

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    let documentContext = "";
    let documentName = "";
    let docUserId: string | null = null;

    if (documentId) {
      const doc = await fetchDocument(supabase, documentId);
      if (doc && doc.extracted_text) {
        documentName = doc.name;
        documentContext = doc.extracted_text.slice(0, MAX_CONTEXT);
        docUserId = doc.user_id;
      }
    }

    // --- CHAT ---
    if (action === "chat") {
      if (!message) {
        return new Response(JSON.stringify({ error: "Message is required" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      const messages: Array<{ role: string; content: string }> = [
        { role: "system", content: SYSTEM_PROMPT },
      ];

      if (documentContext) {
        messages.push({
          role: "system",
          content: `The user has uploaded a document titled "${documentName}". Here is the content:\n\n---\n${documentContext}\n---\n\nUse this content to answer the user's questions. Always reference this document when providing answers.`,
        });
      }

      for (const h of history.slice(-6)) {
        messages.push({ role: h.role, content: h.content });
      }
      messages.push({ role: "user", content: message });

      const result = await callGroq(messages);
      if (result.error) {
        return new Response(JSON.stringify({ error: result.error }),
          { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      if (documentId) {
        await supabase.from("chat_history").insert({
          document_id: documentId,
          user_id: docUserId,
          question: message,
          answer: result.answer,
        });
      }

      return new Response(JSON.stringify({ answer: result.answer, documentName }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // --- SUMMARIZE ---
    if (action === "summarize") {
      if (!documentId || !documentContext) {
        return new Response(JSON.stringify({ error: "Please select a document with extracted text to summarize." }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      const messages: Array<{ role: string; content: string }> = [
        { role: "system", content: "You are an expert document analyst. Generate a comprehensive summary of the following document. Structure your response with these sections: 1) Summary (a thorough overview), 2) Key Findings (bullet points of crucial information), 3) Conclusions (main conclusions and recommendations). Be specific and reference actual content from the document." },
        { role: "user", content: `Document: "${documentName}"\n\n${documentContext}` },
      ];

      const result = await callGroq(messages, 0.5);
      if (result.error) {
        return new Response(JSON.stringify({ error: result.error }),
          { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      const { data: saved } = await supabase.from("summaries").insert({
        document_id: documentId,
        user_id: docUserId,
        summary_text: result.answer,
      }).select("id").single();

      return new Response(JSON.stringify({ answer: result.answer, summaryId: saved?.id }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // --- TRANSLATE ---
    if (action === "translate") {
      if (!documentId || !documentContext) {
        return new Response(JSON.stringify({ error: "Please select a document with extracted text to translate." }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }
      if (!targetLanguage) {
        return new Response(JSON.stringify({ error: "Target language is required." }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      const messages: Array<{ role: string; content: string }> = [
        { role: "system", content: `You are an expert translator. Translate the following document content into ${targetLanguage}. Preserve the meaning, tone, and structure of the original text. Maintain any technical terms, names, or proper nouns appropriately for the target language.` },
        { role: "user", content: `Document: "${documentName}"\n\n${documentContext}` },
      ];

      const result = await callGroq(messages, 0.3);
      if (result.error) {
        return new Response(JSON.stringify({ error: result.error }),
          { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      const { data: saved } = await supabase.from("translations").insert({
        document_id: documentId,
        user_id: docUserId,
        target_language: targetLanguage,
        translated_text: result.answer,
      }).select("id").single();

      return new Response(JSON.stringify({ answer: result.answer, translationId: saved?.id }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    return new Response(JSON.stringify({ error: "Unknown action. Use chat, summarize, or translate." }),
      { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });

  } catch (err) {
    console.error("Edge function error:", err);
    return new Response(JSON.stringify({ error: "An unexpected error occurred. Please try again." }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
