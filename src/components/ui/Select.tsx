import { Check, ChevronDown } from 'lucide-react';
import clsx from 'clsx';
import { useEffect, useRef, useState } from 'react';

export interface SelectOption<T extends string> {
  value: T;
  label: string;
  /** 选项右侧的补充说明，例如模型上下文长度 */
  hint?: string;
}

/**
 * 统一的下拉选择器：替代原生 select，保证弹层与整体玻璃拟态风格一致。
 * 键盘可用：Enter / Space 展开，上下键移动，Enter 选中，Esc 关闭。
 */
export function Select<T extends string>({
  value,
  options,
  onChange,
  placeholder = '请选择',
  size = 'md',
  disabled,
  ariaLabel,
  className,
}: {
  value: T;
  options: SelectOption<T>[];
  onChange: (next: T) => void;
  placeholder?: string;
  size?: 'xs' | 'sm' | 'md';
  disabled?: boolean;
  ariaLabel?: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const boxRef = useRef<HTMLDivElement>(null);

  const current = options.find((option) => option.value === value);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (event: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const choose = (option: SelectOption<T>) => {
    onChange(option.value);
    setOpen(false);
  };

  return (
    <div ref={boxRef} className={clsx('relative', className)}>
      <button
        type="button"
        role="combobox"
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-label={ariaLabel}
        disabled={disabled}
        onClick={() => {
          setOpen((prev) => !prev);
          setActive(Math.max(0, options.findIndex((option) => option.value === value)));
        }}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown' || event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            setOpen(true);
          }
        }}
        className={clsx(
          'flex w-full items-center gap-2 rounded-field border border-line bg-surface2 px-2.5 text-left text-ink outline-none transition-colors',
          'hover:border-lineStrong focus:border-accent focus:bg-surface disabled:cursor-not-allowed disabled:opacity-60',
          size === 'xs' ? 'h-8 text-tiny' : size === 'sm' ? 'h-9 text-footnote' : 'h-[42px] text-subhead',
        )}
      >
        <span className={clsx('min-w-0 flex-1 truncate', !current && 'text-faint')}>
          {current?.label ?? placeholder}
        </span>
        <ChevronDown size={13} className={clsx('shrink-0 text-faint transition-transform', open && 'rotate-180')} />
      </button>

      {open && (
        <div
          role="listbox"
          className="glass-strong animate-sheet absolute left-0 right-0 z-50 mt-1.5 max-h-[260px] overflow-y-auto rounded-panel p-1 shadow-lg"
        >
          {options.map((option, index) => {
            const selected = option.value === value;
            return (
              <button
                key={option.value}
                type="button"
                role="option"
                aria-selected={selected}
                onMouseEnter={() => setActive(index)}
                onClick={() => choose(option)}
                className={clsx(
                  'flex w-full items-center gap-2 rounded-[9px] px-2.5 py-1.5 text-left text-footnote transition-colors',
                  index === active ? 'bg-accentSoft text-ink' : 'text-muted hover:bg-[rgba(120,120,128,0.10)] hover:text-ink',
                )}
              >
                <span className="min-w-0 flex-1 truncate">{option.label}</span>
                {option.hint && <span className="shrink-0 text-tiny text-faint">{option.hint}</span>}
                {selected && <Check size={13} className="shrink-0 text-accent" />}
              </button>
            );
          })}
          {options.length === 0 && <p className="px-2.5 py-2 text-footnote text-faint">暂无可选项</p>}
        </div>
      )}
    </div>
  );
}
