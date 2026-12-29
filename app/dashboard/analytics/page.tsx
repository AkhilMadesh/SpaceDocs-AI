'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { FileText, MessageSquare, FileBarChart, Languages, TrendingUp, BarChart3 } from 'lucide-react';

interface AnalyticsData {
  documents: number;
  chats: number;
  summaries: number;
  translations: number;
  favorites: number;
  byFileType: Array<{ file_type: string; count: number }>;
  recentActivity: Array<{ id: string; question: string; created_at: string }>;
}

export default function AnalyticsPage() {
  const [data, setData] = useState<AnalyticsData>({
    documents: 0, chats: 0, summaries: 0, translations: 0, favorites: 0, byFileType: [], recentActivity: [],
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const [docs, chats, sums, trans, favs, fileTypes, activity] = await Promise.all([
        supabase.from('documents').select('*', { count: 'exact', head: true }).eq('user_id', user.id),
        supabase.from('chat_history').select('*', { count: 'exact', head: true }).eq('user_id', user.id),
        supabase.from('summaries').select('*', { count: 'exact', head: true }).eq('user_id', user.id),
        supabase.from('translations').select('*', { count: 'exact', head: true }).eq('user_id', user.id),
        supabase.from('documents').select('*', { count: 'exact', head: true }).eq('user_id', user.id).eq('favorite', true),
        supabase.from('documents').select('file_type').eq('user_id', user.id),
        supabase.from('chat_history').select('id, question, created_at').eq('user_id', user.id).order('created_at', { ascending: false }).limit(10),
      ]);

      const typeMap: Record<string, number> = {};
      (fileTypes.data ?? []).forEach((d: { file_type: string }) => {
        const t = d.file_type || 'unknown';
        typeMap[t] = (typeMap[t] ?? 0) + 1;
      });

      setData({
        documents: docs.count ?? 0,
        chats: chats.count ?? 0,
        summaries: sums.count ?? 0,
        translations: trans.count ?? 0,
        favorites: favs.count ?? 0,
        byFileType: Object.entries(typeMap).map(([file_type, count]) => ({ file_type, count })),
        recentActivity: activity.data ?? [],
      });
      setLoading(false);
    })();
  }, []);

  const cards = [
    { label: 'Documents', value: data.documents, icon: FileText, color: 'text-blue-400' },
    { label: 'Chat Messages', value: data.chats, icon: MessageSquare, color: 'text-cyan-400' },
    { label: 'Summaries', value: data.summaries, icon: FileBarChart, color: 'text-green-400' },
    { label: 'Translations', value: data.translations, icon: Languages, color: 'text-orange-400' },
  ];

  const maxType = Math.max(...data.byFileType.map((t) => t.count), 1);

  return (
    <div className="mx-auto max-w-6xl p-8">
      <div className="mb-8">
        <p className="mb-1 text-xs font-medium uppercase tracking-widest text-primary">Library</p>
        <h1 className="page-title">Analytics</h1>
        <p className="page-subtitle">See your document types and recent activity.</p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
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

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="glass-card rounded-2xl p-6">
          <div className="flex items-center gap-2 mb-4">
            <BarChart3 className="w-4 h-4 text-muted-foreground" />
            <h2 className="text-lg font-semibold display-font">Documents by Type</h2>
          </div>
          {data.byFileType.length === 0 ? (
            <p className="text-sm text-muted-foreground">No documents yet.</p>
          ) : (
            <div className="space-y-3">
              {data.byFileType.map((t) => (
                <div key={t.file_type}>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-sm uppercase">{t.file_type}</span>
                    <span className="text-sm text-muted-foreground">{t.count}</span>
                  </div>
                  <div className="h-2 rounded-full bg-secondary/50 overflow-hidden">
                    <div className="h-full bg-primary rounded-full transition-all" style={{ width: `${(t.count / maxType) * 100}%` }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="glass-card rounded-2xl p-6">
          <div className="flex items-center gap-2 mb-4">
            <MessageSquare className="w-4 h-4 text-muted-foreground" />
            <h2 className="text-lg font-semibold display-font">Recent Chat Activity</h2>
          </div>
          {data.recentActivity.length === 0 ? (
            <p className="text-sm text-muted-foreground">No chat activity yet.</p>
          ) : (
            <div className="space-y-2">
              {data.recentActivity.map((a) => (
                <div key={a.id} className="flex items-start gap-3 px-3 py-2 rounded-lg hover:bg-secondary/50 transition-colors">
                  <MessageSquare className="w-3 h-3 text-muted-foreground mt-1 flex-shrink-0" />
                  <span className="text-sm truncate flex-1">{a.question}</span>
                  <span className="text-xs text-muted-foreground flex-shrink-0">{new Date(a.created_at).toLocaleDateString()}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
