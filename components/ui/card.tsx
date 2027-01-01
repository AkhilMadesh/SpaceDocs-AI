import type { HTMLAttributes } from 'react';

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  /** Adds the hover lift and glow. */
  hover?: boolean;
  padded?: boolean;
}

/** Shared glass card. */
export function Card({ hover = false, padded = true, className = '', ...props }: CardProps) {
  return (
    <div
      className={`glass-card ${hover ? 'glass-card-hover' : ''} ${padded ? 'p-6' : ''} ${className}`.trim()}
      {...props}
    />
  );
}
