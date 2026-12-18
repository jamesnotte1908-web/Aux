import type { ReactNode } from 'react';
import { cx } from '../lib/format';

/** Centered mobile column with safe-area padding. */
export function Screen({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <main className={cx('pt-safe px-safe pb-safe mx-auto flex min-h-svh w-full max-w-md flex-col', className)}>
      {children}
    </main>
  );
}

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx('rounded-2xl border border-white/[0.07] bg-surface/75 shadow-lg shadow-black/20 backdrop-blur-xl', className)}>{children}</div>;
}

export function Pill({ children, tone = 'default' }: { children: ReactNode; tone?: 'default' | 'accent' | 'danger' }) {
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-[13px] font-semibold',
        tone === 'default' && 'bg-white/[0.07] text-white/90',
        tone === 'accent' && 'bg-accent/15 text-accent',
        tone === 'danger' && 'bg-danger/15 text-danger',
      )}
    >
      {children}
    </span>
  );
}
