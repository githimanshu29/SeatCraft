export interface SplitFlapCounterProps {
  count: number;
  suffix?: string;
}

/** Split-flap seat counter rolling changed digits vertically using transform only. */
export function SplitFlapCounter({ count, suffix = 'seats left' }: SplitFlapCounterProps) {
  const digits = String(Math.max(0, count)).split('');
  return (
    <span
      aria-label={`${count} ${suffix}`}
      className="inline-flex items-center gap-1.5 tabular-nums"
    >
      <span aria-hidden="true" className="inline-flex gap-0.5 font-mono text-sm font-medium">
        {digits.map((digit, index) => (
          <span
            key={`${index}-${digit}`}
            className="animate-split-flap inline-flex h-6 min-w-5 items-center justify-center rounded-control border border-border bg-surface px-1 text-ink"
          >
            {digit}
          </span>
        ))}
      </span>
      <span aria-hidden="true" className="text-xs text-ink-muted">
        {suffix}
      </span>
    </span>
  );
}
