'use client';

import { useState } from 'react';
import Link from 'next/link';
import { SaturnLogo } from '@/components/logo';
import { supabase } from '@/lib/supabase';
import { Mail, ArrowRight, CircleAlert as AlertCircle, Loader as Loader2, CheckCircle } from 'lucide-react';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) { setError('Email is required'); return; }
    setLoading(true);
    setError('');
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email);
      if (error) { setError(error.message); setLoading(false); return; }
      setSent(true);
      setLoading(false);
    } catch {
      setError('An unexpected error occurred.');
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-6 py-12 space-bg">
      <div className="w-full max-w-sm">
        <Link href="/" className="flex items-center gap-2.5 mb-10 justify-center">
          <SaturnLogo size={36} />
          <span className="text-lg font-bold display-font">SpaceDocs <span className="gradient-text">AI</span></span>
        </Link>

        {sent ? (
          <div className="text-center">
            <CheckCircle className="w-12 h-12 text-primary mx-auto mb-4" />
            <h1 className="text-xl font-bold mb-2 display-font">Check your email</h1>
            <p className="text-sm text-muted-foreground mb-6">We&apos;ve sent a password reset link to {email}.</p>
            <Link href="/login" className="text-sm text-primary hover:underline">Back to sign in</Link>
          </div>
        ) : (
          <>
            <h1 className="text-2xl font-bold mb-1 display-font text-center">Reset password</h1>
            <p className="text-sm text-muted-foreground mb-8 text-center">Enter your email to receive a reset link</p>

            {error && (
              <div className="flex items-center gap-2 px-4 py-3 rounded-xl bg-red-500/10 border border-red-500/20 text-sm text-red-400 mb-4">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />{error}
              </div>
            )}

            <form className="space-y-4" onSubmit={handleSubmit}>
              <div>
                <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Email</label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com"
                    className="w-full pl-10 pr-4 py-2.5 rounded-lg bg-secondary/50 border border-border text-sm placeholder:text-muted-foreground/50 focus:outline-none focus:border-primary transition-colors" />
                </div>
              </div>
              <button type="submit" disabled={loading}
                className="flex items-center justify-center gap-2 w-full py-2.5 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 transition-colors disabled:opacity-60">
                {loading ? <><Loader2 className="w-4 h-4 animate-spin" />Sending...</> : <>Send Reset Link <ArrowRight className="w-4 h-4" /></>}
              </button>
            </form>

            <p className="text-center text-xs text-muted-foreground mt-6">
              <Link href="/login" className="text-primary hover:underline">Back to sign in</Link>
            </p>
          </>
        )}
      </div>
    </div>
  );
}
