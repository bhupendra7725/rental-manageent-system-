import React, { useEffect, useState } from 'react';
import { Download, RefreshCw, Search } from 'lucide-react';
import { api } from '../api/client';
import type { AllowedCollection, DbExplorerResponse } from '../api/types';
import { RawDocumentDrawer } from '../components/RawDocumentDrawer';
import { StatusBadge } from '../components/StatusBadge';

const COLLECTIONS: Array<{ key: AllowedCollection; label: string }> = [
  { key: 'auditlogs', label: 'auditlogs' },
  { key: 'properties', label: 'properties' },
  { key: 'users', label: 'users' },
  { key: 'leases', label: 'leases' },
  { key: 'payments', label: 'payments' },
  { key: 'maintenancetickets', label: 'maintenancetickets' },
  { key: 'reports', label: 'reports' },
];

function summarizeRow(collection: AllowedCollection, row: Record<string, unknown>): { primary: string; secondary: string; badge?: string } {
  switch (collection) {
    case 'users':
      return {
        primary: String(row.name || '—'),
        secondary: String(row.email || ''),
        badge: String(row.role || ''),
      };
    case 'properties':
      return {
        primary: String(row.title || '—'),
        secondary: `$${Number(row.rent || 0).toLocaleString()}/mo · ${(row.address as { city?: string })?.city || ''}`,
        badge: String(row.verificationStatus || ''),
      };
    case 'leases':
      return {
        primary: `Lease ${String(row._id || '').slice(-8)}`,
        secondary: `$${Number(row.monthlyRent || 0).toLocaleString()}/mo · ${String(row.startDate || '').slice(0, 10)} → ${String(row.endDate || '').slice(0, 10)}`,
        badge: String(row.status || ''),
      };
    case 'payments':
      return {
        primary: `${String(row.forMonth || '—')} · $${Number(row.amount || 0).toLocaleString()}`,
        secondary: String(row.receiptNumber || row.method || ''),
        badge: String(row.status || ''),
      };
    case 'maintenancetickets':
      return {
        primary: String(row.title || '—'),
        secondary: `${String(row.category || '')} · ${String(row.priority || '')}`,
        badge: String(row.status || ''),
      };
    case 'reports':
      return {
        primary: String(row.reason || '—'),
        secondary: `${String(row.targetType || '')}:${String(row.targetId || '').slice(-8)}`,
        badge: String(row.status || ''),
      };
    case 'auditlogs':
    default:
      return {
        primary: String(row.summary || '—'),
        secondary: `${String(row.actorEmail || 'system')} → ${String(row.collectionName || '')}`,
        badge: String(row.action || ''),
      };
  }
}

export function DbExplorerPage() {
  const [collection, setCollection] = useState<AllowedCollection>('auditlogs');
  const [q, setQ] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [result, setResult] = useState<DbExplorerResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedDoc, setSelectedDoc] = useState<Record<string, unknown> | null>(null);

  const load = async (opts?: { silent?: boolean }) => {
    if (!opts?.silent) setLoading(true);
    try {
      const res = await api.exploreCollection(collection, { q, from, to, page, limit: 20 });
      setResult(res);
    } finally {
      if (!opts?.silent) setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [collection, page, from, to]);

  useEffect(() => {
    if (!autoRefresh) return;
    const timer = window.setInterval(() => {
      load({ silent: true });
    }, 5000);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoRefresh, collection, q, from, to, page]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-md">
          {COLLECTIONS.map((col) => {
            const active = collection === col.key;
            const count = result?.counts?.[col.key];
            return (
              <button
                key={col.key}
                type="button"
                onClick={() => {
                  setCollection(col.key);
                  setPage(1);
                }}
                className={`px-2.5 py-1.5 text-xs font-mono rounded transition-colors cursor-pointer whitespace-nowrap ${
                  active ? 'bg-white text-slate-900 font-medium shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {col.label}
                {typeof count === 'number' && <span className="ml-1.5 text-slate-400 tabular-nums">{count}</span>}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setAutoRefresh((v) => !v)}
            className={`h-8 px-2.5 inline-flex items-center gap-1.5 text-xs font-medium border rounded cursor-pointer whitespace-nowrap ${
              autoRefresh
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
            }`}
          >
            <RefreshCw className="w-3.5 h-3.5" />
            {autoRefresh ? 'Live 5s' : 'Paused'}
          </button>
          <button
            type="button"
            onClick={() => api.exportCollection(collection, 'csv')}
            className="h-8 px-2.5 inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded hover:bg-slate-50 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            CSV
          </button>
          <button
            type="button"
            onClick={() => api.exportCollection(collection, 'json')}
            className="h-8 px-2.5 inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded hover:bg-slate-50 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            JSON
          </button>
        </div>
      </div>

      {/* Filter toolbar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setPage(1);
          load();
        }}
        className="bg-white border border-slate-200 rounded-md p-3 flex flex-wrap items-end gap-3"
      >
        <div className="flex-1 min-w-[200px]">
          <label className="block text-[11px] font-medium text-slate-500 mb-1">Search documents</label>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
            <input
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={`Search inside ${collection}...`}
              className="w-full h-8 pl-8 pr-3 text-xs border border-slate-200 rounded focus:outline-none focus:border-slate-900"
            />
          </div>
        </div>
        <div>
          <label className="block text-[11px] font-medium text-slate-500 mb-1">From date</label>
          <input
            type="date"
            value={from}
            onChange={(e) => {
              setFrom(e.target.value);
              setPage(1);
            }}
            className="h-8 px-2 text-xs font-mono border border-slate-200 rounded"
          />
        </div>
        <div>
          <label className="block text-[11px] font-medium text-slate-500 mb-1">To date</label>
          <input
            type="date"
            value={to}
            onChange={(e) => {
              setTo(e.target.value);
              setPage(1);
            }}
            className="h-8 px-2 text-xs font-mono border border-slate-200 rounded"
          />
        </div>
        <button
          type="submit"
          className="h-8 px-3.5 text-xs font-medium text-white bg-slate-900 rounded hover:bg-slate-800 cursor-pointer"
        >
          Query
        </button>
      </form>

      <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-500">
              <tr>
                <th className="py-2.5 px-4">Document ID</th>
                <th className="py-2.5 px-4">Summary</th>
                <th className="py-2.5 px-4">State / Action</th>
                <th className="py-2.5 px-4">Timestamp</th>
                <th className="py-2.5 px-4 text-right">Raw JSON</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-8 px-4 text-center text-xs text-slate-400">
                    Querying {collection}...
                  </td>
                </tr>
              ) : !result || result.data.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 px-4 text-center text-sm text-slate-500">
                    No documents matched this query in <span className="font-mono">{collection}</span>.
                  </td>
                </tr>
              ) : (
                result.data.map((row, idx) => {
                  const s = summarizeRow(collection, row);
                  return (
                    <tr
                      key={String(row._id || idx)}
                      onClick={() => setSelectedDoc(row)}
                      className="hover:bg-slate-50 cursor-pointer transition-colors"
                    >
                      <td className="py-2.5 px-4 font-mono text-xs text-slate-500 whitespace-nowrap">
                        {String(row._id || '—').slice(-10)}
                      </td>
                      <td className="py-2.5 px-4 min-w-[240px]">
                        <p className="text-xs font-medium text-slate-900">{s.primary}</p>
                        <p className="text-xs text-slate-500">{s.secondary}</p>
                      </td>
                      <td className="py-2.5 px-4">
                        {s.badge ? <StatusBadge value={s.badge} /> : '—'}
                      </td>
                      <td className="py-2.5 px-4 font-mono tabular-nums text-xs text-slate-500 whitespace-nowrap">
                        {row.createdAt ? String(row.createdAt).slice(0, 19).replace('T', ' ') : '—'}
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        <span className="text-xs font-medium text-slate-700 hover:text-slate-900">Inspect</span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {result && (
          <div className="px-4 py-2.5 border-t border-slate-200 bg-slate-50 flex items-center justify-between text-xs text-slate-500">
            <span className="font-mono tabular-nums">
              {result.pagination.total} document{result.pagination.total === 1 ? '' : 's'} · page {result.pagination.page} of {result.pagination.pages}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-2.5 py-1 bg-white border border-slate-200 rounded disabled:opacity-40 cursor-pointer"
              >
                Prev
              </button>
              <button
                type="button"
                disabled={page >= result.pagination.pages}
                onClick={() => setPage((p) => p + 1)}
                className="px-2.5 py-1 bg-white border border-slate-200 rounded disabled:opacity-40 cursor-pointer"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      <RawDocumentDrawer
        open={Boolean(selectedDoc)}
        collectionName={collection}
        title={selectedDoc ? String(selectedDoc.title || selectedDoc.summary || selectedDoc.email || selectedDoc._id || 'Document') : ''}
        document={selectedDoc}
        onClose={() => setSelectedDoc(null)}
      />
    </div>
  );
}
