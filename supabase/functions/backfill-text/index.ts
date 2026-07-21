import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";
import { extractText, getDocumentProxy } from "npm:unpdf@0.1.0";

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
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const { data: docs, error: fetchErr } = await supabase
      .from("documents")
      .select("id, name, storage_path, file_type")
      .is("extracted_text", null);

    if (fetchErr) {
      return new Response(
        JSON.stringify({ error: fetchErr.message }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    let updated = 0;
    let skipped = 0;
    const errors: string[] = [];

    for (const doc of docs || []) {
      const { data: fileData, error: dlErr } = await supabase.storage
        .from("documents")
        .download(doc.storage_path);

      if (dlErr || !fileData) {
        errors.push(`${doc.name}: download failed`);
        skipped++;
        continue;
      }

      const arrayBuffer = await fileData.arrayBuffer();
      const bytes = new Uint8Array(arrayBuffer);

      let extractedText: string | null = null;

      if (doc.file_type === "pdf") {
        try {
          const pdf = await getDocumentProxy(bytes);
          extractedText = await extractText(pdf, { mergePages: true });
        } catch (err) {
          errors.push(`${doc.name}: extraction failed - ${err.message}`);
        }
      } else if (doc.file_type === "txt" || doc.file_type === "md") {
        extractedText = new TextDecoder().decode(bytes);
      } else {
        skipped++;
        continue;
      }

      if (extractedText && extractedText.trim().length > 0) {
        const { error: updateErr } = await supabase
          .from("documents")
          .update({ extracted_text: extractedText.trim() })
          .eq("id", doc.id);

        if (updateErr) {
          errors.push(`${doc.name}: update failed - ${updateErr.message}`);
        } else {
          updated++;
        }
      } else {
        errors.push(`${doc.name}: no text extracted`);
        skipped++;
      }
    }

    return new Response(
      JSON.stringify({ message: "Backfill complete", updated, skipped, total: docs?.length || 0, errors }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err.message || "Internal server error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
