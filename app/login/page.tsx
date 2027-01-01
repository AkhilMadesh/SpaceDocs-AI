'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { SaturnLogo } from '@/components/logo';
import { ThemeToggle } from '@/components/theme-toggle';
import { supabase } from '@/lib/supabase';
import {
  Mail, Lock, Eye, EyeOff, ArrowRight, CircleAlert as AlertCircle, Loader as Loader2,
  MessageSquare, Image as ImageIcon, Languages,
} from 'lucide-react';

function friendlyError(message: string): string {
  const text = message.toLowerCase();
  if (text.includes('invalid login credentials')) return 'The email or password is not correct.';
  if (text.includes('email not confirmed')) return 'Please confirm your email first. Check your inbox for the link.';
  if (text.includes('failed to fetch') || text.includes('network')) {
    return 'Cannot reach the server. Check your internet connection and try again.';
  }
  if (text.includes('too many requests') || text.includes('rate limit')) {
    return 'Too many tries. Wait a minute and try again.';
  }
  return message;
}

const highlights = [
  { icon: MessageSquare, text: 'Chat with citations and page numbers' },
  { icon: ImageIcon, text: 'Reads charts, pictures, and scanned pages' },
  { icon: Languages, text: 'Summaries and translation in 16 languages' },
];

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [emailError, setEmailError] = useState('');
  const [passwordError, setPasswordError] = useState('');

  const validateEmail = (val: string) => {
    if (!val) return 'Email is required';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)) return 'Please enter a valid email address';
    return '';
  };

  const validatePassword = (val: string) => {
    if (!val) return 'Password is required';
    if (val.length < 6) return 'Password must be at least 6 characters';
    return '';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const eErr = validateEmail(email);
    const pErr = validatePassword(password);
    setEmailError(eErr);
    setPasswordError(pErr);
    if (eErr || pErr) return;

    setLoading(true);
    setError('');

    try {
      const { data, error: authError } = await supabase.auth.signInWithPassword({ email, password });
      if (authError) {
        setError(friendlyError(authError.message));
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

          <h1 className="display-font mb-1.5 text-3xl font-bold">Welcome back</h1>
          <p className="mb-8 text-sm text-muted-foreground">Sign in to open your document workspace.</p>

          {error && (
            <div className="mb-5 flex items-start gap-2 rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-400 animate-fade-in">
              <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form className="space-y-4" onSubmit={handleSubmit} noValidate>
            <div>
              <label htmlFor="login-email" className="mb-1.5 block text-xs font-medium text-muted-foreground">Email</label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => { setEmail(e.target.value); if (emailError) setEmailError(''); if (error) setError(''); }}
                  onBlur={() => setEmailError(validateEmail(email))}
                  placeholder="you@example.com"
                  className={`field !pl-10 ${emailError ? '!border-red-500/60' : ''}`}
                />
              </div>
              {emailError && <p className="mt-1.5 flex items-center gap-1 text-xs text-red-400"><AlertCircle className="h-3 w-3" />{emailError}</p>}
            </div>
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label htmlFor="login-password" className="text-xs font-medium text-muted-foreground">Password</label>
                <Link href="/forgot-password" className="text-xs text-primary hover:underline">Forgot password?</Link>
              </div>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => { setPassword(e.target.value); if (passwordError) setPasswordError(''); if (error) setError(''); }}
                  onBlur={() => setPasswordError(validatePassword(password))}
                  placeholder="••••••••"
                  className={`field !pl-10 !pr-10 ${passwordError ? '!border-red-500/60' : ''}`}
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
              {passwordError && <p className="mt-1.5 flex items-center gap-1 text-xs text-red-400"><AlertCircle className="h-3 w-3" />{passwordError}</p>}
            </div>
            <button type="submit" disabled={loading} className="btn-primary w-full !py-2.5">
              {loading ? (
                <><Loader2 className="h-4 w-4 animate-spin" /> Signing in…</>
              ) : (
                <>Sign in <ArrowRight className="h-4 w-4" /></>
              )}
            </button>
          </form>

          <p className="mt-6 text-center text-xs text-muted-foreground">
            Do not have an account? <Link href="/signup" className="font-medium text-primary hover:underline">Create one</Link>
          </p>
        </div>
      </div>

      <div className="relative hidden flex-1 items-center justify-center overflow-hidden border-l border-tint/[0.07] space-bg p-12 lg:flex">
        <div className="pointer-events-none absolute inset-0 grid-bg" />
        <div className="relative z-10 max-w-md">
          <span className="badge mb-5 !px-3 !py-1 !text-xs">
            Built for students, teams, and researchers
          </span>
          <h2 className="display-font mb-4 text-4xl font-bold leading-tight">
            Read less. <span className="gradient-text">Understand more.</span>
          </h2>
          <p className="mb-8 leading-relaxed text-muted-foreground">
            One workspace for your PDFs, Word files, and notes. Ask questions and get answers tied to the source.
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
