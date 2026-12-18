import { useEffect, useRef, useState } from 'react';
import { serverNow } from '../hooks/useServerClock';
import { cx } from '../lib/format';

function useRemaining(endsAt: number | null): number {
  const [remaining, setRemaining] = useState(() => (endsAt ? Math.max(0, endsAt - serverNow()) : 0));
  useEffect(() => {
    if (!endsAt) return;
    let raf = 0;
    const tick = () => {
      setRemaining(Math.max(0, endsAt - serverNow()));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [endsAt]);
  return remaining;
}

/** Announces only at a few thresholds so screen readers are not spammed. */
function useAnnouncement(seconds: number): string {
  const [msg, setMsg] = useState('');
  const last = useRef<number | null>(null);
  useEffect(() => {
    if ((seconds === 10 || seconds === 5) && last.current !== seconds) {
      last.current = seconds;
      setMsg(`${seconds} seconds left`);
    }
  }, [seconds]);
  return msg;
}

export function Countdown({
  endsAt,
  totalMs,
  size = 112,
  label,
}: {
  endsAt: number | null;
  totalMs: number;
  size?: number;
  label?: string;
}) {
  const remaining = useRemaining(endsAt);
  const seconds = Math.ceil(remaining / 1000);
  const frac = totalMs > 0 ? Math.min(1, remaining / totalMs) : 0;
  const stroke = 6;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const urgent = seconds <= 5 && remaining > 0;
  const announcement = useAnnouncement(seconds);
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} stroke="rgba(255,255,255,0.08)" strokeWidth={stroke} fill="none" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={urgent ? '#ff4d4d' : '#1ed760'}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - frac)}
          style={{ transition: 'stroke 200ms' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span
          className={cx('tabular font-extrabold leading-none tracking-tight', urgent && 'text-danger')}
          style={{ fontSize: Math.round(size * 0.43) }}
        >
          {seconds}
        </span>
        {label && <span className="mt-1 text-[11px] font-semibold uppercase tracking-wider text-muted">{label}</span>}
      </div>
      <span className="sr-only" aria-live="polite">
        {announcement}
      </span>
    </div>
  );
}

export function CountdownBar({ endsAt, totalMs, className }: { endsAt: number | null; totalMs: number; className?: string }) {
  const remaining = useRemaining(endsAt);
  const frac = totalMs > 0 ? Math.min(1, remaining / totalMs) : 0;
  return (
    <div className={cx('h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]', className)} aria-hidden="true">
      <div className="h-full rounded-full bg-accent" style={{ width: `${frac * 100}%` }} />
    </div>
  );
}

export function CountdownText({ endsAt, className }: { endsAt: number | null; className?: string }) {
  const remaining = useRemaining(endsAt);
  return <span className={cx('tabular', className)}>{Math.ceil(remaining / 1000)}s</span>;
}
