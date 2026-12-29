'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { pingAI, type PingResult } from '@/lib/api';
import { Loader2, CheckCircle2, AlertCircle } from 'lucide-react';

export default function SettingsPage() {
  const [email, setEmail] = useState('');
  const [pinging, setPinging] = useState(false);
  const [ping, setPing] = useState<PingResult | null>(null);
  const [pingError, setPingError] = useState('');

  useEffect(() => {
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) setEmail(user.email ?? '');
    })();
  }, []);

  const checkAI = async () => {
    setPinging(true);
    setPingError('');
    setPing(null);
    try {
      setPing(await pingAI());
    } catch (err) {
      setPingError(err instanceof Error ? err.message : 'Could not check the AI service. Please try again.');
    } finally {
      setPinging(false);
    }
  };

  return (
    <div className="p-8 max-w-2xl">
      <h1 className="text-2xl font-bold mb-1 display-font">Settings</h1>
      <p className="text-sm text-muted-foreground mb-8">Manage your account</p>

      <div className="glass-card rounded-2xl p-6 space-y-4 mb-6">
        <div>
          <label className="text-xs font-medium text-muted-foreground block mb-1.5">Email</label>
          <input type="email" value={email} disabled className="w-full px-4 py-2.5 rounded-lg bg-secondary/50 border border-border text-sm" />
        </div>
      </div>

      <div className="glass-card rounded-2xl p-6 space-y-4">
        <div>
          <h2 className="text-sm font-semibold">AI service</h2>
          <p className="text-xs text-muted-foreground mt-1">
            Check that the Groq API key works. The text model writes answers, summaries, and translations.
            The image reader reads charts, pictures, and scanned pages in PDF and Word files.
          </p>
        </div>

        <button
          onClick={checkAI}
          disabled={pinging}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-white text-sm font-medium disabled:opacity-60"
        >
          {pinging && <Loader2 className="w-4 h-4 animate-spin" />}
          {pinging ? 'Checking…' : 'Check AI connection'}
        </button>

        {pingError && <p className="text-xs text-red-400">{pingError}</p>}

        {ping && (
          <div className="space-y-3 text-xs">
            {!ping.keyConfigured && (
              <p className="text-red-400">The Groq_API_Key secret is missing in Supabase Edge Function secrets.</p>
            )}
            <div className="flex items-start gap-2">
              {ping.textOk
                ? <CheckCircle2 className="w-4 h-4 text-green-400 flex-shrink-0" />
                : <AlertCircle className="w-4 h-4 text-red-400 flex-shrink-0" />}
              <div>
                <p>Text model: {ping.textModel}</p>
                <p className={ping.textOk ? 'text-green-400' : 'text-red-400'}>
                  {ping.textOk ? 'Works.' : ping.textError ?? 'Did not answer.'}
                </p>
              </div>
            </div>
            <div className="flex items-start gap-2">
              {ping.visionOk
                ? <CheckCircle2 className="w-4 h-4 text-green-400 flex-shrink-0" />
                : <AlertCircle className="w-4 h-4 text-red-400 flex-shrink-0" />}
              <div>
                <p>Image reader: {ping.visionModel}</p>
                <p className={ping.visionOk ? 'text-green-400' : 'text-red-400'}>
                  {ping.visionOk
                    ? 'Works.'
                    : `${ping.visionError ?? 'Did not answer.'} New uploads still index their text, but pictures and charts are skipped.`}
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
