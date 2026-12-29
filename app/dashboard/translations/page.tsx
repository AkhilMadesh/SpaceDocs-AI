'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { callAI } from '@/lib/api';
import { Markdown } from '@/components/markdown';
import { Languages, FileText, ChevronDown, Loader as Loader2, CircleAlert as AlertCircle, Clock } from 'lucide-react';

interface Document {
  id: string;
  name: string;
  status: string;
}

interface Translation {
  id: string;
  document_id: string;
  target_language: string;
  translated_text: string;
  created_at: string;
  documents?: { name: string }[];
}

const LANGUAGES = [
  'Spanish', 'French', 'German', 'Italian', 'Portuguese', 'Russian', 'Chinese (Simplified)',
  'Japanese', 'Korean', 'Arabic', 'Hindi', 'Dutch', 'Swedish', 'Turkish', 'Polish', 'Greek',
];

export default function TranslationsPage() {
  const [documents, setDocuments] = useState<Document[]>([]);
  const [selectedDoc, setSelectedDoc] = useState<Document | null>(null);
  const [docDropdown, setDocDropdown] = useState(false);
  const [targetLang, setTargetLang] = useState('Spanish');
  const [langDropdown, setLangDropdown] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState('');
  const [notice, setNotice] = useState('');
  const [translations, setTranslations] = useState<Translation[]>([]);

  const fetchData = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const { data: docs } = await supabase.from('documents').select('id, name, status').eq('user_id', user.id).order('created_at', { ascending: false });
    setDocuments(docs ?? []);

    const { data: trans } = await supabase
      .from('translations')
      .select('id, document_id, target_language, translated_text, created_at, documents(name)')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });
    setTranslations(trans ?? []);
  };

  useEffect(() => { fetchData(); }, []);

  const handleTranslate = async () => {
    if (!selectedDoc) { setError('Please select a document first'); return; }
    setLoading(true);
    setError('');
    setResult('');
    setNotice('');

    try {
      const data = await callAI({ action: 'translate', documentId: selectedDoc.id, targetLanguage: targetLang });
      setResult(data.answer);
      setNotice(data.notice ?? '');
      await fetchData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An unexpected error occurred');
    }
    setLoading(false);
  };

  return (
    <div className="mx-auto max-w-4xl p-8">
      <div className="mb-8">
        <p className="mb-1 text-xs font-medium uppercase tracking-widest text-primary">Workspace</p>
        <h1 className="page-title">Translations</h1>
        <p className="page-subtitle">Translate your documents into 16 languages.</p>
      </div>

      <div className="glass-card rounded-2xl p-6 mb-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
          <div>
            <label className="text-xs font-medium text-muted-foreground mb-2 block">Document</label>
            <div className="relative">
              <button onClick={() => setDocDropdown(!docDropdown)}
                className="flex items-center gap-2 px-4 py-2.5 rounded-lg border border-border text-sm hover:bg-secondary/50 transition-colors w-full justify-between">
                <span className="flex items-center gap-2 truncate">
                  {selectedDoc ? <><FileText className="w-4 h-4 text-primary" /><span className="truncate">{selectedDoc.name}</span></> : <><FileText className="w-4 h-4 text-muted-foreground" />Choose a document</>}
                </span>
                <ChevronDown className="w-4 h-4 text-muted-foreground flex-shrink-0" />
              </button>
              {docDropdown && (
                <div className="absolute top-full mt-2 w-full glass-card rounded-xl shadow-xl z-50 max-h-64 overflow-y-auto">
                  {documents.length === 0 ? (
                    <div className="px-4 py-3 text-sm text-muted-foreground">No documents available</div>
                  ) : (
                    documents.map((doc) => (
                      <button key={doc.id} onClick={() => { setSelectedDoc(doc); setDocDropdown(false); }}
                        className="w-full text-left px-4 py-3 text-sm hover:bg-secondary/50 transition-colors flex items-center gap-2">
                        <FileText className="w-4 h-4 text-muted-foreground" />
                        <span className="truncate">{doc.name}</span>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>
          </div>

          <div>
            <label className="text-xs font-medium text-muted-foreground mb-2 block">Target Language</label>
            <div className="relative">
              <button onClick={() => setLangDropdown(!langDropdown)}
                className="flex items-center gap-2 px-4 py-2.5 rounded-lg border border-border text-sm hover:bg-secondary/50 transition-colors w-full justify-between">
                <span className="flex items-center gap-2"><Languages className="w-4 h-4 text-primary" />{targetLang}</span>
                <ChevronDown className="w-4 h-4 text-muted-foreground" />
              </button>
              {langDropdown && (
                <div className="absolute top-full mt-2 w-full glass-card rounded-xl shadow-xl z-50 max-h-64 overflow-y-auto">
                  {LANGUAGES.map((lang) => (
                    <button key={lang} onClick={() => { setTargetLang(lang); setLangDropdown(false); }}
                      className="w-full text-left px-4 py-2.5 text-sm hover:bg-secondary/50 transition-colors">
                      {lang}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        <button onClick={handleTranslate} disabled={loading || !selectedDoc}
          className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 transition-colors disabled:opacity-60">
          {loading ? <><Loader2 className="w-4 h-4 animate-spin" />Translating...</> : <><Languages className="w-4 h-4" />Translate</>}
        </button>
      </div>

      {error && (
        <div className="flex items-center gap-2 px-4 py-3 rounded-xl bg-red-500/10 border border-red-500/20 text-sm text-red-400 mb-4">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />{error}
        </div>
      )}

      {notice && (
        <div className="flex items-start gap-2 px-4 py-3 rounded-xl bg-yellow-500/10 border border-yellow-500/20 text-sm text-yellow-300 mb-4">
          <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />{notice}
        </div>
      )}

      {result && (
        <div className="glass-card rounded-2xl p-6 mb-6 animate-fade-in">
          <h2 className="text-lg font-semibold mb-3 display-font">Translation Result ({targetLang})</h2>
          <Markdown>{result}</Markdown>
        </div>
      )}

      <div>
        <h2 className="text-lg font-semibold mb-4 display-font">Previous Translations</h2>
        {translations.length === 0 ? (
          <p className="text-sm text-muted-foreground">No translations yet. Translate one above.</p>
        ) : (
          <div className="space-y-3">
            {translations.map((t) => (
              <div key={t.id} className="glass-card rounded-xl p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium">{t.documents?.[0]?.name ?? 'Unknown'}</span>
                  <div className="flex items-center gap-2">
                    <span className="text-xs px-2 py-0.5 rounded bg-primary/10 text-primary">{t.target_language}</span>
                    <span className="text-xs text-muted-foreground flex items-center gap-1"><Clock className="w-3 h-3" />{new Date(t.created_at).toLocaleDateString()}</span>
                  </div>
                </div>
                <p className="text-sm text-muted-foreground line-clamp-3">{t.translated_text.slice(0, 300)}...</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
