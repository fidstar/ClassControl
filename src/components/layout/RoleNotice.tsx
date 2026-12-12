import { X } from 'lucide-react';
import { useEffect } from 'react';
import { useAppStore } from '@/store/appStore';
import { roleName } from '@/core/roles';

export function RoleNotice() {
  const notice = useAppStore((s) => s.switchNotice);
  const dismiss = useAppStore((s) => s.dismissSwitchNotice);

  useEffect(() => {
    if (!notice) return undefined;
    const timer = window.setTimeout(dismiss, 6000);
    return () => window.clearTimeout(timer);
  }, [notice, dismiss]);

  if (!notice) return null;

  return (
    <div className="animate-rise mb-5 flex items-center gap-2.5 rounded-panel border border-[rgba(0,113,227,0.18)] bg-accentSoft px-4 py-2.5">
      <span className="h-1.5 w-1.5 rounded-full bg-accent" />
      <p className="flex-1 text-footnote text-ink">
        当前以 <strong className="font-semibold text-accent">{roleName(notice)}</strong> 身份浏览，菜单与权限已按该岗位重算
      </p>
      <button
        type="button"
        onClick={dismiss}
        aria-label="关闭提示"
        className="text-faint transition-colors hover:text-ink"
      >
        <X size={14} />
      </button>
    </div>
  );
}
