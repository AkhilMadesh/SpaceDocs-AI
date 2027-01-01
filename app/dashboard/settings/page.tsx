'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { pingAI, type PingResult } from '@/lib/api';
import { Loader2, CheckCircle2, AlertCircle, Sun, Moon } from 'lucide-react';
import { useTheme, type Theme } from '@/components/theme-toggle';

export default function SettingsPage() {
  const [email, setEmail] = useState('');
  const [pinging, setPinging] = useState(false);
  const [ping, setPing] = useState<PingResult | null>(null);
  const [pingError, setPingError] = useState('');
  const { theme, setTheme } = useTheme();

  const themeOptions: Array<{ id: Theme; label: string; hint: string; icon: typeof Sun; swatch: string }> = [
    { id: 'dark', label: 'Dark mode', hint: 'Deep space colors', icon: Moon, swatch: 'theme-swatch-dark' },
    { id: 'light', label: 'Light mode', hint: 'Clean and bright', icon: Sun, swatch: 'theme-swatch-light' },
  ];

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
    <div className="mx-auto max-w-2xl p-8">
      <div className="mb-8">
        <p className="mb-1 text-xs font-medium uppercase tracking-widest text-primary">Account</p>
        <h1 className="page-title">Settings</h1>
        <p className="page-subtitle">Your account and AI service status.</p>
      </div>

      <div className="glass-card mb-6 space-y-4 p-6">
        <h2 className="display-font text-base font-semibold">Profile</h2>
        <div>
          <label className="mb-1.5 block text-xs font-medium text-muted-foreground">Email</label>
          <input type="email" value={email} disabled className="field opacity-70" />
        </div>
      </div>

      <div className="glass-card mb-6 space-y-4 p-6">
        <div>
          <h2 className="display-font text-base font-semibold">Appearance</h2>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            Choose a light or dark look. The app saves your choice on this device.
          </p>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {themeOptions.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setTheme(opt.id)}
              aria-pressed={theme === opt.id}
              className="theme-option"
            >
              <span className={`theme-swatch ${opt.swatch}`} />
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1.5 font-medium">
                  <opt.icon className="h-3.5 w-3.5" />{opt.label}
                </span>
                <span className="mt-0.5 block text-xs text-muted-foreground">{opt.hint}</span>
              </span>
              {theme === opt.id && <CheckCircle2 className="h-4 w-4 flex-shrink-0 text-primary" />}
            </button>
          ))}
        </div>
      </div>

      <div className="glass-card space-y-4 p-6">
        <div>
          <h2 className="display-font text-base font-semibold">AI service</h2>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            Check that the Groq API key works. The text model writes answers, summaries, and translations.
            The image reader reads charts, pictures, and scanned pages in PDF and Word files.
          </p>
        </div>

        <button
          onClick={checkAI}
          disabled={pinging}
          className="btn-primary"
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
