import type { Vibe } from '@shared/constants';
import { cx } from '../lib/format';
import { VIBE_COLORS, VIBE_COVER, artUrl } from '../lib/vibes';
import { IconCheck } from './icons';

/** A vibe option: album art behind, the vibe's colors on top. */
export function VibeTile({
  label,
  subtitle,
  selected,
  onToggle,
  vibe,
  collage,
  disabled,
}: {
  label: string;
  subtitle: string;
  selected: boolean;
  onToggle: () => void;
  vibe?: Vibe;
  /** Special tiles show a mosaic of covers instead of one. */
  collage?: string[];
  disabled?: boolean;
}) {
  const colors = vibe ? VIBE_COLORS[vibe] : { from: '#1ed760', to: '#8a5cff' };
  return (
    <button
      type="button"
      aria-pressed={selected}
      disabled={disabled}
      onClick={onToggle}
      className={cx(
        'group relative isolate flex min-h-[96px] flex-col items-start justify-end overflow-hidden rounded-2xl p-3.5 text-left transition-[transform,box-shadow] duration-200 active:scale-[0.96]',
        selected ? 'shadow-xl' : 'shadow-md shadow-black/30',
      )}
      style={selected ? { boxShadow: `0 0 0 2px ${colors.from}, 0 12px 30px -12px ${colors.from}` } : undefined}
    >
      <span className="absolute inset-0 -z-10 bg-surface" aria-hidden="true">
        {collage ? (
          <span className="grid h-full w-full grid-cols-3 grid-rows-2">
            {collage.slice(0, 6).map((id) => (
              <img key={id} src={artUrl(id)} alt="" loading="lazy" className="h-full w-full scale-[1.35] object-cover" />
            ))}
          </span>
        ) : vibe ? (
          <img src={artUrl(VIBE_COVER[vibe])} alt="" loading="lazy" className="h-full w-full scale-[1.15] object-cover transition-transform duration-500 group-hover:scale-[1.25]" />
        ) : null}
      </span>
      <span
        className={cx('absolute inset-0 -z-10 transition-opacity duration-200', selected ? 'opacity-[0.82]' : 'opacity-[0.92]')}
        aria-hidden="true"
        style={{
          background: selected
            ? `linear-gradient(150deg, ${colors.from}e6, ${colors.to}b3 55%, #0a0a0acc)`
            : `linear-gradient(180deg, #0a0a0a80 0%, #0a0a0ae6 70%), linear-gradient(150deg, ${colors.from}55, transparent 60%)`,
        }}
      />
      <span
        className={cx(
          'absolute right-3 top-3 flex h-6 w-6 items-center justify-center rounded-full border-2 transition-all',
          selected ? 'animate-pop-in border-white bg-white text-black' : 'border-white/35 bg-black/20',
        )}
        aria-hidden="true"
      >
        {selected && <IconCheck width={13} height={13} strokeWidth={3.5} />}
      </span>
      <span className="text-[18px] font-black leading-tight tracking-tight drop-shadow">{label}</span>
      <span className={cx('mt-0.5 text-[12.5px] font-medium leading-snug', selected ? 'text-white/90' : 'text-white/60')}>{subtitle}</span>
    </button>
  );
}
