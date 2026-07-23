import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SpaceDocs AI — Intelligent Document Analysis",
  description: "Upload, chat, summarize, translate, and analyze your documents with AI-powered precision.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-background text-foreground antialiased">{children}</body>
    </html>
  );
}
