import React, { useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { api, probeBackendMode } from './api/client';
import type { UserDoc, UserRole } from './api/types';
import { AuthView } from './components/AuthView';
import { AppShell, type NavKey } from './layouts/AppShell';
import { AdminQueuePage } from './pages/AdminQueuePage';
import { DbExplorerPage } from './pages/DbExplorerPage';
import { LeasesPage } from './pages/LeasesPage';
import { MaintenancePage } from './pages/MaintenancePage';
import { OverviewPage } from './pages/OverviewPage';
import { PaymentsPage } from './pages/PaymentsPage';
import { PropertiesPage } from './pages/PropertiesPage';
import { ReportsPage } from './pages/ReportsPage';
import { SearchPage } from './pages/SearchPage';

const PAGE_META: Record<NavKey, { title: string; breadcrumb: string; ctaLabel?: string; ctaRoles?: UserRole[] }> = {
  overview: { title: 'Overview', breadcrumb: 'Operations' },
  search: { title: 'Property Search', breadcrumb: 'Operations' },
  properties: { title: 'Properties', breadcrumb: 'Operations', ctaLabel: 'Add property', ctaRoles: ['landlord', 'admin'] },
  leases: { title: 'Leases', breadcrumb: 'Operations', ctaLabel: 'New lease', ctaRoles: ['landlord', 'admin'] },
  payments: { title: 'Payments', breadcrumb: 'Operations', ctaLabel: 'Record payment', ctaRoles: ['landlord', 'admin'] },
  maintenance: { title: 'Maintenance', breadcrumb: 'Operations', ctaLabel: 'New ticket', ctaRoles: ['admin', 'landlord', 'tenant'] },
  reports: { title: 'Reports', breadcrumb: 'Operations', ctaLabel: 'File report', ctaRoles: ['admin', 'landlord', 'tenant'] },
  admin_queue: { title: 'Verification & Users', breadcrumb: 'Administration' },
  db_explorer: { title: 'Database Explorer', breadcrumb: 'Administration' },
};

export default function App() {
  const [mode, setMode] = useState<'live' | 'preview'>('preview');
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<UserDoc | null>(null);
  const [activeNav, setActiveNav] = useState<NavKey>('overview');
  const [refreshToken, setRefreshToken] = useState(0);
  const [createSignals, setCreateSignals] = useState<Record<NavKey, number>>({
    overview: 0,
    search: 0,
    properties: 0,
    leases: 0,
    payments: 0,
    maintenance: 0,
    reports: 0,
    admin_queue: 0,
    db_explorer: 0,
  });

  useEffect(() => {
    probeBackendMode().then((detected) => {
      setMode(detected);
      setReady(true);
    });
  }, []);

  const handleLogin = async (email: string, password: string) => {
    const loggedIn = await api.login(email, password);
    setUser(loggedIn);
    setActiveNav('overview');
  };

  const handleRegister = async (payload: { name: string; email: string; password: string; role: UserRole; phone?: string }) => {
    const created = await api.register(payload);
    setUser(created);
    setActiveNav('overview');
  };

  const handleSignOut = () => {
    api.logout();
    setUser(null);
  };

  const bumpRefresh = () => setRefreshToken((n) => n + 1);

  if (!ready) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center text-xs text-slate-400">
        Initializing LedgerRent...
      </div>
    );
  }

  if (!user) {
    return <AuthView mode={mode} onLogin={handleLogin} onRegister={handleRegister} />;
  }

  const meta = PAGE_META[activeNav];
  const showCta = meta.ctaLabel && meta.ctaRoles?.includes(user.role);

  const primaryAction = showCta ? (
    <button
      type="button"
      onClick={() => setCreateSignals((prev) => ({ ...prev, [activeNav]: prev[activeNav] + 1 }))}
      className="h-9 px-3.5 inline-flex items-center gap-1.5 text-xs font-medium text-white bg-slate-900 rounded hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
    >
      <Plus className="w-3.5 h-3.5" />
      {meta.ctaLabel}
    </button>
  ) : undefined;

  return (
    <AppShell
      user={user}
      activeNav={activeNav}
      onNavigate={setActiveNav}
      onSignOut={handleSignOut}
      pageTitle={meta.title}
      pageBreadcrumb={meta.breadcrumb}
      primaryAction={primaryAction}
      connectionMode={mode}
    >
      {activeNav === 'overview' && (
        <OverviewPage user={user} onNavigate={setActiveNav} refreshToken={refreshToken} />
      )}
      {activeNav === 'search' && <SearchPage />}
      {activeNav === 'properties' && user.role !== 'tenant' && (
        <PropertiesPage createSignal={createSignals.properties} onDataChanged={bumpRefresh} />
      )}
      {activeNav === 'leases' && (
        <LeasesPage user={user} createSignal={createSignals.leases} onDataChanged={bumpRefresh} />
      )}
      {activeNav === 'payments' && (
        <PaymentsPage user={user} createSignal={createSignals.payments} onDataChanged={bumpRefresh} />
      )}
      {activeNav === 'maintenance' && (
        <MaintenancePage user={user} createSignal={createSignals.maintenance} onDataChanged={bumpRefresh} />
      )}
      {activeNav === 'reports' && (
        <ReportsPage user={user} createSignal={createSignals.reports} onDataChanged={bumpRefresh} />
      )}
      {activeNav === 'admin_queue' && user.role === 'admin' && (
        <AdminQueuePage onDataChanged={bumpRefresh} />
      )}
      {activeNav === 'db_explorer' && user.role === 'admin' && <DbExplorerPage />}
    </AppShell>
  );
}
