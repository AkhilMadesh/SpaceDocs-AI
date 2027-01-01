'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { pingAI, type PingResult } from '@/lib/api';
import { friendlyError } from '@/lib/errors';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { useToast } from '@/components/ui/toast';
import { PageTitle } from '@/components/page-title';
import {
  Loader2, CheckCircle2, AlertCircle, Sun, Moon, Trash2, KeyRound, UserRound,
} from 'lucide-react';
import { useTheme, type Theme } from '@/components/theme-toggle';

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';

export default function SettingsPage() {
  const router = useRouter();
  const { toast } = useToast();
  const { theme, setTheme } = useTheme();

  // Profile
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [savingName, setSavingName] = useState(false);
  const [loadingProfile, setLoadingProfile] = useState(true);

  // Password
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  // Delete account
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  // AI check
  const [pinging, setPinging] = useState(false);
  const [ping, setPing] = useState<PingResult | null>(null);
  const [pingError, setPingError] = useState('');

  const themeOptions: Array<{ id: Theme; label: string; hint: string; icon: typeof Sun; swatch: string }> = [
    { id: 'dark', label: 'Dark mode', hint: 'Deep space colors', icon: Moon, swatch: 'theme-swatch-dark' },
    { id: 'light', label: 'Light mode', hint: 'Clean and bright', icon: Sun, swatch: 'theme-swatch-light' },
  ];

  useEffect(() => {
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { setLoadingProfile(false); return; }
      setEmail(user.email ?? '');
      setName((user.user_metadata?.full_name as string | undefined) ?? '');

      // The profiles table holds the saved name. It can be empty on old accounts.
      const { data } = await supabase.from('profiles').select('name').eq('id', user.id).maybeSingle();
      if (data?.name) setName(data.name);
      setLoadingProfile(false);
    })();
  }, []);

  const saveName = async () => {
    const clean = name.trim();
    if (clean.length > 80) { toast('The name is too long. Use 80 characters or less.', 'error'); return; }
    setSavingName(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { toast('Please sign in to continue.', 'error'); return; }

      const { error: profileError } = await supabase
        .from('profiles')
        .upsert({ id: user.id, name: clean, updated_at: new Date().toISOString() });
      if (profileError) throw profileError;

      const { error: authError } = await supabase.auth.updateUser({ data: { full_name: clean } });
      if (authError) throw authError;

      toast('Your name is saved.');
    } catch (err) {
      toast(friendlyError(err instanceof Error ? err.message : ''), 'error');
    } finally {
      setSavingName(false);
    }
  };

  const savePassword = async () => {
    if (newPassword.length < 6) { toast('Use at least 6 characters for the new password.', 'error'); return; }
    if (newPassword !== confirmPassword) { toast('The two passwords do not match.', 'error'); return; }
    setSavingPassword(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) { toast(friendlyError(error.message), 'error'); return; }
      setNewPassword('');
      setConfirmPassword('');
      toast('Your password is changed.');
    } catch {
      toast('Something went wrong. Please try again.', 'error');
    } finally {
      setSavingPassword(false);
    }
  };

  const deleteAccount = async () => {
    setDeleteError('');
    if (deleteConfirm.trim().toUpperCase() !== 'DELETE') {
      setDeleteError('Type DELETE to confirm.');
      return;
    }
    setDeleting(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) {
        setDeleteError('Your session has expired. Please sign in again.');
        setDeleting(false);
        return;
      }
      const response = await fetch(`${SUPABASE_URL}/functions/v1/delete-account`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`,
        },
      });
      const data = await response.json().catch(() => ({} as { error?: string }));
      if (!response.ok) {
        setDeleteError(data.error ?? 'Could not delete your account. Please try again.');
        setDeleting(false);
        return;
      }
      await supabase.auth.signOut();
      router.replace('/');
      router.refresh();
    } catch {
      setDeleteError('Cannot reach the server. Check your internet connection and try again.');
      setDeleting(false);
    }
  };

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
    <div className="mx-auto max-w-2xl p-4 sm:p-8">
      <PageTitle title="Settings" />
      <div className="mb-8">
        <p className="mb-1 text-xs font-medium uppercase tracking-widest text-primary">Account</p>
        <h1 className="page-title">Settings</h1>
        <p className="page-subtitle">Your account, look, and AI service status.</p>
      </div>

      <section className="glass-card mb-6 space-y-4 p-5 sm:p-6" aria-labelledby="settings-profile">
        <div className="flex items-center gap-2">
          <UserRound className="h-4 w-4 text-primary" />
          <h2 id="settings-profile" className="display-font text-base font-semibold">Profile</h2>
        </div>
        <div>
          <label htmlFor="settings-email" className="mb-1.5 block text-xs font-medium text-muted-foreground">Email</label>
          <Input id="settings-email" type="email" value={email} disabled className="opacity-70" />
        </div>
        <div>
          <label htmlFor="settings-name" className="mb-1.5 block text-xs font-medium text-muted-foreground">Name</label>
          <Input
            id="settings-name"
            type="text"
            autoComplete="name"
            value={name}
            maxLength={80}
            disabled={loadingProfile}
            onChange={(e) => setName(e.target.value)}
            placeholder="Your name"
          />
        </div>
        <Button onClick={saveName} disabled={savingName || loadingProfile}>
          {savingName && <Loader2 className="h-4 w-4 animate-spin" />}
          {savingName ? 'Saving…' : 'Save name'}
        </Button>
      </section>

      <section className="glass-card mb-6 space-y-4 p-5 sm:p-6" aria-labelledby="settings-password">
        <div className="flex items-center gap-2">
          <KeyRound className="h-4 w-4 text-primary" />
          <h2 id="settings-password" className="display-font text-base font-semibold">Password</h2>
        </div>
        <div>
          <label htmlFor="settings-new-password" className="mb-1.5 block text-xs font-medium text-muted-foreground">New password</label>
          <Input
            id="settings-new-password"
            type="password"
            autoComplete="new-password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="At least 6 characters"
          />
        </div>
        <div>
          <label htmlFor="settings-confirm-password" className="mb-1.5 block text-xs font-medium text-muted-foreground">Repeat new password</label>
          <Input
            id="settings-confirm-password"
            type="password"
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Type it again"
          />
        </div>
        <Button onClick={savePassword} disabled={savingPassword || !newPassword || !confirmPassword}>
          {savingPassword && <Loader2 className="h-4 w-4 animate-spin" />}
          {savingPassword ? 'Saving…' : 'Change password'}
        </Button>
      </section>

      <section className="glass-card mb-6 space-y-4 p-5 sm:p-6" aria-labelledby="settings-appearance">
        <div>
          <h2 id="settings-appearance" className="display-font text-base font-semibold">Appearance</h2>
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
      </section>

      <section className="glass-card mb-6 space-y-4 p-5 sm:p-6" aria-labelledby="settings-ai">
        <div>
          <h2 id="settings-ai" className="display-font text-base font-semibold">AI service</h2>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            Check that the Groq API key works. The text model writes answers, summaries, and translations.
            The image reader reads charts, pictures, and scanned pages in PDF and Word files.
          </p>
        </div>

        <Button onClick={checkAI} disabled={pinging}>
          {pinging && <Loader2 className="w-4 h-4 animate-spin" />}
          {pinging ? 'Checking…' : 'Check AI connection'}
        </Button>

        {pingError && <p role="alert" className="text-xs text-red-400">{pingError}</p>}

        {ping && (
          <div className="space-y-3 text-xs" aria-live="polite">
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
      </section>

      <section className="glass-card space-y-3 border-red-500/20 p-5 sm:p-6" aria-labelledby="settings-danger">
        <div className="flex items-center gap-2">
          <Trash2 className="h-4 w-4 text-red-400" />
          <h2 id="settings-danger" className="display-font text-base font-semibold text-red-400">Delete account</h2>
        </div>
        <p className="text-xs leading-relaxed text-muted-foreground">
          This removes your account, all documents, files, chats, summaries, translations, and collections.
          This cannot be undone.
        </p>
        <Button variant="danger" onClick={() => { setDeleteOpen(true); setDeleteConfirm(''); setDeleteError(''); }}>
          Delete my account
        </Button>
      </section>

      <Modal
        open={deleteOpen}
        onClose={() => { if (!deleting) setDeleteOpen(false); }}
        title="Delete account?"
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeleteOpen(false)} disabled={deleting}>Cancel</Button>
            <Button variant="danger" onClick={deleteAccount} disabled={deleting || deleteConfirm.trim().toUpperCase() !== 'DELETE'}>
              {deleting && <Loader2 className="h-4 w-4 animate-spin" />}
              {deleting ? 'Deleting…' : 'Delete account'}
            </Button>
          </>
        }
      >
        <p>
          This deletes your account, your documents, files, chats, summaries, and translations. This cannot be undone.
        </p>
        <label htmlFor="delete-confirm" className="mt-4 mb-1.5 block text-xs font-medium text-muted-foreground">
          Type DELETE to confirm
        </label>
        <Input
          id="delete-confirm"
          type="text"
          autoComplete="off"
          value={deleteConfirm}
          onChange={(e) => setDeleteConfirm(e.target.value)}
          placeholder="DELETE"
        />
        {deleteError && <p role="alert" className="mt-3 text-xs text-red-400">{deleteError}</p>}
      </Modal>
    </div>
  );
}
