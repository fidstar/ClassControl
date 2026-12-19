import { ChevronDown, KeyRound, LogOut, Palette, RotateCcw, ShieldCheck, Store } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { roleName } from '@/core/roles';
import { IS_DEMO } from '@/demo/config';
import { resetDemoData } from '@/demo/seed';
import { useAppStore } from '@/store/appStore';
import { clearLocalData, stopSync } from '@/store/sync';
import { useSessionStore } from '@/store/sessionStore';

export function AccountMenu() {
  const navigate = useNavigate();
  const currentRole = useAppStore((s) => s.currentRole);
  const className = useAppStore((s) => s.className);
  const roleId = useSessionStore((s) => s.roleId);
  const logout = useSessionStore((s) => s.logout);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) setOpen(false);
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

  const signOut = () => {
    stopSync();
    clearLocalData();
    logout();
    setOpen(false);
    navigate('/login', { replace: true });
  };

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        className="flex h-9 items-center gap-2 rounded-pill border border-line bg-surface px-2.5 pr-2 text-footnote transition-colors hover:border-lineStrong"
      >
        <span className="grid h-5 w-5 place-items-center rounded-full bg-accentSoft text-[10px] font-semibold text-accent">
          {roleName(currentRole).slice(0, 1)}
        </span>
        <span className="hidden max-w-[92px] truncate text-ink sm:block">{roleName(currentRole)}</span>
        <ChevronDown size={13} className={`text-faint transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div
          className="glass-strong animate-sheet absolute right-0 top-[44px] z-50 w-[248px] overflow-hidden rounded-panel shadow-lg"
          role="menu"
        >
          <div className="border-b border-line px-4 py-3">
            <p className="truncate text-subhead font-medium text-ink">{roleName(currentRole)}</p>
            <p className="mt-0.5 truncate text-tiny text-faint">{className || '未命名班级'}</p>
          </div>
          {IS_DEMO && (
            <div className="border-b border-line px-3 py-2.5">
              <p className="px-1 text-tiny text-faint">演示身份（由演示口令绑定）</p>
              <button
                type="button"
                onClick={() => {
                  useSessionStore.setState({ roleId: null });
                  setOpen(false);
                  navigate('/bind', { replace: true });
                }}
                className="mt-1 flex w-full items-center gap-2 rounded-[10px] px-2 py-2 text-left text-footnote text-muted transition-colors hover:bg-[rgba(120,120,128,0.10)] hover:text-ink"
              >
                <KeyRound size={14} /> 换一个岗位身份
              </button>
            </div>
          )}
          <div className="p-1.5">
            <MenuLink to="/theme" icon={<Palette size={14} />} label="主题与背景" onNavigate={() => setOpen(false)} />
            {!IS_DEMO && roleId === 'monitor' && (
              <MenuLink
                to="/storage"
                icon={<Store size={14} />}
                label="Gitee 存储"
                onNavigate={() => setOpen(false)}
              />
            )}
            <MenuLink
              to="/settings"
              icon={<ShieldCheck size={14} />}
              label="岗位与权限"
              onNavigate={() => setOpen(false)}
            />
            {IS_DEMO && (
              <button
                type="button"
                onClick={() => resetDemoData()}
                className="flex w-full items-center gap-2 rounded-[10px] px-2.5 py-2 text-left text-footnote text-muted transition-colors hover:bg-[rgba(120,120,128,0.10)] hover:text-ink"
              >
                <RotateCcw size={14} /> 重置演示数据
              </button>
            )}
          </div>
          {!IS_DEMO && (
            <div className="border-t border-line p-1.5">
              <button
                type="button"
                onClick={signOut}
                className="flex w-full items-center gap-2 rounded-[10px] px-2.5 py-2 text-left text-footnote text-muted transition-colors hover:bg-[rgba(120,120,128,0.10)] hover:text-danger"
              >
                <LogOut size={14} /> 退出登录
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function MenuLink({
  to,
  icon,
  label,
  onNavigate,
}: {
  to: string;
  icon: ReactNode;
  label: string;
  onNavigate: () => void;
}) {
  return (
    <Link
      to={to}
      onClick={onNavigate}
      className="flex items-center gap-2 rounded-[10px] px-2.5 py-2 text-footnote text-muted transition-colors hover:bg-[rgba(120,120,128,0.10)] hover:text-ink"
      role="menuitem"
    >
      <span className="text-accent">{icon}</span>
      {label}
    </Link>
  );
}
