'use client';

export function SaturnLogo({ size = 36, className = '' }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
    >
      <defs>
        <linearGradient id="saturn-grad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#60a5fa" />
          <stop offset="50%" stopColor="#3b82f6" />
          <stop offset="100%" stopColor="#818cf8" />
        </linearGradient>
      </defs>
      <circle cx="24" cy="24" r="9" fill="url(#saturn-grad)" />
      <ellipse
        cx="24"
        cy="24"
        rx="20"
        ry="7"
        transform="rotate(-25 24 24)"
        stroke="url(#saturn-grad)"
        strokeWidth="2"
        fill="none"
        opacity="0.8"
      />
      <ellipse
        cx="24"
        cy="24"
        rx="20"
        ry="7"
        transform="rotate(-25 24 24)"
        stroke="url(#saturn-grad)"
        strokeWidth="1"
        fill="none"
        opacity="0.4"
      />
      <ellipse
        cx="24"
        cy="24"
        rx="15"
        ry="5"
        transform="rotate(-25 24 24)"
        stroke="url(#saturn-grad)"
        strokeWidth="1"
        fill="none"
        opacity="0.5"
      />
    </svg>
  );
}
