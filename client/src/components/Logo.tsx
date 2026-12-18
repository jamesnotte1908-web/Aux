import { APP_NAME } from '@shared/constants';
import { cx } from '../lib/format';

const BARS = [0.45, 0.75, 1, 0.6, 0.35];

/** Bouncing equalizer bars. */
export function Equalizer({
  height = 22,
  barWidth = 4,
  gap = 3,
  playing = true,
  color = 'linear-gradient(180deg, #5dffa0, #1ed760)',
  className,
}: {
  height?: number;
  barWidth?: number;
  gap?: number;
  playing?: boolean;
  color?: string;
  className?: string;
}) {
  return (
    <span className={cx('inline-flex items-end', className)} style={{ height, gap }} aria-hidden="true">
      {BARS.map((h, i) => (
        <span
          key={i}
          className={cx('eq-bar block rounded-full', playing && 'animate-eq')}
          style={{
            width: barWidth,
            height: height * h,
            background: color,
            animationDelay: `${-i * 0.17}s`,
            animationDuration: `${0.8 + (i % 3) * 0.22}s`,
          }}
        />
      ))}
    </span>
  );
}

/** Wordmark: live equalizer + app name. */
export function Logo({ size = 'lg', className, playing = true }: { size?: 'sm' | 'lg' | 'xl'; className?: string; playing?: boolean }) {
  const dims = { sm: { h: 18, w: 3, g: 2, text: 'text-lg' }, lg: { h: 30, w: 5, g: 3, text: 'text-[34px] leading-none' }, xl: { h: 44, w: 7, g: 4, text: 'text-[52px] leading-[0.95]' } }[size];
  return (
    <div className={cx('flex select-none items-center gap-3', className)} aria-label={APP_NAME} role="img">
      <Equalizer height={dims.h} barWidth={dims.w} gap={dims.g} playing={playing} />
      <span className={cx('font-black tracking-[-0.03em]', dims.text)}>{APP_NAME}</span>
    </div>
  );
}
