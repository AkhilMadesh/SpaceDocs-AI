'use client';

import { useState, useEffect } from 'react';
import { useAuth } from '@/lib/auth-context';
import { supabase } from '@/lib/supabase';
import { History, MessageSquare, FileText, Loader2 } from 'lucide-react';

interface ChatEntry {
  id: string;
  question: string;
  answer: string;
  document_id: string | null;
  citations: any[] | null;
  created_at: string;
}

export default function HistoryPage() {
  const { user } = useAuth();
  const [history, setHistory] = useState<ChatEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchHistory = async () => {
      if (!user) return;
      const { data, error } = await supabase
        .from('chat_history')
        .select('id, question, answer, document_id, citations, created_at')
        .order('created_at', { ascending: false })
        .limit(50);

      if (!error && data) {
        setHistory(data);
      }
      setLoading(false);
    };
    fetchHistory();
  }, [user]);

  const formatTime = (date: string) => {
    const d = new Date(date);
    const now = new Date();
    const diff = (now.getTime() - d.getTime()) / 1000;
    if (diff < 60) return 'Just now';
    if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
    if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  };

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl font-bold mb-1 display-font">History</h1>
        <p className="text-sm text-muted-foreground">Your recent AI conversations</p>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-6 h-6 animate-spin text-primary" />
        </div>
      ) : history.length === 0 ? (
        <div className="glass-card rounded-xl p-8 text-center">
          <div className="w-14 h-14 rounded-2xl bg-secondary/50 flex items-center justify-center mx-auto mb-4">
            <History className="w-7 h-7 text-muted-foreground" />
          </div>
          <h3 className="text-sm font-semibold mb-1">No activity yet</h3>
          <p className="text-xs text-muted-foreground">Start chatting with your documents to see your history here</p>
        </div>
      ) : (
        <div className="space-y-3">
          {history.map((entry) => (
            <div key={entry.id} className="glass-card rounded-xl p-4">
              <div className="flex items-start gap-3 mb-3">
                <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                  <MessageSquare className="w-4 h-4 text-primary" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium">{entry.question}</div>
                  <div className="text-xs text-muted-foreground mt-1">{formatTime(entry.created_at)}</div>
                </div>
                {entry.citations && Array.isArray(entry.citations) && entry.citations.length > 0 && (
                  <span className="text-xs px-2 py-1 rounded-lg bg-primary/10 text-primary flex items-center gap-1">
                    <FileText className="w-3 h-3" />
                    {entry.citations.length} sources
                  </span>
                )}
              </div>
              <div className="text-sm text-muted-foreground pl-11 border-l-2 border-border/40 ml-4">
                {entry.answer.slice(0, 300)}
                {entry.answer.length > 300 ? '...' : ''}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
