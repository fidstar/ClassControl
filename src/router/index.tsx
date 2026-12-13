import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from '@/components/layout/AppShell';
import { NAV_GROUPS } from '@/core/nav';
import { api } from '@/api/client';
import { useAppStore } from '@/store/appStore';
import { Dashboard } from '@/pages/Dashboard';
import { ModulePlaceholder } from '@/pages/ModulePlaceholder';
import { RolesPage } from '@/pages/RolesPage';
import { AuditPage } from '@/pages/AuditPage';
import { TodosPage } from '@/pages/TodosPage';
import { StudentsPage } from '@/pages/StudentsPage';
import { ProfilesPage } from '@/pages/ProfilesPage';
import { RollcallPage } from '@/pages/RollcallPage';
import { WorkflowPage } from '@/pages/WorkflowPage';
import { DormPage } from '@/pages/DormPage';
import { TicketsPage } from '@/pages/TicketsPage';
import { LedgerPage } from '@/pages/LedgerPage';
import { GradesPage } from '@/pages/GradesPage';
import { InsightsPage } from '@/pages/InsightsPage';
import { NotFound } from '@/pages/Forbidden';
import { BindPage } from '@/pages/BindPage';
import { ModuleGate } from './ModuleGate';

const PAGES: Partial<Record<string, ReactNode>> = {
  dashboard: <Dashboard />,
  todos: <TodosPage />,
  students: <StudentsPage />,
  profiles: <ProfilesPage />,
  rollcall: <RollcallPage />,
  workflow: <WorkflowPage />,
  dorm: <DormPage />,
  tickets: <TicketsPage />,
  ledger: <LedgerPage />,
  grades: <GradesPage />,
  insights: <InsightsPage />,
  settings: <RolesPage />,
  audit: <AuditPage />,
};

function pageFor(module: string) {
  return PAGES[module] ?? <ModulePlaceholder />;
}

export function AppRouter() {
  const initSettings = useAppStore((s) => s.initSettings);

  useEffect(() => {
    api
      .getClassSettings()
      .then((settings) =>
        initSettings({
          className: settings.className,
          term: settings.term,
          enabledRoles: settings.enabledRoles,
        }),
      )
      .catch(() => undefined);
  }, [initSettings]);

  const items = NAV_GROUPS.flatMap((group) => group.items);

  return (
    <HashRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <Routes>
        <Route element={<AppShell />}>
          <Route index element={<Navigate to="/dashboard" replace />} />
          {items.map((item) => (
            <Route
              key={item.path}
              path={item.path}
              element={<ModuleGate module={item.module}>{pageFor(item.module)}</ModuleGate>}
            />
          ))}
          <Route path="/bind" element={<BindPage />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </HashRouter>
  );
}
