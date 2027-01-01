import type { Metadata } from "next";
import "./globals.css";
import { SpaceBackground } from "@/components/space-background";

export const metadata: Metadata = {
  title: "SpaceDocs AI — Intelligent Document Analysis",
  description: "Upload, chat, summarize, translate, and analyze your documents with AI-powered precision.",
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
        <SpaceBackground />
        {children}
      </body>
    </html>
  );
}
