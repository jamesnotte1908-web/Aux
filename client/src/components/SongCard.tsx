import type { ReactNode } from 'react';
import { cx, formatTime } from '../lib/format';

export function SongCard({
  title,
  channel,
  thumbnail,
  durationSec,
  clip,
  action,
  highlight,
  className,
}: {
  title: string;
  channel: string;
  thumbnail: string;
  durationSec?: number;
  clip?: { startSec: number; endSec: number };
  action?: ReactNode;
  highlight?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cx(
        'flex items-center gap-3 rounded-2xl border p-2.5 transition-colors',
        highlight ? 'border-accent/60 bg-accent/[0.08]' : 'border-line bg-surface/90',
        className,
      )}
    >
      <div className="relative aspect-video w-[104px] shrink-0 overflow-hidden rounded-xl bg-white/5">
        <img src={thumbnail} alt="" loading="lazy" className="h-full w-full object-cover" />
        {durationSec !== undefined && (
          <span className="tabular absolute bottom-1 right-1 rounded-md bg-black/75 px-1.5 py-0.5 text-[11px] font-semibold">
            {formatTime(durationSec)}
          </span>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <div className="line-clamp-2 text-[15px] font-semibold leading-snug">{title}</div>
        <div className="mt-0.5 truncate text-[13px] text-muted">{channel}</div>
        {clip && (
          <div className="tabular mt-1 text-xs font-semibold text-accent">
            {formatTime(clip.startSec)} – {formatTime(clip.endSec)}
          </div>
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function SongCardSkeleton() {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-line bg-surface/90 p-2.5" aria-hidden="true">
      <div className="aspect-video w-[104px] shrink-0 animate-pulse-soft rounded-xl bg-white/[0.07]" />
      <div className="flex-1 space-y-2">
        <div className="h-3.5 w-4/5 animate-pulse-soft rounded-full bg-white/[0.07]" />
        <div className="h-3 w-1/2 animate-pulse-soft rounded-full bg-white/[0.05]" />
      </div>
    </div>
  );
}
