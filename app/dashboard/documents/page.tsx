'use client';

import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@/lib/auth-context';
import { supabase } from '@/lib/supabase';
import {
  FileText, Upload, Search, Loader2,
  File, FileImage, Trash2, Download,
} from 'lucide-react';
import { extractTextFromFile, splitTextIntoChunks, generateEmbedding } from '@/lib/extract-text';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from '@/lib/supabase';

interface Doc {
  id: string;
  name: string;
  file_type: string;
  file_size: number;
  storage_path: string;
  status: string;
  created_at: string;
}

const ACCEPTED = '.pdf,.docx,.txt,.pptx,.md';
const MAX_SIZE = 100 * 1024 * 1024;

function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDate(date: string) {
  const d = new Date(date);
  const now = new Date();
  const diff = (now.getTime() - d.getTime()) / 1000;
  if (diff < 60) return 'Just now';
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export default function DocumentsPage() {
  const { user } = useAuth();
  const [dragActive, setDragActive] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [docs, setDocs] = useState<Doc[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');

  const fetchDocs = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    const { data, error } = await supabase
      .from('documents')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) {
      setError(error.message);
    } else {
      setDocs(data || []);
    }
    setLoading(false);
  }, [user]);

  useEffect(() => {
    fetchDocs();
  }, [fetchDocs]);

  const handleFiles = async (files: FileList | File[]) => {
    if (!user) return;
    const fileArray = Array.from(files);
    setError('');

    for (const file of fileArray) {
      if (file.size > MAX_SIZE) {
        setError(`${file.name} exceeds 100MB limit`);
        continue;
      }

      const ext = file.name.split('.').pop()?.toLowerCase() || 'txt';
      const filePath = `${user.id}/${Date.now()}-${file.name}`;

      setUploading(true);
      setError('');

      const { error: uploadError } = await supabase.storage
        .from('documents')
        .upload(filePath, file);

      if (uploadError) {
        setError(uploadError.message);
        setUploading(false);
        continue;
      }

      let extractedText: string | null = null;
      try {
        extractedText = await extractTextFromFile(file);
      } catch {
        // extraction failed; store without text
      }

      const { data: insertData, error: dbError } = await supabase.from('documents').insert({
        name: file.name,
        storage_path: filePath,
        file_type: ext,
        file_size: file.size,
        status: 'uploaded',
        extracted_text: extractedText,
      }).select('id');

      if (dbError) {
        setError(dbError.message);
        continue;
      }

      // RAG indexing: chunk + embed client-side, insert directly into document_chunks
      if (extractedText && insertData && insertData[0]) {
        try {
          const docId = insertData[0].id;
          const chunks = splitTextIntoChunks(extractedText);
          const charsPerPage = 3000;
          const rows = [];

          for (let i = 0; i < chunks.length; i++) {
            const embedding = await generateEmbedding(chunks[i]);
            rows.push({
              document_id: docId,
              chunk_index: i,
              content: chunks[i],
              embedding,
              page_number: Math.floor((i * 800) / charsPerPage) + 1,
            });
          }

          // Delete existing chunks then insert in batches
          await supabase.from('document_chunks').delete().eq('document_id', docId);
          const batchSize = 20;
          for (let i = 0; i < rows.length; i += batchSize) {
            await supabase.from('document_chunks').insert(rows.slice(i, i + batchSize));
          }
        } catch {
          // indexing is best-effort
        }
      }
    }

    setUploading(false);
    fetchDocs();
  };

  const handleDelete = async (doc: Doc) => {
    await supabase.storage.from('documents').remove([doc.storage_path]);
    await supabase.from('documents').delete().eq('id', doc.id);
    fetchDocs();
  };

  const handleDownload = async (doc: Doc) => {
    const { data } = await supabase.storage
      .from('documents')
      .createSignedUrl(doc.storage_path, 60);
    if (data) window.open(data.signedUrl, '_blank');
  };

  const filtered = docs.filter((d) =>
    d.name.toLowerCase().includes(search.toLowerCase())
  );

  const fileIcon = (type: string) => {
    if (['png', 'jpg', 'jpeg', 'gif', 'webp'].includes(type)) return <FileImage className="w-4 h-4 text-orange-400" />;
    if (type === 'pdf') return <FileText className="w-4 h-4 text-red-400" />;
    return <File className="w-4 h-4 text-blue-400" />;
  };

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl font-bold mb-1 display-font">My Documents</h1>
        <p className="text-sm text-muted-foreground">Upload and manage your documents</p>
      </div>

      {error && (
        <div className="mb-4 px-4 py-3 rounded-xl bg-red-500/10 border border-red-500/20 text-sm text-red-400">
          {error}
        </div>
      )}

      <div
        className={`glass-card rounded-2xl p-8 mb-6 border-2 border-dashed transition-colors ${dragActive ? 'border-primary bg-primary/5' : 'border-border'}`}
        onDragOver={(e) => { e.preventDefault(); setDragActive(true); }}
        onDragLeave={() => setDragActive(false)}
        onDrop={(e) => { e.preventDefault(); setDragActive(false); handleFiles(e.dataTransfer.files); }}
      >
        <div className="text-center">
          <div className="w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto mb-4">
            {uploading ? <Loader2 className="w-7 h-7 text-primary animate-spin" /> : <Upload className="w-7 h-7 text-primary" />}
          </div>
          <h3 className="text-sm font-semibold mb-1">
            {uploading ? 'Uploading...' : 'Drag and drop files here'}
          </h3>
          <p className="text-xs text-muted-foreground mb-4">Supports PDF, DOCX, TXT, PPTX, MD up to 100MB</p>
          <label className="px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 transition-colors cursor-pointer inline-block">
            Browse Files
            <input
              type="file"
              accept={ACCEPTED}
              multiple
              className="hidden"
              onChange={(e) => e.target.files && handleFiles(e.target.files)}
            />
          </label>
        </div>
      </div>

      <div className="flex items-center gap-3 mb-4">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search documents..."
            className="w-full pl-10 pr-4 py-2 rounded-lg bg-secondary/50 border border-border text-sm placeholder:text-muted-foreground/50 focus:outline-none focus:border-primary transition-colors"
          />
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-6 h-6 animate-spin text-primary" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="glass-card rounded-xl p-8 text-center">
          <div className="w-14 h-14 rounded-2xl bg-secondary/50 flex items-center justify-center mx-auto mb-4">
            <FileText className="w-7 h-7 text-muted-foreground" />
          </div>
          <h3 className="text-sm font-semibold mb-1">No documents yet</h3>
          <p className="text-xs text-muted-foreground">Upload your first document to get started</p>
        </div>
      ) : (
        <div className="glass-card rounded-xl overflow-hidden">
          {filtered.map((doc) => (
            <div key={doc.id} className="flex items-center gap-3 p-4 border-b border-border/40 last:border-0 hover:bg-secondary/30 transition-colors">
              <div className="w-9 h-9 rounded-lg bg-secondary/50 flex items-center justify-center flex-shrink-0">
                {fileIcon(doc.file_type)}
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-sm font-medium truncate">{doc.name}</div>
                <div className="text-xs text-muted-foreground">
                  {formatDate(doc.created_at)} · {formatSize(doc.file_size)} · {doc.file_type.toUpperCase()}
                </div>
              </div>
              <div className="flex items-center gap-1">
                <button onClick={() => handleDownload(doc)} className="p-2 rounded-lg hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors">
                  <Download className="w-4 h-4" />
                </button>
                <button onClick={() => handleDelete(doc)} className="p-2 rounded-lg hover:bg-secondary text-muted-foreground hover:text-red-400 transition-colors">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
