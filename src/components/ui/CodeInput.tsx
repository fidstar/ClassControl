import clsx from 'clsx';
import { Fragment, useEffect, useRef } from 'react';
import type { ClipboardEvent, KeyboardEvent } from 'react';

const LETTER = /[A-Z]/;

function sanitize(raw: string): string {
  return raw
    .toUpperCase()
    .split('')
    .filter((char) => LETTER.test(char))
    .join('');
}

/**
 * 岗位绑定口令输入：10 个独立方格（前 5 + 后 5，中间固定「-」）
 * - 输入自动跳到下一格
 * - 退格清空当前格并回到上一格
 * - 支持一次粘贴 10 位（自动大写、过滤非字母）
 */
export function CodeInput({
  value,
  onChange,
  disabled,
  invalid,
}: {
  value: string;
  onChange: (next: string) => void;
  disabled?: boolean;
  invalid?: boolean;
}) {
  const refs = useRef<Array<HTMLInputElement | null>>([]);

  useEffect(() => {
    if (disabled) return;
    if (value.length === 0) refs.current[0]?.focus();
  }, [disabled, value.length]);

  const chars = value.split('').slice(0, 10);

  const focusAt = (index: number) => {
    const target = refs.current[Math.max(0, Math.min(9, index))];
    target?.focus();
    target?.select();
  };

  const write = (index: number, text: string) => {
    const clean = sanitize(text);
    if (!clean) {
      onChange(value.slice(0, index) + value.slice(index + 1));
      return;
    }
    const charsArr = chars.slice();
    while (charsArr.length < 10) charsArr.push('');
    for (let i = 0; i < clean.length && index + i < 10; i += 1) {
      charsArr[index + i] = clean[i];
    }
    onChange(charsArr.join('').replace(/\s/g, '').slice(0, 10));
    const nextIndex = Math.min(9, index + clean.length);
    window.setTimeout(() => focusAt(nextIndex), 0);
  };

  const onKeyDown = (index: number, event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Backspace') {
      event.preventDefault();
      if (chars[index]) {
        const arr = chars.slice();
        arr[index] = '';
        onChange(arr.join('').replace(/\s/g, ''));
        focusAt(index);
      } else if (index > 0) {
        const arr = chars.slice();
        arr[index - 1] = '';
        onChange(arr.join('').replace(/\s/g, ''));
        focusAt(index - 1);
      }
      return;
    }
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      focusAt(index - 1);
    }
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      focusAt(index + 1);
    }
  };

  const onPaste = (event: ClipboardEvent<HTMLDivElement>) => {
    const text = sanitize(event.clipboardData.getData('text'));
    if (!text) return;
    event.preventDefault();
    onChange(text.slice(0, 10));
    window.setTimeout(() => focusAt(Math.min(9, text.length)), 0);
  };

  const boxClass = (index: number) =>
    clsx(
      'h-[46px] w-full min-w-0 max-w-[42px] justify-self-center rounded-[10px] border text-center text-[17px] font-semibold uppercase tabular-nums transition-all duration-200 ease-apple',
      'bg-surface text-ink caret-accent outline-none sm:h-[52px] sm:max-w-[44px] sm:text-[20px]',
      invalid
        ? 'border-danger focus:border-danger focus:ring-4 focus:ring-[rgba(255,59,48,0.16)]'
        : 'border-lineStrong focus:border-accent focus:ring-4 focus:ring-[rgba(0,113,227,0.16)]',
      disabled && 'opacity-50',
    );

  return (
    <div
      className="grid w-full grid-cols-[repeat(5,minmax(0,1fr))_auto_repeat(5,minmax(0,1fr))] items-center gap-1 sm:gap-1.5"
      onPaste={onPaste}
      role="group"
      aria-label="十位岗位绑定口令"
    >
      {Array.from({ length: 10 }).map((_, index) => (
        <Fragment key={index}>
          {index === 5 && (
            <span className="select-none px-0.5 text-subhead font-light text-faint sm:text-title2" aria-hidden>
              -
            </span>
          )}
          <input
            ref={(el) => {
              refs.current[index] = el;
            }}
            value={chars[index] ?? ''}
            onChange={(event) => write(index, event.target.value.slice(-1) || '')}
            onKeyDown={(event) => onKeyDown(index, event)}
            onFocus={(event) => event.currentTarget.select()}
            disabled={disabled}
            inputMode="text"
            autoCapitalize="characters"
            autoComplete="off"
            spellCheck={false}
            aria-label={`第 ${index + 1} 位`}
            className={boxClass(index)}
            maxLength={1}
          />
        </Fragment>
      ))}
    </div>
  );
}
