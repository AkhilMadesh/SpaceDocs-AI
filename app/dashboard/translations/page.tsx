'use client';

import { useState, useEffect } from 'react';
import { useAuth } from '@/lib/auth-context';
import { supabase, SUPABASE_URL, SUPABASE_ANON_KEY } from '@/lib/supabase';
import { Languages, Loader2, Sparkles, Copy, AlertCircle, Globe } from 'lucide-react';
import { generateEmbedding } from '@/lib/extract-text';

interface Doc {
  id: string;
  name: string;
  extracted_text: string | null;
}

const LANGUAGES = [
  'Spanish', 'French', 'German', 'Italian', 'Portuguese', 'Dutch',
  'Russian', 'Chinese', 'Japanese', 'Korean', 'Arabic', 'Hindi',
  'Bengali', 'Turkish', 'Polish', 'Swedish',
];

export default function TranslationsPage() {
  const { user } = useAuth();
  const [docs, setDocs] = useState<Doc[]>([]);
  const [selectedDoc, setSelectedDoc] = useState<string | null>(null);
  const [targetLang, setTargetLang] = useState('Spanish');
  const [translation, setTranslation] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchDocs = async () => {
      const { data } = await supabase
        .from('documents')
        .select('id, name, extracted_text')
        .not('extracted_text', 'is', null)
        .order('created_at', { ascending: false });
      if (data) setDocs(data);
    };
    fetchDocs();
  }, [user]);

  const generateTranslation = async () => {
    if (!selectedDoc) return;
    setLoading(true);
    setError('');
    setTranslation('');

    try {
      const queryText = `Translate the following document content into ${targetLang}. Provide a faithful translation of the key points and main text. Do not add commentary.`;
      const queryEmbedding = await generateEmbedding(queryText);

      // Vector search client-side
      const { data: chunks } = await supabase.rpc('match_chunks', {
        query_embedding: queryEmbedding,
        match_count: 5,
        filter_doc_id: selectedDoc,
      });

      const context = (chunks || [])
        .filter((c: any) => c.similarity > 0.25)
        .map((c: any, i: number) => `[Source ${i + 1}] (Page ${c.page_number})\n${c.content}`)
        .join('\n\n---\n\n');

      const response = await fetch(`${SUPABASE_URL}/functions/v1/chat-with-docs`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        },
        body: JSON.stringify({
          question: queryText,
          context,
          documentId: selectedDoc,
        }),
      });

      const data = await response.json();

      if (!response.ok || data.error) {
        setError(data.error || 'Failed to generate translation');
      } else {
        setTranslation(data.answer);
      }
    } catch {
      setError('Could not connect to the AI service. Please try again.');
    }

    setLoading(false);
  };

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl font-bold mb-1 display-font">Translations</h1>
        <p className="text-sm text-muted-foreground">Translate your documents into 16+ languages</p>
      </div>

      <div className="glass-card rounded-xl p-5 mb-6">
        <div className="flex items-center gap-2 mb-4">
          <Sparkles className="w-4 h-4 text-primary" />
          <h2 className="text-sm font-semibold">Generate Translation</h2>
        </div>
        <div className="flex flex-col sm:flex-row gap-3">
          <select
            value={selectedDoc || ''}
            onChange={(e) => setSelectedDoc(e.target.value || null)}
            className="flex-1 px-3 py-2.5 rounded-lg bg-secondary/50 border border-border text-sm focus:outline-none focus:border-primary"
          >
            <option value="">Select a document...</option>
            {docs.map((doc) => (
              <option key={doc.id} value={doc.id}>{doc.name}</option>
            ))}
          </select>
          <select
            value={targetLang}
            onChange={(e) => setTargetLang(e.target.value)}
            className="px-3 py-2.5 rounded-lg bg-secondary/50 border border-border text-sm focus:outline-none focus:border-primary"
          >
            {LANGUAGES.map((lang) => (
              <option key={lang} value={lang}>{lang}</option>
            ))}
          </select>
          <button
            onClick={generateTranslation}
            disabled={!selectedDoc || loading}
            className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 transition-colors disabled:opacity-50"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Globe className="w-4 h-4" />}
            {loading ? 'Translating...' : 'Translate'}
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 px-4 py-3 rounded-xl bg-red-500/10 border border-red-500/20 text-sm text-red-400 mb-4">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          {error}
        </div>
      )}

      {translation && (
        <div className="glass-card rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Languages className="w-4 h-4 text-primary" />
              <h2 className="text-sm font-semibold">Translation ({targetLang})</h2>
            </div>
            <button
              onClick={() => navigator.clipboard.writeText(translation)}
              className="text-muted-foreground hover:text-foreground"
            >
              <Copy className="w-4 h-4" />
            </button>
          </div>
          <div className="whitespace-pre-wrap text-sm text-muted-foreground leading-relaxed">{translation}</div>
        </div>
      )}

      {!translation && !loading && !error && docs.length === 0 && (
        <div className="glass-card rounded-xl p-8 text-center">
          <div className="w-14 h-14 rounded-2xl bg-secondary/50 flex items-center justify-center mx-auto mb-4">
            <Languages className="w-7 h-7 text-muted-foreground" />
          </div>
          <h3 className="text-sm font-semibold mb-1">No documents available</h3>
          <p className="text-xs text-muted-foreground">Upload a document first to translate it</p>
        </div>
      )}
    </div>
  );
}
