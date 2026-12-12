import { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { useAppStore } from '@/store/appStore';
import { ToastHost } from '@/components/ui/ToastHost';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';
import { RoleNotice } from './RoleNotice';
import { CommandPalette } from './CommandPalette';

export function AppShell() {
  const collapsed = useAppStore((s) => s.sidebarCollapsed);
  const location = useLocation();
  const [searchOpen, setSearchOpen] = useState(false);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setSearchOpen((open) => !open);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [location.pathname]);

  return (
    <div className="min-h-screen bg-bg">
      <Sidebar />
      <div
        className="transition-[margin] duration-[420ms] ease-apple will-change-[margin]"
        style={{ marginLeft: 0 }}
        data-collapsed={collapsed}
      >
        <div className={collapsed ? 'lg:ml-[76px]' : 'lg:ml-[248px]'}>
          <Topbar onOpenSearch={() => setSearchOpen(true)} />
          <main className="mx-auto w-full max-w-canvas px-4 pb-16 pt-6 sm:px-6">
            <RoleNotice />
            <Outlet />
          </main>
        </div>
      </div>
      <CommandPalette open={searchOpen} onClose={() => setSearchOpen(false)} />
      <ToastHost />
    </div>
  );
}
