'use client';

import { useState } from 'react';
import { useAuth } from '@/lib/auth-context';
import { User, Mail, Bell, Globe, Shield, Camera, Check, Moon } from 'lucide-react';

export default function SettingsPage() {
  const { user } = useAuth();
  const [notifEmail, setNotifEmail] = useState(true);
  const [notifPush, setNotifPush] = useState(true);
  const [notifProduct, setNotifProduct] = useState(false);
  const [language, setLanguage] = useState('en');
  const [timezone, setTimezone] = useState('ist');

  const displayName = user?.user_metadata?.full_name || user?.email?.split('@')[0] || 'User';

  return (
    <div className="p-6 max-w-3xl mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl font-bold mb-1 display-font">Settings</h1>
        <p className="text-sm text-muted-foreground">Manage your account preferences</p>
      </div>

      <div className="space-y-6">
        <div className="glass-card rounded-xl p-6">
          <h2 className="text-sm font-semibold mb-4 flex items-center gap-2">
            <User className="w-4 h-4 text-primary" />
            Profile
          </h2>
          <div className="flex items-center gap-4 mb-4">
            <div className="w-16 h-16 rounded-full bg-primary/20 flex items-center justify-center text-xl font-semibold text-primary">
              {displayName.charAt(0).toUpperCase()}
            </div>
            <button className="flex items-center gap-2 px-3 py-2 rounded-lg bg-secondary/50 border border-border text-sm hover:bg-secondary transition-colors">
              <Camera className="w-3.5 h-3.5" />
              Change Photo
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Full Name</label>
              <input
                type="text"
                defaultValue={displayName}
                className="w-full px-3 py-2 rounded-lg bg-secondary/50 border border-border text-sm focus:outline-none focus:border-primary transition-colors"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Email</label>
              <input
                type="email"
                defaultValue={user?.email || ''}
                disabled
                className="w-full px-3 py-2 rounded-lg bg-secondary/30 border border-border text-sm text-muted-foreground cursor-not-allowed"
              />
            </div>
          </div>
        </div>

        <div className="glass-card rounded-xl p-6">
          <h2 className="text-sm font-semibold mb-4 flex items-center gap-2">
            <Bell className="w-4 h-4 text-primary" />
            Notifications
          </h2>
          <div className="space-y-3">
            {[
              { label: 'Email notifications', desc: 'Receive emails about your account', val: notifEmail, set: setNotifEmail },
              { label: 'Push notifications', desc: 'Get push alerts in your browser', val: notifPush, set: setNotifPush },
              { label: 'Product updates', desc: 'News about new features', val: notifProduct, set: setNotifProduct },
            ].map((item) => (
              <div key={item.label} className="flex items-center justify-between">
                <div>
                  <div className="text-sm font-medium">{item.label}</div>
                  <div className="text-xs text-muted-foreground">{item.desc}</div>
                </div>
                <button
                  onClick={() => item.set(!item.val)}
                  className={`relative w-10 h-5 rounded-full transition-colors ${item.val ? 'bg-primary' : 'bg-secondary'}`}
                >
                  <div className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-transform ${item.val ? 'translate-x-5' : 'translate-x-0.5'}`} />
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="glass-card rounded-xl p-6">
          <h2 className="text-sm font-semibold mb-4 flex items-center gap-2">
            <Globe className="w-4 h-4 text-primary" />
            Preferences
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Language</label>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-secondary/50 border border-border text-sm focus:outline-none focus:border-primary transition-colors"
              >
                <option value="en">English</option>
                <option value="hi">Hindi</option>
                <option value="es">Spanish</option>
                <option value="fr">French</option>
                <option value="de">German</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Timezone</label>
              <select
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-secondary/50 border border-border text-sm focus:outline-none focus:border-primary transition-colors"
              >
                <option value="ist">IST (UTC+5:30)</option>
                <option value="est">EST (UTC-5)</option>
                <option value="pst">PST (UTC-8)</option>
                <option value="gmt">GMT (UTC+0)</option>
              </select>
            </div>
          </div>
        </div>

        <div className="glass-card rounded-xl p-6">
          <h2 className="text-sm font-semibold mb-4 flex items-center gap-2">
            <Shield className="w-4 h-4 text-primary" />
            Security
          </h2>
          <button className="px-4 py-2 rounded-lg bg-secondary/50 border border-border text-sm hover:bg-secondary transition-colors">
            Change Password
          </button>
        </div>

        <div className="flex justify-end">
          <button className="flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 transition-colors">
            <Check className="w-4 h-4" />
            Save Changes
          </button>
        </div>
      </div>
    </div>
  );
}
