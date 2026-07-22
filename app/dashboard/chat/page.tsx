'use client';

import { useState, useEffect, useRef } from 'react';
import { useSearchParams } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';
import { supabase, SUPABASE_URL, SUPABASE_ANON_KEY } from '@/lib/supabase';
import {
  Send, Bot, Copy, ThumbsUp, ThumbsDown, Loader2,
  FileText, AlertCircle, Paperclip, BookOpen,
} from 'lucide-react';
import { generateEmbedding } from '@/lib/extract-text';

interface Message {
  role: 'user' | 'ai';
  text: string;
  error?: boolean;
  citations?: Citation[];
}

interface Citation {
  document_name: string;
  page_number: number;
  chunk_index: number;
  similarity: number;
  preview: string;
}

interface Doc {
  id: string;
  name: string;
  extracted_text: string | null;
  status: string;
}

export default function ChatPage() {
  const { user } = useAuth();
  const searchParams = useSearchParams();
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [docs, setDocs] = useState<Doc[]>([]);
  const [selectedDoc, setSelectedDoc] = useState<string | null>(null);
  const [docPickerOpen, setDocPickerOpen] = useState(false);
  const [showCitations, setShowCitations] = useState<number | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const fetchDocs = async () => {
      const { data } = await supabase
        .from('documents')
        .select('id, name, extracted_text, status')
        .order('created_at', { ascending: false });
      if (data) setDocs(data);
    };
    fetchDocs();
  }, [user]);

  useEffect(() => {
    const q = searchParams.get('q');
    if (q) {
      setInput(q);
    }
  }, [searchParams]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const sendMessage = async () => {
    if (!input.trim() || loading) return;

    const userMsg: Message = { role: 'user', text: input };
    setMessages((prev) => [...prev, userMsg]);
    const question = input;
    setInput('');
    setLoading(true);

    try {
      // Generate embedding client-side
      const queryEmbedding = await generateEmbedding(question);

      // Perform vector search directly via Supabase RPC
      const { data: retrievedChunks, error: searchError } = await supabase.rpc('match_chunks', {
        query_embedding: queryEmbedding,
        match_count: 5,
        filter_doc_id: selectedDoc || null,
      });

      let citations: Citation[] = [];
      let contextText = '';

      if (!searchError && retrievedChunks && retrievedChunks.length > 0 && retrievedChunks[0].similarity > 0.25) {
        contextText = retrievedChunks
          .map((chunk: any, i: number) => `[Source ${i + 1}] (Page ${chunk.page_number})\n${chunk.content}`)
          .join('\n\n---\n\n');

        // Get document names for citations
        const docIds = [...new Set(retrievedChunks.map((c: any) => c.document_id))];
        const { data: docNames } = await supabase
          .from('documents')
          .select('id, name')
          .in('id', docIds);

        const docNameMap = new Map((docNames || []).map((d: any) => [d.id, d.name]));

        citations = retrievedChunks.map((chunk: any) => ({
          document_name: docNameMap.get(chunk.document_id) || 'Unknown',
          page_number: chunk.page_number,
          chunk_index: chunk.chunk_index,
          similarity: Number(chunk.similarity.toFixed(4)),
          preview: chunk.content.slice(0, 200) + '...',
        }));
      }

      // Call edge function for LLM answer (send retrieved context directly)
      const response = await fetch(`${SUPABASE_URL}/functions/v1/chat-with-docs`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        },
        body: JSON.stringify({ question, context: contextText, documentId: selectedDoc }),
      });

      const data = await response.json();

      if (!response.ok || data.error) {
        setMessages((prev) => [
          ...prev,
          { role: 'ai', text: data.error || `Request failed (${response.status})`, error: true },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          { role: 'ai', text: data.answer, citations: citations.length > 0 ? citations : undefined },
        ]);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        { role: 'ai', text: 'Could not connect to the AI service. Please try again.', error: true },
      ]);
    }

    setLoading(false);
  };

  const selectedDocName = docs.find((d) => d.id === selectedDoc)?.name;

  return (
    <div className="p-6 max-w-4xl mx-auto h-[calc(100vh-4rem)] flex flex-col">
      <div className="mb-4">
        <h1 className="text-2xl font-bold mb-1 display-font">AI Chat</h1>
        <p className="text-sm text-muted-foreground">Chat with your documents using RAG-powered AI</p>
      </div>

      <div className="flex-1 glass-card rounded-2xl flex flex-col overflow-hidden">
        {selectedDocName && (
          <div className="flex items-center gap-2 px-4 py-2.5 border-b border-border/40 bg-secondary/30">
            <FileText className="w-3.5 h-3.5 text-primary" />
            <span className="text-xs text-muted-foreground">Context: <span className="text-foreground font-medium">{selectedDocName}</span></span>
            <button onClick={() => setSelectedDoc(null)} className="ml-auto text-xs text-muted-foreground hover:text-foreground">Remove</button>
          </div>
        )}

        <div ref={scrollRef} className="flex-1 overflow-y-auto p-6 space-y-4">
          {messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center">
              <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center mb-4">
                <Bot className="w-8 h-8 text-primary" />
              </div>
              <h3 className="text-lg font-semibold mb-2">Start a conversation</h3>
              <p className="text-sm text-muted-foreground max-w-sm mb-6">
                Ask questions about your uploaded documents and get AI-powered answers with citations. Attach a document with the paperclip icon to provide context.
              </p>
              <div className="flex flex-wrap gap-2 justify-center">
                {['What are the key findings?', 'Summarize this document', 'Find action items'].map((s) => (
                  <button key={s} onClick={() => setInput(s)} className="text-xs px-3 py-1.5 rounded-lg bg-secondary/50 border border-border text-muted-foreground hover:text-foreground hover:border-primary/30 transition-colors">
                    {s}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg, i) => (
              <div key={i} className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : ''}`}>
                {msg.role === 'ai' && (
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${msg.error ? 'bg-red-500/20' : 'bg-primary/20'}`}>
                    {msg.error ? <AlertCircle className="w-4 h-4 text-red-400" /> : <Bot className="w-4 h-4 text-primary" />}
                  </div>
                )}
                <div className={`max-w-[80%] px-4 py-3 rounded-xl text-sm ${msg.role === 'user' ? 'chat-user text-white' : 'chat-ai'}`}>
                  {msg.text}
                  {msg.role === 'ai' && !msg.error && msg.citations && msg.citations.length > 0 && (
                    <div className="mt-3 pt-3 border-t border-border/40">
                      <button
                        onClick={() => setShowCitations(showCitations === i ? null : i)}
                        className="flex items-center gap-1.5 text-xs text-primary hover:underline"
                      >
                        <BookOpen className="w-3 h-3" />
                        {msg.citations.length} source{msg.citations.length > 1 ? 's' : ''}
                      </button>
                      {showCitations === i && (
                        <div className="mt-2 space-y-2">
                          {msg.citations.map((cit, ci) => (
                            <div key={ci} className="text-xs bg-secondary/50 rounded-lg p-2.5 border border-border/40">
                              <div className="flex items-center justify-between mb-1">
                                <span className="font-medium text-foreground">{cit.document_name}</span>
                                <span className="text-muted-foreground">Page {cit.page_number} · {(cit.similarity * 100).toFixed(0)}% match</span>
                              </div>
                              <p className="text-muted-foreground text-xs">{cit.preview}</p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                  {msg.role === 'ai' && !msg.error && (
                    <div className="flex items-center gap-3 mt-2 pt-2 border-t border-border/40">
                      <button className="text-muted-foreground hover:text-foreground"><Copy className="w-3.5 h-3.5" /></button>
                      <button className="text-muted-foreground hover:text-green-400"><ThumbsUp className="w-3.5 h-3.5" /></button>
                      <button className="text-muted-foreground hover:text-red-400"><ThumbsDown className="w-3.5 h-3.5" /></button>
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
          {loading && (
            <div className="flex gap-3">
              <div className="w-8 h-8 rounded-lg bg-primary/20 flex items-center justify-center flex-shrink-0">
                <Bot className="w-4 h-4 text-primary" />
              </div>
              <div className="chat-ai px-4 py-3">
                <div className="flex items-center gap-1">
                  <div className="w-1.5 h-1.5 rounded-full bg-primary typing-dot" />
                  <div className="w-1.5 h-1.5 rounded-full bg-primary typing-dot" />
                  <div className="w-1.5 h-1.5 rounded-full bg-primary typing-dot" />
                </div>
              </div>
            </div>
          )}
        </div>

        {docPickerOpen && (
          <div className="border-t border-border/40 p-3 max-h-48 overflow-y-auto bg-secondary/30">
            {docs.length === 0 ? (
              <p className="text-xs text-muted-foreground text-center py-4">No documents uploaded yet. Upload one first.</p>
            ) : (
              docs.map((doc) => (
                <button
                  key={doc.id}
                  onClick={() => { setSelectedDoc(doc.id); setDocPickerOpen(false); }}
                  className="flex items-center gap-2 w-full px-3 py-2 rounded-lg hover:bg-secondary text-sm text-left transition-colors"
                >
                  <FileText className="w-3.5 h-3.5 text-primary" />
                  <span className="truncate">{doc.name}</span>
                </button>
              ))
            )}
          </div>
        )}

        <div className="border-t border-border/40 p-4">
          <div className="relative">
            <button
              onClick={() => setDocPickerOpen(!docPickerOpen)}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            >
              <Paperclip className="w-4 h-4" />
            </button>
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && (e.preventDefault(), sendMessage())}
              placeholder="Ask a question about your documents..."
              className="w-full pl-10 pr-20 py-3 rounded-xl bg-secondary/50 border border-border text-sm placeholder:text-muted-foreground/50 focus:outline-none focus:border-primary transition-colors"
            />
            <button
              onClick={sendMessage}
              disabled={loading || !input.trim()}
              className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary text-primary-foreground text-xs font-medium hover:bg-primary/90 transition-colors disabled:opacity-50"
            >
              {loading ? <Loader2 className="w-3 h-3 animate-spin" /> : <Send className="w-3 h-3" />}
              Send
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
