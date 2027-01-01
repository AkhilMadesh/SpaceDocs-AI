'use client';

import { useEffect, useState, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import { callAI } from '@/lib/api';
import { copyToClipboard, downloadTextFile } from '@/lib/download';
import { Markdown } from '@/components/markdown';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/ui/empty-state';
import { useToast } from '@/components/ui/toast';
import { PageTitle } from '@/components/page-title';
import {
  Languages, FileText, Loader as Loader2, CircleAlert as AlertCircle, Clock, Copy, Download,
} from 'lucide-react';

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
  documents?: { name: string }[] | { name: string } | null;
}

const LANGUAGES = [
  'Spanish', 'French', 'German', 'Italian', 'Portuguese', 'Russian', 'Chinese (Simplified)',
  'Japanese', 'Korean', 'Arabic', 'Hindi', 'Dutch', 'Swedish', 'Turkish', 'Polish', 'Greek',
];

function docNameOf(item: Translation): string {
  const rel = item.documents;
  if (Array.isArray(rel)) return rel[0]?.name ?? 'Unknown document';
  return rel?.name ?? 'Unknown document';
}

export default function TranslationsPage() {
  const { toast } = useToast();
  const [documents, setDocuments] = useState<Document[]>([]);
  const [selectedDocId, setSelectedDocId] = useState('');
  const [loadingDocs, setLoadingDocs] = useState(true);
  const [targetLang, setTargetLang] = useState('Spanish');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState('');
  const [notice, setNotice] = useState('');
  const [translations, setTranslations] = useState<Translation[]>([]);
  const [loadingTranslations, setLoadingTranslations] = useState(true);

  const fetchData = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setLoadingDocs(false); setLoadingTranslations(false); return; }
    const { data: docs } = await supabase.from('documents').select('id, name, status').eq('user_id', user.id).order('created_at', { ascending: false });
    setDocuments(docs ?? []);
    setLoadingDocs(false);

    const { data: trans } = await supabase
      .from('translations')
      .select('id, document_id, target_language, translated_text, created_at, documents(name)')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });
    setTranslations((trans ?? []) as Translation[]);
    setLoadingTranslations(false);
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  const selectedDoc = documents.find((d) => d.id === selectedDocId) ?? null;

  const handleTranslate = async () => {
    if (!selectedDoc) { setError('Please select a document first.'); return; }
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
      setError(err instanceof Error ? err.message : 'An unexpected error occurred.');
    }
    setLoading(false);
  };

  const copyText = async (text: string) => {
    const ok = await copyToClipboard(text);
    toast(ok ? 'Copy is ready on the clipboard.' : 'Could not copy. Select the text and copy it instead.', ok ? 'success' : 'error');
  };

  return (
    <div className="mx-auto max-w-4xl p-4 sm:p-8">
      <PageTitle title="Translations" />
      <div className="mb-8">
        <p className="mb-1 text-xs font-medium uppercase tracking-widest text-primary">Workspace</p>
        <h1 className="page-title">Translations</h1>
        <p className="page-subtitle">Translate your documents into 16 languages.</p>
      </div>

      <div className="glass-card mb-6 rounded-2xl p-4 sm:p-6">
        <div className="mb-4 grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label htmlFor="translate-document" className="mb-2 block text-xs font-medium text-muted-foreground">Document</label>
            {loadingDocs ? (
              <Skeleton className="h-11 w-full" />
            ) : (
              <select
                id="translate-document"
                value={selectedDocId}
                onChange={(e) => setSelectedDocId(e.target.value)}
                className="field"
              >
                <option value="">Choose a document</option>
                {documents.map((doc) => (
                  <option key={doc.id} value={doc.id}>{doc.name}{doc.status !== 'processed' ? ' (not indexed)' : ''}</option>
                ))}
              </select>
            )}
          </div>

          <div>
            <label htmlFor="translate-language" className="mb-2 block text-xs font-medium text-muted-foreground">Target language</label>
            <select
              id="translate-language"
              value={targetLang}
              onChange={(e) => setTargetLang(e.target.value)}
              className="field"
            >
              {LANGUAGES.map((lang) => (
                <option key={lang} value={lang}>{lang}</option>
              ))}
            </select>
          </div>
        </div>

        <Button onClick={handleTranslate} disabled={loading || !selectedDoc}>
          {loading ? <><Loader2 className="h-4 w-4 animate-spin" />Translating…</> : <><Languages className="h-4 w-4" />Translate</>}
        </Button>
      </div>

      {error && (
        <div role="alert" className="mb-4 flex items-center gap-2 rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-400">
          <AlertCircle className="h-4 w-4 flex-shrink-0" />{error}
        </div>
      )}

      {notice && (
        <div className="mb-4 flex items-start gap-2 rounded-xl border border-yellow-500/20 bg-yellow-500/10 px-4 py-3 text-sm text-yellow-300">
          <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0" />{notice}
        </div>
      )}

      {loading && !result && (
        <div className="glass-card mb-6 space-y-3 rounded-2xl p-6" aria-label="Translating">
          <Skeleton className="h-4 w-1/3" />
          <Skeleton className="h-3 w-full" />
          <Skeleton className="h-3 w-11/12" />
          <Skeleton className="h-3 w-4/5" />
        </div>
      )}

      {result && (
        <div className="glass-card mb-6 rounded-2xl p-4 animate-fade-in sm:p-6" aria-live="polite">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="display-font text-lg font-semibold">Translation result ({targetLang})</h2>
            <div className="flex gap-2">
              <Button variant="secondary" className="!px-3 !py-1.5 text-xs" onClick={() => copyText(result)}>
                <Copy className="h-3.5 w-3.5" /> Copy
              </Button>
              <Button
                variant="secondary"
                className="!px-3 !py-1.5 text-xs"
                onClick={() => downloadTextFile(`translation-${targetLang}-${selectedDoc ? selectedDoc.name : 'document'}.md`, result)}
              >
                <Download className="h-3.5 w-3.5" /> Download
              </Button>
            </div>
          </div>
          <Markdown>{result}</Markdown>
        </div>
      )}

      <div>
        <h2 className="mb-4 display-font text-lg font-semibold">Previous translations</h2>
        {loadingTranslations ? (
          <div className="space-y-3">
            {[0, 1].map((i) => <Skeleton key={i} className="h-24" />)}
          </div>
        ) : translations.length === 0 ? (
          <EmptyState
            icon={Languages}
            title="No translations yet"
            description="Pick a document and a language above to make your first translation."
          />
        ) : (
          <div className="space-y-3">
            {translations.map((t) => {
              const name = docNameOf(t);
              return (
                <article key={t.id} className="glass-card rounded-xl p-4">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-sm font-medium">
                      <FileText className="h-3.5 w-3.5 text-primary" />{name}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-primary/10 px-2 py-0.5 text-xs text-primary">{t.target_language}</span>
                      <span className="flex items-center gap-1 text-xs text-muted-foreground">
                        <Clock className="h-3 w-3" />{new Date(t.created_at).toLocaleDateString()}
                      </span>
                      <button
                        type="button"
                        onClick={() => copyText(t.translated_text)}
                        aria-label={`Copy ${t.target_language} translation of ${name}`}
                        className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-tint/[0.06] hover:text-foreground"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => downloadTextFile(`translation-${t.target_language}-${name}.md`, t.translated_text)}
                        aria-label={`Download ${t.target_language} translation of ${name}`}
                        className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-tint/[0.06] hover:text-foreground"
                      >
                        <Download className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <p className="line-clamp-3 text-sm text-muted-foreground">{t.translated_text.slice(0, 300)}…</p>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
