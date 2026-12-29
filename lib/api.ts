import { supabase } from './supabase';

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';

export interface Citation {
  documentName: string;
  pageNumber: number | null;
}

export interface AIResult {
  answer: string;
  documentName?: string;
  citations?: Citation[];
  notice?: string;
  truncated?: boolean;
  leftOutChars?: number;
  summaryId?: string;
  translationId?: string;
}

export interface ChatHistoryItem {
  role: 'user' | 'assistant';
  content: string;
}

interface ChatPayload {
  action: 'chat' | 'summarize' | 'translate' | 'ping';
  message?: string;
  documentId?: string;
  targetLanguage?: string;
  history?: Array<{ role: string; content: string }>;
}

async function getAccessToken(): Promise<string> {
  const { data: { session }, error } = await supabase.auth.getSession();
  if (error) throw new Error('Could not check your session. Please try again.');
  if (!session?.access_token) throw new Error('Please sign in to continue.');
  return session.access_token;
}

async function readError(response: Response): Promise<Error> {
  const errData = await response.json().catch(() => ({} as { error?: string }));
  if (response.status === 401) {
    return new Error('Your session has expired. Please sign in again.');
  }
  if (response.status === 429) {
    return new Error(errData.error ?? 'You reached your daily AI limit. Please try again tomorrow.');
  }
  return new Error(errData.error ?? `Request failed (${response.status}). Please try again.`);
}

function sanitizeCitations(value: unknown): Citation[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const list: Citation[] = [];
  for (const item of value) {
    if (!item || typeof item !== 'object') continue;
    const doc = item as { documentName?: unknown; pageNumber?: unknown };
    if (typeof doc.documentName !== 'string' || !doc.documentName) continue;
    const page = typeof doc.pageNumber === 'number' && Number.isFinite(doc.pageNumber) ? doc.pageNumber : null;
    if (!list.some((c) => c.documentName === doc.documentName && c.pageNumber === page)) {
      list.push({ documentName: doc.documentName, pageNumber: page });
    }
  }
  return list.length > 0 ? list : undefined;
}

export { sanitizeCitations };

export interface PingResult {
  keyConfigured: boolean;
  textModel: string;
  textOk: boolean;
  textError?: string;
  visionModel: string;
  visionOk: boolean;
  visionError?: string;
}

/** Checks that the Groq key works and that the text and vision models answer. */
export async function pingAI(): Promise<PingResult> {
  const response = await postToAI({ action: 'ping' });
  if (!response.ok) throw await readError(response);
  const data = await response.json().catch(() => null as PingResult | null);
  if (!data || typeof data.textOk !== 'boolean') {
    throw new Error('Could not read the AI check result. Please try again.');
  }
  return data;
}

async function postToAI(payload: ChatPayload): Promise<Response> {
  const token = await getAccessToken();
  try {
    return await fetch(`${SUPABASE_URL}/functions/v1/chat-with-docs`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
  } catch {
    throw new Error('Could not reach the AI service. Check your connection and try again.');
  }
}

/** Non-streaming call, used for summaries and translations. */
export async function callAI(payload: ChatPayload): Promise<AIResult> {
  const response = await postToAI(payload);
  if (!response.ok) throw await readError(response);

  const data = await response.json().catch(() => ({} as AIResult));
  if (!data?.answer) throw new Error('No answer received from AI. Please try again.');
  return { ...data, citations: sanitizeCitations(data.citations) };
}

/**
 * Streams a chat answer. `onDelta` is called for each piece of text as it
 * arrives. Resolves with the full answer and its citations.
 */
export async function streamChat(
  payload: { message: string; documentId?: string; history?: ChatHistoryItem[] },
  onDelta: (delta: string) => void,
): Promise<AIResult> {
  const response = await postToAI({ ...payload, action: 'chat' });
  if (!response.ok) throw await readError(response);
  if (!response.body) throw new Error('This browser cannot show a live answer. Please use a current browser.');

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  const state: { answer: string; final: AIResult | null; error: string | null } = {
    answer: '',
    final: null,
    error: null,
  };
  let buffer = '';

  const handleBlock = (block: string) => {
    for (const line of block.split('\n')) {
      const trimmed = line.trim();
      if (!trimmed.startsWith('data:')) continue;
      const payloadText = trimmed.slice(5).trim();
      if (!payloadText || payloadText === '[DONE]') continue;

      let event: Record<string, unknown>;
      try {
        event = JSON.parse(payloadText) as Record<string, unknown>;
      } catch {
        continue;
      }

      if (typeof event.delta === 'string' && event.delta) {
        state.answer += event.delta;
        onDelta(event.delta);
      } else if (typeof event.error === 'string') {
        state.error = event.error;
      } else if (event.done === true) {
        state.final = {
          answer: typeof event.answer === 'string' && event.answer ? event.answer : state.answer,
          documentName: typeof event.documentName === 'string' ? event.documentName : undefined,
          citations: sanitizeCitations(event.citations),
        };
      }
    }
  };

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let index: number;
      while ((index = buffer.indexOf('\n\n')) !== -1) {
        const block = buffer.slice(0, index);
        buffer = buffer.slice(index + 2);
        handleBlock(block);
      }
    }
    if (buffer.trim()) handleBlock(buffer);
  } catch {
    reader.cancel().catch(() => {});
    throw new Error('The connection was interrupted. Please try again.');
  }

  if (state.error) throw new Error(state.error);
  if (state.final) return state.final;
  if (state.answer.trim()) return { answer: state.answer };
  throw new Error('No answer received from AI. Please try again.');
}
