'use client';

import { useEffect, useState, useRef, useCallback } from 'react';
import { useSearchParams } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { streamChat, sanitizeCitations, type Citation } from '@/lib/api';
import { Markdown } from '@/components/markdown';
import { MessageSquare, Send, Loader as Loader2, FileText, ChevronDown, CircleAlert as AlertCircle, Trash2 } from 'lucide-react';

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  citations?: Citation[];
}

interface Document {
  id: string;
  name: string;
  status: string;
}

export default function ChatPage() {
  const searchParams = useSearchParams();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [documents, setDocuments] = useState<Document[]>([]);
  const [selectedDoc, setSelectedDoc] = useState<Document | null>(null);
  const [docDropdown, setDocDropdown] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const fetchDocuments = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const { data } = await supabase.from('documents').select('id, name, status').eq('user_id', user.id).order('created_at', { ascending: false });
    setDocuments(data ?? []);

    const docParam = searchParams.get('doc');
    if (docParam && data) {
      const doc = data.find((d) => d.id === docParam);
      if (doc) setSelectedDoc(doc);
    }
  }, [searchParams]);

  useEffect(() => { fetchDocuments(); }, [fetchDocuments]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Load chat history when a document is selected
  const loadHistory = useCallback(async () => {
    if (!selectedDoc) { setMessages([]); return; }
    const { data } = await supabase
      .from('chat_history')
      .select('question, answer, citations, created_at')
      .eq('document_id', selectedDoc.id)
      .order('created_at', { ascending: true });

    if (data && data.length > 0) {
      setMessages(data.flatMap((h) => [
        { role: 'user' as const, content: h.question as string },
        { role: 'assistant' as const, content: h.answer as string, citations: sanitizeCitations(h.citations) },
      ]));
    } else {
      setMessages([]);
    }
  }, [selectedDoc]);

  useEffect(() => { loadHistory(); }, [loadHistory]);

  const handleSend = async () => {
    const userMessage = input.trim();
    if (!userMessage || loading) return;

    const history = messages
      .filter((m) => m.content.trim().length > 0)
      .map((m) => ({ role: m.role, content: m.content }));

    setMessages((prev) => [
      ...prev,
      { role: 'user', content: userMessage },
      { role: 'assistant', content: '' },
    ]);
    setInput('');
    setLoading(true);
    setError('');

    try {
      const result = await streamChat(
        { message: userMessage, documentId: selectedDoc?.id, history },
        (delta) => {
          setMessages((prev) => {
            const next = [...prev];
            const last = next[next.length - 1];
            if (last && last.role === 'assistant') {
              next[next.length - 1] = { ...last, content: last.content + delta };
            }
            return next;
          });
        },
      );

      setMessages((prev) => {
        const next = [...prev];
        const last = next[next.length - 1];
        if (last && last.role === 'assistant') {
          next[next.length - 1] = { role: 'assistant', content: result.answer || last.content, citations: result.citations };
        }
        return next;
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'An unexpected error occurred';
      setError(msg);
      setMessages((prev) => {
        const next = [...prev];
        const last = next[next.length - 1];
        if (last && last.role === 'assistant' && !last.content.trim()) next.pop();
        return next;
      });
    }
    setLoading(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const clearChat = async () => {
    const confirmed = window.confirm('Delete all messages in this chat? This cannot be undone.');
    if (!confirmed) return;
    setError('');

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setError('Please sign in to continue.'); return; }

    let query = supabase.from('chat_history').delete().eq('user_id', user.id);
    query = selectedDoc ? query.eq('document_id', selectedDoc.id) : query.is('document_id', null);
    const { error: deleteError } = await query;

    if (deleteError) {
      setError('Could not clear the chat. Please try again.');
      return;
    }
    setMessages([]);
  };

  const waiting =
    loading &&
    messages.length > 0 &&
    messages[messages.length - 1].role === 'assistant' &&
    messages[messages.length - 1].content === '';

  return (
    <div className="flex h-[calc(100vh-3.5rem)] flex-col md:h-screen">
      <div className="flex flex-col gap-3 border-b border-white/[0.07] bg-background/60 px-4 py-4 backdrop-blur-xl sm:flex-row sm:items-center sm:justify-between md:px-8">
        <div className="min-w-0">
          <h1 className="display-font text-lg font-bold sm:truncate">Chat with documents</h1>
          <p className="text-xs text-muted-foreground sm:truncate">Ask questions and get answers with sources</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {messages.length > 0 && (
            <button onClick={clearChat} disabled={loading} className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm text-muted-foreground hover:text-foreground hover:bg-secondary/50 transition-colors disabled:opacity-60">
              <Trash2 className="w-4 h-4" />Clear
            </button>
          )}
          <div className="relative">
            <button
              onClick={() => setDocDropdown(!docDropdown)}
              className="flex items-center gap-2 whitespace-nowrap rounded-lg border border-border px-4 py-2 text-sm hover:bg-secondary/50 transition-colors"
            >
              {selectedDoc ? (
                <><FileText className="w-4 h-4 text-primary" /><span className="max-w-40 truncate">{selectedDoc.name}</span></>
              ) : (
                <><FileText className="w-4 h-4 text-muted-foreground" /><span>Select a document</span></>
              )}
              <ChevronDown className="w-4 h-4 text-muted-foreground" />
            </button>
            {docDropdown && (
              <div className="absolute right-0 top-full mt-2 w-64 sm:w-72 glass-card rounded-xl shadow-xl z-50 max-h-64 overflow-y-auto">
                <button
                  onClick={() => { setSelectedDoc(null); setDocDropdown(false); }}
                  className="w-full text-left px-4 py-3 text-sm hover:bg-secondary/50 transition-colors rounded-t-xl"
                >
                  No document (general chat)
                </button>
                {documents.length === 0 ? (
                  <div className="px-4 py-3 text-sm text-muted-foreground">No documents uploaded yet</div>
                ) : (
                  documents.map((doc) => (
                    <button
                      key={doc.id}
                      onClick={() => { setSelectedDoc(doc); setDocDropdown(false); }}
                      className="w-full text-left px-4 py-3 text-sm hover:bg-secondary/50 transition-colors flex items-center gap-2"
                    >
                      <FileText className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                      <span className="truncate">{doc.name}</span>
                      {doc.status !== 'processed' && <span className="text-xs text-yellow-400 ml-auto">{doc.status === 'failed' ? 'failed' : 'not indexed'}</span>}
                    </button>
                  ))
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-6 md:px-8">
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <MessageSquare className="h-6 w-6" />
            </div>
            <h2 className="display-font mb-2 text-xl font-semibold">Start a conversation</h2>
            <p className="max-w-md text-sm leading-relaxed text-muted-foreground">
              {selectedDoc
                ? `Ask anything about "${selectedDoc.name}". The AI searches the document and shows the pages it used.`
                : 'Select a document from the dropdown above, or just ask a general question.'}
            </p>
          </div>
        ) : (
          <div className="max-w-3xl mx-auto space-y-4">
            {messages.map((msg, i) => {
              if (msg.role === 'assistant' && !msg.content) return null;
              return (
                <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  {msg.role === 'user' ? (
                    <div className="max-w-[80%] px-4 py-3 rounded-2xl text-sm bg-primary text-primary-foreground">
                      <p className="whitespace-pre-wrap">{msg.content}</p>
                    </div>
                  ) : (
                    <div className="max-w-[85%] px-4 py-3 rounded-2xl glass-card">
                      <Markdown>{msg.content}</Markdown>
                      {msg.citations && msg.citations.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5 mt-2 pt-2 border-t border-white/10">
                          <span className="text-[11px] text-muted-foreground">Sources:</span>
                          {msg.citations.map((c, ci) => (
                            <span key={ci} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-secondary/70 border border-border text-[11px] text-muted-foreground">
                              <FileText className="w-3 h-3" />
                              {c.documentName}{c.pageNumber != null ? ` · page ${c.pageNumber}` : ''}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
            {waiting && (
              <div className="flex justify-start">
                <div className="glass-card px-4 py-3 rounded-2xl">
                  <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>
        )}
      </div>

      {error && (
        <div className="px-8 pb-2">
          <div className="flex items-center gap-2 px-4 py-2 rounded-lg bg-red-500/10 border border-red-500/20 text-xs text-red-400 max-w-3xl mx-auto">
            <AlertCircle className="w-3 h-3 flex-shrink-0" />{error}
          </div>
        </div>
      )}

      <div className="border-t border-white/[0.07] bg-background/60 px-4 py-4 backdrop-blur-xl md:px-8">
        <div className="mx-auto flex max-w-3xl items-center gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask a question..."
            disabled={loading}
            className="field flex-1"
          />
          <button
            onClick={handleSend}
            disabled={loading || !input.trim()}
            aria-label="Send message"
            className="p-2.5 rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 transition-colors disabled:opacity-60"
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
