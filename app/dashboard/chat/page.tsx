'use client';

import { useState } from 'react';
import { Send, Paperclip, Bot, Copy, ThumbsUp, ThumbsDown, FileText, Sparkles } from 'lucide-react';

interface Message {
  role: 'user' | 'ai';
  text: string;
}

export default function ChatPage() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');

  const sendMessage = () => {
    if (!input.trim()) return;
    const userMsg: Message = { role: 'user', text: input };
    setMessages([...messages, userMsg]);
    setInput('');
    setTimeout(() => {
      setMessages((prev) => [...prev, { role: 'ai', text: 'This is a demo response. Connect a Gemini API key to enable real AI chat with your documents.' }]);
    }, 1000);
  };

  return (
    <div className="p-6 max-w-4xl mx-auto h-[calc(100vh-4rem)] flex flex-col">
      <div className="mb-4">
        <h1 className="text-2xl font-bold mb-1 display-font">AI Chat</h1>
        <p className="text-sm text-muted-foreground">Chat with your documents using AI</p>
      </div>

      <div className="flex-1 glass-card rounded-2xl flex flex-col overflow-hidden">
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center">
              <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center mb-4">
                <Bot className="w-8 h-8 text-primary" />
              </div>
              <h3 className="text-lg font-semibold mb-2">Start a conversation</h3>
              <p className="text-sm text-muted-foreground max-w-sm mb-6">Ask questions about your uploaded documents and get AI-powered answers with citations.</p>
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
                  <div className="w-8 h-8 rounded-lg bg-primary/20 flex items-center justify-center flex-shrink-0">
                    <Bot className="w-4 h-4 text-primary" />
                  </div>
                )}
                <div className={`max-w-[80%] px-4 py-3 rounded-xl text-sm ${msg.role === 'user' ? 'chat-user text-white' : 'chat-ai'}`}>
                  {msg.text}
                  {msg.role === 'ai' && (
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
        </div>

        <div className="border-t border-border/40 p-4">
          <div className="relative">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && sendMessage()}
              placeholder="Ask a question about your documents..."
              className="w-full pl-10 pr-20 py-3 rounded-xl bg-secondary/50 border border-border text-sm placeholder:text-muted-foreground/50 focus:outline-none focus:border-primary transition-colors"
            />
            <Paperclip className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <button onClick={sendMessage} className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary text-primary-foreground text-xs font-medium hover:bg-primary/90 transition-colors">
              <Send className="w-3 h-3" />
              Send
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
