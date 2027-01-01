import type { Metadata } from 'next';
import Link from 'next/link';
import { SaturnLogo } from '@/components/logo';

export const metadata: Metadata = { title: 'Terms of use (draft)' };

export default function TermsPage() {
  return (
    <main id="main-content" className="relative mx-auto max-w-3xl px-6 py-12">
      <Link href="/" className="mb-8 inline-flex items-center gap-2.5">
        <SaturnLogo size={32} />
        <span className="display-font text-lg font-bold">SpaceDocs <span className="gradient-text">AI</span></span>
      </Link>

      <span className="badge mb-4 !border-yellow-500/30 !bg-yellow-500/10 !text-yellow-300">
        DRAFT — review before launch
      </span>
      <h1 className="display-font mb-6 text-3xl font-bold">Terms of use</h1>

      <div className="glass-card space-y-5 p-6 text-sm leading-relaxed text-muted-foreground sm:p-8">
        <p>
          This is a draft. Replace the placeholders with your name, contact email, and the law that applies
          in your country, then have it reviewed before you publish it.
        </p>
        <section>
          <h2 className="display-font mb-1 text-base font-semibold text-foreground">The service</h2>
          <p>SpaceDocs AI reads your documents and helps you chat with them, summarize them, and translate them. AI answers can be wrong. Check important facts against the source pages.</p>
        </section>
        <section>
          <h2 className="display-font mb-1 text-base font-semibold text-foreground">Your account</h2>
          <p>Keep your password safe. You are responsible for what is done in your account. Tell us at [your contact email] if you think someone else used it.</p>
        </section>
        <section>
          <h2 className="display-font mb-1 text-base font-semibold text-foreground">Your content</h2>
          <p>You keep the rights to the files you upload. You allow us to process them only to provide the service to you. Do not upload content you have no right to use.</p>
        </section>
        <section>
          <h2 className="display-font mb-1 text-base font-semibold text-foreground">Acceptable use</h2>
          <p>Do not try to break the service, reach other users&apos; data, or use the AI features for illegal or harmful content. Daily AI limits apply.</p>
        </section>
        <section>
          <h2 className="display-font mb-1 text-base font-semibold text-foreground">Ending use</h2>
          <p>You can delete your account at any time in Settings. We can stop accounts that break these terms.</p>
        </section>
        <section>
          <h2 className="display-font mb-1 text-base font-semibold text-foreground">Changes</h2>
          <p>We will post any change on this page and change the date below. Last updated: [date].</p>
        </section>
      </div>

      <p className="mt-6 text-xs text-muted-foreground">
        <Link href="/privacy" className="text-primary hover:underline">Privacy policy</Link> · <Link href="/" className="text-primary hover:underline">Back to home</Link>
      </p>
    </main>
  );
}
