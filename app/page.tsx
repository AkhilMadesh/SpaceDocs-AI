'use client';

import Link from 'next/link';
import { SaturnLogo } from '@/components/logo';
import { ThemeToggle } from '@/components/theme-toggle';
import {
  ArrowRight, FileText, MessageSquare, Languages, BarChart3, Image as ImageIcon,
  Sparkles, ShieldCheck, Upload, CheckCircle2,
} from 'lucide-react';

const features = [
  {
    icon: MessageSquare,
    title: 'Chat with citations',
    desc: 'Ask questions and get answers with the page numbers and sources the AI used.',
  },
  {
    icon: ImageIcon,
    title: 'Charts and scanned pages',
    desc: 'The image reader reads pictures, graphs, and scanned PDF pages with your documents.',
  },
  {
    icon: FileText,
    title: 'Smart summaries',
    desc: 'Get short summaries with the key points, numbers, and conclusions of each document.',
  },
  {
    icon: Languages,
    title: 'Translation',
    desc: 'Translate documents into 16 languages while keeping the meaning and context.',
  },
  {
    icon: BarChart3,
    title: 'Usage analytics',
    desc: 'See your document types and recent activity in one simple dashboard.',
  },
  {
    icon: ShieldCheck,
    title: 'Private workspace',
    desc: 'Your files stay in your own account. Only you can open your documents.',
  },
];

const steps = [
  { icon: Upload, title: 'Upload', desc: 'Add a PDF, Word, TXT, or Markdown file up to 20 MB.' },
  { icon: Sparkles, title: 'AI reads it', desc: 'The app reads the text and the images, then builds a search index.' },
  { icon: CheckCircle2, title: 'Ask and learn', desc: 'Chat, summarize, or translate with answers tied to the source pages.' },
];

export default function LandingPage() {
  return (
    <div className="relative min-h-screen overflow-hidden">
      <div className="pointer-events-none absolute inset-0 grid-bg" />

      <nav className="relative z-10 mx-auto flex max-w-7xl items-center justify-between px-6 py-5">
        <Link href="/" className="flex flex-shrink-0 items-center gap-2 sm:gap-2.5">
          <SaturnLogo size={30} />
          <span className="whitespace-nowrap text-base font-bold display-font sm:text-lg">SpaceDocs <span className="gradient-text">AI</span></span>
        </Link>
        <div className="flex flex-shrink-0 items-center gap-2 sm:gap-3">
          <ThemeToggle />
          <Link href="/login" className="hidden px-3 py-2 text-sm text-muted-foreground transition-colors hover:text-foreground sm:block">
            Sign in
          </Link>
          <Link href="/signup" className="btn-primary whitespace-nowrap !px-3 !py-2 text-sm sm:!px-4">
            Get started
          </Link>
        </div>
      </nav>

      <section id="main-content" className="relative z-10 mx-auto max-w-4xl px-6 pb-16 pt-16 text-center sm:pt-24">
        <span className="badge mx-auto mb-6 !px-3 !py-1 !text-xs">
          <Sparkles className="h-3.5 w-3.5 text-primary" />
          AI document workspace
        </span>
        <h1 className="display-font mb-6 text-4xl font-bold leading-[1.1] sm:text-5xl md:text-6xl">
          The smart way to <span className="gradient-text">work with documents</span>
        </h1>
        <p className="mx-auto mb-9 max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
          Upload PDFs, Word files, and notes. Chat with your documents, read charts and scanned pages,
          get clear summaries, and translate in seconds.
        </p>
        <div className="flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Link href="/signup" className="btn-primary w-full !px-6 !py-3 sm:w-auto">
            Start free <ArrowRight className="h-4 w-4" />
          </Link>
          <Link href="/login" className="btn-secondary w-full !px-6 !py-3 sm:w-auto">
            Sign in
          </Link>
        </div>

        <div className="mx-auto mt-12 grid max-w-2xl grid-cols-3 gap-2 sm:gap-6">
          {[
            { value: '4', label: 'File types' },
            { value: '16', label: 'Languages' },
            { value: '8', label: 'Image pages per file' },
          ].map((s) => (
            <div key={s.label} className="glass-card flex flex-col justify-center px-2 py-4 sm:px-3">
              <p className="display-font text-2xl font-bold text-foreground sm:text-3xl">{s.value}</p>
              <p className="mt-1 text-[10px] leading-tight text-muted-foreground sm:text-xs">{s.label}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="relative z-10 mx-auto max-w-6xl px-6 pb-20">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((f) => (
            <div key={f.title} className="glass-card glass-card-hover p-6">
              <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <f.icon className="h-5 w-5" />
              </div>
              <h3 className="display-font mb-2 text-base font-semibold">{f.title}</h3>
              <p className="text-sm leading-relaxed text-muted-foreground">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="relative z-10 mx-auto max-w-6xl px-6 pb-20">
        <div className="glass-card p-8 sm:p-10">
          <div className="mb-8 text-center">
            <h2 className="display-font text-2xl font-bold sm:text-3xl">How it works</h2>
            <p className="mt-2 text-sm text-muted-foreground">Three simple steps from file to answers.</p>
          </div>
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {steps.map((s, i) => (
              <div key={s.title} className="relative rounded-2xl border border-tint/[0.07] bg-ink/20 p-6">
                <span className="display-font absolute right-5 top-5 text-3xl font-bold text-tint/[0.06]">
                  {i + 1}
                </span>
                <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <s.icon className="h-5 w-5" />
                </div>
                <h3 className="display-font mb-1.5 text-base font-semibold">{s.title}</h3>
                <p className="text-sm leading-relaxed text-muted-foreground">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="relative z-10 mx-auto max-w-4xl px-6 pb-24 text-center">
        <div className="glass-card overflow-hidden p-10 sm:p-14">
          <h2 className="display-font mb-3 text-2xl font-bold sm:text-3xl">
            Ready to read less and <span className="gradient-text">learn more</span>?
          </h2>
          <p className="mx-auto mb-7 max-w-xl text-sm text-muted-foreground">
            Create an account and upload your first document in under a minute.
          </p>
          <Link href="/signup" className="btn-primary !px-6 !py-3">
            Get started free <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>

      <footer className="relative z-10 border-t border-tint/[0.07] px-6 py-8">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 text-xs text-muted-foreground sm:flex-row">
          <div className="flex items-center gap-2">
            <SaturnLogo size={20} />
            <span>SpaceDocs AI</span>
          </div>
          <nav aria-label="Legal" className="flex items-center gap-4">
            <Link href="/privacy" className="hover:text-foreground">Privacy policy</Link>
            <Link href="/terms" className="hover:text-foreground">Terms of use</Link>
          </nav>
          <span>Built for students, teams, and researchers.</span>
        </div>
      </footer>
    </div>
  );
}
