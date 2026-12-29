'use client';

import { useEffect, useState, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import { ProcessError, downloadDocumentFile, processDocument } from '@/lib/ingest';
import { MAX_FILE_BYTES, extensionOf, isAcceptedExtension } from '@/lib/extract-text';
import {
  FileText, Upload, Trash2, Loader as Loader2, Star, RefreshCw,
  CircleAlert as AlertCircle, CheckCircle2, X,
} from 'lucide-react';

interface Document {
  id: string;
  name: string;
  storage_path: string | null;
  status: string;
  file_type: string;
  file_size: number;
  created_at: string;
  favorite: boolean;
  collection_id: string | null;
}

interface Collection {
  id: string;
  name: string;
}

interface UploadItem {
  key: string;
  fileName: string;
  status: 'uploading' | 'processing' | 'ready' | 'failed';
  progress: number;
  stageText: string;
  error: string;
  notice: string;
  /** Kept in memory so a failed upload can be retried without picking the file again. */
  file: File | null;
  docId: string | null;
  storagePath: string | null;
}

interface ExistingDoc {
  id: string;
  storage_path: string;
  name: string;
}

const STATUS_LABELS: Record<string, string> = {
  processed: 'Ready',
  processing: 'Processing',
  failed: 'Failed',
  uploaded: 'Not indexed',
};

function statusClass(status: string): string {
  if (status === 'processed') return 'text-green-400';
  if (status === 'failed') return 'text-red-400';
  return 'text-yellow-400';
}

export default function DocumentsPage() {
  const [documents, setDocuments] = useState<Document[]>([]);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploads, setUploads] = useState<UploadItem[]>([]);
  const [error, setError] = useState('');

  const fetchDocuments = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const [docs, cols] = await Promise.all([
      supabase.from('documents').select('id, name, storage_path, status, file_type, file_size, created_at, favorite, collection_id').eq('user_id', user.id).order('created_at', { ascending: false }),
      supabase.from('collections').select('id, name').eq('user_id', user.id).order('name', { ascending: true }),
    ]);
    setDocuments(docs.data ?? []);
    setCollections(cols.data ?? []);
    setLoading(false);
  }, []);

  useEffect(() => { fetchDocuments(); }, [fetchDocuments]);

  const updateUpload = (key: string, patch: Partial<UploadItem>) => {
    setUploads((prev) => prev.map((u) => (u.key === key ? { ...u, ...patch } : u)));
  };

  const runUpload = async (key: string, file: File | null, existingDoc: ExistingDoc | null) => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      updateUpload(key, { status: 'failed', error: 'Please sign in to continue.' });
      return;
    }
    const fileName = file ? file.name : existingDoc?.name;
    if (!fileName) {
      updateUpload(key, { status: 'failed', error: 'The file is no longer available. Select it again.' });
      return;
    }

    updateUpload(key, { status: 'uploading', progress: 0, error: '', notice: '', stageText: existingDoc ? 'Downloading file…' : 'Reading document…' });

    try {
      // Only the text is read here. If the file is no longer in memory (retry of a
      // stored document), download it from Storage first.
      const blob: Blob = file
        ? file
        : existingDoc
          ? await downloadDocumentFile(existingDoc.storage_path)
          : (() => { throw new ProcessError('The file is no longer available. Select it again.'); })();

      const result = await processDocument({
        file: blob,
        fileName,
        userId: user.id,
        existingDoc: existingDoc ? { id: existingDoc.id, storage_path: existingDoc.storage_path } : undefined,
        callbacks: {
          onStage: (stage, percent, detail) => {
            if (stage === 'extracting') {
              updateUpload(key, { status: 'uploading', progress: 0, stageText: 'Reading document…' });
            } else if (stage === 'uploading') {
              const pct = percent ?? 0;
              updateUpload(key, { status: 'uploading', progress: pct, stageText: `Uploading… ${pct}%` });
            } else if (stage === 'vision') {
              updateUpload(key, { status: 'processing', progress: percent ?? 0, stageText: detail ?? 'Reading images…' });
            } else {
              updateUpload(key, { status: 'processing', progress: 100, stageText: 'Creating search index…' });
            }
          },
          onDocSaved: (doc) => updateUpload(key, { docId: doc.id, storagePath: doc.storage_path }),
        },
      });

      if (result.notice) {
        // Keep the row open so the user can read what was left out.
        updateUpload(key, { status: 'ready', progress: 100, notice: result.notice });
      } else {
        // Done. Remove the progress row; the document list shows the file as Ready.
        setUploads((prev) => prev.filter((u) => u.key !== key));
      }
      await fetchDocuments();
      return;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Upload failed. Please try again.';
      const info = err instanceof ProcessError ? err : null;
      updateUpload(key, {
        status: 'failed',
        error: message,
        ...(info?.docId ? { docId: info.docId } : {}),
        ...(info?.storagePath ? { storagePath: info.storagePath } : {}),
      });
      await fetchDocuments();
    }
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;
    const files = Array.from(fileList);
    e.target.value = '';
    setError('');

    for (const file of files) {
      const key = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
      const ext = extensionOf(file.name);

      let initialError = '';
      if (!isAcceptedExtension(ext)) initialError = 'Unsupported file type. Upload a PDF, DOCX, TXT, or MD file.';
      else if (file.size === 0) initialError = 'This file is empty.';
      else if (file.size > MAX_FILE_BYTES) initialError = 'This file is too large. The limit is 20 MB.';

      setUploads((prev) => [
        ...prev,
        {
          key,
          fileName: file.name,
          status: initialError ? 'failed' : 'uploading',
          progress: 0,
          stageText: initialError ? '' : 'Reading document…',
          error: initialError,
          notice: '',
          file,
          docId: null,
          storagePath: null,
        },
      ]);

      if (initialError) continue;
      await runUpload(key, file, null);
    }
  };

  const retryUpload = async (item: UploadItem) => {
    const existing = item.docId && item.storagePath
      ? { id: item.docId, storage_path: item.storagePath, name: item.fileName }
      : null;
    setError('');
    await runUpload(item.key, item.file, existing);
  };

  const reprocessDocument = async (doc: Document) => {
    if (!doc.storage_path) {
      setError('This document has no stored file. Upload it again.');
      return;
    }
    setError('');
    const key = `doc-${doc.id}-${Date.now()}`;
    setUploads((prev) => [
      ...prev,
      {
        key,
        fileName: doc.name,
        status: 'uploading',
        progress: 0,
        stageText: 'Downloading file…',
        error: '',
        notice: '',
        file: null,
        docId: doc.id,
        storagePath: doc.storage_path,
      },
    ]);
    await runUpload(key, null, { id: doc.id, storage_path: doc.storage_path, name: doc.name });
  };

  const activeDocIds = new Set(
    uploads
      .filter((u) => (u.status === 'uploading' || u.status === 'processing') && u.docId)
      .map((u) => u.docId),
  );

  const handleDelete = async (doc: Document) => {
    setError('');
    try {
      // Delete the stored file first. RLS lets a user delete only their own folder.
      if (doc.storage_path) {
        const { error: storageError } = await supabase.storage.from('documents').remove([doc.storage_path]);
        if (storageError) {
          setError('Could not delete the file. Please try again.');
          return;
        }
      }
      const { error: deleteError } = await supabase.from('documents').delete().eq('id', doc.id);
      if (deleteError) {
        setError('Could not delete the document. Please try again.');
        return;
      }
      setUploads((prev) => prev.filter((u) => u.docId !== doc.id));
      await fetchDocuments();
    } catch {
      setError('Could not delete the document. Please try again.');
    }
  };

  const toggleFavorite = async (doc: Document) => {
    await supabase.from('documents').update({ favorite: !doc.favorite }).eq('id', doc.id);
    await fetchDocuments();
  };

  const handleAssignCollection = async (docId: string, collectionId: string) => {
    await supabase.from('documents').update({ collection_id: collectionId || null }).eq('id', docId);
    await fetchDocuments();
  };

  const formatSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / 1048576).toFixed(1)} MB`;
  };

  return (
    <div className="mx-auto max-w-6xl p-8">
      <div className="mb-8">
        <p className="mb-1 text-xs font-medium uppercase tracking-widest text-primary">Workspace</p>
        <h1 className="page-title">Documents</h1>
        <p className="page-subtitle">Upload and manage your documents.</p>
      </div>

      {error && (
        <div className="px-4 py-3 rounded-xl bg-red-500/10 border border-red-500/20 text-sm text-red-400 mb-4">{error}</div>
      )}

      <div className="glass-card mb-6 p-6">
        <label className="flex cursor-pointer flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed border-border px-4 py-12 text-center transition-colors hover:border-primary/50 hover:bg-primary/[0.03]">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <Upload className="h-6 w-6" />
          </div>
          <span className="text-sm font-medium text-foreground">Click to upload documents</span>
          <span className="text-xs text-muted-foreground">PDF, DOCX, TXT, or MD</span>
          <span className="text-xs text-muted-foreground/80">Up to 20 MB per file. You can select more than one file. Pictures, charts, and scanned pages in PDF and DOCX files are read with the image reader (up to 8 pages or images per file).</span>
          <input type="file" className="hidden" onChange={handleUpload} accept=".pdf,.docx,.txt,.md" multiple />
        </label>
      </div>

      {uploads.length > 0 && (
        <div className="space-y-2 mb-6">
          {uploads.map((u) => (
            <div key={u.key} className="glass-card rounded-xl px-4 py-3">
              <div className="flex items-center gap-3">
                {u.status === 'failed' ? (
                  <AlertCircle className="w-4 h-4 text-red-400 flex-shrink-0" />
                ) : u.status === 'ready' ? (
                  <CheckCircle2 className="w-4 h-4 text-green-400 flex-shrink-0" />
                ) : (
                  <Loader2 className="w-4 h-4 text-primary animate-spin flex-shrink-0" />
                )}
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">{u.fileName}</p>
                  <p className={`text-xs ${u.status === 'failed' ? 'text-red-400' : 'text-muted-foreground'}`}>
                    {u.status === 'failed' ? u.error : u.status === 'ready' ? `Ready. ${u.notice}` : u.stageText}
                  </p>
                </div>
                {u.status === 'failed' && (
                  <>
                    <button
                      onClick={() => retryUpload(u)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary/10 text-primary text-xs hover:bg-primary/20 transition-colors"
                    >
                      <RefreshCw className="w-3 h-3" />Retry
                    </button>
                    <button
                      onClick={() => setUploads((prev) => prev.filter((x) => x.key !== u.key))}
                      aria-label="Dismiss"
                      className="text-muted-foreground hover:text-foreground transition-colors"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </>
                )}
                {u.status === 'ready' && (
                  <button
                    onClick={() => setUploads((prev) => prev.filter((x) => x.key !== u.key))}
                    aria-label="Dismiss"
                    className="text-muted-foreground hover:text-foreground transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
              {(u.status === 'uploading' || u.status === 'processing') && (
                <div className="mt-2 h-1.5 rounded-full bg-secondary overflow-hidden">
                  <div className="h-full bg-primary transition-all" style={{ width: `${u.progress}%` }} />
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {loading ? (
        <p className="text-sm text-muted-foreground">Loading...</p>
      ) : documents.length === 0 ? (
        <p className="text-sm text-muted-foreground">No documents yet. Upload one to get started.</p>
      ) : (
        <div className="space-y-2">
          {documents.map((doc) => (
            <div key={doc.id} className="glass-card glass-card-hover flex items-center gap-4 rounded-xl px-4 py-4">
              <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <FileText className="h-4 w-4" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">{doc.name}</p>
                <p className="text-xs text-muted-foreground">
                  {formatSize(doc.file_size)} · <span className={statusClass(doc.status)}>{STATUS_LABELS[doc.status] ?? doc.status}</span>
                </p>
              </div>
              {doc.status !== 'processed' && doc.storage_path && !activeDocIds.has(doc.id) && (
                <button
                  onClick={() => reprocessDocument(doc)}
                  title="Process this document again"
                  aria-label="Process this document again"
                  className="text-muted-foreground hover:text-primary transition-colors"
                >
                  <RefreshCw className="w-4 h-4" />
                </button>
              )}
              {collections.length > 0 && (
                <select
                  value={doc.collection_id ?? ''}
                  onChange={(e) => handleAssignCollection(doc.id, e.target.value)}
                  className="text-xs px-2 py-1.5 rounded bg-secondary/50 border border-border focus:outline-none focus:border-primary"
                >
                  <option value="">No collection</option>
                  {collections.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              )}
              <button onClick={() => toggleFavorite(doc)} className={`transition-colors ${doc.favorite ? 'text-yellow-400' : 'text-muted-foreground hover:text-yellow-400'}`}>
                <Star className={`w-4 h-4 ${doc.favorite ? 'fill-current' : ''}`} />
              </button>
              <span className="text-xs text-muted-foreground">{new Date(doc.created_at).toLocaleDateString()}</span>
              <button onClick={() => handleDelete(doc)} className="text-muted-foreground hover:text-red-400 transition-colors">
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
