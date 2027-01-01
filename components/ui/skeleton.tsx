import type { HTMLAttributes } from 'react';

/** Loading placeholder block. */
export function Skeleton({ className = '', ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div aria-hidden="true" className={`animate-pulse rounded-xl bg-tint/[0.06] ${className}`.trim()} {...props} />;
}
