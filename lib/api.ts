import { supabase } from './supabase';

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.VITE_SUPABASE_URL ?? '';
const ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? process.env.VITE_SUPABASE_ANON_KEY ?? '';

export async function callAI(payload: {
  action: 'chat' | 'summarize' | 'translate';
  message?: string;
  documentId?: string;
  targetLanguage?: string;
  history?: Array<{ role: string; content: string }>;
}) {
  const { data: { session } } = await supabase.auth.getSession();
  const token = session?.access_token ?? ANON_KEY;

  const response = await fetch(`${SUPABASE_URL}/functions/v1/chat-with-docs`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    throw new Error(errData.error ?? `Request failed (${response.status})`);
  }

  const data = await response.json();
  if (!data.answer) throw new Error('No answer received from AI');
  return data;
}
