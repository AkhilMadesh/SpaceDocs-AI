export function SaturnLogo({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="24" cy="24" r="10" fill="hsl(199 89% 48%)" />
      <ellipse cx="24" cy="24" rx="20" ry="6" stroke="hsl(199 89% 60%)" strokeWidth="2" fill="none" transform="rotate(-20 24 24)" />
      <circle cx="24" cy="24" r="6" fill="hsl(222 47% 11%)" />
    </svg>
  );
}
