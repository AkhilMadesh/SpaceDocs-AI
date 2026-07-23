'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { FileText, MessageSquare, Clock, TrendingUp, FileBarChart, Languages, Star } from 'lucide-react';

interface Stats {
  documents: number;
  chats: number;
  summaries: number;
  translations: number;
  favorites: number;
  recent: Array<{ id: string; name: string; created_at: string; status: string }>;
}

export default function DashboardOverview() {
  const [stats, setStats] = useState<Stats>({
    documents: 0, chats: 0, summaries: 0, translations: 0, favorites: 0, recent: [],
  });
  const [loading, setLoading] = useState(true);

  const fetchStats = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const [docs, chats, sums, trans, favs, recentDocs] = await Promise.all([
      supabase.from('documents').select('*', { count: 'exact', head: true }).eq('user_id', user.id),
      supabase.from('chat_history').select('*', { count: 'exact', head: true }).eq('user_id', user.id),
      supabase.from('summaries').select('*', { count: 'exact', head: true }).eq('user_id', user.id),
      supabase.from('translations').select('*', { count: 'exact', head: true }).eq('user_id', user.id),
      supabase.from('documents').select('*', { count: 'exact', head: true }).eq('user_id', user.id).eq('favorite', true),
      supabase.from('documents').select('id, name, created_at, status').eq('user_id', user.id).order('created_at', { ascending: false }).limit(5),
    ]);

    setStats({
      documents: docs.count ?? 0,
      chats: chats.count ?? 0,
      summaries: sums.count ?? 0,
      translations: trans.count ?? 0,
      favorites: favs.count ?? 0,
      recent: recentDocs.data ?? [],
    });
    setLoading(false);
  };

  useEffect(() => {
    fetchStats();

    const channel = supabase
      .channel('dashboard-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'documents' }, () => fetchStats())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'chat_history' }, () => fetchStats())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'summaries' }, () => fetchStats())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'translations' }, () => fetchStats())
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, []);

  const cards = [
    { label: 'Documents', value: stats.documents, icon: FileText, color: 'text-blue-400' },
    { label: 'Chat Messages', value: stats.chats, icon: MessageSquare, color: 'text-cyan-400' },
    { label: 'Summaries', value: stats.summaries, icon: FileBarChart, color: 'text-green-400' },
    { label: 'Translations', value: stats.translations, icon: Languages, color: 'text-orange-400' },
    { label: 'Favorites', value: stats.favorites, icon: Star, color: 'text-yellow-400' },
  ];

  return (
    <div className="p-8 max-w-6xl">
      <h1 className="text-2xl font-bold mb-1 display-font">Overview</h1>
      <p className="text-sm text-muted-foreground mb-8">Your document analysis at a glance — updates live</p>

      <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-8">
        {cards.map((c) => (
          <div key={c.label} className="glass-card rounded-2xl p-5">
            <div className="flex items-center justify-between mb-3">
              <c.icon className={`w-6 h-6 ${c.color}`} />
              <TrendingUp className="w-3 h-3 text-muted-foreground" />
            </div>
            <p className="text-2xl font-bold display-font">{loading ? '—' : c.value}</p>
            <p className="text-xs text-muted-foreground mt-1">{c.label}</p>
          </div>
        ))}
      </div>

      <div className="glass-card rounded-2xl p-6">
        <div className="flex items-center gap-2 mb-4">
          <Clock className="w-4 h-4 text-muted-foreground" />
          <h2 className="text-lg font-semibold display-font">Recent Documents</h2>
        </div>
        {loading ? (
          <p className="text-sm text-muted-foreground">Loading...</p>
        ) : stats.recent.length === 0 ? (
          <p className="text-sm text-muted-foreground">No documents yet. <Link href="/dashboard/documents" className="text-primary hover:underline">Upload one</Link> to get started.</p>
        ) : (
          <div className="space-y-2">
            {stats.recent.map((doc) => (
              <Link key={doc.id} href={`/dashboard/chat?doc=${doc.id}`}
                className="flex items-center gap-3 px-4 py-3 rounded-lg hover:bg-secondary/50 transition-colors">
                <FileText className="w-4 h-4 text-muted-foreground" />
                <span className="text-sm flex-1 truncate">{doc.name}</span>
                <span className={`text-xs ${doc.status === 'processed' ? 'text-green-400' : 'text-yellow-400'}`}>{doc.status}</span>
                <span className="text-xs text-muted-foreground">{new Date(doc.created_at).toLocaleDateString()}</span>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
