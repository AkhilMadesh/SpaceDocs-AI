// Text extraction (runs in the browser) and chunking for document search.
// The file stays on the user's computer for extraction. Only the text goes to
// Supabase. Embeddings are made in the `embed-chunks` Edge Function.

export type DocumentKind = 'pdf' | 'docx' | 'text';

export interface TextPage {
  /** PDF page number (1-based). null when the format has no fixed pages. */
  pageNumber: number | null;
  text: string;
}

export interface TextChunk {
  index: number;
  content: string;
  pageNumber: number | null;
}

export class DocumentExtractionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DocumentExtractionError';
  }
}

export const ACCEPTED_EXTENSIONS = ['pdf', 'docx', 'txt', 'md'] as const;
export const MAX_FILE_BYTES = 20 * 1024 * 1024;
export const MAX_INDEXED_CHUNKS = 2000;

const DEFAULT_CHUNK_SIZE = 1200;
const DEFAULT_OVERLAP = 200;

const MIME_TYPES: Record<string, string> = {
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  txt: 'text/plain',
  md: 'text/markdown',
};

export function extensionOf(name: string): string {
  const dot = name.lastIndexOf('.');
  return dot === -1 ? '' : name.slice(dot + 1).toLowerCase();
}

export function isAcceptedExtension(ext: string): boolean {
  return (ACCEPTED_EXTENSIONS as readonly string[]).includes(ext);
}

/** Explicit content type for Storage uploads. The bucket rejects empty types. */
export function mimeTypeOf(ext: string): string {
  return MIME_TYPES[ext] ?? 'application/octet-stream';
}

function normalizeText(raw: string): string {
  return raw
    .replace(/\r\n?/g, '\n')
    .replace(/\u00a0/g, ' ')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/^\n+|\n+$/g, '')
    .trim();
}

async function extractPdfPages(file: Blob): Promise<TextPage[]> {
  let pdfjs: any;
  try {
    pdfjs = await import('pdfjs-dist');
  } catch {
    throw new DocumentExtractionError('Could not load the PDF reader. Reload the page and try again.');
  }
  pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';

  let pdf: any;
  try {
    const data = new Uint8Array(await file.arrayBuffer());
    pdf = await pdfjs.getDocument({ data, isEvalSupported: false, useSystemFonts: false }).promise;
  } catch (err) {
    if ((err as { name?: string } | null)?.name === 'PasswordException') {
      throw new DocumentExtractionError('This PDF is password protected. Remove the password and upload it again.');
    }
    throw new DocumentExtractionError('Could not open this PDF. The file may be damaged.');
  }

  try {
    const pageCount: number = pdf.numPages ?? 0;
    if (pageCount < 1) throw new DocumentExtractionError('This PDF has no pages.');

    const pages: TextPage[] = [];
    let totalChars = 0;

    for (let pageNumber = 1; pageNumber <= pageCount; pageNumber++) {
      const page = await pdf.getPage(pageNumber);
      const content = await page.getTextContent();
      let raw = '';
      for (const item of content.items as Array<{ str?: string; hasEOL?: boolean }>) {
        if (typeof item.str === 'string') raw += item.str;
        if (item.hasEOL) raw += '\n';
      }
      const text = normalizeText(raw);
      totalChars += text.length;
      if (text) pages.push({ pageNumber, text });
      try {
        page.cleanup();
      } catch {
        // ignore cleanup errors
      }
    }

    // A scanned PDF has images only and almost no text.
    if (pages.length === 0 || totalChars < 20 || totalChars / pageCount < 10) {
      throw new DocumentExtractionError(
        'This PDF has no readable text. It may be a scanned image. Upload a text-based PDF instead.',
      );
    }
    return pages;
  } finally {
    try {
      await pdf.destroy();
    } catch {
      // ignore
    }
  }
}

async function extractDocxPages(file: Blob): Promise<TextPage[]> {
  let mammoth: any;
  try {
    mammoth = await import('mammoth');
  } catch {
    throw new DocumentExtractionError('Could not load the Word reader. Reload the page and try again.');
  }
  const extractRawText = mammoth.extractRawText ?? mammoth.default?.extractRawText;
  if (typeof extractRawText !== 'function') {
    throw new DocumentExtractionError('Could not load the Word reader. Reload the page and try again.');
  }

  let result: { value?: string };
  try {
    result = await extractRawText({ arrayBuffer: await file.arrayBuffer() });
  } catch {
    throw new DocumentExtractionError('Could not read this Word file. It may be damaged.');
  }

  const text = normalizeText(result?.value ?? '');
  if (!text) throw new DocumentExtractionError('This Word file has no readable text.');
  return [{ pageNumber: null, text }];
}

/**
 * Reads a PDF, DOCX, TXT, or MD file in the browser.
 * Returns text by page (PDF only) and the full plain text.
 */
export async function extractPages(
  file: Blob,
  ext: string,
): Promise<{ kind: DocumentKind; pages: TextPage[]; text: string }> {
  let kind: DocumentKind;
  let pages: TextPage[];

  if (ext === 'pdf') {
    kind = 'pdf';
    pages = await extractPdfPages(file);
  } else if (ext === 'docx') {
    kind = 'docx';
    pages = await extractDocxPages(file);
  } else if (ext === 'txt' || ext === 'md') {
    kind = 'text';
    let raw = '';
    try {
      raw = await file.text();
    } catch {
      throw new DocumentExtractionError('Could not read this file. It may be damaged.');
    }
    pages = [{ pageNumber: null, text: normalizeText(raw.replace(/^\uFEFF/, '')) }];
  } else {
    throw new DocumentExtractionError('Unsupported file type. Upload a PDF, DOCX, TXT, or MD file.');
  }

  const nonEmpty = pages.filter((p) => p.text.trim().length > 0);
  const text = nonEmpty.map((p) => p.text).join('\n\n').trim();
  if (!text) throw new DocumentExtractionError('This file has no readable text.');
  return { kind, pages: nonEmpty, text };
}

const BREAKS: Array<{ text: string; keep: number }> = [
  { text: '\n\n', keep: 0 },
  { text: '\n', keep: 0 },
  { text: '. ', keep: 1 },
  { text: '! ', keep: 1 },
  { text: '? ', keep: 1 },
  { text: '; ', keep: 1 },
  { text: ', ', keep: 1 },
  { text: ' ', keep: 0 },
];

/** Splits each page into overlapping chunks of about `chunkSize` characters. */
export function chunkPages(
  pages: TextPage[],
  options: { chunkSize?: number; overlap?: number } = {},
): TextChunk[] {
  const chunkSize = options.chunkSize ?? DEFAULT_CHUNK_SIZE;
  const overlap = Math.min(options.overlap ?? DEFAULT_OVERLAP, Math.floor(chunkSize / 2));

  const chunks: TextChunk[] = [];
  let index = 0;

  for (const page of pages) {
    const text = normalizeText(page.text);
    if (!text) continue;

    let start = 0;
    while (start < text.length) {
      let end = Math.min(start + chunkSize, text.length);
      if (end < text.length) {
        const minCut = start + Math.floor(chunkSize * 0.6);
        const window = text.slice(minCut, end);
        let best = -1;
        let keep = 0;
        for (const br of BREAKS) {
          const at = window.lastIndexOf(br.text);
          if (at > best) {
            best = at;
            keep = br.keep;
          }
        }
        if (best >= 0) end = minCut + best + keep;
      }

      const content = text.slice(start, end).trim();
      if (content) chunks.push({ index, content, pageNumber: page.pageNumber });
      index++;

      if (end >= text.length) break;
      start = Math.max(end - overlap, start + 1);
    }
  }

  return chunks;
}

/** Index used for search is capped so one request stays small. */
export function limitChunksForIndex(chunks: TextChunk[]): TextChunk[] {
  return chunks.slice(0, MAX_INDEXED_CHUNKS).map((chunk, i) => ({ ...chunk, index: i }));
}
