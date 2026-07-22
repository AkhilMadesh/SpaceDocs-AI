import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

async function extractPdfText(bytes: Uint8Array): Promise<string> {
  // Use Deno's built-in DecompressionStream to decompress FlateDecode streams
  const raw = new TextDecoder("latin1").decode(bytes);
  let text = "";

  const streamRegex = /stream\r?\n([\s\S]*?)endstream/g;
  let streamMatch: RegExpExecArray | null;

  while ((streamMatch = streamRegex.exec(raw)) !== null) {
    const streamData = streamMatch[1];
    const dictStart = raw.lastIndexOf("<<", streamMatch.index);
    const dictEnd = raw.indexOf(">>", dictStart);
    const dict = raw.slice(dictStart, dictEnd + 2);

    if (dict.includes("FlateDecode")) {
      const streamBytes = new Uint8Array(streamData.length);
      for (let i = 0; i < streamData.length; i++) {
        streamBytes[i] = streamData.charCodeAt(i) & 0xff;
      }
      try {
        // Strip zlib header (2 bytes) and adler32 trailer (4 bytes) for raw deflate
        const rawDeflate = streamBytes.slice(2, streamBytes.length - 4);
        const ds = new DecompressionStream("deflate");
        const stream = new Blob([rawDeflate]).stream().pipeThrough(ds);
        const decompressed = await new Response(stream).arrayBuffer();
        const decoded = new TextDecoder("latin1").decode(decompressed);

        // Extract text from Tj/TJ operators
        const textRegex = /\(((?:[^()\\]|\\.)*)\)\s*Tj|\[((?:[^\]\\]|\\.)*)\]\s*TJ/g;
        let tMatch: RegExpExecArray | null;
        while ((tMatch = textRegex.exec(decoded)) !== null) {
          const str = tMatch[1] ?? tMatch[2] ?? "";
          if (str) {
            text += decodePdfString(str) + " ";
          }
        }
      } catch {
        // decompression failed
      }
    } else {
      // Uncompressed - extract text directly
      const textRegex = /\(((?:[^()\\]|\\.)*)\)\s*Tj|\[((?:[^\]\\]|\\.)*)\]\s*TJ/g;
      let tMatch: RegExpExecArray | null;
      while ((tMatch = textRegex.exec(streamData)) !== null) {
        const str = tMatch[1] ?? tMatch[2] ?? "";
        if (str) {
          text += decodePdfString(str) + " ";
        }
      }
    }
  }

  return text.trim();
}

function decodePdfString(s: string): string {
  if (s.startsWith("<") && s.endsWith(">")) {
    const hex = s.slice(1, -1).replace(/\s/g, "");
    let result = "";
    for (let i = 0; i < hex.length; i += 2) {
      result += String.fromCharCode(parseInt(hex.slice(i, i + 2), 16));
    }
    return result;
  }
  return s
    .replace(/\\n/g, "\n")
    .replace(/\\r/g, "\r")
    .replace(/\\t/g, "\t")
    .replace(/\\\(/g, "(")
    .replace(/\\\)/g, ")")
    .replace(/\\\\/g, "\\");
}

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
          extractedText = await extractPdfText(bytes);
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
