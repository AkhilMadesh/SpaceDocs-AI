'use client';

import { useEffect, useState, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import { History, MessageSquare, FileBarChart, Languages } from 'lucide-react';

interface HistoryItem {
  id: string;
  question: string;
  answer: string;
  created_at: string;
  document_id: string | null;
  documents?: { name: string }[];
}

interface SummaryItem {
  id: string;
  created_at: string;
  documents?: { name: string }[];
}

interface TranslationItem {
  id: string;
  target_language: string;
  created_at: string;
  documents?: { name: string }[];
}

export default function HistoryPage() {
  const [chats, setChats] = useState<HistoryItem[]>([]);
  const [summaries, setSummaries] = useState<SummaryItem[]>([]);
  const [translations, setTranslations] = useState<TranslationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'chats' | 'summaries' | 'translations'>('chats');

  const fetchHistory = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const [chatData, sumData, transData] = await Promise.all([
      supabase.from('chat_history').select('id, question, answer, created_at, document_id, documents(name)').eq('user_id', user.id).order('created_at', { ascending: false }).limit(20),
      supabase.from('summaries').select('id, created_at, documents(name)').eq('user_id', user.id).order('created_at', { ascending: false }).limit(20),
      supabase.from('translations').select('id, target_language, created_at, documents(name)').eq('user_id', user.id).order('created_at', { ascending: false }).limit(20),
    ]);

    setChats(chatData.data ?? []);
    setSummaries(sumData.data ?? []);
    setTranslations(transData.data ?? []);
    setLoading(false);
  }, []);

  useEffect(() => { fetchHistory(); }, [fetchHistory]);

  const tabs = [
    { id: 'chats' as const, label: 'Chats', count: chats.length, icon: MessageSquare },
    { id: 'summaries' as const, label: 'Summaries', count: summaries.length, icon: FileBarChart },
    { id: 'translations' as const, label: 'Translations', count: translations.length, icon: Languages },
  ];

  return (
    <div className="mx-auto max-w-4xl p-8">
      <div className="mb-8">
        <p className="mb-1 text-xs font-medium uppercase tracking-widest text-primary">Library</p>
        <h1 className="page-title">History</h1>
        <p className="page-subtitle">Your recent activity across all features.</p>
      </div>

      <div className="flex gap-2 mb-6">
        {tabs.map((t) => (
          <button key={t.id} onClick={() => setTab(t.id)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm transition-colors ${tab === t.id ? 'bg-primary text-primary-foreground' : 'glass-card hover:bg-secondary/50'}`}>
            <t.icon className="w-4 h-4" />
            {t.label} ({t.count})
          </button>
        ))}
      </div>

      {loading ? (
        <p className="text-sm text-muted-foreground">Loading...</p>
      ) : tab === 'chats' ? (
        chats.length === 0 ? (
          <div className="glass-card rounded-2xl p-12 text-center">
            <History className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
            <p className="text-sm text-muted-foreground">No chat history yet</p>
          </div>
        ) : (
          <div className="space-y-3">
            {chats.map((c) => (
              <div key={c.id} className="glass-card rounded-xl p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs text-muted-foreground">{c.documents?.[0]?.name ?? 'General chat'}</span>
                  <span className="text-xs text-muted-foreground">{new Date(c.created_at).toLocaleString()}</span>
                </div>
                <p className="text-sm font-medium mb-1">Q: {c.question}</p>
                <p className="text-sm text-muted-foreground line-clamp-2">{c.answer}</p>
              </div>
            ))}
          </div>
        )
      ) : tab === 'summaries' ? (
        summaries.length === 0 ? (
          <div className="glass-card rounded-2xl p-12 text-center">
            <FileBarChart className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
            <p className="text-sm text-muted-foreground">No summaries yet</p>
          </div>
        ) : (
          <div className="space-y-3">
            {summaries.map((s) => (
              <div key={s.id} className="glass-card rounded-xl p-4 flex items-center gap-3">
                <FileBarChart className="w-4 h-4 text-green-400" />
                <span className="text-sm flex-1">{s.documents?.[0]?.name ?? 'Unknown'}</span>
                <span className="text-xs text-muted-foreground">{new Date(s.created_at).toLocaleString()}</span>
              </div>
            ))}
          </div>
        )
      ) : (
        translations.length === 0 ? (
          <div className="glass-card rounded-2xl p-12 text-center">
            <Languages className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
            <p className="text-sm text-muted-foreground">No translations yet</p>
          </div>
        ) : (
          <div className="space-y-3">
            {translations.map((t) => (
              <div key={t.id} className="glass-card rounded-xl p-4 flex items-center gap-3">
                <Languages className="w-4 h-4 text-orange-400" />
                <span className="text-sm flex-1">{t.documents?.[0]?.name ?? 'Unknown'}</span>
                <span className="text-xs px-2 py-0.5 rounded bg-primary/10 text-primary">{t.target_language}</span>
                <span className="text-xs text-muted-foreground">{new Date(t.created_at).toLocaleString()}</span>
              </div>
            ))}
          </div>
        )
      )}
    </div>
  );
}
