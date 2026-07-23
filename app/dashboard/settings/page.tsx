'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

export default function SettingsPage() {
  const [email, setEmail] = useState('');

  useEffect(() => {
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) setEmail(user.email ?? '');
    })();
  }, []);

  return (
    <div className="p-8 max-w-2xl">
      <h1 className="text-2xl font-bold mb-1 display-font">Settings</h1>
      <p className="text-sm text-muted-foreground mb-8">Manage your account</p>

      <div className="glass-card rounded-2xl p-6 space-y-4">
        <div>
          <label className="text-xs font-medium text-muted-foreground block mb-1.5">Email</label>
          <input type="email" value={email} disabled className="w-full px-4 py-2.5 rounded-lg bg-secondary/50 border border-border text-sm" />
        </div>
      </div>
    </div>
  );
}
