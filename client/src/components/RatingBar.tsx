import { cx } from '../lib/format';

const LABELS = ['Skip it', 'Meh', 'Decent', 'Banger', 'Aux legend'];

export function RatingBar({ value, onRate, disabled }: { value: number | null; onRate: (v: number) => void; disabled?: boolean }) {
  return (
    <div>
      <p className={cx('mb-3 text-center text-sm font-bold transition-colors', value !== null ? 'text-accent' : 'text-muted')} aria-hidden="true">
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
                active
                  ? 'scale-105 border-accent bg-accent text-black shadow-[0_8px_30px_-6px_rgba(30,215,96,0.6)]'
                  : 'border-line-strong bg-white/[0.05] text-white hover:bg-white/10',
              )}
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
