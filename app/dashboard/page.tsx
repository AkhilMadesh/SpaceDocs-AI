'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/lib/auth-context';
import { FileText, MessageSquare, BookOpen, Languages, Cloud, MoveVertical as MoreVertical, Sparkles, Plus, Send, Paperclip, Globe, TrendingUp, ArrowRight, Bot, Copy, Share2, ThumbsUp, ThumbsDown, Zap, FileSearch, GitCompare, List, CircleHelp as HelpCircle } from 'lucide-react';

const stats = [
  { label: 'Documents', value: '0', icon: FileText, color: 'text-blue-400', bg: 'bg-blue-500/10' },
  { label: 'AI Chats', value: '0', icon: MessageSquare, color: 'text-green-400', bg: 'bg-green-500/10' },
  { label: 'Summaries', value: '0', icon: BookOpen, color: 'text-orange-400', bg: 'bg-orange-500/10' },
  { label: 'Translations', value: '0', icon: Languages, color: 'text-purple-400', bg: 'bg-purple-500/10' },
];

const aiTools = [
  { icon: FileSearch, label: 'Deep Search', desc: 'Search within documents', href: '/dashboard/documents' },
  { icon: GitCompare, label: 'Compare Docs', desc: 'Find differences', href: '/dashboard/documents' },
  { icon: List, label: 'Flashcards', desc: 'Generate study cards', href: '/dashboard/summaries' },
  { icon: HelpCircle, label: 'Quiz Generator', desc: 'Create quizzes', href: '/dashboard/summaries' },
  { icon: Globe, label: 'Translate', desc: '16+ languages', href: '/dashboard/translations' },
  { icon: Zap, label: 'Meeting Notes', desc: 'Extract action items', href: '/dashboard/summaries' },
];

const recentDocs = [
  { name: 'Welcome to SpaceDocs AI.pdf', date: 'Just now', size: '1 page', type: 'PDF' },
];

export default function DashboardPage() {
  const { user } = useAuth();
  const [chatInput, setChatInput] = useState('');
  const userName = user?.user_metadata?.full_name || user?.email?.split('@')[0] || 'User';

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl font-bold mb-1 display-font">Welcome back, {userName}!</h1>
        <p className="text-sm text-muted-foreground">Here&apos;s what&apos;s happening with your documents.</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {stats.map((stat) => (
          <div key={stat.label} className="glass-card rounded-xl p-4">
            <div className="flex items-center justify-between mb-3">
              <div className={`w-9 h-9 rounded-lg ${stat.bg} flex items-center justify-center`}>
                <stat.icon className={`w-4 h-4 ${stat.color}`} />
              </div>
              <MoreVertical className="w-4 h-4 text-muted-foreground/50" />
            </div>
            <div className="text-2xl font-bold">{stat.value}</div>
            <div className="text-xs text-muted-foreground">{stat.label}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <div className="glass-card rounded-xl p-5">
            <div className="flex items-center gap-2 mb-4">
              <Sparkles className="w-4 h-4 text-primary" />
              <h2 className="text-sm font-semibold">Ask AI Anything</h2>
            </div>
            <div className="relative">
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Ask a question about your documents..."
                className="w-full pl-10 pr-20 py-3 rounded-xl bg-secondary/50 border border-border text-sm placeholder:text-muted-foreground/50 focus:outline-none focus:border-primary transition-colors"
              />
              <Paperclip className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <button className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary text-primary-foreground text-xs font-medium hover:bg-primary/90 transition-colors">
                <Send className="w-3 h-3" />
                Ask
              </button>
            </div>
            <div className="flex flex-wrap gap-2 mt-3">
              {['Summarize my latest document', 'Find key terms', 'Translate to Spanish'].map((s) => (
                <button key={s} onClick={() => setChatInput(s)} className="text-xs px-3 py-1.5 rounded-lg bg-secondary/50 border border-border text-muted-foreground hover:text-foreground hover:border-primary/30 transition-colors">
                  {s}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-semibold">AI Tools</h2>
              <Link href="/dashboard/chat" className="text-xs text-primary hover:underline">View all</Link>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {aiTools.map((tool) => (
                <Link key={tool.label} href={tool.href} className="glass-card rounded-xl p-4 hover:border-primary/30 transition-all hover:scale-[1.02] group">
                  <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center mb-3 group-hover:bg-primary/20 transition-colors">
                    <tool.icon className="w-4 h-4 text-primary" />
                  </div>
                  <div className="text-sm font-medium">{tool.label}</div>
                  <div className="text-xs text-muted-foreground">{tool.desc}</div>
                </Link>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-semibold">Recent Documents</h2>
              <Link href="/dashboard/documents" className="text-xs text-primary hover:underline">View all</Link>
            </div>
            <div className="glass-card rounded-xl overflow-hidden">
              {recentDocs.length === 0 ? (
                <div className="p-8 text-center text-sm text-muted-foreground">
                  No documents yet. Upload one to get started!
                </div>
              ) : (
                recentDocs.map((doc, i) => (
                  <div key={i} className="flex items-center gap-3 p-4 border-b border-border/40 last:border-0 hover:bg-secondary/30 transition-colors">
                    <div className="w-9 h-9 rounded-lg bg-red-500/10 flex items-center justify-center flex-shrink-0">
                      <FileText className="w-4 h-4 text-red-400" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium truncate">{doc.name}</div>
                      <div className="text-xs text-muted-foreground">{doc.date} · {doc.size} · {doc.type}</div>
                    </div>
                    <button className="text-muted-foreground hover:text-foreground">
                      <MoreVertical className="w-4 h-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        <div className="space-y-6">
          <div className="glass-card rounded-xl p-5">
            <div className="flex items-center gap-2 mb-4">
              <Cloud className="w-4 h-4 text-primary" />
              <h2 className="text-sm font-semibold">Storage</h2>
            </div>
            <div className="mb-3">
              <div className="flex items-center justify-between text-xs mb-2">
                <span className="text-muted-foreground">0 MB used</span>
                <span className="text-muted-foreground">100 MB total</span>
              </div>
              <div className="h-2 rounded-full bg-secondary overflow-hidden">
                <div className="h-full bg-primary rounded-full" style={{ width: '0%' }} />
              </div>
            </div>
            <Link href="/dashboard/documents" className="flex items-center justify-center gap-2 w-full py-2.5 rounded-xl bg-primary/10 text-primary text-xs font-medium hover:bg-primary/20 transition-colors">
              <Plus className="w-3.5 h-3.5" />
              Upload Document
            </Link>
          </div>

          <div className="glass-card rounded-xl p-4 relative overflow-hidden">
            <div className="absolute top-0 right-0 w-32 h-32 bg-primary/10 rounded-full -translate-y-8 translate-x-8 blur-xl" />
            <div className="relative z-10">
              <div className="flex items-center gap-2 mb-3">
                <Sparkles className="w-4 h-4 text-primary" />
                <span className="text-sm font-semibold">AI Tips</span>
              </div>
              <ul className="space-y-1.5 mb-4">
                {['Try multi-document comparison', 'Use citations to verify sources', 'Translate to 16+ languages', 'Generate quizzes from notes'].map((feat) => (
                  <li key={feat} className="flex items-center gap-2 text-xs text-muted-foreground">
                    <div className="w-1.5 h-1.5 rounded-full bg-primary" />
                    {feat}
                  </li>
                ))}
              </ul>
              <Link href="/dashboard/chat" className="block text-center text-xs font-medium py-2.5 rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 transition-colors">
                Explore Features
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
