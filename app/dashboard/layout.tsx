'use client';

import { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { SaturnLogo } from '@/components/logo';
import { ThemeToggle } from '@/components/theme-toggle';
import {
  FileText, MessageSquare, Settings, LogOut, LayoutDashboard, History, Star,
  BarChart3, FolderOpen, Languages, FileBarChart, Menu, X,
} from 'lucide-react';

const navGroups = [
  {
    label: 'Workspace',
    items: [
      { href: '/dashboard', label: 'Overview', icon: LayoutDashboard },
      { href: '/dashboard/documents', label: 'Documents', icon: FileText },
      { href: '/dashboard/chat', label: 'Chat', icon: MessageSquare },
      { href: '/dashboard/summaries', label: 'Summaries', icon: FileBarChart },
      { href: '/dashboard/translations', label: 'Translations', icon: Languages },
    ],
  },
  {
    label: 'Library',
    items: [
      { href: '/dashboard/collections', label: 'Collections', icon: FolderOpen },
      { href: '/dashboard/favorites', label: 'Favorites', icon: Star },
      { href: '/dashboard/history', label: 'History', icon: History },
      { href: '/dashboard/analytics', label: 'Analytics', icon: BarChart3 },
    ],
  },
  {
    label: 'Account',
    items: [
      { href: '/dashboard/settings', label: 'Settings', icon: Settings },
    ],
  },
];

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    let mounted = true;
    (async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!mounted) return;
      if (!session) {
        router.replace('/login');
        return;
      }
      setEmail(session.user.email ?? '');
      setLoading(false);
    })();
    return () => { mounted = false; };
  }, [router]);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    router.push('/login');
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const isActive = (href: string) =>
    href === '/dashboard' ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center justify-between border-b border-tint/[0.07] px-5">
        <Link href="/dashboard" className="flex items-center gap-2.5">
          <SaturnLogo size={28} />
          <span className="text-base font-bold display-font">SpaceDocs <span className="gradient-text">AI</span></span>
        </Link>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <button
            onClick={() => setMenuOpen(false)}
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-tint/[0.06] hover:text-foreground md:hidden"
            aria-label="Close menu"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-5">
        {navGroups.map((group) => (
          <div key={group.label}>
            <p className="mb-1.5 px-3 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground/60">
              {group.label}
            </p>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const active = isActive(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? 'page' : undefined}
                    className={`group relative flex items-center gap-3 rounded-xl px-3 py-2 text-sm transition-colors ${
                      active
                        ? 'bg-primary/10 font-medium text-primary'
                        : 'text-muted-foreground hover:bg-tint/[0.05] hover:text-foreground'
                    }`}
                  >
                    {active && <span className="absolute left-0 top-1/2 h-4 w-0.5 -translate-y-1/2 rounded-full bg-primary" />}
                    <item.icon className="h-4 w-4 flex-shrink-0" />
                    {item.label}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-tint/[0.07] p-3">
        <div className="flex items-center gap-3 rounded-xl px-2 py-2">
          <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-sky-400 to-indigo-500 text-xs font-bold text-slate-950">
            {(email || 'U').charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-medium">{email || 'Signed in'}</p>
            <p className="text-[11px] text-muted-foreground">Free plan</p>
          </div>
          <button
            onClick={handleSignOut}
            title="Sign out"
            aria-label="Sign out"
            className="rounded-lg p-2 text-muted-foreground transition-colors hover:bg-tint/[0.06] hover:text-foreground"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="relative min-h-screen">
      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-tint/[0.07] bg-background/80 px-4 backdrop-blur-xl md:hidden">
        <Link href="/dashboard" className="flex items-center gap-2">
          <SaturnLogo size={24} />
          <span className="text-sm font-bold display-font">SpaceDocs <span className="gradient-text">AI</span></span>
        </Link>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <button
            onClick={() => setMenuOpen(true)}
            className="rounded-lg border border-border p-2 text-muted-foreground hover:bg-tint/[0.06] hover:text-foreground"
            aria-label="Open menu"
          >
            <Menu className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Mobile drawer */}
      {menuOpen && (
        <div className="fixed inset-0 z-40 md:hidden">
          <div
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => setMenuOpen(false)}
          />
          <aside aria-label="Main menu" className="absolute left-0 top-0 h-full w-72 border-r border-tint/[0.08] bg-drawer shadow-2xl animate-fade-in">
            {sidebar}
          </aside>
        </div>
      )}

      <div className="flex">
        <aside className="sticky top-0 hidden h-screen w-64 flex-shrink-0 border-r border-tint/[0.07] bg-tint/[0.015] md:block">
          {sidebar}
        </aside>
        <main id="main-content" className="app-main min-w-0 flex-1 overflow-y-auto">{children}</main>
      </div>
    </div>
  );
}
