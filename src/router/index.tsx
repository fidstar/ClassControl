import { Suspense, lazy, useEffect } from 'react';
import type { ComponentType, ReactNode } from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from '@/components/layout/AppShell';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { Skeleton } from '@/components/ui/primitives';
import { NAV_GROUPS } from '@/core/nav';
import { IS_DEMO } from '@/demo/config';
import { ServerError } from '@/api/server';
import { clearLocalData, startSync } from '@/store/sync';
import { useSessionStore } from '@/store/sessionStore';
import { ModulePlaceholder } from '@/pages/ModulePlaceholder';
import { NotFound } from '@/pages/Forbidden';
import { DemoBindPage } from '@/demo/BindPage';
import { ModuleGate } from './ModuleGate';

/* 页面级代码分割：首屏只加载工作台，其余路由按需拉取 */
const Dashboard = lazy(() => import('@/pages/Dashboard').then((m) => ({ default: m.Dashboard })));
const TodosPage = lazy(() => import('@/pages/TodosPage').then((m) => ({ default: m.TodosPage })));
const StudentsPage = lazy(() =>
  import('@/pages/StudentsPage').then((m) => ({ default: m.StudentsPage })),
);
const ProfilesPage = lazy(() =>
  import('@/pages/ProfilesPage').then((m) => ({ default: m.ProfilesPage })),
);
const RollcallPage = lazy(() =>
  import('@/pages/RollcallPage').then((m) => ({ default: m.RollcallPage })),
);
const WorkflowPage = lazy(() =>
  import('@/pages/WorkflowPage').then((m) => ({ default: m.WorkflowPage })),
);
const DormPage = lazy(() => import('@/pages/DormPage').then((m) => ({ default: m.DormPage })));
const TicketsPage = lazy(() =>
  import('@/pages/TicketsPage').then((m) => ({ default: m.TicketsPage })),
);
const LedgerPage = lazy(() =>
  import('@/pages/LedgerPage').then((m) => ({ default: m.LedgerPage })),
);
const GradesPage = lazy(() => import('@/pages/GradesPage').then((m) => ({ default: m.GradesPage })));
const InsightsPage = lazy(() =>
  import('@/pages/InsightsPage').then((m) => ({ default: m.InsightsPage })),
);
const AnnouncementsPage = lazy(() =>
  import('@/pages/AnnouncementsPage').then((m) => ({ default: m.AnnouncementsPage })),
);
const TasksPage = lazy(() => import('@/pages/TasksPage').then((m) => ({ default: m.TasksPage })));
const CarePage = lazy(() => import('@/pages/CarePage').then((m) => ({ default: m.CarePage })));
const ThemePage = lazy(() => import('@/pages/ThemePage').then((m) => ({ default: m.ThemePage })));
const AiPage = lazy(() => import('@/pages/AiPage').then((m) => ({ default: m.AiPage })));
const RolesPage = lazy(() => import('@/pages/RolesPage').then((m) => ({ default: m.RolesPage })));
const WorkflowDetailPage = lazy(() =>
  import('@/pages/WorkflowDetailPage').then((m) => ({ default: m.WorkflowDetailPage })),
);
const AuditPage = lazy(() => import('@/pages/AuditPage').then((m) => ({ default: m.AuditPage })));
const LoginPage = lazy(() => import('@/pages/LoginPage').then((m) => ({ default: m.LoginPage })));
const StoragePage = lazy(() => import('@/pages/StoragePage').then((m) => ({ default: m.StoragePage })));

const PAGES: Partial<Record<string, ComponentType>> = {
  dashboard: Dashboard,
  ai: AiPage,
  todos: TodosPage,
  students: StudentsPage,
  profiles: ProfilesPage,
  rollcall: RollcallPage,
  workflow: WorkflowPage,
  dorm: DormPage,
  tickets: TicketsPage,
  ledger: LedgerPage,
  grades: GradesPage,
  insights: InsightsPage,
  announcements: AnnouncementsPage,
  tasks: TasksPage,
  care: CarePage,
  settings: RolesPage,
  theme: ThemePage,
  audit: AuditPage,
};

function pageFor(module: string) {
  const Page = PAGES[module];
  return Page ? <Page /> : <ModulePlaceholder />;
}

/** 路由切换时的骨架占位：保持与页面一致的块状结构，避免布局跳动 */
function RouteFallback() {
  return (
    <div className="animate-rise" aria-busy>
      <Skeleton className="h-4 w-32" />
      <Skeleton className="mt-3 h-8 w-56" />
      <Skeleton className="mt-2 h-4 w-80" />
      <div className="mt-7 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[0, 1, 2, 3].map((index) => (
          <Skeleton key={index} className="h-[86px] rounded-panel" />
        ))}
      </div>
      <Skeleton className="mt-4 h-[300px] rounded-panel" />
    </div>
  );
}

/** 未登录去登录页；未配置存储先去 Gitee 配置 */
function RequireSession({ children }: { children: ReactNode }) {
  const token = useSessionStore((s) => s.token);
  const storageReady = useSessionStore((s) => s.storageReady);
  const roleId = useSessionStore((s) => s.roleId);
  // 演示站点没有服务端：先按演示口令绑定岗位，再进入工作台
  if (IS_DEMO) {
    return roleId ? <>{children}</> : <Navigate to="/bind" replace />;
  }
  if (!token) return <Navigate to="/login" replace />;
  if (!storageReady) return <Navigate to="/storage" replace />;
  return <>{children}</>;
}

export function AppRouter() {
  const token = useSessionStore((s) => s.token);
  const roleId = useSessionStore((s) => s.roleId);

  useEffect(() => {
    if (IS_DEMO || !token) return;
    startSync();
    useSessionStore
      .getState()
      .refreshClass()
      .catch((error) => {
        if (error instanceof ServerError && error.status === 401) {
          clearLocalData();
          useSessionStore.getState().logout();
        }
      });
  }, [token]);

  const items = NAV_GROUPS.flatMap((group) => group.items);

  return (
    <HashRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <Routes>
        <Route
          path="/login"
          element={
            IS_DEMO ? (
              <Navigate to="/dashboard" replace />
            ) : (
              <Suspense fallback={<RouteFallback />}>
                <LoginPage />
              </Suspense>
            )
          }
        />
        <Route
          path="/storage"
          element={
            IS_DEMO ? (
              <Navigate to="/dashboard" replace />
            ) : (
              <Suspense fallback={<RouteFallback />}>
                <StoragePage />
              </Suspense>
            )
          }
        />

        <Route
          path="/bind"
          element={
            IS_DEMO ? (
              roleId ? (
                <Navigate to="/dashboard" replace />
              ) : (
                <DemoBindPage />
              )
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />

        <Route
          element={
            <RequireSession>
              <AppShell />
            </RequireSession>
          }
        >
          <Route index element={<Navigate to="/dashboard" replace />} />
          {items.map((item) => (
            <Route
              key={item.path}
              path={item.path}
              element={
                <ModuleGate module={item.module}>
                  {/* Suspense 放在路由内部：切页时侧边栏与顶栏保持常驻，只有内容区显示骨架 */}
                  <ErrorBoundary label={item.label}>
                    <Suspense fallback={<RouteFallback />}>{pageFor(item.module)}</Suspense>
                  </ErrorBoundary>
                </ModuleGate>
              }
            />
          ))}
          <Route
            path="workflow/:id"
            element={
              <ModuleGate module="workflow">
                <ErrorBoundary label="流程设置">
                  <Suspense fallback={<RouteFallback />}>
                    <WorkflowDetailPage />
                  </Suspense>
                </ErrorBoundary>
              </ModuleGate>
            }
          />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </HashRouter>
  );
}
