'use client';

import { BarChart3, FileText, MessageSquare, BookOpen, Languages, TrendingUp } from 'lucide-react';

const stats = [
  { label: 'Total Documents', value: '0', icon: FileText, color: 'text-blue-400', bg: 'bg-blue-500/10' },
  { label: 'Total Chats', value: '0', icon: MessageSquare, color: 'text-green-400', bg: 'bg-green-500/10' },
  { label: 'Summaries Generated', value: '0', icon: BookOpen, color: 'text-orange-400', bg: 'bg-orange-500/10' },
  { label: 'Translations Done', value: '0', icon: Languages, color: 'text-purple-400', bg: 'bg-purple-500/10' },
];

export default function AnalyticsPage() {
  return (
    <div className="p-6 max-w-7xl mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl font-bold mb-1 display-font">Analytics</h1>
        <p className="text-sm text-muted-foreground">Insights into your document usage</p>
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {stats.map((stat) => (
          <div key={stat.label} className="glass-card rounded-xl p-4">
            <div className={`w-9 h-9 rounded-lg ${stat.bg} flex items-center justify-center mb-3`}>
              <stat.icon className={`w-4 h-4 ${stat.color}`} />
            </div>
            <div className="text-2xl font-bold">{stat.value}</div>
            <div className="text-xs text-muted-foreground">{stat.label}</div>
          </div>
        ))}
      </div>
      <div className="glass-card rounded-xl p-8 text-center">
        <div className="w-14 h-14 rounded-2xl bg-secondary/50 flex items-center justify-center mx-auto mb-4">
          <TrendingUp className="w-7 h-7 text-muted-foreground" />
        </div>
        <h3 className="text-sm font-semibold mb-1">No data yet</h3>
        <p className="text-xs text-muted-foreground">Start using SpaceDocs AI to see your analytics</p>
      </div>
    </div>
  );
}
