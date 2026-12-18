import { useEffect, useId, useRef, useState } from 'react';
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
  size = 140,
  label,
  colors = { from: '#5dffa0', to: '#1ed760' },
}: {
  endsAt: number | null;
  totalMs: number;
  size?: number;
  label?: string;
  colors?: { from: string; to: string };
}) {
  const gid = useId();
  const remaining = useRemaining(endsAt);
  const seconds = Math.ceil(remaining / 1000);
  const frac = totalMs > 0 ? Math.min(1, remaining / totalMs) : 0;
  const stroke = Math.max(6, Math.round(size * 0.06));
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const urgent = seconds <= 5 && remaining > 0;
  const announcement = useAnnouncement(seconds);
  // Two digits get a smaller size so "10" never crowds the ring.
  const fontSize = Math.round(size * (seconds >= 10 ? 0.36 : 0.42));
  return (
    <div className="relative shrink-0 rounded-full" style={{ width: size, height: size }}>
      <span
        className={cx('absolute inset-0 rounded-full transition-shadow duration-300', urgent && 'animate-pulse-soft')}
        style={{ boxShadow: urgent ? '0 0 50px -4px #ff4d4d' : `0 0 50px -12px ${colors.from}` }}
        aria-hidden="true"
      />
      <svg width={size} height={size} className="relative -rotate-90" aria-hidden="true">
        <defs>
          <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={colors.from} />
            <stop offset="1" stopColor={colors.to} />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} stroke="rgba(255,255,255,0.1)" strokeWidth={stroke} fill="rgba(0,0,0,0.4)" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={urgent ? '#ff4d4d' : `url(#${gid})`}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - frac)}
          style={{ transition: 'stroke 200ms' }}
        />
      </svg>
      {/* The number sits at the exact center; the label hangs below it without pushing it up. */}
      <div className="absolute inset-0 flex items-center justify-center">
        <span
          key={seconds}
          className={cx('countdown-num animate-tick font-black', urgent ? 'text-danger' : 'text-white')}
          style={{ fontSize }}
        >
          {seconds}
        </span>
      </div>
      {label && (
        <span
          className="absolute inset-x-0 text-center text-[10px] font-bold uppercase leading-none tracking-[0.18em] text-white/45"
          style={{ top: `calc(50% + ${Math.round(size * 0.22)}px)` }}
          aria-hidden="true"
        >
          {label}
        </span>
      )}
      <span className="sr-only" aria-live="polite">
        {announcement}
      </span>
    </div>
  );
}

export function CountdownBar({
  endsAt,
  totalMs,
  className,
  color,
}: {
  endsAt: number | null;
  totalMs: number;
  className?: string;
  /** Any CSS background, e.g. a vibe gradient. */
  color?: string;
}) {
  const remaining = useRemaining(endsAt);
  const frac = totalMs > 0 ? Math.min(1, remaining / totalMs) : 0;
  return (
    <div className={cx('h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]', className)} aria-hidden="true">
      <div className="h-full rounded-full bg-accent" style={{ width: `${frac * 100}%`, background: color }} />
    </div>
  );
}

export function CountdownText({ endsAt, className }: { endsAt: number | null; className?: string }) {
  const remaining = useRemaining(endsAt);
  return <span className={cx('tabular', className)}>{Math.ceil(remaining / 1000)}s</span>;
}
