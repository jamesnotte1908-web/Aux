import { APP_NAME } from '@shared/constants';
import { cx } from '../lib/format';

/** Wordmark: a small green five-bar sound wave next to the app name. */
export function Logo({ size = 'lg', className }: { size?: 'sm' | 'lg'; className?: string }) {
  const big = size === 'lg';
  return (
    <div className={cx('flex items-center gap-2.5 select-none', className)} aria-label={APP_NAME} role="img">
      <svg width={big ? 34 : 22} height={big ? 34 : 22} viewBox="0 0 40 40" aria-hidden="true">
        <g fill="#1ed760">
          <rect x="2" y="15" width="5" height="10" rx="2.5" />
          <rect x="10" y="9" width="5" height="22" rx="2.5" />
          <rect x="18" y="3" width="5" height="34" rx="2.5" />
          <rect x="26" y="11" width="5" height="18" rx="2.5" />
          <rect x="34" y="16" width="4" height="8" rx="2" />
        </g>
      </svg>
      <span className={cx('font-extrabold tracking-tight', big ? 'text-[34px] leading-none' : 'text-lg')}>
        {APP_NAME}
      </span>
    </div>
  );
}
