'use client';

import { useEffect, useState, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import { FileText, Upload, Trash2, Loader as Loader2, Star, FolderOpen, ChevronDown } from 'lucide-react';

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

export default function DocumentsPage() {
  const [documents, setDocuments] = useState<Document[]>([]);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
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

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError('');

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { setError('Not authenticated'); setUploading(false); return; }

      const fileExt = file.name.split('.').pop()?.toLowerCase() ?? '';
      const fileName = `${user.id}/${Date.now()}-${file.name}`;
      const { error: storageError } = await supabase.storage.from('documents').upload(fileName, file);
      if (storageError) { setError(storageError.message); setUploading(false); return; }

      let extractedText = '';
      if (file.type === 'text/plain' || fileExt === 'txt' || fileExt === 'md') {
        extractedText = await file.text();
      }

      const { error: dbError } = await supabase.from('documents').insert({
        name: file.name,
        storage_path: fileName,
        file_type: fileExt,
        file_size: file.size,
        extracted_text: extractedText || null,
        status: extractedText ? 'processed' : 'uploaded',
        user_id: user.id,
      });

      if (dbError) { setError(dbError.message); setUploading(false); return; }
      await fetchDocuments();
    } catch {
      setError('Upload failed. Please try again.');
    }
    setUploading(false);
  };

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
    <div className="p-8 max-w-6xl">
      <h1 className="text-2xl font-bold mb-1 display-font">Documents</h1>
      <p className="text-sm text-muted-foreground mb-8">Upload and manage your documents</p>

      {error && (
        <div className="px-4 py-3 rounded-xl bg-red-500/10 border border-red-500/20 text-sm text-red-400 mb-4">{error}</div>
      )}

      <div className="glass-card rounded-2xl p-6 mb-6">
        <label className="flex flex-col items-center justify-center gap-3 cursor-pointer border-2 border-dashed border-border rounded-xl py-12 hover:border-primary/50 transition-colors">
          {uploading ? (
            <><Loader2 className="w-8 h-8 text-primary animate-spin" /><span className="text-sm text-muted-foreground">Uploading...</span></>
          ) : (
            <><Upload className="w-8 h-8 text-muted-foreground" /><span className="text-sm text-muted-foreground">Click to upload a document (PDF, TXT, MD)</span></>
          )}
          <input type="file" className="hidden" onChange={handleUpload} accept=".pdf,.txt,.md,.doc,.docx" disabled={uploading} />
        </label>
      </div>

      {loading ? (
        <p className="text-sm text-muted-foreground">Loading...</p>
      ) : documents.length === 0 ? (
        <p className="text-sm text-muted-foreground">No documents yet. Upload one to get started.</p>
      ) : (
        <div className="space-y-2">
          {documents.map((doc) => (
            <div key={doc.id} className="glass-card rounded-xl px-4 py-4 flex items-center gap-4">
              <FileText className="w-5 h-5 text-muted-foreground flex-shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">{doc.name}</p>
                <p className="text-xs text-muted-foreground">{formatSize(doc.file_size)} · <span className={doc.status === 'processed' ? 'text-green-400' : 'text-yellow-400'}>{doc.status}</span></p>
              </div>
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
