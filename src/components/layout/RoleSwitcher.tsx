import clsx from 'clsx';
import { Check, ChevronDown, KeyRound, UserRound, Users } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { MEMBER_ROLE, ROLES, roleName } from '@/core/roles';
import { useAppStore } from '@/store/appStore';
import type { RoleId } from '@/types';

export function RoleSwitcher() {
  const currentRole = useAppStore((s) => s.currentRole);
  const enabledRoles = useAppStore((s) => s.enabledRoles);
  const setRole = useAppStore((s) => s.setRole);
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

  const onDuty = ROLES.filter((role) => enabledRoles.includes(role.id));
  const offDuty = ROLES.filter((role) => !enabledRoles.includes(role.id));

  const choose = (role: RoleId) => {
    setRole(role);
    setOpen(false);
  };

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className="flex h-9 items-center gap-2 rounded-pill border border-line bg-surface px-2.5 pr-2 text-footnote transition-colors hover:border-lineStrong"
      >
        <span className="grid h-5 w-5 place-items-center rounded-full bg-accentSoft text-[10px] font-semibold text-accent">
          {roleName(currentRole).slice(0, 1)}
        </span>
        <span className="hidden max-w-[92px] truncate text-ink sm:block">{roleName(currentRole)}</span>
        <ChevronDown size={13} className={clsx('text-faint transition-transform', open && 'rotate-180')} />
      </button>

      {open && (
        <div
          className="glass-strong animate-sheet absolute right-0 top-[44px] z-50 w-[288px] overflow-hidden rounded-panel shadow-lg"
          role="listbox"
        >
          <div className="border-b border-line px-4 py-2.5">
            <p className="text-caption font-medium text-ink">切换身份视角</p>
            <p className="mt-0.5 text-tiny text-muted">演示模式：无需重新登录，权限即时重算</p>
          </div>
          <div className="max-h-[52vh] overflow-y-auto p-1.5">
            <p className="px-2.5 pb-1 pt-1.5 text-tiny uppercase tracking-[0.14em] text-faint">在岗岗位</p>
            {onDuty.map((role) => (
              <button
                key={role.id}
                type="button"
                role="option"
                aria-selected={currentRole === role.id}
                onClick={() => choose(role.id)}
                className={clsx(
                  'flex w-full items-start gap-2.5 rounded-[10px] px-2.5 py-2 text-left transition-colors',
                  currentRole === role.id ? 'bg-accentSoft' : 'hover:bg-[rgba(120,120,128,0.10)]',
                )}
              >
                <Users size={15} className="mt-0.5 shrink-0 text-accent" />
                <span className="min-w-0 flex-1">
                  <span className="block text-subhead text-ink">{role.name}</span>
                  <span className="block truncate text-tiny text-faint">{role.desc}</span>
                </span>
                {currentRole === role.id && <Check size={14} className="mt-0.5 shrink-0 text-accent" />}
              </button>
            ))}

            <p className="px-2.5 pb-1 pt-3 text-tiny uppercase tracking-[0.14em] text-faint">普通同学</p>
            <button
              type="button"
              role="option"
              aria-selected={currentRole === 'member'}
              onClick={() => choose('member')}
              className={clsx(
                'flex w-full items-center gap-2.5 rounded-[10px] px-2.5 py-2 text-left transition-colors',
                currentRole === 'member' ? 'bg-accentSoft' : 'hover:bg-[rgba(120,120,128,0.10)]',
              )}
            >
              <UserRound size={15} className="shrink-0 text-muted" />
              <span className="flex-1 text-subhead text-ink">{MEMBER_ROLE.name}</span>
              {currentRole === 'member' && <Check size={14} className="text-accent" />}
            </button>

            {offDuty.length > 0 && (
              <>
                <p className="px-2.5 pb-1 pt-3 text-tiny uppercase tracking-[0.14em] text-faint">
                  未启用岗位（{offDuty.length}）
                </p>
                {offDuty.map((role) => (
                  <div
                    key={role.id}
                    className="flex items-start gap-2.5 rounded-[10px] px-2.5 py-1.5 opacity-45"
                  >
                    <Users size={15} className="mt-0.5 shrink-0 text-muted" />
                    <span className="min-w-0 flex-1">
                      <span className="block text-subhead text-ink">{role.name}</span>
                      <span className="block text-tiny text-faint">岗位未启用 · 由班长在设置中开启</span>
                    </span>
                  </div>
                ))}
              </>
            )}
          </div>
          <div className="border-t border-line px-2 py-2">
            <Link
              to="/bind"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2 rounded-[10px] px-2.5 py-2 text-footnote text-muted transition-colors hover:bg-[rgba(120,120,128,0.10)] hover:text-ink"
            >
              <KeyRound size={14} className="shrink-0 text-accent" />
              用岗位口令绑定身份
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
