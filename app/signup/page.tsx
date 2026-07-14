'use client';

import { useState, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { SaturnLogo } from '@/components/logo';
import { supabase } from '@/lib/supabase';
import { Mail, Lock, Eye, EyeOff, ArrowRight, CircleAlert as AlertCircle, Loader as Loader2, User, Check } from 'lucide-react';

export default function SignupPage() {
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [nameError, setNameError] = useState('');
  const [emailError, setEmailError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [agreedError, setAgreedError] = useState('');

  const strength = useMemo(() => {
    let s = 0;
    if (password.length >= 8) s++;
    if (/[A-Z]/.test(password)) s++;
    if (/[0-9]/.test(password)) s++;
    if (/[^A-Za-z0-9]/.test(password)) s++;
    return s;
  }, [password]);

  const strengthLabel = ['Too weak', 'Weak', 'Fair', 'Good', 'Strong'][strength];
  const strengthColor = ['bg-red-500', 'bg-orange-500', 'bg-yellow-500', 'bg-blue-500', 'bg-green-500'][strength];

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

  const validateName = (val: string) => {
    if (!val) return 'Name is required';
    if (val.length < 2) return 'Name must be at least 2 characters';
    return '';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const nErr = validateName(name);
    const eErr = validateEmail(email);
    const pErr = validatePassword(password);
    const aErr = agreed ? '' : 'You must agree to the terms';

    setNameError(nErr);
    setEmailError(eErr);
    setPasswordError(pErr);
    setAgreedError(aErr);
    if (nErr || eErr || pErr || aErr) return;

    setLoading(true);
    setError('');

    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { full_name: name } },
      });
      if (error) {
        setError(error.message);
        setLoading(false);
        return;
      }
      if (data.user) {
        router.push('/dashboard');
      }
    } catch {
      setError('An unexpected error occurred. Please try again.');
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex">
      <div className="flex-1 flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-sm">
          <Link href="/" className="flex items-center gap-2.5 mb-10">
            <SaturnLogo size={36} />
            <span className="text-lg font-bold display-font">SpaceDocs <span className="gradient-text">AI</span></span>
          </Link>

          <h1 className="text-2xl font-bold mb-1 display-font">Create your account</h1>
          <p className="text-sm text-muted-foreground mb-8">Start chatting with your documents for free</p>

          {error && (
            <div className="flex items-center gap-2 px-4 py-3 rounded-xl bg-red-500/10 border border-red-500/20 text-sm text-red-400 mb-4 animate-fade-in">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              {error}
            </div>
          )}

          <form className="space-y-4" onSubmit={handleSubmit}>
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Full Name</label>
              <div className="relative">
                <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <input
                  type="text"
                  value={name}
                  onChange={(e) => { setName(e.target.value); if (nameError) setNameError(''); if (error) setError(''); }}
                  onBlur={() => setNameError(validateName(name))}
                  placeholder="John Doe"
                  className={`w-full pl-10 pr-4 py-2.5 rounded-lg bg-secondary/50 border text-sm placeholder:text-muted-foreground/50 focus:outline-none transition-colors ${nameError ? 'border-red-500/50 focus:border-red-500' : 'border-border focus:border-primary'}`}
                />
              </div>
              {nameError && <p className="text-xs text-red-400 mt-1.5 flex items-center gap-1"><AlertCircle className="w-3 h-3" />{nameError}</p>}
            </div>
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
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Password</label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => { setPassword(e.target.value); if (passwordError) setPasswordError(''); if (error) setError(''); }}
                  onBlur={() => setPasswordError(validatePassword(password))}
                  placeholder="••••••••"
                  className={`w-full pl-10 pr-10 py-2.5 rounded-lg bg-secondary/50 border text-sm placeholder:text-muted-foreground/50 focus:outline-none transition-colors ${passwordError ? 'border-red-500/50 focus:border-red-500' : 'border-border focus:border-primary'}`}
                />
                <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {passwordError ? (
                <p className="text-xs text-red-400 mt-1.5 flex items-center gap-1"><AlertCircle className="w-3 h-3" />{passwordError}</p>
              ) : password.length > 0 ? (
                <div className="mt-2">
                  <div className="flex gap-1">
                    {[0, 1, 2, 3].map((i) => (
                      <div key={i} className={`flex-1 h-1 rounded-full ${i < strength ? strengthColor : 'bg-border'}`} />
                    ))}
                  </div>
                  <span className="text-[10px] text-muted-foreground mt-1 block">{strengthLabel}</span>
                </div>
              ) : null}
            </div>
            <div>
              <label className="flex items-start gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={agreed}
                  onChange={(e) => { setAgreed(e.target.checked); if (agreedError) setAgreedError(''); }}
                  className="w-4 h-4 rounded border-border bg-secondary accent-primary mt-0.5"
                />
                <span className="text-xs text-muted-foreground">I agree to the <a href="#" className="text-primary hover:underline">Terms of Service</a> and <a href="#" className="text-primary hover:underline">Privacy Policy</a></span>
              </label>
              {agreedError && <p className="text-xs text-red-400 mt-1.5 flex items-center gap-1"><AlertCircle className="w-3 h-3" />{agreedError}</p>}
            </div>
            <button
              type="submit"
              disabled={loading}
              className="flex items-center justify-center gap-2 w-full py-2.5 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 transition-colors disabled:opacity-60"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Creating account...
                </>
              ) : (
                <>
                  Create Account
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          <p className="text-center text-xs text-muted-foreground mt-6">
            Already have an account? <Link href="/login" className="text-primary hover:underline">Sign in</Link>
          </p>
        </div>
      </div>

      <div className="hidden lg:flex flex-1 space-bg items-center justify-center p-12 relative overflow-hidden">
        <div className="absolute inset-0 star-bg opacity-20" />
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-primary/10 rounded-full blur-[100px]" />
        <div className="relative z-10 max-w-md">
          <h2 className="text-3xl font-bold mb-4 leading-tight display-font">The intelligent way to work with documents.</h2>
          <p className="text-muted-foreground mb-8">Upload, chat, summarize, translate, and analyze your documents with AI-powered precision.</p>
          <div className="space-y-3">
            {['Document chat with citations', 'Multilingual translation (16+ languages)', 'Smart summaries & key insights', 'Multi-document comparison'].map((feat) => (
              <div key={feat} className="flex items-center gap-3 glass-card rounded-xl px-4 py-3">
                <div className="w-2 h-2 rounded-full bg-primary flex-shrink-0" />
                <span className="text-sm">{feat}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
