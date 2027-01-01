'use client';

import { useEffect, useMemo, useState, useCallback, useRef } from 'react';
import { supabase } from '@/lib/supabase';
import { ProcessError, downloadDocumentFile, processDocument } from '@/lib/ingest';
import { MAX_FILE_BYTES, extensionOf, isAcceptedExtension } from '@/lib/extract-text';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/ui/empty-state';
import { useToast } from '@/components/ui/toast';
import { PageTitle } from '@/components/page-title';
import {
  FileText, Upload, Trash2, Loader as Loader2, Star, RefreshCw,
  CircleAlert as AlertCircle, CheckCircle2, X, Search,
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

type SortKey = 'newest' | 'oldest' | 'name' | 'size';

export default function DocumentsPage() {
  const { toast } = useToast();
  const [documents, setDocuments] = useState<Document[]>([]);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploads, setUploads] = useState<UploadItem[]>([]);
  const [error, setError] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const dragDepth = useRef(0);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [sortKey, setSortKey] = useState<SortKey>('newest');
  const [deleteTarget, setDeleteTarget] = useState<Document | null>(null);
  const [deleting, setDeleting] = useState(false);

  const fetchDocuments = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setLoading(false); return; }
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
        toast(`"${fileName}" is ready.`);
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

  const processFiles = async (fileList: File[]) => {
    if (fileList.length === 0) return;
    setError('');

    for (const file of fileList) {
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

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;
    const files = Array.from(fileList);
    e.target.value = '';
    await processFiles(files);
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    dragDepth.current = 0;
    setDragOver(false);
    const files = Array.from(e.dataTransfer.files ?? []);
    await processFiles(files);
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

  const confirmDelete = async () => {
    const doc = deleteTarget;
    if (!doc) return;
    setDeleting(true);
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
      setDeleteTarget(null);
      toast(`"${doc.name}" is deleted.`);
      await fetchDocuments();
    } catch {
      setError('Could not delete the document. Please try again.');
    } finally {
      setDeleting(false);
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

  const typeOptions = useMemo(
    () => Array.from(new Set(documents.map((d) => d.file_type).filter(Boolean))).sort(),
    [documents],
  );

  const visibleDocs = useMemo(() => {
    const term = search.trim().toLowerCase();
    const list = documents.filter((doc) => {
      if (term && !doc.name.toLowerCase().includes(term)) return false;
      if (statusFilter !== 'all') {
        if (statusFilter === 'ready' && doc.status !== 'processed') return false;
        if (statusFilter === 'failed' && doc.status !== 'failed') return false;
        if (statusFilter === 'pending' && (doc.status === 'processed' || doc.status === 'failed')) return false;
      }
      if (typeFilter !== 'all' && doc.file_type !== typeFilter) return false;
      return true;
    });

    const sorted = [...list];
    sorted.sort((a, b) => {
      if (sortKey === 'name') return a.name.localeCompare(b.name);
      if (sortKey === 'size') return b.file_size - a.file_size;
      const diff = new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
      return sortKey === 'oldest' ? diff : -diff;
    });
    return sorted;
  }, [documents, search, statusFilter, typeFilter, sortKey]);

  const hasFilters = Boolean(search.trim()) || statusFilter !== 'all' || typeFilter !== 'all';

  return (
    <div className="mx-auto max-w-6xl p-4 sm:p-8">
      <PageTitle title="Documents" />
      <div className="mb-8">
        <p className="mb-1 text-xs font-medium uppercase tracking-widest text-primary">Workspace</p>
        <h1 className="page-title">Documents</h1>
        <p className="page-subtitle">Upload and manage your documents.</p>
      </div>

      {error && (
        <div role="alert" className="mb-4 rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-400">{error}</div>
      )}

      <div className="glass-card mb-6 p-4 sm:p-6">
        <label
          onDragEnter={(e) => { e.preventDefault(); dragDepth.current += 1; setDragOver(true); }}
          onDragOver={(e) => { e.preventDefault(); }}
          onDragLeave={(e) => { e.preventDefault(); dragDepth.current = Math.max(0, dragDepth.current - 1); if (dragDepth.current === 0) setDragOver(false); }}
          onDrop={handleDrop}
          className={`flex cursor-pointer flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed px-4 py-10 text-center transition-colors sm:py-12 ${
            dragOver ? 'border-primary bg-primary/[0.06]' : 'border-border hover:border-primary/50 hover:bg-primary/[0.03]'
          }`}
        >
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <Upload className="h-6 w-6" />
          </div>
          <span className="text-sm font-medium text-foreground">
            {dragOver ? 'Drop files here' : 'Click to upload or drag files here'}
          </span>
          <span className="text-xs text-muted-foreground">PDF, DOCX, TXT, or MD</span>
          <span className="max-w-xl text-xs text-muted-foreground/80">
            Up to 20 MB per file. You can select more than one file. Pictures, charts, and scanned pages in PDF and DOCX files are read with the image reader (up to 8 pages or images per file).
          </span>
          <input
            type="file"
            className="sr-only"
            aria-label="Upload documents"
            onChange={handleUpload}
            accept=".pdf,.docx,.txt,.md"
            multiple
          />
        </label>
      </div>

      {uploads.length > 0 && (
        <div className="mb-6 space-y-2" aria-live="polite">
          {uploads.map((u) => (
            <div key={u.key} className="glass-card rounded-xl px-4 py-3">
              <div className="flex items-center gap-3">
                {u.status === 'failed' ? (
                  <AlertCircle className="h-4 w-4 flex-shrink-0 text-red-400" />
                ) : u.status === 'ready' ? (
                  <CheckCircle2 className="h-4 w-4 flex-shrink-0 text-green-400" />
                ) : (
                  <Loader2 className="h-4 w-4 flex-shrink-0 animate-spin text-primary" />
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{u.fileName}</p>
                  <p className={`text-xs ${u.status === 'failed' ? 'text-red-400' : 'text-muted-foreground'}`}>
                    {u.status === 'failed' ? u.error : u.status === 'ready' ? `Ready. ${u.notice}` : u.stageText}
                  </p>
                </div>
                {u.status === 'failed' && (
                  <>
                    <button
                      onClick={() => retryUpload(u)}
                      className="flex items-center gap-1.5 rounded-lg bg-primary/10 px-3 py-1.5 text-xs text-primary transition-colors hover:bg-primary/20"
                    >
                      <RefreshCw className="h-3 w-3" />Retry
                    </button>
                    <button
                      onClick={() => setUploads((prev) => prev.filter((x) => x.key !== u.key))}
                      aria-label={`Dismiss ${u.fileName}`}
                      className="text-muted-foreground transition-colors hover:text-foreground"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </>
                )}
                {u.status === 'ready' && (
                  <button
                    onClick={() => setUploads((prev) => prev.filter((x) => x.key !== u.key))}
                    aria-label={`Dismiss ${u.fileName}`}
                    className="text-muted-foreground transition-colors hover:text-foreground"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
              {(u.status === 'uploading' || u.status === 'processing') && (
                <div
                  role="progressbar"
                  aria-label={`Upload progress for ${u.fileName}`}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={u.progress}
                  className="mt-2 h-1.5 overflow-hidden rounded-full bg-secondary"
                >
                  <div className="h-full bg-primary transition-all" style={{ width: `${u.progress}%` }} />
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {documents.length > 0 && (
        <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative sm:col-span-2 lg:col-span-1">
            <label htmlFor="documents-search" className="sr-only">Search documents</label>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="documents-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search documents"
              className="!pl-9"
            />
          </div>
          <div>
            <label htmlFor="documents-status" className="sr-only">Filter by status</label>
            <select id="documents-status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="field">
              <option value="all">All statuses</option>
              <option value="ready">Ready</option>
              <option value="pending">Processing / not indexed</option>
              <option value="failed">Failed</option>
            </select>
          </div>
          <div>
            <label htmlFor="documents-type" className="sr-only">Filter by file type</label>
            <select id="documents-type" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="field">
              <option value="all">All types</option>
              {typeOptions.map((t) => (
                <option key={t} value={t}>{t.toUpperCase()}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="documents-sort" className="sr-only">Sort documents</label>
            <select id="documents-sort" value={sortKey} onChange={(e) => setSortKey(e.target.value as SortKey)} className="field">
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
              <option value="name">Name A to Z</option>
              <option value="size">Largest first</option>
            </select>
          </div>
        </div>
      )}

      {loading ? (
        <div className="space-y-2" aria-label="Loading documents">
          {[0, 1, 2].map((i) => <Skeleton key={i} className="h-[76px]" />)}
        </div>
      ) : documents.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No documents yet"
          description="Upload a PDF, Word, TXT, or Markdown file to start asking questions."
        />
      ) : visibleDocs.length === 0 ? (
        <EmptyState
          icon={Search}
          title="No documents match"
          description="Try a different search or clear the filters."
        >
          {hasFilters && (
            <Button variant="secondary" onClick={() => { setSearch(''); setStatusFilter('all'); setTypeFilter('all'); }}>
              Clear filters
            </Button>
          )}
        </EmptyState>
      ) : (
        <div className="space-y-2">
          {visibleDocs.map((doc) => (
            <div key={doc.id} className="glass-card glass-card-hover flex flex-wrap items-center gap-3 rounded-xl px-4 py-4 sm:gap-4">
              <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <FileText className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1 basis-40">
                <p className="truncate text-sm font-medium">{doc.name}</p>
                <p className="text-xs text-muted-foreground">
                  {formatSize(doc.file_size)} · <span className={statusClass(doc.status)}>{STATUS_LABELS[doc.status] ?? doc.status}</span>
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                {doc.status !== 'processed' && doc.storage_path && !activeDocIds.has(doc.id) && (
                  <button
                    onClick={() => reprocessDocument(doc)}
                    title="Process this document again"
                    aria-label={`Process ${doc.name} again`}
                    className="text-muted-foreground transition-colors hover:text-primary"
                  >
                    <RefreshCw className="h-4 w-4" />
                  </button>
                )}
                {collections.length > 0 && (
                  <>
                    <label htmlFor={`collection-${doc.id}`} className="sr-only">Collection for {doc.name}</label>
                    <select
                      id={`collection-${doc.id}`}
                      value={doc.collection_id ?? ''}
                      onChange={(e) => handleAssignCollection(doc.id, e.target.value)}
                      className="rounded border border-border bg-secondary/50 px-2 py-1.5 text-xs focus:border-primary focus:outline-none"
                    >
                      <option value="">No collection</option>
                      {collections.map((c) => (
                        <option key={c.id} value={c.id}>{c.name}</option>
                      ))}
                    </select>
                  </>
                )}
                <button
                  onClick={() => toggleFavorite(doc)}
                  aria-label={doc.favorite ? `Remove ${doc.name} from favorites` : `Add ${doc.name} to favorites`}
                  aria-pressed={doc.favorite}
                  className={`transition-colors ${doc.favorite ? 'text-yellow-400' : 'text-muted-foreground hover:text-yellow-400'}`}
                >
                  <Star className={`h-4 w-4 ${doc.favorite ? 'fill-current' : ''}`} />
                </button>
                <span className="text-xs text-muted-foreground">{new Date(doc.created_at).toLocaleDateString()}</span>
                <button
                  onClick={() => setDeleteTarget(doc)}
                  aria-label={`Delete ${doc.name}`}
                  className="text-muted-foreground transition-colors hover:text-red-400"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => { if (!deleting) setDeleteTarget(null); }}
        title="Delete document?"
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeleteTarget(null)} disabled={deleting}>Cancel</Button>
            <Button variant="danger" onClick={confirmDelete} disabled={deleting}>
              {deleting && <Loader2 className="h-4 w-4 animate-spin" />}
              {deleting ? 'Deleting…' : 'Delete document'}
            </Button>
          </>
        }
      >
        <p>
          This deletes <span className="font-medium text-foreground">{deleteTarget?.name}</span>, its stored file,
          and its search index. This cannot be undone.
        </p>
      </Modal>
    </div>
  );
}
