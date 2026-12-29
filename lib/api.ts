import { supabase } from './supabase';

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';

export async function callAI(payload: {
  action: 'chat' | 'summarize' | 'translate';
  message?: string;
  documentId?: string;
  targetLanguage?: string;
  history?: Array<{ role: string; content: string }>;
}) {
  const { data: { session }, error: sessionError } = await supabase.auth.getSession();

  if (sessionError) {
    throw new Error('Could not check your session. Please try again.');
  }
  if (!session?.access_token) {
    throw new Error('Please sign in to continue.');
  }

  const response = await fetch(`${SUPABASE_URL}/functions/v1/chat-with-docs`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${session.access_token}`,
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const errData = await response.json().catch(() => ({} as { error?: string }));

    if (response.status === 401) {
      throw new Error('Your session has expired. Please sign in again.');
    }
    if (response.status === 429) {
      throw new Error(errData.error ?? 'You reached your daily AI limit. Please try again tomorrow.');
    }
    throw new Error(errData.error ?? `Request failed (${response.status}). Please try again.`);
  }

  const data = await response.json();
  if (!data.answer) throw new Error('No answer received from AI. Please try again.');
  return data;
}
