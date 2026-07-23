'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { FileText, MessageSquare, Clock, TrendingUp } from 'lucide-react';

export default function DashboardOverview() {
  const [stats, setStats] = useState({ documents: 0, chats: 0, recent: [] as Array<{ id: string; name: string; created_at: string }> });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { count: docCount } = await supabase.from('documents').select('*', { count: 'exact', head: true }).eq('user_id', user.id);
      const { count: chatCount } = await supabase.from('chat_history').select('*', { count: 'exact', head: true }).eq('user_id', user.id);
      const { data: recentDocs } = await supabase.from('documents').select('id, name, created_at').eq('user_id', user.id).order('created_at', { ascending: false }).limit(5);

      setStats({
        documents: docCount ?? 0,
        chats: chatCount ?? 0,
        recent: recentDocs ?? [],
      });
      setLoading(false);
    })();
  }, []);

  const cards = [
    { label: 'Documents', value: stats.documents, icon: FileText, color: 'text-blue-400' },
    { label: 'Chat Messages', value: stats.chats, icon: MessageSquare, color: 'text-cyan-400' },
  ];

  return (
    <div className="p-8 max-w-6xl">
      <h1 className="text-2xl font-bold mb-1 display-font">Overview</h1>
      <p className="text-sm text-muted-foreground mb-8">Your document analysis at a glance</p>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        {cards.map((c) => (
          <div key={c.label} className="glass-card rounded-2xl p-6">
            <div className="flex items-center justify-between mb-4">
              <c.icon className={`w-8 h-8 ${c.color}`} />
              <TrendingUp className="w-4 h-4 text-muted-foreground" />
            </div>
            <p className="text-3xl font-bold display-font">{loading ? '—' : c.value}</p>
            <p className="text-sm text-muted-foreground mt-1">{c.label}</p>
          </div>
        ))}
        <div className="glass-card rounded-2xl p-6">
          <Clock className="w-8 h-8 text-primary mb-4" />
          <p className="text-sm text-muted-foreground">Quick Actions</p>
          <div className="mt-2 space-y-1">
            <Link href="/dashboard/documents" className="block text-sm text-primary hover:underline">Upload a document</Link>
            <Link href="/dashboard/chat" className="block text-sm text-primary hover:underline">Start chatting</Link>
          </div>
        </div>
      </div>

      <div className="glass-card rounded-2xl p-6">
        <h2 className="text-lg font-semibold mb-4 display-font">Recent Documents</h2>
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
                <span className="text-sm flex-1">{doc.name}</span>
                <span className="text-xs text-muted-foreground">{new Date(doc.created_at).toLocaleDateString()}</span>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
