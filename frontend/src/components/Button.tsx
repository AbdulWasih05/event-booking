import type { ButtonHTMLAttributes } from 'react';
import { Spinner } from './Spinner';

type Variant = 'primary' | 'secondary' | 'danger';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  /** `sm` is for dense places: the top bar and table rows. */
  size?: 'md' | 'sm';
  /** Shows a spinner and disables the button, so a pending action cannot be sent twice. */
  loading?: boolean;
}

const VARIANT_CLASSES: Record<Variant, string> = {
  // Ink-filled: the one clear action in its group.
  primary: 'border-ink bg-ink text-paper enabled:hover:bg-ink/85',
  secondary: 'border-rule-strong bg-paper text-ink enabled:hover:bg-sheet',
  danger: 'border-human bg-human text-paper enabled:hover:bg-human/85',
};

const SIZE_CLASSES = {
  md: 'h-9 px-3.5 text-sm',
  sm: 'h-8 px-3 text-[13px]',
};

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  type = 'button',
  disabled,
  className = '',
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={`group/button inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-control border font-medium whitespace-nowrap transition-[background-color,border-color,color,scale] duration-150 enabled:active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 touch:h-10 ${SIZE_CLASSES[size]} ${VARIANT_CLASSES[variant]} ${className}`}
      {...props}
    >
      {loading && <Spinner />}
      {children}
    </button>
  );
}
