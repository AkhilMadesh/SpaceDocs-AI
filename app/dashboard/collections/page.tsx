'use client';

import { FolderOpen, Plus } from 'lucide-react';

export default function CollectionsPage() {
  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold mb-1 display-font">Collections</h1>
          <p className="text-sm text-muted-foreground">Organize your documents into collections</p>
        </div>
        <button className="flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 transition-colors">
          <Plus className="w-4 h-4" />
          New Collection
        </button>
      </div>
      <div className="glass-card rounded-xl p-8 text-center">
        <div className="w-14 h-14 rounded-2xl bg-secondary/50 flex items-center justify-center mx-auto mb-4">
          <FolderOpen className="w-7 h-7 text-muted-foreground" />
        </div>
        <h3 className="text-sm font-semibold mb-1">No collections yet</h3>
        <p className="text-xs text-muted-foreground">Create a collection to organize related documents</p>
      </div>
    </div>
  );
}
