import type { Metadata, Viewport } from "next";
import "./globals.css";
import { SpaceBackground } from "@/components/space-background";
import { ToastProvider } from "@/components/ui/toast";

export const metadata: Metadata = {
  title: {
    default: "SpaceDocs AI — Intelligent Document Analysis",
    template: "%s — SpaceDocs AI",
  },
  description: "Upload, chat, summarize, translate, and analyze your documents with AI-powered precision.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#070b15" },
    { media: "(prefers-color-scheme: light)", color: "#f6f8fc" },
  ],
};

// Set the theme before the page paints, so the page does not flash the wrong colors.
const themeScript = `(function(){try{var t=localStorage.getItem('spacedocs-theme');if(t!=='light'&&t!=='dark'){t=window.matchMedia('(prefers-color-scheme: light)').matches?'light':'dark';}document.documentElement.setAttribute('data-theme',t);}catch(e){document.documentElement.setAttribute('data-theme','dark');}})();`;

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" data-theme="dark" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-screen bg-background text-foreground antialiased">
        <a href="#main-content" className="skip-link">Skip to content</a>
        <SpaceBackground />
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
