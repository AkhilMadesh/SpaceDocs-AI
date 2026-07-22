'use client';

import { useState, useEffect } from 'react';
import { useAuth } from '@/lib/auth-context';
import { supabase } from '@/lib/supabase';
import { BarChart3, FileText, MessageSquare, BookOpen, Languages, TrendingUp, Loader2 } from 'lucide-react';

export default function AnalyticsPage() {
  const { user } = useAuth();
  const [stats, setStats] = useState({
    docCount: 0,
    chatCount: 0,
    totalSize: 0,
    chunkCount: 0,
  });
  const [loading, setLoading] = useState(true);
  const [recentActivity, setRecentActivity] = useState<{ type: string; label: string; time: string }[]>([]);

  useEffect(() => {
    const fetchStats = async () => {
      if (!user) return;

      const { data: docs } = await supabase
        .from('documents')
        .select('id, name, file_size, created_at');

      const { count: chatCount } = await supabase
        .from('chat_history')
        .select('*', { count: 'exact', head: true });

      const { count: chunkCount } = await supabase
        .from('document_chunks')
        .select('*', { count: 'exact', head: true });

      const totalSize = (docs || []).reduce((sum, d) => sum + (d.file_size || 0), 0);

      setStats({
        docCount: docs?.length || 0,
        chatCount: chatCount || 0,
        totalSize,
        chunkCount: chunkCount || 0,
      });

      // Build recent activity from docs and chats
      const docActivity = (docs || []).slice(0, 5).map((d) => ({
        type: 'document',
        label: `Uploaded ${d.name}`,
        time: d.created_at,
      }));

      const { data: chats } = await supabase
        .from('chat_history')
        .select('question, created_at')
        .order('created_at', { ascending: false })
        .limit(5);

      const chatActivity = (chats || []).map((c) => ({
        type: 'chat',
        label: `Asked: ${c.question.slice(0, 60)}`,
        time: c.created_at,
      }));

      const allActivity = [...docActivity, ...chatActivity]
        .sort((a, b) => new Date(b.time).getTime() - new Date(a.time).getTime())
        .slice(0, 8);

      setRecentActivity(allActivity);
      setLoading(false);
    };
    fetchStats();
  }, [user]);

  const formatSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const formatTime = (date: string) => {
    const d = new Date(date);
    const now = new Date();
    const diff = (now.getTime() - d.getTime()) / 1000;
    if (diff < 60) return 'Just now';
    if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
    if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

  const statCards = [
    { label: 'Total Documents', value: String(stats.docCount), icon: FileText, color: 'text-blue-400', bg: 'bg-blue-500/10' },
    { label: 'Total Chats', value: String(stats.chatCount), icon: MessageSquare, color: 'text-green-400', bg: 'bg-green-500/10' },
    { label: 'Indexed Chunks', value: String(stats.chunkCount), icon: BookOpen, color: 'text-orange-400', bg: 'bg-orange-500/10' },
    { label: 'Storage Used', value: formatSize(stats.totalSize), icon: Languages, color: 'text-teal-400', bg: 'bg-teal-500/10' },
  ];

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl font-bold mb-1 display-font">Analytics</h1>
        <p className="text-sm text-muted-foreground">Insights into your document usage</p>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-6 h-6 animate-spin text-primary" />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
            {statCards.map((stat) => (
              <div key={stat.label} className="glass-card rounded-xl p-4">
                <div className={`w-9 h-9 rounded-lg ${stat.bg} flex items-center justify-center mb-3`}>
                  <stat.icon className={`w-4 h-4 ${stat.color}`} />
                </div>
                <div className="text-2xl font-bold">{stat.value}</div>
                <div className="text-xs text-muted-foreground">{stat.label}</div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="glass-card rounded-xl p-5">
              <div className="flex items-center gap-2 mb-4">
                <TrendingUp className="w-4 h-4 text-primary" />
                <h2 className="text-sm font-semibold">Recent Activity</h2>
              </div>
              {recentActivity.length === 0 ? (
                <p className="text-xs text-muted-foreground text-center py-8">No activity yet</p>
              ) : (
                <div className="space-y-3">
                  {recentActivity.map((act, i) => (
                    <div key={i} className="flex items-center gap-3">
                      <div className={`w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 ${act.type === 'document' ? 'bg-blue-500/10' : 'bg-green-500/10'}`}>
                        {act.type === 'document' ? <FileText className="w-3.5 h-3.5 text-blue-400" /> : <MessageSquare className="w-3.5 h-3.5 text-green-400" />}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-xs truncate">{act.label}</div>
                        <div className="text-xs text-muted-foreground">{formatTime(act.time)}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="glass-card rounded-xl p-5">
              <div className="flex items-center gap-2 mb-4">
                <BarChart3 className="w-4 h-4 text-primary" />
                <h2 className="text-sm font-semibold">RAG Pipeline Stats</h2>
              </div>
              <div className="space-y-4">
                <div>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="text-muted-foreground">Documents Indexed</span>
                    <span className="font-medium">{stats.docCount} docs</span>
                  </div>
                  <div className="h-2 rounded-full bg-secondary overflow-hidden">
                    <div className="h-full bg-blue-500 rounded-full" style={{ width: `${Math.min(100, stats.docCount * 10)}%` }} />
                  </div>
                </div>
                <div>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="text-muted-foreground">Text Chunks Created</span>
                    <span className="font-medium">{stats.chunkCount} chunks</span>
                  </div>
                  <div className="h-2 rounded-full bg-secondary overflow-hidden">
                    <div className="h-full bg-orange-500 rounded-full" style={{ width: `${Math.min(100, stats.chunkCount)}%` }} />
                  </div>
                </div>
                <div>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="text-muted-foreground">AI Conversations</span>
                    <span className="font-medium">{stats.chatCount} chats</span>
                  </div>
                  <div className="h-2 rounded-full bg-secondary overflow-hidden">
                    <div className="h-full bg-green-500 rounded-full" style={{ width: `${Math.min(100, stats.chatCount * 5)}%` }} />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
