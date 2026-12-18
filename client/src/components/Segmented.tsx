import { cx } from '../lib/format';

export function Segmented<T extends string | number>({
  label,
  options,
  value,
  onChange,
  disabled,
}: {
  label: string;
  options: readonly { value: T; label: string; hint?: string }[];
  value: T;
  onChange: (v: T) => void;
  disabled?: boolean;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex gap-1 rounded-full bg-white/[0.06] p-1">
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={String(o.value)}
            type="button"
            role="radio"
            aria-checked={active}
            disabled={disabled}
            onClick={() => onChange(o.value)}
            className={cx(
              'min-h-11 flex-1 rounded-full px-3 text-[15px] font-semibold transition-colors duration-150',
              active ? 'bg-white text-black' : 'text-muted hover:text-white',
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
