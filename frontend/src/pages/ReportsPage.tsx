import React, { useEffect, useState } from 'react';
import { api } from '../api/client';
import type { ReportDoc, ReportTargetType, UserDoc } from '../api/types';
import { Modal } from '../components/Modal';
import { StatusBadge } from '../components/StatusBadge';

interface ReportsPageProps {
  user: UserDoc;
  createSignal: number;
  onDataChanged: () => void;
}

export function ReportsPage({ user, createSignal, onDataChanged }: ReportsPageProps) {
  const [reports, setReports] = useState<ReportDoc[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [resolving, setResolving] = useState<ReportDoc | null>(null);
  const [resStatus, setResStatus] = useState<ReportDoc['status']>('resolved');
  const [resNote, setResNote] = useState('');

  const [form, setForm] = useState({
    targetType: 'property' as ReportTargetType,
    targetId: '',
    reason: '',
    details: '',
  });

  const load = async () => {
    const list = await api.getReports();
    setReports(list);
  };

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    if (createSignal > 0) setModalOpen(true);
  }, [createSignal]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.createReport(form);
    setModalOpen(false);
    setForm({ targetType: 'property', targetId: '', reason: '', details: '' });
    await load();
    onDataChanged();
  };

  const handleResolve = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resolving) return;
    await api.resolveReport(resolving._id, resStatus, resNote);
    setResolving(null);
    setResNote('');
    await load();
    onDataChanged();
  };

  return (
    <div className="space-y-5">
      <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-500">
              <tr>
                <th className="py-2.5 px-4">Reason</th>
                <th className="py-2.5 px-4">Target</th>
                <th className="py-2.5 px-4">Reporter</th>
                <th className="py-2.5 px-4">Status</th>
                <th className="py-2.5 px-4">Resolution</th>
                {user.role === 'admin' && <th className="py-2.5 px-4 text-right">Action</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {reports.length === 0 ? (
                <tr>
                  <td colSpan={user.role === 'admin' ? 6 : 5} className="py-10 px-4 text-center text-sm text-slate-500">
                    No reports filed.
                  </td>
                </tr>
              ) : (
                reports.map((rpt) => {
                  const reporter = typeof rpt.reporter === 'object' ? rpt.reporter : null;
                  return (
                    <tr key={rpt._id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 max-w-xs">
                        <p className="font-medium text-slate-900">{rpt.reason}</p>
                        {rpt.details && <p className="text-xs text-slate-500 truncate">{rpt.details}</p>}
                      </td>
                      <td className="py-3 px-4 text-xs">
                        <span className="capitalize text-slate-700">{rpt.targetType}</span>
                        <p className="font-mono text-slate-400">{rpt.targetId.slice(-8)}</p>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600">{reporter?.email || '—'}</td>
                      <td className="py-3 px-4">
                        <StatusBadge value={rpt.status} />
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-500 max-w-xs truncate">
                        {rpt.resolutionNote || '—'}
                      </td>
                      {user.role === 'admin' && (
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              setResolving(rpt);
                              setResStatus(rpt.status === 'open' ? 'resolved' : rpt.status);
                              setResNote(rpt.resolutionNote || '');
                            }}
                            className="text-xs font-medium text-slate-700 hover:text-slate-900 hover:underline cursor-pointer"
                          >
                            Review
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={modalOpen} title="File dispute or issue report" onClose={() => setModalOpen(false)}>
        <form onSubmit={handleCreate} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Target type</label>
              <select
                value={form.targetType}
                onChange={(e) => setForm({ ...form, targetType: e.target.value as ReportTargetType })}
                className="w-full h-9 px-2.5 text-sm border border-slate-200 rounded"
              >
                <option value="property">Property</option>
                <option value="lease">Lease</option>
                <option value="payment">Payment</option>
                <option value="user">User</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Target ID</label>
              <input
                required
                value={form.targetId}
                onChange={(e) => setForm({ ...form, targetId: e.target.value })}
                placeholder="Document ID"
                className="w-full h-9 px-3 text-sm font-mono border border-slate-200 rounded"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Reason</label>
            <input
              required
              value={form.reason}
              onChange={(e) => setForm({ ...form, reason: e.target.value })}
              placeholder="Billing discrepancy or inaccurate listing"
              className="w-full h-9 px-3 text-sm border border-slate-200 rounded"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Details</label>
            <textarea
              rows={3}
              value={form.details}
              onChange={(e) => setForm({ ...form, details: e.target.value })}
              className="w-full p-2.5 text-sm border border-slate-200 rounded"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="h-9 px-4 text-xs font-medium text-slate-700 border border-slate-200 rounded hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="h-9 px-4 text-xs font-medium text-white bg-slate-900 rounded hover:bg-slate-800 cursor-pointer"
            >
              Submit report
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(resolving)} title="Resolve report" onClose={() => setResolving(null)}>
        <form onSubmit={handleResolve} className="space-y-3.5">
          <p className="text-xs text-slate-600">{resolving?.reason}</p>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Disposition</label>
            <select
              value={resStatus}
              onChange={(e) => setResStatus(e.target.value as ReportDoc['status'])}
              className="w-full h-9 px-2.5 text-sm border border-slate-200 rounded"
            >
              <option value="investigating">Investigating</option>
              <option value="resolved">Resolved</option>
              <option value="dismissed">Dismissed</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Resolution note</label>
            <textarea
              required
              rows={3}
              value={resNote}
              onChange={(e) => setResNote(e.target.value)}
              className="w-full p-2.5 text-sm border border-slate-200 rounded"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setResolving(null)}
              className="h-9 px-4 text-xs font-medium text-slate-700 border border-slate-200 rounded hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="h-9 px-4 text-xs font-medium text-white bg-slate-900 rounded hover:bg-slate-800 cursor-pointer"
            >
              Save disposition
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
