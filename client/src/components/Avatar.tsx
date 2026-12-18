import { cx, hueFor, initials } from '../lib/format';

export function Avatar({ id, name, size = 40, dim }: { id: string; name: string; size?: number; dim?: boolean }) {
  const hue = hueFor(id);
  return (
    <span
      aria-hidden="true"
      className={cx('inline-flex shrink-0 items-center justify-center rounded-full font-bold text-black', dim && 'opacity-40 grayscale')}
      style={{
        width: size,
        height: size,
        fontSize: size * 0.38,
        background: `linear-gradient(135deg, hsl(${hue} 85% 72%), hsl(${(hue + 40) % 360} 80% 58%))`,
      }}
    >
      {initials(name)}
    </span>
  );
}
