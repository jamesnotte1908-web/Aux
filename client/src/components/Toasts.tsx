import { useEffect, useState } from 'react';
import { useRoom } from '../hooks/useRoom';
import { useSocket } from '../hooks/useSocket';
import { cx } from '../lib/format';
import { IconWifiOff } from './icons';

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

export function ConnectionBanner() {
  const { connected, everConnected } = useSocket();
  // The free server sleeps when idle; the first visit can take a while to wake it.
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (connected) {
      setSlow(false);
      return;
    }
    const t = setTimeout(() => setSlow(true), 4000);
    return () => clearTimeout(t);
  }, [connected]);
  if (connected) return null;
  return (
    <div className="pt-safe fixed inset-x-0 top-0 z-[70] flex justify-center" role="status">
      <div className="mt-2 flex animate-fade-up items-center gap-2 rounded-full bg-amber-400 px-4 py-2 text-sm font-semibold text-black shadow-xl">
        <IconWifiOff width={16} height={16} />
        {everConnected ? 'Connection lost. Reconnecting…' : slow ? 'Waking up the server, up to a minute…' : 'Connecting to the game server…'}
      </div>
    </div>
  );
}
