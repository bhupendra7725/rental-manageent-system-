import React from 'react';
import {
  Building2,
  ClipboardCheck,
  Database,
  FileText,
  Flag,
  LayoutDashboard,
  LogOut,
  MapPin,
  Receipt,
  Wrench,
} from 'lucide-react';
import type { UserDoc } from '../api/types';

export type NavKey =
  | 'overview'
  | 'search'
  | 'properties'
  | 'leases'
  | 'payments'
  | 'maintenance'
  | 'reports'
  | 'admin_queue'
  | 'db_explorer';

interface NavItem {
  key: NavKey;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  roles: Array<UserDoc['role']>;
  section: 'Operations' | 'Administration';
}

const NAV_ITEMS: NavItem[] = [
  { key: 'overview', label: 'Overview', icon: LayoutDashboard, roles: ['admin', 'landlord', 'tenant'], section: 'Operations' },
  { key: 'search', label: 'Property Search', icon: MapPin, roles: ['admin', 'landlord', 'tenant'], section: 'Operations' },
  { key: 'properties', label: 'Properties', icon: Building2, roles: ['admin', 'landlord'], section: 'Operations' },
  { key: 'leases', label: 'Leases', icon: FileText, roles: ['admin', 'landlord', 'tenant'], section: 'Operations' },
  { key: 'payments', label: 'Payments', icon: Receipt, roles: ['admin', 'landlord', 'tenant'], section: 'Operations' },
  { key: 'maintenance', label: 'Maintenance', icon: Wrench, roles: ['admin', 'landlord', 'tenant'], section: 'Operations' },
  { key: 'reports', label: 'Reports', icon: Flag, roles: ['admin', 'landlord', 'tenant'], section: 'Operations' },
  { key: 'admin_queue', label: 'Verification & Users', icon: ClipboardCheck, roles: ['admin'], section: 'Administration' },
  { key: 'db_explorer', label: 'Database Explorer', icon: Database, roles: ['admin'], section: 'Administration' },
];

interface AppShellProps {
  user: UserDoc;
  activeNav: NavKey;
  onNavigate: (key: NavKey) => void;
  onSignOut: () => void;
  pageTitle: string;
  pageBreadcrumb: string;
  primaryAction?: React.ReactNode;
  connectionMode: 'live' | 'preview';
  children: React.ReactNode;
}

export function AppShell({
  user,
  activeNav,
  onNavigate,
  onSignOut,
  pageTitle,
  pageBreadcrumb,
  primaryAction,
  connectionMode,
  children,
}: AppShellProps) {
  const visibleItems = NAV_ITEMS.filter((item) => item.roles.includes(user.role));
  const opsItems = visibleItems.filter((item) => item.section === 'Operations');
  const adminItems = visibleItems.filter((item) => item.section === 'Administration');

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      <aside className="hidden lg:flex lg:flex-col lg:w-60 lg:shrink-0 bg-white border-r border-slate-200">
        <div className="h-14 px-5 flex items-center border-b border-slate-200">
          <button
            type="button"
            onClick={() => onNavigate('overview')}
            className="font-display text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
          >
            LedgerRent
          </button>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-6 overflow-y-auto" aria-label="Primary navigation">
          <div>
            <p className="px-2.5 mb-2 text-xs font-medium text-slate-400">Operations</p>
            <div className="space-y-0.5">
              {opsItems.map((item) => {
                const Icon = item.icon;
                const active = activeNav === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => onNavigate(item.key)}
                    className={`w-full flex items-center gap-2.5 px-2.5 py-2 text-sm rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-slate-900 text-white font-medium'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {adminItems.length > 0 && (
            <div>
              <p className="px-2.5 mb-2 text-xs font-medium text-slate-400">Administration</p>
              <div className="space-y-0.5">
                {adminItems.map((item) => {
                  const Icon = item.icon;
                  const active = activeNav === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => onNavigate(item.key)}
                      className={`w-full flex items-center gap-2.5 px-2.5 py-2 text-sm rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'bg-slate-900 text-white font-medium'
                          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </nav>

        <div className="p-4 border-t border-slate-200 space-y-3">
          <div className="min-w-0">
            <p className="text-sm font-medium text-slate-900 truncate">{user.name}</p>
            <p className="text-xs text-slate-500 truncate">
              {user.role.charAt(0).toUpperCase() + user.role.slice(1)} · {user.email}
            </p>
          </div>
          <div className="flex items-center justify-between pt-1">
            <span className="text-xs text-slate-400">
              {connectionMode === 'live' ? 'Express API' : 'Preview Store'}
            </span>
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign out
            </button>
          </div>
        </div>
      </aside>

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-14 bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-6 shrink-0">
          <div className="min-w-0 flex items-center gap-2 text-sm">
            <span className="lg:hidden font-display font-bold text-slate-900 whitespace-nowrap">LedgerRent</span>
            <span className="hidden sm:inline text-slate-400 whitespace-nowrap">{pageBreadcrumb}</span>
            <span className="hidden sm:inline text-slate-300" aria-hidden="true">/</span>
            <h1 className="font-display font-semibold text-slate-900 truncate">{pageTitle}</h1>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="lg:hidden">
              <select
                aria-label="Navigate view"
                value={activeNav}
                onChange={(e) => onNavigate(e.target.value as NavKey)}
                className="h-9 px-2.5 text-xs font-medium bg-white border border-slate-200 rounded-md text-slate-700"
              >
                {visibleItems.map((item) => (
                  <option key={item.key} value={item.key}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>
            {primaryAction}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
