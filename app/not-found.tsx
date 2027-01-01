import Link from 'next/link';
import { SaturnLogo } from '@/components/logo';
import { ArrowLeft, Home, Orbit } from 'lucide-react';

export default function NotFound() {
  return (
    <main id="main-content" className="relative flex min-h-screen flex-col items-center justify-center px-6 py-16 text-center">
      <div className="mb-6 flex items-center gap-2.5">
        <SaturnLogo size={36} />
        <span className="display-font text-lg font-bold">SpaceDocs <span className="gradient-text">AI</span></span>
      </div>
      <div className="glass-card w-full max-w-md p-8">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
          <Orbit className="h-7 w-7" />
        </div>
        <p className="display-font mb-1 text-5xl font-bold gradient-text">404</p>
        <h1 className="display-font mb-2 text-xl font-bold">This page is lost in space</h1>
        <p className="mb-6 text-sm text-muted-foreground">
          The page does not exist, or it moved to a new place.
        </p>
        <div className="flex flex-col justify-center gap-2 sm:flex-row">
          <Link href="/" className="btn-primary">
            <Home className="h-4 w-4" /> Go home
          </Link>
          <Link href="/dashboard" className="btn-secondary">
            <ArrowLeft className="h-4 w-4" /> Open dashboard
          </Link>
        </div>
      </div>
    </main>
  );
}
