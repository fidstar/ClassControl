import clsx from 'clsx';
import type { ButtonHTMLAttributes, ReactNode } from 'react';

/* ---------------- Button ---------------- */
type ButtonVariant = 'primary' | 'ghost' | 'danger' | 'quiet';
type ButtonSize = 'sm' | 'md';

export function Button({
  variant = 'primary',
  size = 'md',
  className,
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; size?: ButtonSize }) {
  return (
    <button
      className={clsx(
        'btn',
        variant === 'primary' && 'btn-primary',
        variant === 'ghost' && 'btn-ghost',
        variant === 'danger' && 'btn-danger',
        variant === 'quiet' && 'bg-transparent text-accent hover:bg-accentSoft',
        size === 'sm' && 'min-h-[36px] px-3.5 text-footnote',
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
}

/* ---------------- Card ---------------- */
export function Card({
  children,
  className,
  hover,
  padded = true,
}: {
  children: ReactNode;
  className?: string;
  hover?: boolean;
  padded?: boolean;
}) {
  return (
    <div className={clsx('card', hover && 'card-hover', padded && 'p-4 sm:p-6', className)}>{children}</div>
  );
}

/* ---------------- Chip ---------------- */
type ChipTone = 'accent' | 'muted' | 'ok' | 'warn' | 'danger';

export function Chip({
  children,
  tone = 'accent',
  className,
}: {
  children: ReactNode;
  tone?: ChipTone;
  className?: string;
}) {
  return (
    <span
      className={clsx(
        'chip',
        tone === 'muted' && 'chip-muted',
        tone === 'ok' && 'chip-ok',
        tone === 'warn' && 'chip-warn',
        tone === 'danger' && 'chip-danger',
        className,
      )}
    >
      {children}
    </span>
  );
}

/* ---------------- Switch ---------------- */
export function Switch({
  checked,
  onChange,
  label,
  disabled,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={clsx(
        'relative h-[31px] w-[51px] shrink-0 rounded-pill transition-colors duration-200',
        checked ? 'bg-ok' : 'bg-[rgba(120,120,128,0.32)]',
        disabled && 'cursor-not-allowed opacity-45',
      )}
    >
      <span
        className={clsx(
          'absolute top-[2px] h-[27px] w-[27px] rounded-full bg-white shadow-sm transition-all duration-300 ease-apple',
          checked ? 'left-[22px]' : 'left-[2px]',
        )}
      />
    </button>
  );
}

/* ---------------- Segmented ---------------- */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  className,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (next: T) => void;
  className?: string;
}) {
  return (
    <div
      className={clsx(
        'inline-flex rounded-[10px] bg-[rgba(120,120,128,0.12)] p-[3px]',
        className,
      )}
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          onClick={() => onChange(option.value)}
          className={clsx(
            'rounded-[8px] px-3 py-1.5 text-footnote transition-all duration-200 ease-apple',
            value === option.value
              ? 'bg-surface font-medium text-ink shadow-sm'
              : 'text-muted hover:text-ink',
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

/* ---------------- Avatar ---------------- */
const AVATAR_SIZES = { sm: 28, md: 36, lg: 48, xl: 64 } as const;

export function Avatar({
  name,
  size = 'md',
  className,
}: {
  name: string;
  size?: keyof typeof AVATAR_SIZES;
  className?: string;
}) {
  const px = AVATAR_SIZES[size];
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) hash = (hash * 31 + name.charCodeAt(i)) % 360;
  const char = name.replace(/[0-9]/g, '').slice(-1) || name.slice(0, 1);
  return (
    <span
      className={clsx('inline-grid shrink-0 place-items-center rounded-full font-medium text-white', className)}
      style={{
        width: px,
        height: px,
        fontSize: px * 0.4,
        background: `linear-gradient(135deg, hsl(${hash} 68% 58%), hsl(${(hash + 38) % 360} 72% 46%))`,
      }}
      aria-hidden
    >
      {char}
    </span>
  );
}

/* ---------------- Skeleton ---------------- */
export function Skeleton({ className }: { className?: string }) {
  return <div className={clsx('skeleton', className)} />;
}

/* ---------------- EmptyState ---------------- */
export function EmptyState({
  icon,
  title,
  desc,
  action,
}: {
  icon?: ReactNode;
  title: string;
  desc?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      {icon && (
        <div className="mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-accentSoft text-accent">
          {icon}
        </div>
      )}
      <p className="text-headline text-ink">{title}</p>
      {desc && <p className="mt-1.5 max-w-[42ch] text-subhead text-muted">{desc}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

/* ---------------- PageHeader ---------------- */
export function PageHeader({
  eyebrow,
  title,
  desc,
  actions,
}: {
  eyebrow?: string;
  title: string;
  desc?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3 sm:mb-7 sm:gap-4">
      <div className="min-w-0">
        {eyebrow && (
          <p className="mb-1.5 text-caption font-semibold uppercase tracking-[0.18em] text-accent sm:mb-2">
            {eyebrow}
          </p>
        )}
        <h1 className="text-title1 text-ink">{title}</h1>
        {desc && <p className="mt-1.5 max-w-[64ch] text-subhead text-muted sm:mt-2">{desc}</p>}
      </div>
      {actions && <div className="flex items-center gap-2.5">{actions}</div>}
    </div>
  );
}

/* ---------------- StatBlock ---------------- */
export function StatBlock({
  label,
  value,
  unit,
  hint,
  tone = 'default',
}: {
  label: string;
  value: string | number;
  unit?: string;
  hint?: string;
  tone?: 'default' | 'danger' | 'ok';
}) {
  return (
    <div className="panel px-5 py-4">
      <p className="text-footnote text-muted">{label}</p>
      <p className="mt-1.5 flex items-baseline gap-1">
        <span
          className={clsx(
            'font-semibold tracking-[-0.02em] tabular-nums',
            tone === 'danger' ? 'text-danger' : tone === 'ok' ? 'text-ok' : 'text-ink',
          )}
          style={{ fontSize: 30 }}
        >
          {value}
        </span>
        {unit && <span className="text-footnote text-muted">{unit}</span>}
      </p>
      {hint && <p className="mt-1 text-caption text-faint">{hint}</p>}
    </div>
  );
}
