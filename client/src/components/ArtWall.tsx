import { memo, useMemo } from 'react';
import { artUrl } from '../lib/vibes';
import { cx } from '../lib/format';

/**
 * A slowly drifting, tilted wall of album art. Pure decoration: hidden from screen readers,
 * frozen when the user prefers reduced motion.
 */
export const ArtWall = memo(function ArtWall({
  ids,
  columns = 4,
  className,
  speed = 60,
}: {
  ids: string[];
  columns?: number;
  className?: string;
  /** Seconds per loop. */
  speed?: number;
}) {
  const cols = useMemo(() => {
    const out: string[][] = Array.from({ length: columns }, () => []);
    const pool = ids.length > 0 ? ids : [];
    // Fill each column with at least 6 tiles, offset so neighbours differ.
    const perCol = Math.max(6, Math.ceil(pool.length / columns));
    for (let c = 0; c < columns; c++) {
      for (let i = 0; i < perCol; i++) out[c]!.push(pool[(c * 3 + i * columns + c) % pool.length]!);
    }
    return out;
  }, [ids, columns]);

  if (ids.length === 0) return null;
  return (
    <div className={cx('pointer-events-none absolute inset-0 overflow-hidden', className)} aria-hidden="true">
      <div className="absolute left-1/2 top-1/2 flex w-[150%] -translate-x-1/2 -translate-y-1/2 -rotate-[10deg] gap-3">
        {cols.map((col, c) => (
          <div
            key={c}
            className="flex min-w-0 flex-1 flex-col gap-3 animate-art-drift will-change-transform"
            style={{
              animationDuration: `${speed + c * 9}s`,
              animationDirection: c % 2 ? 'reverse' : 'normal',
            }}
          >
            {[...col, ...col].map((id, i) => (
              <div key={i} className="aspect-square w-full overflow-hidden rounded-2xl bg-neutral-900 shadow-lg shadow-black/40">
                <img src={artUrl(id)} alt="" decoding="async" fetchPriority="low" className="h-full w-full scale-[1.35] object-cover" />
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
});
