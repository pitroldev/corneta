// Keep shared brand geometry aligned with src/components/decor.tsx.

export function Mascot({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path d="M3.4 9.1 L13 5.9 V18.1 L3.4 14.9 Z" fill="currentColor" />
      <rect
        x="4.7"
        y="13.9"
        width="2.5"
        height="4.6"
        rx="1.1"
        fill="currentColor"
      />
      <path
        d="M15.6 8.4a5 5 0 0 1 0 7.2"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
      />
      <path
        d="M17.8 6.4a8 8 0 0 1 0 11.2"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function BarSteps({ className = "" }: { className?: string }) {
  return (
    <div className={`bar-steps ${className}`} aria-hidden="true">
      {Array.from({ length: 7 }, (_, i) => (
        <i key={i} />
      ))}
    </div>
  );
}
