import { useRoom } from '../hooks/useRoom';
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
