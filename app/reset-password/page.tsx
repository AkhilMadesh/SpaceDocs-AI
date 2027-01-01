'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { SaturnLogo } from '@/components/logo';
import { ThemeToggle } from '@/components/theme-toggle';
import { supabase } from '@/lib/supabase';
import { friendlyError } from '@/lib/errors';
import { Lock, Eye, EyeOff, ArrowRight, CircleAlert as AlertCircle, Loader as Loader2, CheckCircle2 } from 'lucide-react';

export default function ResetPasswordPage() {
  const [checking, setChecking] = useState(true);
  const [hasSession, setHasSession] = useState(false);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  useEffect(() => {
    let active = true;

    // The /auth/confirm route turns the email link into a session first.
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!active) return;
      setHasSession(Boolean(session));
      setChecking(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if ((event === 'PASSWORD_RECOVERY' || event === 'SIGNED_IN') && session) {
        setHasSession(true);
        setChecking(false);
      }
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 6) { setError('Use at least 6 characters for the new password.'); return; }
    if (password !== confirm) { setError('The two passwords do not match.'); return; }

    setLoading(true);
    setError('');
    try {
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) {
        setError(friendlyError(updateError.message));
        setLoading(false);
        return;
      }
      setDone(true);
    } catch {
      setError('Something went wrong. Please try again.');
    }
    setLoading(false);
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center px-6 py-12">
      <div className="absolute right-4 top-4 z-20 sm:right-6 sm:top-6">
        <ThemeToggle />
      </div>
      <div id="main-content" className="w-full max-w-sm animate-fade-in">
        <Link href="/" className="mb-10 flex items-center justify-center gap-2.5">
          <SaturnLogo size={36} />
          <span className="text-lg font-bold display-font">SpaceDocs <span className="gradient-text">AI</span></span>
        </Link>

        {checking ? (
          <div className="flex justify-center py-10">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            <span className="sr-only">Checking your reset link</span>
          </div>
        ) : done ? (
          <div className="glass-card p-8 text-center">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <h1 className="display-font mb-2 text-2xl font-bold">Password changed</h1>
            <p className="mb-6 text-sm text-muted-foreground">Your new password is ready. You can open your workspace now.</p>
            <Link href="/dashboard" className="btn-primary w-full">Go to dashboard</Link>
          </div>
        ) : !hasSession ? (
          <div className="glass-card p-8 text-center">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-red-500/10 text-red-400">
              <AlertCircle className="h-5 w-5" />
            </div>
            <h1 className="display-font mb-2 text-2xl font-bold">Link is not valid</h1>
            <p className="mb-6 text-sm text-muted-foreground">
              This reset link is old or was already used. Ask for a new link and try again.
            </p>
            <Link href="/forgot-password" className="btn-primary w-full">Request a new link</Link>
          </div>
        ) : (
          <>
            <h1 className="display-font mb-1.5 text-center text-3xl font-bold">Choose a new password</h1>
            <p className="mb-8 text-center text-sm text-muted-foreground">Use at least 6 characters.</p>

            {error && (
              <div role="alert" className="mb-5 flex items-start gap-2 rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-400 animate-fade-in">
                <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form className="space-y-4" onSubmit={handleSubmit} noValidate>
              <div>
                <label htmlFor="new-password" className="mb-1.5 block text-xs font-medium text-muted-foreground">New password</label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <input
                    id="new-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => { setPassword(e.target.value); if (error) setError(''); }}
                    placeholder="At least 6 characters"
                    className="field !pl-10 !pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
              <div>
                <label htmlFor="confirm-password" className="mb-1.5 block text-xs font-medium text-muted-foreground">Repeat new password</label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <input
                    id="confirm-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={confirm}
                    onChange={(e) => { setConfirm(e.target.value); if (error) setError(''); }}
                    placeholder="Type it again"
                    className="field !pl-10"
                  />
                </div>
              </div>
              <button type="submit" disabled={loading} className="btn-primary w-full !py-2.5">
                {loading ? <><Loader2 className="h-4 w-4 animate-spin" /> Saving…</> : <>Save new password <ArrowRight className="h-4 w-4" /></>}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
