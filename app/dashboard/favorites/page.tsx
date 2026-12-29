'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { Star, FileText, MessageSquare } from 'lucide-react';

interface Document {
  id: string;
  name: string;
  file_type: string;
  file_size: number;
  created_at: string;
  favorite: boolean;
}

export default function FavoritesPage() {
  const [docs, setDocs] = useState<Document[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchFavorites = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const { data } = await supabase.from('documents').select('id, name, file_type, file_size, created_at, favorite').eq('user_id', user.id).eq('favorite', true).order('created_at', { ascending: false });
    setDocs(data ?? []);
    setLoading(false);
  }, []);

  useEffect(() => { fetchFavorites(); }, [fetchFavorites]);

  const toggleFavorite = async (id: string) => {
    await supabase.from('documents').update({ favorite: false }).eq('id', id);
    await fetchFavorites();
  };

  const formatSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / 1048576).toFixed(1)} MB`;
  };

  return (
    <div className="mx-auto max-w-6xl p-8">
      <div className="mb-8">
        <p className="mb-1 text-xs font-medium uppercase tracking-widest text-primary">Library</p>
        <h1 className="page-title">Favorites</h1>
        <p className="page-subtitle">Your starred documents for quick access.</p>
      </div>

      {loading ? (
        <p className="text-sm text-muted-foreground">Loading...</p>
      ) : docs.length === 0 ? (
        <div className="glass-card rounded-2xl p-12 text-center">
          <Star className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
          <p className="text-sm text-muted-foreground mb-2">No favorite documents yet</p>
          <Link href="/dashboard/documents" className="text-sm text-primary hover:underline">Browse documents to favorite</Link>
        </div>
      ) : (
        <div className="space-y-2">
          {docs.map((doc) => (
            <div key={doc.id} className="glass-card rounded-xl px-4 py-4 flex items-center gap-4">
              <FileText className="w-5 h-5 text-muted-foreground flex-shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">{doc.name}</p>
                <p className="text-xs text-muted-foreground">{formatSize(doc.file_size)} · {doc.file_type}</p>
              </div>
              <Link href={`/dashboard/chat?doc=${doc.id}`}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs text-primary hover:bg-primary/10 transition-colors">
                <MessageSquare className="w-3.5 h-3.5" />Chat
              </Link>
              <button onClick={() => toggleFavorite(doc.id)} className="text-yellow-400 hover:text-yellow-300 transition-colors">
                <Star className="w-4 h-4 fill-current" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
