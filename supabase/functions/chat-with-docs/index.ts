import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

const GROQ_API_KEY = Deno.env.get("Groq_API_Key") ?? "";
const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";

const SYSTEM_PROMPT = `You are SpaceDocs AI, an intelligent document analysis assistant. You help users understand, summarize, translate, and analyze their documents.

When answering questions:
- Base your answers on the provided document context. If the context doesn't contain relevant information, say so honestly.
- When citing information, reference the document name and relevant section if available.
- For summaries, include key findings, important data, and conclusions.
- Be clear, accurate, and helpful. If you're unsure, say so rather than making things up.`;

interface ChatRequest {
  message: string;
  documentId?: string;
  history?: Array<{ role: string; content: string }>;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const { message, documentId, history = [] }: ChatRequest = await req.json();

    if (!message) {
      return new Response(
        JSON.stringify({ error: "Message is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    let documentContext = "";
    let documentName = "";

    if (documentId) {
      const { data: doc, error: docError } = await supabase
        .from("documents")
        .select("name, extracted_text, status")
        .eq("id", documentId)
        .maybeSingle();

      if (docError) {
        console.error("DB error fetching document:", docError.message);
      }

      if (doc && doc.extracted_text) {
        documentName = doc.name;
        const maxChars = 12000;
        documentContext = doc.extracted_text.slice(0, maxChars);
      }
    }

    const messages: Array<{ role: string; content: string }> = [
      { role: "system", content: SYSTEM_PROMPT },
    ];

    if (documentContext) {
      messages.push({
        role: "system",
        content: `The user has uploaded a document titled "${documentName}". Here is the content of the document:\n\n---\n${documentContext}\n---\n\nUse this content to answer the user's questions. Always reference this document when providing answers.`,
      });
    }

    for (const h of history.slice(-6)) {
      messages.push({ role: h.role, content: h.content });
    }

    messages.push({ role: "user", content: message });

    if (!GROQ_API_KEY) {
      return new Response(
        JSON.stringify({ error: "AI service is not configured. Please contact support." }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const groqResponse = await fetch(GROQ_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${GROQ_API_KEY}`,
      },
      body: JSON.stringify({
        model: "llama-3.3-70b-versatile",
        messages,
        temperature: 0.7,
        max_tokens: 2048,
      }),
    });

    if (!groqResponse.ok) {
      const errText = await groqResponse.text();
      console.error("Groq API error:", groqResponse.status, errText);
      return new Response(
        JSON.stringify({ error: "The AI service returned an error. Please try again." }),
        { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const groqData = await groqResponse.json();
    const answer = groqData.choices?.[0]?.message?.content;

    if (!answer) {
      return new Response(
        JSON.stringify({ error: "No response from AI. Please try again." }),
        { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (documentId) {
      await supabase.from("chat_history").insert({
        document_id: documentId,
        question: message,
        answer,
      });
    }

    return new Response(
      JSON.stringify({ answer, documentName }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    console.error("Edge function error:", err);
    return new Response(
      JSON.stringify({ error: "An unexpected error occurred. Please try again." }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
