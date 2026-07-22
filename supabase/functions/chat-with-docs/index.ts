import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const { question, context, documentId } = await req.json();

    if (!question) {
      return new Response(
        JSON.stringify({ error: "Question is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const apiKey = Deno.env.get("Groq_API_Key");
    if (!apiKey) {
      return new Response(
        JSON.stringify({ error: "Groq API key is not configured." }),
        { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const hasContext = context && context.trim().length > 0;

    const systemMessage = hasContext
      ? `You are an AI assistant for SpaceDocs AI, a document analysis platform using RAG (Retrieval-Augmented Generation). Answer the user's question using ONLY the retrieved context below. If the answer is not found in the context, say "I couldn't find this information in the uploaded documents." Do NOT make assumptions or use external knowledge. Always cite source page numbers when referencing information.`
      : `You are a helpful AI assistant for SpaceDocs AI, a document analysis platform. No documents have been indexed yet, so answer the user's question helpfully and suggest they upload and index documents for document-specific queries.`;

    const userMessage = hasContext
      ? `Retrieved Context:\n${context}\n\n---\n\nQuestion: ${question}\n\nAnswer the question using only the context above. Include page references like (Page X) when citing information.`
      : question;

    const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "llama-3.3-70b-versatile",
        messages: [
          { role: "system", content: systemMessage },
          { role: "user", content: userMessage },
        ],
        temperature: 0.3,
        max_tokens: 1024,
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      return new Response(
        JSON.stringify({ error: `Groq API error: ${response.status} ${errText}` }),
        { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const data = await response.json();
    const answer = data?.choices?.[0]?.message?.content || "I could not generate a response. Please try again.";

    return new Response(
      JSON.stringify({ answer }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err.message || "Internal server error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
