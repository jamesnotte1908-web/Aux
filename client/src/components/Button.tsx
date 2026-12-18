import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cx } from '../lib/format';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'outline';

const styles: Record<Variant, string> = {
  primary: 'bg-accent text-black hover:bg-accent-strong glow-accent disabled:shadow-none',
  secondary: 'bg-white text-black hover:bg-white/90',
  ghost: 'bg-white/[0.07] text-white backdrop-blur-md hover:bg-white/[0.12]',
  outline: 'border border-line-strong text-white hover:bg-white/[0.06]',
  danger: 'bg-danger/15 text-danger hover:bg-danger/25',
};

export function Button({
  variant = 'primary',
  size = 'lg',
  full = true,
  className,
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: 'lg' | 'md' | 'sm'; full?: boolean; children: ReactNode }) {
  return (
    <button
      type="button"
      {...rest}
      className={cx(
        'inline-flex select-none items-center justify-center gap-2 rounded-full font-bold transition-[transform,background-color,opacity] duration-150 active:scale-[0.97] disabled:opacity-35 disabled:active:scale-100',
        size === 'lg' && 'min-h-14 px-6 text-[17px]',
        size === 'md' && 'min-h-12 px-5 text-[15px]',
        size === 'sm' && 'min-h-10 px-4 text-sm',
        full && 'w-full',
        styles[variant],
        className,
      )}
    >
      {children}
    </button>
  );
}
