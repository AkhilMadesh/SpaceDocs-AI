'use client';

import { useState } from 'react';
import Link from 'next/link';
import { SaturnLogo } from '@/components/logo';
import { supabase } from '@/lib/supabase';
import { Mail, ArrowRight, ArrowLeft, CircleAlert as AlertCircle, Loader as Loader2, CircleCheck as CheckCircle } from 'lucide-react';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [emailError, setEmailError] = useState('');

  const validateEmail = (val: string) => {
    if (!val) return 'Email is required';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)) return 'Please enter a valid email address';
    return '';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const eErr = validateEmail(email);
    setEmailError(eErr);
    if (eErr) return;

    setLoading(true);
    setError('');

    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/login`,
      });
      if (error) {
        setError(error.message);
        setLoading(false);
        return;
      }
      setSent(true);
      setLoading(false);
    } catch {
      setError('An unexpected error occurred. Please try again.');
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen space-bg flex items-center justify-center px-6 py-12 relative overflow-hidden">
      <div className="absolute inset-0 star-bg opacity-20" />
      <div className="absolute top-1/4 left-1/3 w-96 h-96 bg-primary/10 rounded-full blur-[100px]" />
      <div className="relative z-10 w-full max-w-sm">
        <Link href="/" className="flex items-center gap-2.5 mb-10 justify-center">
          <SaturnLogo size={36} />
          <span className="text-lg font-bold display-font">SpaceDocs <span className="gradient-text">AI</span></span>
        </Link>

        {!sent ? (
          <>
            <h1 className="text-2xl font-bold mb-1 text-center display-font">Reset your password</h1>
            <p className="text-sm text-muted-foreground mb-8 text-center">Enter your email and we&apos;ll send you a reset link</p>
            {error && (
              <div className="flex items-center gap-2 px-4 py-3 rounded-xl bg-red-500/10 border border-red-500/20 text-sm text-red-400 mb-4 animate-fade-in">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                {error}
              </div>
            )}
            <form className="space-y-4" onSubmit={handleSubmit}>
              <div>
                <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Email</label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => { setEmail(e.target.value); if (emailError) setEmailError(''); if (error) setError(''); }}
                    onBlur={() => setEmailError(validateEmail(email))}
                    placeholder="you@company.com"
                    className={`w-full pl-10 pr-4 py-2.5 rounded-lg bg-secondary/50 border text-sm placeholder:text-muted-foreground/50 focus:outline-none transition-colors ${emailError ? 'border-red-500/50 focus:border-red-500' : 'border-border focus:border-primary'}`}
                  />
                </div>
                {emailError && <p className="text-xs text-red-400 mt-1.5 flex items-center gap-1"><AlertCircle className="w-3 h-3" />{emailError}</p>}
              </div>
              <button type="submit" disabled={loading} className="flex items-center justify-center gap-2 w-full py-2.5 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 transition-colors disabled:opacity-60">
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Sending...
                  </>
                ) : (
                  <>
                    Send Reset Link
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>
          </>
        ) : (
          <div className="text-center glass-card rounded-2xl p-8">
            <div className="w-14 h-14 rounded-full bg-green-500/20 flex items-center justify-center mx-auto mb-4">
              <CheckCircle className="w-7 h-7 text-green-400" />
            </div>
            <h1 className="text-xl font-bold mb-2 display-font">Check your email</h1>
            <p className="text-sm text-muted-foreground mb-6">We&apos;ve sent a password reset link to {email}</p>
            <button onClick={() => { setSent(false); setEmail(''); }} className="text-sm text-primary hover:underline">Resend email</button>
          </div>
        )}

        <div className="text-center mt-6">
          <Link href="/login" className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors">
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to sign in
          </Link>
        </div>
      </div>
    </div>
  );
}
