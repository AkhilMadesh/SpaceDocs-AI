'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { PageTitle } from '@/components/page-title';
import {
  FileText, MessageSquare, Clock, FileBarChart, Languages, Star, Upload, ArrowRight,
  Sparkles, FolderOpen, X,
} from 'lucide-react';

const ONBOARDING_KEY = 'spacedocs-onboarding-done';

interface Stats {
  documents: number;
  chats: number;
  summaries: number;
  translations: number;
  favorites: number;
  recent: Array<{ id: string; name: string; created_at: string; status: string }>;
}

const STATUS_STYLES: Record<string, string> = {
  processed: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
  processing: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
  failed: 'bg-red-500/10 text-red-400 border-red-500/20',
  uploaded: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
};
const STATUS_LABELS: Record<string, string> = {
  processed: 'Ready', processing: 'Processing', failed: 'Failed', uploaded: 'Not indexed',
};

export default function DashboardOverview() {
  const [stats, setStats] = useState<Stats>({
    documents: 0, chats: 0, summaries: 0, translations: 0, favorites: 0, recent: [],
  });
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState('');
  const [showOnboarding, setShowOnboarding] = useState(false);

  useEffect(() => {
    try {
      setShowOnboarding(localStorage.getItem(ONBOARDING_KEY) !== '1');
    } catch {
      // Storage can be blocked. Then the short guide does not show.
    }
  }, []);

  const closeOnboarding = () => {
    setShowOnboarding(false);
    try {
      localStorage.setItem(ONBOARDING_KEY, '1');
    } catch {
      // Ignore blocked storage.
    }
  };

  const fetchStats = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const [docs, chats, sums, trans, favs, recentDocs] = await Promise.all([
      supabase.from('documents').select('*', { count: 'exact', head: true }).eq('user_id', user.id),
      supabase.from('chat_history').select('*', { count: 'exact', head: true }).eq('user_id', user.id),
      supabase.from('summaries').select('*', { count: 'exact', head: true }).eq('user_id', user.id),
      supabase.from('translations').select('*', { count: 'exact', head: true }).eq('user_id', user.id),
      supabase.from('documents').select('*', { count: 'exact', head: true }).eq('user_id', user.id).eq('favorite', true),
      supabase.from('documents').select('id, name, created_at, status').eq('user_id', user.id).order('created_at', { ascending: false }).limit(6),
    ]);

    const fullName = (user.user_metadata?.full_name as string | undefined) || user.email || '';
    setName(fullName.split('@')[0].split(' ')[0]);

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
    { label: 'Documents', value: stats.documents, icon: FileText, tint: 'from-sky-400/20 to-sky-400/0 text-sky-400' },
    { label: 'Chat messages', value: stats.chats, icon: MessageSquare, tint: 'from-cyan-400/20 to-cyan-400/0 text-cyan-400' },
    { label: 'Summaries', value: stats.summaries, icon: FileBarChart, tint: 'from-emerald-400/20 to-emerald-400/0 text-emerald-400' },
    { label: 'Translations', value: stats.translations, icon: Languages, tint: 'from-orange-400/20 to-orange-400/0 text-orange-400' },
    { label: 'Favorites', value: stats.favorites, icon: Star, tint: 'from-yellow-400/20 to-yellow-400/0 text-yellow-400' },
  ];

  return (
    <div className="mx-auto max-w-6xl p-4 sm:p-8">
      <PageTitle title="Overview" />
      <div className="mb-8 flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="mb-1 text-xs font-medium uppercase tracking-widest text-primary">Overview</p>
          <h1 className="page-title">
            {name ? `Welcome back, ${name}` : 'Welcome back'}
          </h1>
          <p className="page-subtitle">Your documents and AI work at a glance.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/dashboard/documents" className="btn-primary">
            <Upload className="h-4 w-4" /> Upload document
          </Link>
          <Link href="/dashboard/chat" className="btn-secondary">
            <MessageSquare className="h-4 w-4" /> Open chat
          </Link>
        </div>
      </div>

      {showOnboarding && (
        <section aria-labelledby="onboarding-title" className="glass-card relative mb-8 p-5 sm:p-6">
          <button
            type="button"
            onClick={closeOnboarding}
            aria-label="Close the getting started guide"
            className="absolute right-3 top-3 rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-tint/[0.06] hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
          <h2 id="onboarding-title" className="display-font mb-1 flex items-center gap-2 text-base font-semibold">
            <Sparkles className="h-4 w-4 text-primary" />Getting started
          </h2>
          <p className="mb-4 text-xs text-muted-foreground">Three short steps to your first answer.</p>
          <ol className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {[
              { step: '1', title: 'Upload a document', text: 'Add a PDF, Word, TXT, or Markdown file on the Documents page.' },
              { step: '2', title: 'Wait for the index', text: 'The app reads the text and pictures, then builds the search index.' },
              { step: '3', title: 'Ask, summarize, translate', text: 'Open Chat for answers with page sources, or use Summaries and Translations.' },
            ].map((s) => (
              <li key={s.step} className="rounded-xl border border-tint/[0.07] bg-ink/20 p-4">
                <span className="mb-2 flex h-6 w-6 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">{s.step}</span>
                <p className="text-sm font-medium">{s.title}</p>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{s.text}</p>
              </li>
            ))}
          </ol>
        </section>
      )}

      <div className="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {cards.map((c) => (
          <div key={c.label} className="glass-card glass-card-hover p-5">
            <div className={`mb-4 flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br ${c.tint}`}>
              <c.icon className="h-[18px] w-[18px]" />
            </div>
            <p className="display-font text-2xl font-bold">{loading ? '—' : c.value}</p>
            <p className="mt-0.5 text-xs text-muted-foreground">{c.label}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="glass-card p-6 lg:col-span-2">
          <div className="mb-5 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-muted-foreground" />
              <h2 className="display-font text-base font-semibold">Recent documents</h2>
            </div>
            <Link href="/dashboard/documents" className="flex items-center gap-1 text-xs text-primary hover:underline">
              View all <ArrowRight className="h-3 w-3" />
            </Link>
          </div>

          {loading ? (
            <div className="space-y-2">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-14 animate-pulse rounded-xl bg-tint/[0.05]" />
              ))}
            </div>
          ) : stats.recent.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border px-6 py-12 text-center">
              <Upload className="mx-auto mb-3 h-8 w-8 text-muted-foreground/60" />
              <p className="text-sm font-medium">No documents yet</p>
              <p className="mx-auto mt-1 max-w-xs text-xs text-muted-foreground">
                Upload a PDF, Word, TXT, or Markdown file to start asking questions.
              </p>
              <Link href="/dashboard/documents" className="btn-primary mt-4 !py-2 text-xs">
                Upload your first document
              </Link>
            </div>
          ) : (
            <div className="space-y-1.5">
              {stats.recent.map((doc) => (
                <Link
                  key={doc.id}
                  href={`/dashboard/chat?doc=${doc.id}`}
                  className="flex items-center gap-3 rounded-xl px-3 py-3 transition-colors hover:bg-tint/[0.05]"
                >
                  <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <FileText className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{doc.name}</p>
                    <p className="text-xs text-muted-foreground">{new Date(doc.created_at).toLocaleDateString()}</p>
                  </div>
                  <span className={`rounded-full border px-2 py-0.5 text-[11px] ${STATUS_STYLES[doc.status] ?? STATUS_STYLES.uploaded}`}>
                    {STATUS_LABELS[doc.status] ?? doc.status}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-4">
          <div className="glass-card p-6">
            <div className="mb-1 flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-primary" />
              <h2 className="display-font text-base font-semibold">Quick actions</h2>
            </div>
            <p className="mb-4 text-xs text-muted-foreground">Start your next task.</p>
            <div className="space-y-2">
              {[
                { href: '/dashboard/documents', icon: Upload, label: 'Upload a document' },
                { href: '/dashboard/chat', icon: MessageSquare, label: 'Ask a question' },
                { href: '/dashboard/summaries', icon: FileBarChart, label: 'Make a summary' },
                { href: '/dashboard/translations', icon: Languages, label: 'Translate a document' },
                { href: '/dashboard/collections', icon: FolderOpen, label: 'Organize collections' },
              ].map((a) => (
                <Link
                  key={a.href}
                  href={a.href}
                  className="flex items-center gap-3 rounded-xl border border-transparent px-3 py-2.5 text-sm text-muted-foreground transition-colors hover:border-tint/[0.09] hover:bg-tint/[0.05] hover:text-foreground"
                >
                  <a.icon className="h-4 w-4 text-primary" />
                  {a.label}
                </Link>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
