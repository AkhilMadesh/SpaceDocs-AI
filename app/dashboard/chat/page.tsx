'use client';

import { useEffect, useState, useRef, useCallback } from 'react';
import { useSearchParams } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { streamChat, sanitizeCitations, type Citation } from '@/lib/api';
import { Markdown } from '@/components/markdown';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { useToast } from '@/components/ui/toast';
import { PageTitle } from '@/components/page-title';
import { MessageSquare, Send, Loader as Loader2, FileText, CircleAlert as AlertCircle, Trash2 } from 'lucide-react';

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
  const { toast } = useToast();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [documents, setDocuments] = useState<Document[]>([]);
  const [selectedDocId, setSelectedDocId] = useState('');
  const [clearOpen, setClearOpen] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const selectedDoc = documents.find((d) => d.id === selectedDocId) ?? null;

  const fetchDocuments = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const { data } = await supabase.from('documents').select('id, name, status').eq('user_id', user.id).order('created_at', { ascending: false });
    setDocuments(data ?? []);

    const docParam = searchParams.get('doc');
    if (docParam && data) {
      const doc = data.find((d) => d.id === docParam);
      if (doc) setSelectedDocId(doc.id);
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
      const msg = err instanceof Error ? err.message : 'An unexpected error occurred.';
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
    setError('');

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setError('Please sign in to continue.'); return; }

    let query = supabase.from('chat_history').delete().eq('user_id', user.id);
    query = selectedDoc ? query.eq('document_id', selectedDoc.id) : query.is('document_id', null);
    const { error: deleteError } = await query;

    if (deleteError) {
      setError('Could not clear the chat. Please try again.');
      setClearOpen(false);
      return;
    }
    setMessages([]);
    setClearOpen(false);
    toast('Chat history is deleted.');
  };

  const waiting =
    loading &&
    messages.length > 0 &&
    messages[messages.length - 1].role === 'assistant' &&
    messages[messages.length - 1].content === '';

  return (
    <div className="flex h-[calc(100vh-3.5rem)] flex-col md:h-screen">
      <PageTitle title="Chat" />
      <div className="flex flex-col gap-3 border-b border-tint/[0.07] bg-background/60 px-4 py-4 backdrop-blur-xl sm:flex-row sm:items-center sm:justify-between md:px-8">
        <div className="min-w-0">
          <h1 className="display-font text-lg font-bold sm:truncate">Chat with documents</h1>
          <p className="text-xs text-muted-foreground sm:truncate">Ask questions and get answers with sources</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {messages.length > 0 && (
            <button
              onClick={() => setClearOpen(true)}
              disabled={loading}
              className="flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-secondary/50 hover:text-foreground disabled:opacity-60"
            >
              <Trash2 className="w-4 h-4" />Clear
            </button>
          )}
          <div className="min-w-0">
            <label htmlFor="chat-document" className="sr-only">Document for chat</label>
            <select
              id="chat-document"
              value={selectedDocId}
              onChange={(e) => setSelectedDocId(e.target.value)}
              className="max-w-full rounded-lg border border-border bg-ink/20 px-3 py-2 text-sm text-foreground focus:border-primary focus:outline-none sm:max-w-64"
            >
              <option value="">No document (general chat)</option>
              {documents.map((doc) => (
                <option key={doc.id} value={doc.id}>
                  {doc.name}{doc.status !== 'processed' ? ' (not indexed)' : ''}
                </option>
              ))}
            </select>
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
                : 'Select a document from the list above, or just ask a general question.'}
            </p>
          </div>
        ) : (
          <div className="mx-auto max-w-3xl space-y-4" role="log" aria-live="polite" aria-label="Chat messages">
            {messages.map((msg, i) => {
              if (msg.role === 'assistant' && !msg.content) return null;
              return (
                <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div className="sr-only">{msg.role === 'user' ? 'You said:' : 'AI said:'}</div>
                  {msg.role === 'user' ? (
                    <div className="max-w-[85%] rounded-2xl bg-primary px-4 py-3 text-sm text-primary-foreground sm:max-w-[80%]">
                      <p className="whitespace-pre-wrap">{msg.content}</p>
                    </div>
                  ) : (
                    <div className="max-w-[92%] rounded-2xl p-4 glass-card sm:max-w-[85%]">
                      <Markdown>{msg.content}</Markdown>
                      {msg.citations && msg.citations.length > 0 && (
                        <div className="mt-2 flex flex-wrap items-center gap-1.5 border-t border-tint/[0.08] pt-2">
                          <span className="text-[11px] text-muted-foreground">Sources:</span>
                          {msg.citations.map((c, ci) => (
                            <span key={ci} className="inline-flex items-center gap-1 rounded-md border border-border bg-secondary/70 px-2 py-0.5 text-[11px] text-muted-foreground">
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
                <div className="rounded-2xl px-4 py-3 glass-card">
                  <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                  <span className="sr-only">The AI is writing an answer</span>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>
        )}
      </div>

      {error && (
        <div className="px-4 pb-2 md:px-8" role="alert">
          <div className="mx-auto flex max-w-3xl items-center gap-2 rounded-lg border border-red-500/20 bg-red-500/10 px-4 py-2 text-xs text-red-400">
            <AlertCircle className="w-3 h-3 flex-shrink-0" />{error}
          </div>
        </div>
      )}

      <div className="border-t border-tint/[0.07] bg-background/60 px-4 py-4 backdrop-blur-xl md:px-8">
        <div className="mx-auto flex max-w-3xl items-center gap-2">
          <label htmlFor="chat-input" className="sr-only">Ask a question</label>
          <input
            id="chat-input"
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
            className="rounded-xl bg-primary p-2.5 text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-60"
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
      </div>

      <Modal
        open={clearOpen}
        onClose={() => setClearOpen(false)}
        title="Clear this chat?"
        footer={
          <>
            <Button variant="secondary" onClick={() => setClearOpen(false)}>Cancel</Button>
            <Button variant="danger" onClick={clearChat}>Delete messages</Button>
          </>
        }
      >
        <p>This deletes the chat history for this conversation. This cannot be undone.</p>
      </Modal>
    </div>
  );
}
