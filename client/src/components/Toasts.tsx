import { useEffect, useState } from 'react';
import { useRoom } from '../hooks/useRoom';
import { useSocket } from '../hooks/useSocket';
import { cx } from '../lib/format';

export function Toasts() {
  const { toasts } = useRoom();
  return (
    // Top of the screen, so toasts never cover the big buttons pinned at the bottom.
    <div
      className="pointer-events-none fixed inset-x-0 top-0 z-[70] flex flex-col items-center gap-2 px-4"
      style={{ paddingTop: 'calc(env(safe-area-inset-top, 0px) + 12px)' }}
      aria-live="assertive"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          className={cx(
            'max-w-sm animate-pop rounded-full px-5 py-3 text-center text-sm font-semibold shadow-2xl shadow-black/50',
            t.tone === 'error' ? 'bg-danger text-white' : 'bg-white text-black',
          )}
        >
          {t.text}
        </div>
      ))}
    </div>
  );
}

/** Shown only when an established connection drops (never while the page first connects). */
export function ConnectionBanner() {
  const { connected, everConnected } = useSocket();
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (connected || !everConnected) {
      setShow(false);
      return;
    }
    // Ignore blips: a quick reconnect shouldn't flash anything.
    const t = setTimeout(() => setShow(true), 1200);
    return () => clearTimeout(t);
  }, [connected, everConnected]);
  if (!show) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-[70] flex justify-center" style={{ paddingTop: 'calc(env(safe-area-inset-top, 0px) + 64px)' }} role="status">
      <div className="flex animate-pop items-center gap-2.5 rounded-full border border-white/10 bg-neutral-900/85 px-4 py-2 text-sm font-semibold text-white shadow-xl shadow-black/50 backdrop-blur-xl">
        <span className="relative flex h-2.5 w-2.5">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-danger opacity-60" />
          <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-danger" />
        </span>
        Reconnecting…
      </div>
    </div>
  );
}
