'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { SaturnLogo } from '@/components/logo';
import { ThemeToggle } from '@/components/theme-toggle';
import { supabase } from '@/lib/supabase';
import {
  Mail, Lock, Eye, EyeOff, ArrowRight, CircleAlert as AlertCircle, Loader as Loader2, User,
  MessageSquare, Image as ImageIcon, Languages,
} from 'lucide-react';

function friendlyError(message: string): string {
  const text = message.toLowerCase();
  if (text.includes('already registered') || text.includes('already exists')) {
    return 'This email is already registered. Try to sign in instead.';
  }
  if (text.includes('password')) return 'The password is too weak. Use at least 6 characters.';
  if (text.includes('failed to fetch') || text.includes('network')) {
    return 'Cannot reach the server. Check your internet connection and try again.';
  }
  return message;
}

const highlights = [
  { icon: MessageSquare, text: 'Chat with citations and page numbers' },
  { icon: ImageIcon, text: 'Reads charts, pictures, and scanned pages' },
  { icon: Languages, text: 'Summaries and translation in 16 languages' },
];

export default function SignupPage() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [checkEmail, setCheckEmail] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) { setError('Please fill in all fields.'); return; }
    if (password.length < 6) { setError('Password must be at least 6 characters.'); return; }

    setLoading(true);
    setError('');

    try {
      const { data, error: authError } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { full_name: name } },
      });
      if (authError) { setError(friendlyError(authError.message)); setLoading(false); return; }
      if (data.user && !data.session) {
        // Email confirmation is on in Supabase.
        setCheckEmail(true);
        setLoading(false);
        return;
      }
      if (data.user) {
        router.push('/dashboard');
        router.refresh();
      }
    } catch {
      setError('Something went wrong. Please try again.');
      setLoading(false);
    }
  };

  return (
    <div className="relative flex min-h-screen">
      <div className="absolute right-4 top-4 z-20 sm:right-6 sm:top-6">
        <ThemeToggle />
      </div>
      <div className="flex flex-1 items-center justify-center px-6 py-12">
        <div className="w-full max-w-sm animate-fade-in">
          <Link href="/" className="mb-10 flex items-center gap-2.5">
            <SaturnLogo size={36} />
            <span className="text-lg font-bold display-font">SpaceDocs <span className="gradient-text">AI</span></span>
          </Link>

          {checkEmail ? (
            <div className="glass-card p-8 text-center">
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
                <Mail className="h-5 w-5" />
              </div>
              <h1 className="display-font mb-2 text-2xl font-bold">Check your email</h1>
              <p className="mb-6 text-sm text-muted-foreground">
                We sent a confirmation link to <span className="font-medium text-foreground">{email}</span>.
                Open the link, then sign in.
              </p>
              <Link href="/login" className="btn-primary w-full">Go to sign in</Link>
            </div>
          ) : (
            <>
              <h1 className="display-font mb-1.5 text-3xl font-bold">Create your account</h1>
              <p className="mb-8 text-sm text-muted-foreground">Start reading documents the smart way. It is free.</p>

              {error && (
                <div className="mb-5 flex items-start gap-2 rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-400 animate-fade-in">
                  <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <form className="space-y-4" onSubmit={handleSubmit} noValidate>
                <div>
                  <label htmlFor="signup-name" className="mb-1.5 block text-xs font-medium text-muted-foreground">Full name</label>
                  <div className="relative">
                    <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <input id="signup-name" type="text" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)}
                      placeholder="Your name" className="field !pl-10" />
                  </div>
                </div>
                <div>
                  <label htmlFor="signup-email" className="mb-1.5 block text-xs font-medium text-muted-foreground">Email</label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <input id="signup-email" type="email" autoComplete="email" value={email} onChange={(e) => { setEmail(e.target.value); if (error) setError(''); }}
                      placeholder="you@example.com" className="field !pl-10" />
                  </div>
                </div>
                <div>
                  <label htmlFor="signup-password" className="mb-1.5 block text-xs font-medium text-muted-foreground">Password</label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <input id="signup-password" type={showPassword ? 'text' : 'password'} autoComplete="new-password" value={password}
                      onChange={(e) => { setPassword(e.target.value); if (error) setError(''); }} placeholder="At least 6 characters"
                      className="field !pl-10 !pr-10" />
                    <button type="button" onClick={() => setShowPassword(!showPassword)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
                <button type="submit" disabled={loading} className="btn-primary w-full !py-2.5">
                  {loading ? <><Loader2 className="h-4 w-4 animate-spin" /> Creating account…</> : <>Create account <ArrowRight className="h-4 w-4" /></>}
                </button>
              </form>

              <p className="mt-6 text-center text-xs text-muted-foreground">
                Already have an account? <Link href="/login" className="font-medium text-primary hover:underline">Sign in</Link>
              </p>
            </>
          )}
        </div>
      </div>

      <div className="relative hidden flex-1 items-center justify-center overflow-hidden border-l border-tint/[0.07] space-bg p-12 lg:flex">
        <div className="pointer-events-none absolute inset-0 grid-bg" />
        <div className="relative z-10 max-w-md">
          <span className="badge mb-5 !px-3 !py-1 !text-xs">Your private document workspace</span>
          <h2 className="display-font mb-4 text-4xl font-bold leading-tight">
            Turn long files into <span className="gradient-text">clear answers.</span>
          </h2>
          <p className="mb-8 leading-relaxed text-muted-foreground">
            Upload your study notes, reports, or research papers. Ask questions and get answers with page citations.
          </p>
          <div className="space-y-3">
            {highlights.map((f) => (
              <div key={f.text} className="glass-card flex items-center gap-3 px-4 py-3.5">
                <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <f.icon className="h-4 w-4" />
                </div>
                <span className="text-sm">{f.text}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
