import clsx from 'clsx';
import { AlertTriangle, Check, Info, X } from 'lucide-react';
import { useToastStore } from '@/store/toastStore';

const TONE_ICON = {
  ok: Check,
  warn: AlertTriangle,
  danger: AlertTriangle,
  info: Info,
};

const TONE_CLASS = {
  ok: 'text-ok',
  warn: 'text-warn',
  danger: 'text-danger',
  info: 'text-accent',
};

export function ToastHost() {
  const items = useToastStore((state) => state.items);
  const dismiss = useToastStore((state) => state.dismiss);

  return (
    <div className="pointer-events-none fixed inset-x-0 top-[64px] z-[90] flex flex-col items-center gap-2 px-4">
      {items.map((item) => {
        const Icon = TONE_ICON[item.tone];
        return (
          <div
            key={item.id}
            className="animate-sheet glass-strong pointer-events-auto flex w-full max-w-[420px] items-start gap-3 rounded-panel px-4 py-3 shadow-md"
            role="status"
          >
            <Icon size={17} className={clsx('mt-0.5 shrink-0', TONE_CLASS[item.tone])} />
            <div className="min-w-0 flex-1">
              <p className="text-subhead font-medium text-ink">{item.title}</p>
              {item.desc && <p className="mt-0.5 text-footnote text-muted">{item.desc}</p>}
            </div>
            <button
              type="button"
              onClick={() => dismiss(item.id)}
              aria-label="关闭提示"
              className="mt-0.5 text-faint transition-colors hover:text-ink"
            >
              <X size={14} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
