export function BrandMark({ className = "size-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <rect width="32" height="32" rx="8" fill="#0d0d0c" />
      <rect x="10" y="7" width="12" height="18" rx="3" fill="none" stroke="#ffd21f" strokeWidth="2.4" />
      <path d="M14.5 12.5v7l5-3.5z" fill="#ffd21f" />
    </svg>
  );
}
