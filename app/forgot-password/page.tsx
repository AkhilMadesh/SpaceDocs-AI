'use client';

import { useState } from 'react';
import Link from 'next/link';
import { SaturnLogo } from '@/components/logo';
import { ThemeToggle } from '@/components/theme-toggle';
import { supabase } from '@/lib/supabase';
import { friendlyError } from '@/lib/errors';
import { Mail, ArrowRight, CircleAlert as AlertCircle, Loader as Loader2, CheckCircle } from 'lucide-react';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) { setError('Email is required'); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { setError('Please enter a valid email address.'); return; }
    setLoading(true);
    setError('');
    try {
      // The link goes to /auth/confirm, which starts a session and sends the
      // user to /reset-password to finish.
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/auth/confirm?next=/reset-password`,
      });
      if (resetError) { setError(friendlyError(resetError.message)); setLoading(false); return; }
      setSent(true);
      setLoading(false);
    } catch {
      setError('Something went wrong. Please try again.');
      setLoading(false);
    }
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

        {sent ? (
          <div className="glass-card p-8 text-center">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
              <CheckCircle className="h-5 w-5" />
            </div>
            <h1 className="display-font mb-2 text-2xl font-bold">Check your email</h1>
            <p className="mb-6 text-sm text-muted-foreground">
              We sent a password reset link to <span className="font-medium text-foreground">{email}</span>.
              Open the link, then choose a new password.
            </p>
            <Link href="/login" className="btn-primary w-full">Back to sign in</Link>
          </div>
        ) : (
          <>
            <h1 className="display-font mb-1.5 text-center text-3xl font-bold">Reset password</h1>
            <p className="mb-8 text-center text-sm text-muted-foreground">Enter your email to get a reset link.</p>

            {error && (
              <div role="alert" className="mb-5 flex items-start gap-2 rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-400">
                <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form className="space-y-4" onSubmit={handleSubmit} noValidate>
              <div>
                <label htmlFor="reset-email" className="mb-1.5 block text-xs font-medium text-muted-foreground">Email</label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <input id="reset-email" type="email" autoComplete="email" value={email}
                    onChange={(e) => { setEmail(e.target.value); if (error) setError(''); }}
                    placeholder="you@example.com" className="field !pl-10" />
                </div>
              </div>
              <button type="submit" disabled={loading} className="btn-primary w-full !py-2.5">
                {loading ? <><Loader2 className="h-4 w-4 animate-spin" /> Sending…</> : <>Send reset link <ArrowRight className="h-4 w-4" /></>}
              </button>
            </form>

            <p className="mt-6 text-center text-xs text-muted-foreground">
              <Link href="/login" className="text-primary hover:underline">Back to sign in</Link>
            </p>
          </>
        )}
      </div>
    </div>
  );
}
