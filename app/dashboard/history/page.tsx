'use client';

import { History } from 'lucide-react';

export default function HistoryPage() {
  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl font-bold mb-1 display-font">History</h1>
        <p className="text-sm text-muted-foreground">Your recent activity</p>
      </div>
      <div className="glass-card rounded-xl p-8 text-center">
        <div className="w-14 h-14 rounded-2xl bg-secondary/50 flex items-center justify-center mx-auto mb-4">
          <History className="w-7 h-7 text-muted-foreground" />
        </div>
        <h3 className="text-sm font-semibold mb-1">No activity yet</h3>
        <p className="text-xs text-muted-foreground">Your recent actions will appear here</p>
      </div>
    </div>
  );
}
