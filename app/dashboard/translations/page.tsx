'use client';

import { Languages, Globe } from 'lucide-react';

export default function TranslationsPage() {
  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl font-bold mb-1 display-font">Translations</h1>
        <p className="text-sm text-muted-foreground">Translate your documents into 16+ languages</p>
      </div>
      <div className="glass-card rounded-xl p-8 text-center">
        <div className="w-14 h-14 rounded-2xl bg-secondary/50 flex items-center justify-center mx-auto mb-4">
          <Languages className="w-7 h-7 text-muted-foreground" />
        </div>
        <h3 className="text-sm font-semibold mb-1">No translations yet</h3>
        <p className="text-xs text-muted-foreground">Upload a document and translate it to see it here</p>
      </div>
    </div>
  );
}
