'use client';

import { useEffect, useState, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import { FolderOpen, Plus, Trash2, FileText, X, Loader as Loader2 } from 'lucide-react';

interface Collection {
  id: string;
  name: string;
  description: string | null;
  created_at: string;
}

interface Document {
  id: string;
  name: string;
  file_type: string;
  collection_id: string | null;
}

export default function CollectionsPage() {
  const [collections, setCollections] = useState<Collection[]>([]);
  const [documents, setDocuments] = useState<Document[]>([]);
  const [selectedCollection, setSelectedCollection] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [loading, setLoading] = useState(true);

  const fetchData = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const [cols, docs] = await Promise.all([
      supabase.from('collections').select('id, name, description, created_at').eq('user_id', user.id).order('created_at', { ascending: false }),
      supabase.from('documents').select('id, name, file_type, collection_id').eq('user_id', user.id).order('created_at', { ascending: false }),
    ]);
    setCollections(cols.data ?? []);
    setDocuments(docs.data ?? []);
    setLoading(false);
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  const handleCreate = async () => {
    if (!newName.trim()) return;
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    await supabase.from('collections').insert({ name: newName.trim(), description: newDesc.trim() || null, user_id: user.id });
    setNewName('');
    setNewDesc('');
    setShowCreate(false);
    await fetchData();
  };

  const handleDelete = async (id: string) => {
    await supabase.from('collections').delete().eq('id', id);
    if (selectedCollection === id) setSelectedCollection(null);
    await fetchData();
  };

  const handleAssign = async (docId: string, collectionId: string | null) => {
    await supabase.from('documents').update({ collection_id: collectionId }).eq('id', docId);
    await fetchData();
  };

  const filteredDocs = selectedCollection
    ? documents.filter((d) => d.collection_id === selectedCollection)
    : documents;

  return (
    <div className="mx-auto max-w-6xl p-8">
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="mb-1 text-xs font-medium uppercase tracking-widest text-primary">Library</p>
          <h1 className="page-title">Collections</h1>
          <p className="page-subtitle">Organize your documents into folders.</p>
        </div>
        <button onClick={() => setShowCreate(true)}
          className="flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 transition-colors">
          <Plus className="w-4 h-4" />New Collection
        </button>
      </div>

      {showCreate && (
        <div className="glass-card rounded-2xl p-6 mb-6 animate-fade-in">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold display-font">Create Collection</h2>
            <button onClick={() => setShowCreate(false)} className="text-muted-foreground hover:text-foreground"><X className="w-4 h-4" /></button>
          </div>
          <div className="space-y-3">
            <input type="text" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Collection name"
              className="w-full px-4 py-2.5 rounded-lg bg-secondary/50 border border-border text-sm focus:outline-none focus:border-primary" />
            <textarea value={newDesc} onChange={(e) => setNewDesc(e.target.value)} placeholder="Description (optional)" rows={2}
              className="w-full px-4 py-2.5 rounded-lg bg-secondary/50 border border-border text-sm focus:outline-none focus:border-primary resize-none" />
            <button onClick={handleCreate}
              className="flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 transition-colors">
              Create
            </button>
          </div>
        </div>
      )}

      {loading ? (
        <div className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="w-4 h-4 animate-spin" />Loading...</div>
      ) : collections.length === 0 ? (
        <p className="text-sm text-muted-foreground">No collections yet. Create one to organize your documents.</p>
      ) : (
        <>
          <div className="flex flex-wrap gap-2 mb-6">
            <button onClick={() => setSelectedCollection(null)}
              className={`px-4 py-2 rounded-lg text-sm transition-colors ${!selectedCollection ? 'bg-primary text-primary-foreground' : 'glass-card hover:bg-secondary/50'}`}>
              All ({documents.length})
            </button>
            {collections.map((c) => {
              const count = documents.filter((d) => d.collection_id === c.id).length;
              return (
                <button key={c.id} onClick={() => setSelectedCollection(c.id)}
                  className={`px-4 py-2 rounded-lg text-sm transition-colors flex items-center gap-2 ${selectedCollection === c.id ? 'bg-primary text-primary-foreground' : 'glass-card hover:bg-secondary/50'}`}>
                  <FolderOpen className="w-3.5 h-3.5" />
                  {c.name} ({count})
                </button>
              );
            })}
          </div>

          <div className="space-y-2">
            {filteredDocs.length === 0 ? (
              <p className="text-sm text-muted-foreground">No documents in this collection.</p>
            ) : (
              filteredDocs.map((doc) => (
                <div key={doc.id} className="glass-card rounded-xl px-4 py-3 flex items-center gap-3">
                  <FileText className="w-4 h-4 text-muted-foreground" />
                  <span className="text-sm flex-1 truncate">{doc.name}</span>
                  <select
                    value={doc.collection_id ?? ''}
                    onChange={(e) => handleAssign(doc.id, e.target.value || null)}
                    className="text-xs px-2 py-1 rounded bg-secondary/50 border border-border focus:outline-none focus:border-primary"
                  >
                    <option value="">No collection</option>
                    {collections.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
              ))
            )}
          </div>

          {selectedCollection && (
            <button onClick={() => handleDelete(selectedCollection)}
              className="mt-6 flex items-center gap-2 text-sm text-red-400 hover:text-red-300 transition-colors">
              <Trash2 className="w-4 h-4" />Delete this collection
            </button>
          )}
        </>
      )}
    </div>
  );
}
