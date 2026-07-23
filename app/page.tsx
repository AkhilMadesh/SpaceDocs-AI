'use client';

import Link from 'next/link';
import { SaturnLogo } from '@/components/logo';
import { ArrowRight, FileText, MessageSquare, Languages, BarChart3 } from 'lucide-react';

export default function LandingPage() {
  const features = [
    { icon: MessageSquare, title: 'Document Chat', desc: 'Ask questions about your documents and get AI-powered answers with citations.' },
    { icon: FileText, title: 'Smart Summaries', desc: 'Generate concise summaries with key findings, data points, and conclusions.' },
    { icon: Languages, title: 'Translation', desc: 'Translate documents across 16+ languages while preserving meaning and context.' },
    { icon: BarChart3, title: 'Analytics', desc: 'Extract insights, compare documents, and visualize key information.' },
  ];

  return (
    <div className="min-h-screen space-bg relative overflow-hidden">
      <div className="absolute inset-0 star-bg opacity-10" />
      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-primary/10 rounded-full blur-[120px]" />

      <nav className="relative z-10 flex items-center justify-between px-6 py-5 max-w-7xl mx-auto">
        <Link href="/" className="flex items-center gap-2.5">
          <SaturnLogo size={32} />
          <span className="text-lg font-bold display-font">SpaceDocs <span className="gradient-text">AI</span></span>
        </Link>
        <div className="flex items-center gap-4">
          <Link href="/login" className="text-sm text-muted-foreground hover:text-foreground transition-colors">Sign In</Link>
          <Link href="/signup" className="text-sm font-medium px-4 py-2 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 transition-colors">Get Started</Link>
        </div>
      </nav>

      <section className="relative z-10 max-w-4xl mx-auto px-6 pt-24 pb-16 text-center">
        <h1 className="text-5xl md:text-6xl font-bold mb-6 display-font leading-tight">
          The intelligent way to <span className="gradient-text">work with documents</span>
        </h1>
        <p className="text-lg text-muted-foreground mb-8 max-w-2xl mx-auto">
          Upload, chat, summarize, translate, and analyze your documents with AI-powered precision.
        </p>
        <div className="flex items-center justify-center gap-4">
          <Link href="/signup" className="flex items-center gap-2 px-6 py-3 rounded-lg bg-primary text-primary-foreground font-medium hover:bg-primary/90 transition-colors">
            Start Free <ArrowRight className="w-4 h-4" />
          </Link>
          <Link href="/login" className="px-6 py-3 rounded-lg border border-border text-foreground font-medium hover:bg-secondary/50 transition-colors">
            Sign In
          </Link>
        </div>
      </section>

      <section className="relative z-10 max-w-6xl mx-auto px-6 pb-24">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {features.map((f) => (
            <div key={f.title} className="glass-card rounded-2xl p-6 hover:border-primary/30 transition-colors">
              <f.icon className="w-8 h-8 text-primary mb-4" />
              <h3 className="text-lg font-semibold mb-2 display-font">{f.title}</h3>
              <p className="text-sm text-muted-foreground">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
