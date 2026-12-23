import { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { useAppStore } from '@/store/appStore';
import { useThemeStore } from '@/store/themeStore';
import { startWorkflowReminders } from '@/store/workflowReminders';
import { ToastHost } from '@/components/ui/ToastHost';
import { AiCommander } from './AiCommander';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';
import { CommandPalette } from './CommandPalette';

export function AppShell() {
  const collapsed = useAppStore((s) => s.sidebarCollapsed);
  const background = useThemeStore((s) => s.background);
  const blur = useThemeStore((s) => s.blur);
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

  // 工作流节点到期自动生成催办待办（节点完成后自动勾选）
  useEffect(() => startWorkflowReminders(), []);

  return (
    <div className="min-h-screen">
      {background && (
        <>
          <div
            aria-hidden
            className="app-background"
            style={{ backgroundImage: `url(${background})`, filter: `blur(${blur}px)` }}
          />
          <div aria-hidden className="app-background-overlay" />
        </>
      )}
      <Sidebar />
      <div
        className="transition-[margin] duration-[420ms] ease-apple will-change-[margin]"
        style={{ marginLeft: 0 }}
        data-collapsed={collapsed}
      >
        <div className={collapsed ? 'lg:ml-[76px]' : 'lg:ml-[248px]'}>
          <Topbar onOpenSearch={() => setSearchOpen(true)} />
          <main className="mx-auto w-full max-w-canvas px-4 pb-20 pt-4 sm:px-6 sm:pb-16 sm:pt-6">
            <Outlet />
          </main>
        </div>
      </div>
      <CommandPalette open={searchOpen} onClose={() => setSearchOpen(false)} />
      {/* 常驻执行助手：任何页面都能一句话安排工作 */}
      <AiCommander />
      <ToastHost />
    </div>
  );
}
