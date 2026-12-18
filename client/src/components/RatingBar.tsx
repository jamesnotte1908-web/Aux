import { cx } from '../lib/format';

const LABELS = ['Skip it', 'Meh', 'Decent', 'Banger', 'Aux legend'];
/** Cold to hot: each score has its own color. */
const COLORS = ['#ff4d4d', '#ff8a1f', '#ffc83d', '#9be15d', '#1ed760'];

export function RatingBar({ value, onRate, disabled }: { value: number | null; onRate: (v: number) => void; disabled?: boolean }) {
  return (
    <div>
      <p
        key={value ?? 0}
        className={cx('mb-3 text-center text-[15px] font-black transition-colors', value !== null ? 'animate-pop' : 'text-muted')}
        style={value !== null ? { color: COLORS[value - 1] } : undefined}
        aria-hidden="true"
      >
        {value !== null ? `${value} · ${LABELS[value - 1]}` : 'Tap to rate'}
      </p>
      <div role="radiogroup" aria-label="Rate this song from 1 to 5" className="grid grid-cols-5 gap-2">
        {[1, 2, 3, 4, 5].map((n) => {
          const active = value === n;
          return (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={active}
              aria-label={`${n} – ${LABELS[n - 1]}`}
              disabled={disabled}
              onClick={() => onRate(n)}
              className={cx(
                'tabular flex aspect-square min-h-14 items-center justify-center rounded-2xl border text-[26px] font-extrabold transition-[transform,background-color,border-color,color] duration-150 active:scale-90 disabled:opacity-35',
                active ? 'scale-105 border-transparent text-black' : 'border-white/10 bg-white/[0.06] text-white backdrop-blur-md hover:bg-white/10',
              )}
              style={active ? { background: COLORS[n - 1], boxShadow: `0 10px 32px -8px ${COLORS[n - 1]}` } : undefined}
            >
              {n}
            </button>
          );
        })}
      </div>
      <div className="mt-2 flex justify-between px-1 text-xs font-medium text-muted" aria-hidden="true">
        <span>{LABELS[0]}</span>
        <span>{LABELS[4]}</span>
      </div>
    </div>
  );
}
