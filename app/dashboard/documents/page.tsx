'use client';

import { useState } from 'react';
import { FileText, Upload, MoveVertical as MoreVertical, Search, Filter, File, FileImage } from 'lucide-react';

export default function DocumentsPage() {
  const [dragActive, setDragActive] = useState(false);

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl font-bold mb-1 display-font">My Documents</h1>
        <p className="text-sm text-muted-foreground">Upload and manage your documents</p>
      </div>

      <div
        className={`glass-card rounded-2xl p-8 mb-6 border-2 border-dashed transition-colors ${dragActive ? 'border-primary bg-primary/5' : 'border-border'}`}
        onDragOver={(e) => { e.preventDefault(); setDragActive(true); }}
        onDragLeave={() => setDragActive(false)}
        onDrop={(e) => { e.preventDefault(); setDragActive(false); }}
      >
        <div className="text-center">
          <div className="w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto mb-4">
            <Upload className="w-7 h-7 text-primary" />
          </div>
          <h3 className="text-sm font-semibold mb-1">Drag and drop files here</h3>
          <p className="text-xs text-muted-foreground mb-4">Supports PDF, DOCX, TXT, PPTX up to 100MB</p>
          <button className="px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 transition-colors">
            Browse Files
          </button>
        </div>
      </div>

      <div className="flex items-center gap-3 mb-4">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search documents..."
            className="w-full pl-10 pr-4 py-2 rounded-lg bg-secondary/50 border border-border text-sm placeholder:text-muted-foreground/50 focus:outline-none focus:border-primary transition-colors"
          />
        </div>
        <button className="flex items-center gap-2 px-3 py-2 rounded-lg bg-secondary/50 border border-border text-sm text-muted-foreground hover:text-foreground transition-colors">
          <Filter className="w-4 h-4" />
          Filter
        </button>
      </div>

      <div className="glass-card rounded-xl p-8 text-center">
        <div className="w-14 h-14 rounded-2xl bg-secondary/50 flex items-center justify-center mx-auto mb-4">
          <FileText className="w-7 h-7 text-muted-foreground" />
        </div>
        <h3 className="text-sm font-semibold mb-1">No documents yet</h3>
        <p className="text-xs text-muted-foreground">Upload your first document to get started</p>
      </div>
    </div>
  );
}
