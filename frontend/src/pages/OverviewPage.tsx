import React, { useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { api } from '../api/client';
import type { AnalyticsSummary, UserDoc } from '../api/types';
import { RevenueChart } from '../components/RevenueChart';
import type { NavKey } from '../layouts/AppShell';

interface OverviewPageProps {
  user: UserDoc;
  onNavigate: (key: NavKey) => void;
  refreshToken: number;
}

export function OverviewPage({ user, onNavigate, refreshToken }: OverviewPageProps) {
  const [data, setData] = useState<AnalyticsSummary | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    api
      .getAnalytics()
      .then((res) => {
        if (active) {
          setData(res);
          setError('');
        }
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load analytics');
      });
    return () => {
      active = false;
    };
  }, [refreshToken]);

  if (error) {
    return (
      <div className="p-4 text-sm text-red-800 bg-red-50 border border-red-200 rounded">{error}</div>
    );
  }

  if (!data) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-24 bg-white border border-slate-200 rounded-md" />
        <div className="h-64 bg-white border border-slate-200 rounded-md" />
      </div>
    );
  }

  const metrics = [
    {
      label: 'Collected rent',
      value: `$${data.revenue.collected.toLocaleString()}`,
      sub: `${data.activeLeases} active lease${data.activeLeases === 1 ? '' : 's'}`,
    },
    {
      label: 'Overdue dues',
      value: `$${data.revenue.overdue.toLocaleString()}`,
      sub: `${data.revenue.overdueCount} invoice${data.revenue.overdueCount === 1 ? '' : 's'} past due`,
      tone: data.revenue.overdue > 0 ? 'text-red-700' : 'text-slate-900',
    },
    {
      label: 'Occupancy rate',
      value: `${data.properties.occupancyRate.toFixed(1)}%`,
      sub: `${data.properties.occupied} of ${data.properties.total} units occupied`,
    },
    {
      label: user.role === 'admin' ? 'Pending verification' : 'Open tickets',
      value: String(user.role === 'admin' ? data.properties.pendingVerification : data.tickets.open + data.tickets.inProgress),
      sub:
        user.role === 'admin'
          ? `${data.openReports} open dispute report${data.openReports === 1 ? '' : 's'}`
          : `${data.tickets.open} open · ${data.tickets.inProgress} in progress`,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Flat single-elevation hairline-divided KPI row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-md divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
        {metrics.map((m) => (
          <div key={m.label} className="p-5 space-y-1.5">
            <p className="text-xs font-medium text-slate-500">{m.label}</p>
            <p className={`text-2xl font-display font-semibold font-mono tabular-nums tracking-tight ${m.tone || 'text-slate-900'}`}>
              {m.value}
            </p>
            <p className="text-xs text-slate-500 tabular-nums">{m.sub}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-md p-6">
          <RevenueChart data={data.monthlySeries} />
        </div>

        <div className="bg-white border border-slate-200 rounded-md divide-y divide-slate-100">
          <div className="px-5 py-4">
            <h2 className="text-sm font-semibold text-slate-900">Portfolio snapshot</h2>
            <p className="text-xs text-slate-500 mt-0.5">Aggregated metrics from live collections.</p>
          </div>
          <div className="px-5 py-3 flex items-center justify-between text-sm">
            <span className="text-slate-600">Verified listings</span>
            <span className="font-mono tabular-nums font-medium text-slate-900">{data.properties.verified}</span>
          </div>
          <div className="px-5 py-3 flex items-center justify-between text-sm">
            <span className="text-slate-600">Average monthly rent</span>
            <span className="font-mono tabular-nums font-medium text-slate-900">${data.properties.averageRent.toLocaleString()}</span>
          </div>
          <div className="px-5 py-3 flex items-center justify-between text-sm">
            <span className="text-slate-600">Upcoming / pending rent</span>
            <span className="font-mono tabular-nums font-medium text-slate-900">${data.revenue.pending.toLocaleString()}</span>
          </div>
          <div className="px-5 py-3 flex items-center justify-between text-sm">
            <span className="text-slate-600">Maintenance resolved</span>
            <span className="font-mono tabular-nums font-medium text-slate-900">{data.tickets.resolved}</span>
          </div>

          <div className="p-4 space-y-2">
            <button
              type="button"
              onClick={() => onNavigate(user.role === 'admin' ? 'db_explorer' : 'search')}
              className="w-full h-9 px-3 flex items-center justify-between text-xs font-medium text-slate-900 bg-slate-50 border border-slate-200 rounded hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <span>{user.role === 'admin' ? 'Open live database explorer' : 'Search verified properties'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            {user.role === 'admin' && data.properties.pendingVerification > 0 && (
              <button
                type="button"
                onClick={() => onNavigate('admin_queue')}
                className="w-full h-9 px-3 flex items-center justify-between text-xs font-medium text-white bg-slate-900 rounded hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <span>Review {data.properties.pendingVerification} pending listing(s)</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
