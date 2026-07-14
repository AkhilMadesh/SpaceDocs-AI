'use client';

import { useState } from 'react';
import Link from 'next/link';
import { SaturnLogo } from '@/components/logo';
import {
  FileText, MessageSquare, Languages, Sparkles, Shield,
  Search, BookOpen, Bot, Upload, ArrowRight, Globe,
  Brain, Lock, ChevronDown, Menu, X,
} from 'lucide-react';

const features = [
  { icon: MessageSquare, title: 'Document Chat', desc: 'Ask questions about your documents and get AI-powered answers with citations and confidence scores.' },
  { icon: FileText, title: 'Smart Summaries', desc: 'Generate short, medium, or detailed summaries. Extract key insights, action items, and important dates.' },
  { icon: Languages, title: 'Multilingual Translation', desc: 'Translate documents into 16+ languages while preserving formatting, tables, and layout.' },
  { icon: Search, title: 'Deep Search', desc: 'Search across all uploaded documents with keyword highlighting and intelligent filters.' },
  { icon: Brain, title: 'Multi-Document QA', desc: 'Compare multiple documents side-by-side. Ask what changed, what differs, or what matches.' },
  { icon: Sparkles, title: 'AI Tools Suite', desc: 'Generate flashcards, quizzes, notes, FAQs, meeting minutes, and convert documents into blog posts.' },
];

const steps = [
  { icon: Upload, title: 'Upload Documents', desc: 'Drag and drop PDFs, DOCX, TXT, or PPTX files up to 100MB. We handle the rest.' },
  { icon: Brain, title: 'AI Processing', desc: 'Text extraction, chunking, embeddings, and vector storage happen automatically in seconds.' },
  { icon: MessageSquare, title: 'Chat & Analyze', desc: 'Ask questions, get summaries, translate, compare, and extract insights with AI.' },
];

const faqs = [
  { q: 'How does SpaceDocs AI work?', a: 'Upload your documents, and our AI automatically extracts text, creates embeddings, and stores them in a vector database. When you ask questions, it uses RAG (Retrieval-Augmented Generation) to find relevant passages and generate accurate answers with citations.' },
  { q: 'What file formats are supported?', a: 'We support PDF, DOCX, TXT, and PPTX files up to 100MB. For scanned PDFs, our OCR module automatically detects and extracts text.' },
  { q: 'Which languages are supported for translation?', a: 'We support 16+ languages including English, Hindi, Telugu, Tamil, Kannada, Malayalam, French, German, Spanish, Italian, Japanese, Chinese, Arabic, Russian, Portuguese, and Korean.' },
  { q: 'Is my data secure?', a: 'Yes. We use JWT authentication, encrypted passwords, HTTPS, CSRF protection, rate limiting, secure file uploads, and virus scanning. Your documents are private and only accessible to you.' },
  { q: 'Can I compare multiple documents?', a: 'Absolutely. Select multiple PDFs and ask questions like "What is the difference between these documents?" or "What changed?" The AI will analyze and compare them.' },
];

export default function Home() {
  const [mobileMenu, setMobileMenu] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  return (
    <div className="min-h-screen space-bg">
      <nav className="fixed top-0 left-0 right-0 z-50 border-b border-border/40 bg-background/80 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5">
            <SaturnLogo size={36} />
            <span className="text-lg font-bold tracking-tight display-font">SpaceDocs <span className="gradient-text">AI</span></span>
          </Link>
          <div className="hidden md:flex items-center gap-8">
            <a href="#features" className="text-sm text-muted-foreground hover:text-foreground transition-colors">Features</a>
            <a href="#how-it-works" className="text-sm text-muted-foreground hover:text-foreground transition-colors">How it Works</a>
            <a href="#faq" className="text-sm text-muted-foreground hover:text-foreground transition-colors">FAQ</a>
          </div>
          <div className="hidden md:flex items-center gap-3">
            <Link href="/login" className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">Sign In</Link>
            <Link href="/signup" className="text-sm font-medium px-4 py-2 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 transition-colors">Get Started</Link>
          </div>
          <button className="md:hidden" onClick={() => setMobileMenu(!mobileMenu)}>
            {mobileMenu ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
        {mobileMenu && (
          <div className="md:hidden border-t border-border/40 px-4 py-4 space-y-3 bg-background/95">
            <a href="#features" className="block text-sm text-muted-foreground">Features</a>
            <a href="#how-it-works" className="block text-sm text-muted-foreground">How it Works</a>
            <a href="#faq" className="block text-sm text-muted-foreground">FAQ</a>
            <div className="flex gap-3 pt-2">
              <Link href="/login" className="flex-1 text-center text-sm py-2 rounded-lg border border-border">Sign In</Link>
              <Link href="/signup" className="flex-1 text-center text-sm py-2 rounded-lg bg-primary text-primary-foreground">Get Started</Link>
            </div>
          </div>
        )}
      </nav>

      <section className="relative pt-32 pb-20 px-4 sm:px-6 overflow-hidden">
        <div className="absolute inset-0 star-bg opacity-30" />
        <div className="absolute top-20 left-1/2 -translate-x-1/2 w-[600px] h-[600px] bg-primary/10 rounded-full blur-[120px]" />
        <div className="max-w-4xl mx-auto text-center relative z-10">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-primary/30 bg-primary/10 mb-6 animate-fade-in">
            <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
            <span className="text-xs font-medium text-primary">Powered by Gemini AI & RAG</span>
          </div>
          <h1 className="text-4xl sm:text-6xl font-bold tracking-tight mb-6 animate-fade-in display-font">
            Chat with Your <span className="gradient-text">Documents</span> using AI
          </h1>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto mb-10 animate-fade-in">
            Upload PDFs, summarize documents, ask questions, translate content, and get intelligent answers in seconds.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 animate-fade-in">
            <Link href="/signup" className="group flex items-center gap-2 px-6 py-3 rounded-xl bg-primary text-primary-foreground font-medium hover:bg-primary/90 transition-all hover:scale-[1.02]">
              Get Started
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </Link>
            <button className="flex items-center gap-2 px-6 py-3 rounded-xl border border-border bg-secondary/50 font-medium hover:bg-secondary transition-all">
              <Bot className="w-4 h-4" />
              Watch Demo
            </button>
          </div>
        </div>

        <div className="max-w-5xl mx-auto mt-16 relative z-10">
          <div className="glass-card rounded-2xl overflow-hidden shadow-2xl">
            <div className="flex items-center gap-2 px-4 py-3 border-b border-border/40 bg-secondary/30">
              <div className="flex gap-1.5">
                <div className="w-3 h-3 rounded-full bg-red-500/60" />
                <div className="w-3 h-3 rounded-full bg-yellow-500/60" />
                <div className="w-3 h-3 rounded-full bg-green-500/60" />
              </div>
              <div className="flex-1 text-center text-xs text-muted-foreground">spacedocs.ai/dashboard</div>
            </div>
            <div className="flex h-[400px]">
              <div className="w-48 border-r border-border/40 p-4 space-y-1 hidden sm:block">
                {['Dashboard', 'My Documents', 'AI Chat', 'Summaries', 'Translations'].map((item, i) => (
                  <div key={item} className={`px-3 py-2 rounded-lg text-xs ${i === 2 ? 'sidebar-item-active' : 'sidebar-item text-muted-foreground'}`}>
                    {item}
                  </div>
                ))}
              </div>
              <div className="flex-1 p-6 space-y-4 overflow-hidden">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-primary/20 flex items-center justify-center">
                    <MessageSquare className="w-4 h-4 text-primary" />
                  </div>
                  <div>
                    <div className="text-sm font-medium">Research Paper Q4.pdf</div>
                    <div className="text-xs text-muted-foreground">12 pages · 2.4 MB</div>
                  </div>
                </div>
                <div className="space-y-3">
                  <div className="chat-user px-4 py-3 max-w-[80%] ml-auto">
                    <p className="text-xs text-white">What are the key findings in this paper?</p>
                  </div>
                  <div className="chat-ai px-4 py-3 max-w-[85%]">
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      The paper identifies three key findings: (1) a 34% improvement in retrieval accuracy using hybrid search, (2) reduced hallucination rates with citation grounding, and (3) significant performance gains from chunk overlap optimization.
                    </p>
                    <div className="flex items-center gap-2 mt-2 pt-2 border-t border-border/40">
                      <div className="text-[10px] text-primary flex items-center gap-1">
                        <FileText className="w-3 h-3" /> Source: Page 4, Paragraph 2
                      </div>
                      <div className="text-[10px] text-green-400">94% confidence</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 px-4">
                    <div className="w-1.5 h-1.5 rounded-full bg-primary typing-dot" />
                    <div className="w-1.5 h-1.5 rounded-full bg-primary typing-dot" />
                    <div className="w-1.5 h-1.5 rounded-full bg-primary typing-dot" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="py-12 px-6 border-y border-border/30">
        <div className="max-w-5xl mx-auto">
          <p className="text-center text-xs text-muted-foreground uppercase tracking-widest mb-6">Trusted by teams at</p>
          <div className="flex flex-wrap items-center justify-center gap-8 text-muted-foreground/60">
            {['Stanford', 'MIT', 'Google', 'Microsoft', 'Amazon', 'Stripe'].map((logo) => (
              <span key={logo} className="text-lg font-semibold tracking-tight">{logo}</span>
            ))}
          </div>
        </div>
      </section>

      <section id="features" className="py-24 px-4 sm:px-6">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight mb-4 display-font">Everything you need to work with documents</h2>
            <p className="text-muted-foreground max-w-2xl mx-auto">Powerful AI features designed to make document analysis effortless and intelligent.</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {features.map((f, i) => (
              <div key={i} className="glass-card rounded-2xl p-6 hover:border-primary/30 transition-all hover:scale-[1.02] group">
                <div className="w-11 h-11 rounded-xl bg-primary/15 flex items-center justify-center mb-4 group-hover:bg-primary/25 transition-colors">
                  <f.icon className="w-5 h-5 text-primary" />
                </div>
                <h3 className="text-base font-semibold mb-2">{f.title}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="how-it-works" className="py-24 px-4 sm:px-6 border-y border-border/30 bg-secondary/20">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight mb-4 display-font">How it works</h2>
            <p className="text-muted-foreground">Three simple steps from upload to insight.</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {steps.map((step, i) => (
              <div key={i} className="relative">
                <div className="flex flex-col items-center text-center">
                  <div className="w-16 h-16 rounded-2xl bg-primary/15 flex items-center justify-center mb-5 border border-primary/20">
                    <step.icon className="w-7 h-7 text-primary" />
                  </div>
                  <div className="text-xs font-medium text-primary mb-2">STEP {i + 1}</div>
                  <h3 className="text-lg font-semibold mb-2">{step.title}</h3>
                  <p className="text-sm text-muted-foreground">{step.desc}</p>
                </div>
                {i < 2 && (
                  <div className="hidden md:block absolute top-8 left-[60%] w-full">
                    <ArrowRight className="w-5 h-5 text-border" />
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="faq" className="py-24 px-4 sm:px-6">
        <div className="max-w-3xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight mb-4 display-font">Frequently asked questions</h2>
            <p className="text-muted-foreground">Everything you need to know about SpaceDocs AI.</p>
          </div>
          <div className="space-y-3">
            {faqs.map((faq, i) => (
              <div key={i} className="glass-card rounded-xl overflow-hidden">
                <button
                  onClick={() => setOpenFaq(openFaq === i ? null : i)}
                  className="w-full flex items-center justify-between p-5 text-left"
                >
                  <span className="text-sm font-medium">{faq.q}</span>
                  <ChevronDown className={`w-4 h-4 text-muted-foreground transition-transform ${openFaq === i ? 'rotate-180' : ''}`} />
                </button>
                {openFaq === i && (
                  <div className="px-5 pb-5 text-sm text-muted-foreground leading-relaxed animate-fade-in">
                    {faq.a}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="py-24 px-4 sm:px-6">
        <div className="max-w-3xl mx-auto text-center glass-card rounded-3xl p-12 relative overflow-hidden">
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-64 h-64 bg-primary/15 rounded-full blur-[80px]" />
          <div className="relative z-10">
            <h2 className="text-3xl font-bold tracking-tight mb-4 display-font">Ready to chat with your documents?</h2>
            <p className="text-muted-foreground mb-8">Join thousands of professionals using SpaceDocs AI to work smarter.</p>
            <Link href="/signup" className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-primary text-primary-foreground font-medium hover:bg-primary/90 transition-all hover:scale-[1.02]">
              Get Started Free
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>

      <footer className="border-t border-border/30 py-12 px-4 sm:px-6">
        <div className="max-w-6xl mx-auto">
          <div className="grid grid-cols-2 md:grid-cols-5 gap-8 mb-8">
            <div className="col-span-2">
              <Link href="/" className="flex items-center gap-2.5 mb-4">
                <SaturnLogo size={36} />
                <span className="text-lg font-bold display-font">SpaceDocs <span className="gradient-text">AI</span></span>
              </Link>
              <p className="text-sm text-muted-foreground max-w-xs">Intelligent document assistant for the modern workspace.</p>
            </div>
            {[
              { title: 'Product', links: ['Features', 'FAQ', 'Demo'] },
              { title: 'Company', links: ['About', 'Blog', 'Careers', 'Contact'] },
              { title: 'Legal', links: ['Privacy', 'Terms', 'Security', 'Cookies'] },
            ].map((col, i) => (
              <div key={i}>
                <h4 className="text-sm font-semibold mb-4">{col.title}</h4>
                <ul className="space-y-2">
                  {col.links.map((link, j) => (
                    <li key={j}><a href="#" className="text-sm text-muted-foreground hover:text-foreground transition-colors">{link}</a></li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <div className="pt-8 border-t border-border/30 flex flex-col sm:flex-row items-center justify-between gap-4">
            <p className="text-xs text-muted-foreground">© 2025 SpaceDocs AI. All rights reserved.</p>
            <div className="flex items-center gap-4 text-muted-foreground">
              <Globe className="w-4 h-4" />
              <Shield className="w-4 h-4" />
              <Lock className="w-4 h-4" />
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
