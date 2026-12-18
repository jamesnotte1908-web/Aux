import { useRoom } from '../hooks/useRoom';
import { useSocket } from '../hooks/useSocket';
import { cx } from '../lib/format';
import { IconWifiOff } from './icons';

export function Toasts() {
  const { toasts } = useRoom();
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-[70] flex flex-col items-center gap-2 px-4 pb-[max(env(safe-area-inset-bottom),20px)]" aria-live="assertive">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={cx(
            'max-w-sm animate-fade-up rounded-full px-5 py-3 text-center text-sm font-semibold shadow-2xl',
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
  if (connected) return null;
  return (
    <div className="pt-safe fixed inset-x-0 top-0 z-[70] flex justify-center" role="status">
      <div className="mt-2 flex animate-fade-up items-center gap-2 rounded-full bg-amber-400 px-4 py-2 text-sm font-semibold text-black shadow-xl">
        <IconWifiOff width={16} height={16} />
        {everConnected ? 'Connection lost. Reconnecting…' : 'Connecting to the game server…'}
      </div>
    </div>
  );
}
