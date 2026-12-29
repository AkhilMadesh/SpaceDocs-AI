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
    <div className="flex flex-col h-screen">
      <div className="border-b border-border px-8 py-4 flex items-center justify-between">
        <div>
          <h1 className="text-lg font-bold display-font">Chat with Documents</h1>
          <p className="text-xs text-muted-foreground">Ask questions about your uploaded documents</p>
        </div>
        <div className="flex items-center gap-2">
          {messages.length > 0 && (
            <button onClick={clearChat} disabled={loading} className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm text-muted-foreground hover:text-foreground hover:bg-secondary/50 transition-colors disabled:opacity-60">
              <Trash2 className="w-4 h-4" />Clear
            </button>
          )}
          <div className="relative">
            <button
              onClick={() => setDocDropdown(!docDropdown)}
              className="flex items-center gap-2 px-4 py-2 rounded-lg border border-border text-sm hover:bg-secondary/50 transition-colors"
            >
              {selectedDoc ? (
                <><FileText className="w-4 h-4 text-primary" /><span className="max-w-40 truncate">{selectedDoc.name}</span></>
              ) : (
                <><FileText className="w-4 h-4 text-muted-foreground" /><span>Select a document</span></>
              )}
              <ChevronDown className="w-4 h-4 text-muted-foreground" />
            </button>
            {docDropdown && (
              <div className="absolute right-0 top-full mt-2 w-72 glass-card rounded-xl shadow-xl z-50 max-h-64 overflow-y-auto">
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

      <div className="flex-1 overflow-y-auto px-8 py-6">
        {messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center">
            <MessageSquare className="w-12 h-12 text-muted-foreground mb-4" />
            <h2 className="text-lg font-semibold mb-2 display-font">Start a conversation</h2>
            <p className="text-sm text-muted-foreground max-w-md">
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

      <div className="border-t border-border px-8 py-4">
        <div className="max-w-3xl mx-auto flex items-center gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask a question..."
            disabled={loading}
            className="flex-1 px-4 py-2.5 rounded-lg bg-secondary/50 border border-border text-sm placeholder:text-muted-foreground/50 focus:outline-none focus:border-primary transition-colors disabled:opacity-60"
          />
          <button
            onClick={handleSend}
            disabled={loading || !input.trim()}
            aria-label="Send message"
            className="p-2.5 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 transition-colors disabled:opacity-60"
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
