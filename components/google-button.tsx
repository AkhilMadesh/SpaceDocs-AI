'use client';

import { useState } from 'react';
import { Loader as Loader2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { friendlyError } from '@/lib/errors';

/** Starts Google sign-in. Needs the Google provider turned on in Supabase. */
export function GoogleButton({ onError }: { onError: (message: string) => void }) {
  const [loading, setLoading] = useState(false);

  const handleClick = async () => {
    setLoading(true);
    onError('');
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: `${window.location.origin}/auth/confirm` },
      });
      if (error) {
        onError(friendlyError(error.message));
        setLoading(false);
      }
      // On success the browser goes to Google. The button stays busy.
    } catch {
      onError('Cannot reach the server. Check your internet connection and try again.');
      setLoading(false);
    }
  };

  return (
    <>
      <button type="button" onClick={handleClick} disabled={loading} className="btn-secondary w-full !py-2.5">
        {loading ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4">
            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1Z" />
            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23Z" />
            <path fill="#FBBC05" d="M5.84 14.1a6.6 6.6 0 0 1 0-4.2V7.06H2.18a11 11 0 0 0 0 9.88l3.66-2.84Z" />
            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38Z" />
          </svg>
        )}
        Continue with Google
      </button>
      <div className="my-5 flex items-center gap-3 text-[11px] uppercase tracking-widest text-muted-foreground/70">
        <span className="h-px flex-1 bg-tint/[0.08]" />
        or
        <span className="h-px flex-1 bg-tint/[0.08]" />
      </div>
    </>
  );
}
