// Text and image extraction (runs in the browser) and chunking for document search.
// The file stays on the user's computer. Only extracted text and page images go to
// Supabase. Text embeddings are made in the `embed-chunks` Edge Function. Images are
// described by the `describe-image` action in `chat-with-docs` (Groq vision model).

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

/** One page or embedded image that the browser renders for the image reader. */
export interface VisualSource {
  pageNumber: number | null;
  /** Short name shown in progress text, for example "page 3" or "image 2". */
  label: string;
  /** JPEG data URL of the rendered page or embedded image. */
  dataUrl: string;
  /** Text on the same page, used as context by the image reader. */
  contextText: string;
}

export interface ExtractionResult {
  kind: DocumentKind;
  pages: TextPage[];
  text: string;
  visuals: VisualSource[];
  /** True when a PDF has no text layer and its pages must be read as images. */
  scanned: boolean;
  /** Extra note shown to the user when some images were left out. */
  visualNote?: string;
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
/** Max pages or images read by the image reader for one file (Groq free-tier limits). */
export const MAX_VISUALS = 8;

const MAX_IMAGE_WIDTH = 1200;
const MAX_DATA_URL_CHARS = 3_400_000;
const SPARSE_PAGE_CHARS = 400;
const GRAPHICS_OP_COUNT = 25;
const DOCX_MIN_IMAGE_BASE64 = 6000;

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

/** Draws one PDF page onto a canvas and returns a JPEG data URL. */
async function renderPdfPage(page: any): Promise<string> {
  const base = page.getViewport({ scale: 1 });
  const scale = Math.min(2, MAX_IMAGE_WIDTH / Math.max(1, base.width));
  const viewport = page.getViewport({ scale });
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.floor(viewport.width));
  canvas.height = Math.max(1, Math.ceil(viewport.height));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('no canvas');
  await page.render({ canvas, canvasContext: ctx, viewport }).promise;
  const toJpeg = (quality: number) => canvas.toDataURL('image/jpeg', quality);
  let dataUrl = toJpeg(0.82);
  if (dataUrl.length > MAX_DATA_URL_CHARS) dataUrl = toJpeg(0.6);
  canvas.width = 0;
  canvas.height = 0;
  return dataUrl;
}

async function extractPdf(file: Blob): Promise<ExtractionResult> {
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

    const ops = pdfjs.OPS ?? {};
    const imageOps: number[] = [
      ops.paintImageXObject,
      ops.paintImageXObjectRepeat,
      ops.paintInlineImageXObject,
      ops.paintInlineImageXObjectGroup,
      ops.paintImageMaskXObject,
      ops.paintImageMaskXObjectGroup,
      ops.paintImageMaskXObjectRepeat,
    ].filter((v: unknown): v is number => typeof v === 'number');
    const graphicsOps: number[] = [
      ops.constructPath,
      ops.fill,
      ops.eoFill,
      ops.stroke,
      ops.fillStroke,
      ops.eoFillStroke,
      ops.closeFillStroke,
      ops.closeEOFillStroke,
      ops.closeStroke,
      ops.closeEOFill,
      ops.shadingFill,
    ].filter((v: unknown): v is number => typeof v === 'number');

    const pages: TextPage[] = [];
    const pageInfo: Array<{ pageNumber: number; text: string; hasImage: boolean; hasGraphics: boolean }> = [];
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

      let hasImage = false;
      let hasGraphics = false;
      try {
        const list = await page.getOperatorList();
        const fnArray: number[] = Array.from(list?.fnArray ?? []);
        hasImage = fnArray.some((fn) => imageOps.includes(fn));
        const graphicsCount = fnArray.filter((fn) => graphicsOps.includes(fn)).length;
        hasGraphics = graphicsCount >= GRAPHICS_OP_COUNT;
      } catch {
        // Keep the text when the drawing check fails.
      }
      pageInfo.push({ pageNumber, text, hasImage, hasGraphics });
      try {
        page.cleanup();
      } catch {
        // ignore cleanup errors
      }
    }

    // A scanned PDF has images only and almost no text.
    const scanned = pages.length === 0 || totalChars < 20 || totalChars / pageCount < 10;

    let candidatePages: Array<{ pageNumber: number; text: string }>;
    let visualNote: string | undefined;

    if (scanned) {
      candidatePages = pageInfo.map((p) => ({ pageNumber: p.pageNumber, text: p.text }));
      if (pageCount > MAX_VISUALS) {
        visualNote = `This PDF has no text layer. Only the first ${MAX_VISUALS} of ${pageCount} pages were read as images. Split the file to read all pages.`;
      }
    } else {
      // Pages with pictures, and pages that look like a vector chart (many drawing
      // steps and little text), are sent to the image reader.
      const candidates = pageInfo.filter(
        (p) => p.hasImage || (p.hasGraphics && p.text.length < SPARSE_PAGE_CHARS),
      );
      if (candidates.length > MAX_VISUALS) {
        visualNote = `This PDF has ${candidates.length} pages with images or charts. Only the first ${MAX_VISUALS} were read.`;
      }
      candidatePages = candidates.slice(0, MAX_VISUALS).map((p) => ({ pageNumber: p.pageNumber, text: p.text }));
    }

    const visuals: VisualSource[] = [];
    let skipped = 0;
    for (const candidate of candidatePages.slice(0, MAX_VISUALS)) {
      let page: any = null;
      try {
        page = await pdf.getPage(candidate.pageNumber);
        const dataUrl = await renderPdfPage(page);
        if (dataUrl.length > MAX_DATA_URL_CHARS) {
          skipped++;
          continue;
        }
        visuals.push({
          pageNumber: candidate.pageNumber,
          label: `page ${candidate.pageNumber}`,
          dataUrl,
          contextText: candidate.text.slice(0, 1500),
        });
      } catch {
        skipped++;
      } finally {
        try {
          page?.cleanup();
        } catch {
          // ignore
        }
      }
    }

    if (skipped > 0) {
      const note = `${skipped} page image${skipped === 1 ? '' : 's'} could not be prepared.`;
      visualNote = visualNote ? `${visualNote} ${note}` : note;
    }

    const text = pages.map((p) => p.text).join('\n\n').trim();
    if (!text && visuals.length === 0) {
      throw new DocumentExtractionError('This PDF has no readable text or images.');
    }

    return { kind: 'pdf', pages, text, visuals, scanned, visualNote };
  } finally {
    try {
      await pdf.destroy();
    } catch {
      // ignore
    }
  }
}

async function extractDocx(file: Blob): Promise<ExtractionResult> {
  let mammoth: any;
  try {
    mammoth = await import('mammoth');
  } catch {
    throw new DocumentExtractionError('Could not load the Word reader. Reload the page and try again.');
  }
  const mod = mammoth.default ?? mammoth;
  const extractRawText = mod.extractRawText ?? mammoth.extractRawText;
  const convertToHtml = mod.convertToHtml ?? mammoth.convertToHtml;
  const images = mod.images ?? mammoth.images;

  if (typeof extractRawText !== 'function') {
    throw new DocumentExtractionError('Could not load the Word reader. Reload the page and try again.');
  }

  let arrayBuffer: ArrayBuffer;
  try {
    arrayBuffer = await file.arrayBuffer();
  } catch {
    throw new DocumentExtractionError('Could not read this Word file. It may be damaged.');
  }

  let result: { value?: string };
  try {
    result = await extractRawText({ arrayBuffer });
  } catch {
    throw new DocumentExtractionError('Could not read this Word file. It may be damaged.');
  }
  const text = normalizeText(result?.value ?? '');

  // Pictures inside the Word file. convertToHtml calls the image handler once per image.
  const visuals: VisualSource[] = [];
  let tooMany = 0;
  let tooLarge = 0;
  if (typeof convertToHtml === 'function' && typeof images?.imgElement === 'function') {
    try {
      await convertToHtml(
        { arrayBuffer },
        {
          convertImage: images.imgElement((image: any) =>
            image.read('base64').then((base64: string) => {
              const type = String(image.contentType ?? '').toLowerCase();
              const okType = type === 'image/png' || type === 'image/jpeg' || type === 'image/webp';
              if (!okType || typeof base64 !== 'string' || base64.length < DOCX_MIN_IMAGE_BASE64) {
                return { src: '' };
              }
              if (base64.length > MAX_DATA_URL_CHARS) {
                tooLarge++;
                return { src: '' };
              }
              if (visuals.length >= MAX_VISUALS) {
                tooMany++;
                return { src: '' };
              }
              visuals.push({
                pageNumber: null,
                label: `image ${visuals.length + 1}`,
                dataUrl: `data:${type};base64,${base64}`,
                contextText: '',
              });
              return { src: '' };
            }),
          ),
        },
      );
    } catch {
      // Images are optional. Keep the text when image extraction fails.
    }
  }

  const notes: string[] = [];
  if (tooMany > 0) notes.push(`This Word file has more than ${MAX_VISUALS} images. Only the first ${MAX_VISUALS} were read.`);
  if (tooLarge > 0) notes.push(`${tooLarge} image${tooLarge === 1 ? '' : 's'} were too large to read.`);
  const visualNote = notes.length > 0 ? notes.join(' ') : undefined;

  if (!text && visuals.length === 0) {
    throw new DocumentExtractionError('This Word file has no readable text or images.');
  }

  const pages: TextPage[] = text ? [{ pageNumber: null, text }] : [];
  return { kind: 'docx', pages, text, visuals, scanned: false, visualNote };
}

/**
 * Reads a PDF, DOCX, TXT, or MD file in the browser.
 * Returns text by page (PDF only), full plain text, and page images for the
 * image reader (pictures, charts, and scanned PDF pages).
 */
export async function extractPages(file: Blob, ext: string): Promise<ExtractionResult> {
  if (ext === 'pdf') return extractPdf(file);
  if (ext === 'docx') return extractDocx(file);

  if (ext === 'txt' || ext === 'md') {
    let raw = '';
    try {
      raw = await file.text();
    } catch {
      throw new DocumentExtractionError('Could not read this file. It may be damaged.');
    }
    const text = normalizeText(raw.replace(/^\uFEFF/, ''));
    if (!text) throw new DocumentExtractionError('This file has no readable text.');
    return {
      kind: 'text',
      pages: [{ pageNumber: null, text }],
      text,
      visuals: [],
      scanned: false,
    };
  }

  throw new DocumentExtractionError('Unsupported file type. Upload a PDF, DOCX, TXT, or MD file.');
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
