export async function extractTextFromFile(file: File): Promise<string> {
  const ext = file.name.split('.').pop()?.toLowerCase() || '';

  if (ext === 'txt' || ext === 'md') {
    return await file.text();
  }

  if (ext === 'pdf') {
    const pdfjsLib = await import('pdfjs-dist');
    pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.mjs`;

    const arrayBuffer = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
    let fullText = '';
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();
      fullText += content.items
        .map((item: any) => item.str)
        .join(' ') + '\n';
    }
    return fullText.trim();
  }

  return `[Text extraction not supported for .${ext} files. Please upload a PDF, TXT, or MD file for AI chat.]`;
}

// Split text into chunks for RAG indexing
export function splitTextIntoChunks(text: string, chunkSize = 800, overlap = 150): string[] {
  const chunks: string[] = [];
  let start = 0;
  while (start < text.length) {
    const end = Math.min(start + chunkSize, text.length);
    let actualEnd = end;
    if (end < text.length) {
      const lastPeriod = text.lastIndexOf('.', end);
      const lastNewline = text.lastIndexOf('\n', end);
      const breakPoint = Math.max(lastPeriod, lastNewline);
      if (breakPoint > start + chunkSize * 0.5) {
        actualEnd = breakPoint + 1;
      }
    }
    chunks.push(text.slice(start, actualEnd).trim());
    start = actualEnd - overlap;
    if (start >= text.length) break;
  }
  return chunks.filter((c) => c.length > 0);
}

let embeddingModel: any = null;

// Generate embeddings using @xenova/transformers (all-MiniLM-L6-v2, 384 dims)
export async function generateEmbedding(text: string): Promise<number[]> {
  if (!embeddingModel) {
    const { pipeline } = await import('@xenova/transformers');
    embeddingModel = await pipeline('feature-extraction', 'Xenova/all-MiniLM-L6-v2');
  }
  const output = await embeddingModel(text, { pooling: 'mean', normalize: true });
  return Array.from(output.data as Float32Array);
}

export async function generateEmbeddings(texts: string[]): Promise<number[][]> {
  const embeddings: number[][] = [];
  for (const text of texts) {
    embeddings.push(await generateEmbedding(text));
  }
  return embeddings;
}
