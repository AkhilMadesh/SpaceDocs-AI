import type { Metadata } from 'next';
import Link from 'next/link';
import { SaturnLogo } from '@/components/logo';

export const metadata: Metadata = { title: 'Privacy policy (draft)' };

export default function PrivacyPage() {
  return (
    <main id="main-content" className="relative mx-auto max-w-3xl px-6 py-12">
      <Link href="/" className="mb-8 inline-flex items-center gap-2.5">
        <SaturnLogo size={32} />
        <span className="display-font text-lg font-bold">SpaceDocs <span className="gradient-text">AI</span></span>
      </Link>

      <span className="badge mb-4 !border-yellow-500/30 !bg-yellow-500/10 !text-yellow-300">
        DRAFT — review before launch
      </span>
      <h1 className="display-font mb-6 text-3xl font-bold">Privacy policy</h1>

      <div className="glass-card space-y-5 p-6 text-sm leading-relaxed text-muted-foreground sm:p-8">
        <p>
          This is a draft. Replace the placeholders with your name, contact email, and company details,
          then have it reviewed before you publish it.
        </p>
        <section>
          <h2 className="display-font mb-1 text-base font-semibold text-foreground">What we collect</h2>
          <p>Your email address and name when you create an account. The files you upload, the text and page pictures we read from them, and the chat, summary, and translation results you make.</p>
        </section>
        <section>
          <h2 className="display-font mb-1 text-base font-semibold text-foreground">How we use it</h2>
          <p>We use your data to run your account and the AI features you ask for. Your documents are processed by Supabase (database, files, and AI models) and Groq (the language model). We do not sell your data.</p>
        </section>
        <section>
          <h2 className="display-font mb-1 text-base font-semibold text-foreground">Who can see it</h2>
          <p>Only you can open your documents. Database rules limit access to your own account. Service providers process the data for us as described above.</p>
        </section>
        <section>
          <h2 className="display-font mb-1 text-base font-semibold text-foreground">Retention and deletion</h2>
          <p>Your data stays until you delete it. You can delete a document, or delete your whole account in Settings. Deleting a document removes its file and search index. Deleting your account removes your files and data.</p>
        </section>
        <section>
          <h2 className="display-font mb-1 text-base font-semibold text-foreground">Your choices</h2>
          <p>You can ask for a copy of your data or ask us to fix it. Contact: [your contact email].</p>
        </section>
        <section>
          <h2 className="display-font mb-1 text-base font-semibold text-foreground">Changes</h2>
          <p>We will post any change on this page and change the date below. Last updated: [date].</p>
        </section>
      </div>

      <p className="mt-6 text-xs text-muted-foreground">
        <Link href="/terms" className="text-primary hover:underline">Terms of use</Link> · <Link href="/" className="text-primary hover:underline">Back to home</Link>
      </p>
    </main>
  );
}
