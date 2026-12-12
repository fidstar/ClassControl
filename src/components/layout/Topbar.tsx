import { Menu, Search } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { NAV_BY_PATH, NAV_GROUPS } from '@/core/nav';
import { useAppStore } from '@/store/appStore';
import { RoleSwitcher } from './RoleSwitcher';

export function Topbar({ onOpenSearch }: { onOpenSearch: () => void }) {
  const location = useLocation();
  const setMobileNav = useAppStore((s) => s.setMobileNav);
  const item = NAV_BY_PATH[location.pathname];
  const group = NAV_GROUPS.find((g) => g.items.some((i) => i.path === location.pathname));
  const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);

  return (
    <header className="glass sticky top-0 z-30 flex h-[52px] items-center gap-3 border-b border-line px-4 sm:px-6">
      <button
        type="button"
        className="text-muted transition-colors hover:text-ink lg:hidden"
        onClick={() => setMobileNav(true)}
        aria-label="打开导航"
      >
        <Menu size={20} />
      </button>

      <div className="flex min-w-0 items-center gap-1.5 text-footnote">
        <span className="hidden text-faint sm:inline">{group?.label ?? '工作台'}</span>
        {item && (
          <>
            <span className="hidden text-faint/60 sm:inline">/</span>
            <span className="truncate font-medium text-ink">{item.label}</span>
          </>
        )}
      </div>

      <button
        type="button"
        onClick={onOpenSearch}
        className="ml-auto hidden h-9 w-[260px] items-center gap-2 rounded-pill border border-line bg-surface px-3 text-footnote text-faint transition-colors hover:border-lineStrong md:flex"
      >
        <Search size={15} />
        <span className="flex-1 text-left">搜索同学、公告、任务…</span>
        <span className="rounded-[5px] border border-line px-1 text-tiny">{isMac ? '⌘K' : 'Ctrl K'}</span>
      </button>

      <button
        type="button"
        onClick={onOpenSearch}
        aria-label="搜索"
        className="icon-btn ml-auto border-transparent bg-[rgba(120,120,128,0.12)] md:hidden"
      >
        <Search size={16} />
      </button>

      <RoleSwitcher />

      <span
        className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-[12px] font-semibold text-white"
        style={{ background: 'linear-gradient(135deg,#0071e3,#bf5af2)' }}
        title="演示账号"
      >
        班
      </span>
    </header>
  );
}
