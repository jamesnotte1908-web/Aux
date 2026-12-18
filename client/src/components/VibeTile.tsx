import { cx } from '../lib/format';
import { IconCheck } from './icons';

export function VibeTile({
  label,
  subtitle,
  selected,
  onToggle,
  special,
  disabled,
}: {
  label: string;
  subtitle: string;
  selected: boolean;
  onToggle: () => void;
  special?: boolean;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      disabled={disabled}
      onClick={onToggle}
      className={cx(
        'relative flex min-h-[84px] flex-col items-start justify-end rounded-2xl border p-3.5 text-left transition-[transform,background-color,border-color] duration-150 active:scale-[0.97]',
        selected
          ? 'border-accent bg-accent/[0.12]'
          : special
            ? 'border-line-strong bg-white/[0.04] hover:bg-white/[0.07]'
            : 'border-line bg-surface hover:bg-surface-2',
      )}
    >
      <span
        className={cx(
          'absolute right-3 top-3 flex h-5 w-5 items-center justify-center rounded-full border transition-colors',
          selected ? 'border-accent bg-accent text-black' : 'border-white/20',
        )}
        aria-hidden="true"
      >
        {selected && <IconCheck width={12} height={12} strokeWidth={3.5} />}
      </span>
      <span className="text-[17px] font-extrabold leading-tight">{label}</span>
      <span className="mt-0.5 text-[12.5px] leading-snug text-muted">{subtitle}</span>
    </button>
  );
}
