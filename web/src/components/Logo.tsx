export function Logo({ className = 'size-6' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden>
      <circle cx="32" cy="32" r="7" fill="#d9a441" />
      <g stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" fill="none"><path d="M32 13v8M32 43v8M13 32h8M43 32h8" /></g>
      <g fill="currentColor"><circle cx="32" cy="12" r="4" /><circle cx="32" cy="52" r="4" /><circle cx="12" cy="32" r="4" /><circle cx="52" cy="32" r="4" /></g>
    </svg>
  );
}
