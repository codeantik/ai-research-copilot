import { cn } from '../lib/utils';

/** One strong line among faint ones: the signal in the noise. */
export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-2 font-serif text-2xl font-semibold leading-none tracking-tight text-text-primary', className)}>
      <svg className="h-[1em] w-[1em] text-accent" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.25} strokeLinecap="round" aria-hidden>
        <path d="M2 14v6M7 12v8M17 13v7M22 15v5" opacity={0.4} />
        <path d="M12 3v17" />
      </svg>
      Signal
    </span>
  );
}
