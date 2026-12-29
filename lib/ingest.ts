// Upload pipeline: extract text in the browser, store the file, save the row,
// then ask the `embed-chunks` Edge Function to make and store embeddings.

import { supabase } from './supabase';
import {
  MAX_FILE_BYTES,
  DocumentExtractionError,
  chunkPages,
  extractPages,
  extensionOf,
  isAcceptedExtension,
  limitChunksForIndex,
  mimeTypeOf,
} from './extract-text';

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '';

export class ProcessError extends Error {
  docId?: string;
  storagePath?: string;

  constructor(message: string, info?: { docId?: string; storagePath?: string }) {
    super(message);
    this.name = 'ProcessError';
    this.docId = info?.docId;
    this.storagePath = info?.storagePath;
  }
}

export type ProcessStage = 'extracting' | 'uploading' | 'processing';

export interface ProcessCallbacks {
  onStage?: (stage: ProcessStage, percent?: number) => void;
  onDocSaved?: (doc: { id: string; storage_path: string }) => void;
}

export interface ProcessInput {
  file: Blob;
  fileName: string;
  userId: string;
  /** Set when retrying a document that already has a Storage file and database row. */
  existingDoc?: { id: string; storage_path: string };
  callbacks?: ProcessCallbacks;
}

function safeStorageName(name: string): string {
  const cleaned = name.replace(/[^\w.\-() ]+/g, '_').replace(/\s+/g, ' ').trim();
  return (cleaned || 'document').slice(-120);
}

function storageErrorMessage(status: number, fallback: string): string {
  if (status === 413) return 'This file is too large. The limit is 20 MB.';
  if (status === 415 || status === 400) return 'The server did not accept this file type.';
  if (status === 403) return 'You do not have permission to upload this file.';
  return fallback;
}

function uploadWithProgress(
  path: string,
  file: Blob,
  contentType: string,
  onProgress: (percent: number) => void,
): Promise<void> {
  return supabase.auth.getSession().then(({ data: { session } }) => {
    if (!session?.access_token) {
      throw new ProcessError('Your session has expired. Please sign in again.');
    }
    const encodedPath = path.split('/').map(encodeURIComponent).join('/');
    return new Promise<void>((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', `${SUPABASE_URL}/storage/v1/object/documents/${encodedPath}`);
      xhr.setRequestHeader('Authorization', `Bearer ${session.access_token}`);
      xhr.setRequestHeader('apikey', SUPABASE_ANON_KEY);
      xhr.setRequestHeader('Content-Type', contentType);
      xhr.setRequestHeader('x-upsert', 'true');

      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable) {
          onProgress(Math.min(99, Math.round((event.loaded / event.total) * 100)));
        }
      };
      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          onProgress(100);
          resolve();
          return;
        }
        let message = 'Upload failed. Please try again.';
        try {
          const body = JSON.parse(xhr.responseText) as { message?: string };
          if (body?.message) message = `Upload failed: ${body.message}`;
        } catch {
          // keep the generic message
        }
        reject(new ProcessError(storageErrorMessage(xhr.status, message)));
      };
      xhr.onerror = () => reject(new ProcessError('Upload failed. Check your connection and try again.'));
      xhr.onabort = () => reject(new ProcessError('Upload was cancelled.'));
      xhr.send(file);
    });
  });
}

async function requestEmbeddings(
  documentId: string,
  chunks: Array<{ index: number; content: string; pageNumber: number | null }>,
): Promise<void> {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.access_token) {
    throw new ProcessError('Your session has expired. Please sign in again.');
  }

  let response: Response;
  try {
    response = await fetch(`${SUPABASE_URL}/functions/v1/embed-chunks`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${session.access_token}`,
      },
      body: JSON.stringify({ documentId, chunks }),
    });
  } catch {
    throw new ProcessError('Could not reach the search service. Check your connection and try again.');
  }

  if (!response.ok) {
    const errData = await response.json().catch(() => ({} as { error?: string }));
    if (response.status === 401) {
      throw new ProcessError('Your session has expired. Please sign in again.');
    }
    if (response.status === 404) throw new ProcessError('Document not found.');
    if (response.status === 413) throw new ProcessError('This document is too long to index.');
    throw new ProcessError(errData.error ?? `Could not create the search index (${response.status}). Please try again.`);
  }
}

export async function downloadDocumentFile(storagePath: string): Promise<Blob> {
  const { data, error } = await supabase.storage.from('documents').download(storagePath);
  if (error || !data) {
    throw new ProcessError('Could not download the stored file. Upload the file again.');
  }
  return data;
}

/**
 * Full upload flow for one file. Throws ProcessError with a message that is
 * safe to show to the user.
 */
export async function processDocument(input: ProcessInput): Promise<{ docId: string }> {
  const { file, fileName, userId, existingDoc, callbacks } = input;

  const ext = extensionOf(fileName);
  if (!isAcceptedExtension(ext)) {
    throw new ProcessError('Unsupported file type. Upload a PDF, DOCX, TXT, or MD file.');
  }
  if (file.size === 0) throw new ProcessError('This file is empty.');
  if (file.size > MAX_FILE_BYTES) throw new ProcessError('This file is too large. The limit is 20 MB.');

  callbacks?.onStage?.('extracting');
  let extracted: Awaited<ReturnType<typeof extractPages>>;
  try {
    extracted = await extractPages(file, ext);
  } catch (err) {
    if (err instanceof DocumentExtractionError) throw new ProcessError(err.message);
    throw new ProcessError('Could not read this document. It may be damaged or password protected.');
  }

  const chunks = limitChunksForIndex(chunkPages(extracted.pages));
  if (chunks.length === 0) throw new ProcessError('This document has no readable text.');

  let storagePath: string;
  if (existingDoc) {
    storagePath = existingDoc.storage_path;
  } else {
    storagePath = `${userId}/${crypto.randomUUID()}-${safeStorageName(fileName)}`;
    callbacks?.onStage?.('uploading', 0);
    await uploadWithProgress(storagePath, file, mimeTypeOf(ext), (percent) => {
      callbacks?.onStage?.('uploading', percent);
    });
  }

  let docId: string;
  if (existingDoc) {
    docId = existingDoc.id;
    const { data: updated, error } = await supabase
      .from('documents')
      .update({ name: fileName, file_type: ext, file_size: file.size, extracted_text: extracted.text, status: 'processing' })
      .eq('id', docId)
      .select('id');
    if (error || !updated || updated.length === 0) {
      throw new ProcessError('Could not update the document. Please try again.');
    }
  } else {
    const { data: inserted, error } = await supabase
      .from('documents')
      .insert({
        name: fileName,
        storage_path: storagePath,
        file_type: ext,
        file_size: file.size,
        extracted_text: extracted.text,
        status: 'processing',
        user_id: userId,
      })
      .select('id')
      .single();
    if (error || !inserted) {
      try {
        await supabase.storage.from('documents').remove([storagePath]);
      } catch {
        // ignore cleanup errors
      }
      throw new ProcessError('Could not save the document. Please try again.');
    }
    docId = inserted.id as string;
    callbacks?.onDocSaved?.({ id: docId, storage_path: storagePath });
  }

  callbacks?.onStage?.('processing', 100);
  try {
    await requestEmbeddings(docId, chunks.map((c) => ({ index: c.index, content: c.content, pageNumber: c.pageNumber })));
  } catch (err) {
    await supabase.from('documents').update({ status: 'failed' }).eq('id', docId);
    if (err instanceof ProcessError) {
      err.docId = docId;
      err.storagePath = storagePath;
      throw err;
    }
    throw new ProcessError('Could not create the search index. Please try again.', { docId, storagePath });
  }

  const { error: finalError } = await supabase.from('documents').update({ status: 'processed' }).eq('id', docId);
  if (finalError) {
    throw new ProcessError('Could not finish processing the document. Please try again.', { docId, storagePath });
  }

  return { docId };
}
