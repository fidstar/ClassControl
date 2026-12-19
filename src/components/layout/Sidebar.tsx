import clsx from 'clsx';
import { PanelLeftClose, PanelLeftOpen, ShieldCheck, X } from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { BrandMark } from '@/components/BrandMark';
import { useAppStore } from '@/store/appStore';
import { useScopeSummary, useVisibleNav } from '@/hooks/useVisibleNav';
import { roleName } from '@/core/roles';

export function Sidebar() {
  const collapsed = useAppStore((s) => s.sidebarCollapsed);
  const toggleSidebar = useAppStore((s) => s.toggleSidebar);
  const mobileOpen = useAppStore((s) => s.mobileNavOpen);
  const setMobileNav = useAppStore((s) => s.setMobileNav);
  const className = useAppStore((s) => s.className);
  const term = useAppStore((s) => s.term);
  const currentRole = useAppStore((s) => s.currentRole);
  const groups = useVisibleNav();
  const scope = useScopeSummary();

  const content = (
    <div className="flex h-full flex-col">
      <div className={clsx('flex items-start gap-2 px-4 pb-2 pt-5', collapsed && 'lg:justify-center lg:px-2')}>
        {collapsed ? (
          <span className="hidden lg:block">
            <BrandMark size={30} />
          </span>
        ) : (
          <>
            <BrandMark size={30} className="mt-0.5 shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[15px] font-semibold leading-tight tracking-[-0.01em] text-ink">
                ClassControl 班宝
              </p>
              <p className="mt-0.5 truncate text-tiny text-faint">{className}</p>
            </div>
          </>
        )}
        <button
          type="button"
          className="ml-auto pt-0.5 text-faint transition-colors hover:text-ink lg:hidden"
          onClick={() => setMobileNav(false)}
          aria-label="关闭导航"
        >
          <X size={18} />
        </button>
      </div>

      <nav className="mt-3 flex-1 overflow-y-auto px-2.5 pb-3">
        {groups.map((group) => (
          <div key={group.id} className="mb-4">
            {!collapsed && (
              <p className="px-2.5 pb-1.5 text-tiny font-medium uppercase tracking-[0.14em] text-faint">
                {group.label}
              </p>
            )}
            <div className="grid gap-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    title={collapsed ? item.label : undefined}
                    className={({ isActive }) =>
                      clsx(
                        'group flex min-h-[44px] items-center gap-2.5 rounded-[10px] px-2.5 py-2 transition-colors duration-200 lg:min-h-[40px]',
                        collapsed && 'lg:justify-center lg:px-0',
                        isActive
                          ? 'bg-accentSoft font-medium text-accent'
                          : 'text-muted hover:bg-[rgba(120,120,128,0.10)] hover:text-ink',
                      )
                    }
                  >
                    <Icon size={18} strokeWidth={1.9} className="shrink-0" />
                    {!collapsed && <span className="truncate text-subhead">{item.label}</span>}
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className={clsx('border-t border-line px-3 py-3', collapsed && 'lg:px-1.5')}>
        {!collapsed ? (
          <>
            <div className="flex items-center gap-2 rounded-[10px] bg-surface2 px-2.5 py-2">
              <ShieldCheck size={15} className="shrink-0 text-accent" />
              <div className="min-w-0">
                <p className="truncate text-caption font-medium text-ink">
                  {roleName(currentRole)} · {scope.label}
                </p>
                <p className="text-tiny text-faint">可见 {scope.count} 个模块</p>
              </div>
            </div>
            <p className="mt-2 px-1 text-tiny leading-relaxed text-faint">{term}</p>
          </>
        ) : (
          <div className="grid place-items-center py-1 text-tiny text-faint">{scope.count}</div>
        )}
        <button
          type="button"
          onClick={toggleSidebar}
          className={clsx(
            'mt-2 hidden w-full items-center gap-2 rounded-[10px] px-2.5 py-1.5 text-caption text-faint transition-colors hover:bg-[rgba(120,120,128,0.10)] hover:text-ink lg:flex',
            collapsed && 'justify-center px-0',
          )}
        >
          {collapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
          {!collapsed && <span>收起侧边栏</span>}
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* 桌面侧边栏：功能层（玻璃），内容层不使用玻璃 */}
      <aside
        className={clsx(
          'glass fixed inset-y-0 left-0 z-40 hidden border-r border-line transition-[width] duration-[420ms] ease-apple will-change-[width] lg:block',
          collapsed ? 'w-[76px]' : 'w-[248px]',
        )}
      >
        {content}
      </aside>

      {/* 移动端抽屉 */}
      <div
        className={clsx(
          'fixed inset-0 z-[70] lg:hidden',
          mobileOpen ? 'pointer-events-auto' : 'pointer-events-none',
        )}
        aria-hidden={!mobileOpen}
      >
        <div
          className={clsx(
            'absolute inset-0 bg-black/30 transition-opacity duration-300',
            mobileOpen ? 'opacity-100' : 'opacity-0',
          )}
          onClick={() => setMobileNav(false)}
        />
        <aside
          className={clsx(
            'glass-strong absolute inset-y-0 left-0 w-[270px] border-r border-line transition-transform duration-300 ease-apple',
            mobileOpen ? 'translate-x-0' : '-translate-x-full',
          )}
        >
          {content}
        </aside>
      </div>
    </>
  );
}
