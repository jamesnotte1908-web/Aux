import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useYouTubePlayer } from '../hooks/useYouTubePlayer';
import { cx } from '../lib/format';

/**
 * Reserves a visible 16:9 spot on the page. The single persistent YouTube player
 * is positioned over it (it is never re-created), and `overlay` renders on top.
 */
export function YouTubeSlot({ overlay, className }: { overlay?: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const player = useYouTubePlayer();
  const { registerSlot, pause } = player;

  useEffect(() => {
    registerSlot(ref.current);
    return () => {
      registerSlot(null);
      // Never play audio from a player that is no longer on screen.
      pause();
    };
  }, [registerSlot, pause]);

  return (
    <div ref={ref} className={cx('relative aspect-video w-full overflow-hidden rounded-2xl bg-black/50 ring-1 ring-line', className)}>
      {player.apiFailed && (
        <div className="absolute inset-0 flex items-center justify-center p-4 text-center text-sm text-muted">
          The YouTube player couldn't load. Check your connection or content blocker.
        </div>
      )}
      {overlay && player.overlayEl ? createPortal(overlay, player.overlayEl) : null}
    </div>
  );
}
