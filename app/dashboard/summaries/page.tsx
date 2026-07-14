'use client';

import { BookOpen, FileText, Clock } from 'lucide-react';

export default function SummariesPage() {
  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl font-bold mb-1 display-font">Summaries</h1>
        <p className="text-sm text-muted-foreground">AI-generated summaries of your documents</p>
      </div>
      <div className="glass-card rounded-xl p-8 text-center">
        <div className="w-14 h-14 rounded-2xl bg-secondary/50 flex items-center justify-center mx-auto mb-4">
          <BookOpen className="w-7 h-7 text-muted-foreground" />
        </div>
        <h3 className="text-sm font-semibold mb-1">No summaries yet</h3>
        <p className="text-xs text-muted-foreground">Upload a document and generate a summary to see it here</p>
      </div>
    </div>
  );
}
