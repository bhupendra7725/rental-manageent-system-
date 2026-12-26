import React, { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { api } from '../api/client';
import type { LeaseDoc, PropertyDoc, UserDoc } from '../api/types';
import { Modal } from '../components/Modal';
import { StatusBadge } from '../components/StatusBadge';

interface LeasesPageProps {
  user: UserDoc;
  createSignal: number;
  onDataChanged: () => void;
}

export function LeasesPage({ user, createSignal, onDataChanged }: LeasesPageProps) {
  const [leases, setLeases] = useState<LeaseDoc[]>([]);
  const [properties, setProperties] = useState<PropertyDoc[]>([]);
  const [users, setUsers] = useState<UserDoc[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    propertyId: '',
    tenantId: '',
    startDate: '2027-01-01',
    endDate: '2027-12-31',
    monthlyRent: '3450',
    securityDeposit: '3450',
    dueDay: '1',
    terms: 'Standard 12-month residential lease agreement. Rent due on the first day of each month.',
  });

  const load = async () => {
    const list = await api.getLeases();
    setLeases(list);
    if (user.role !== 'tenant') {
      const props = await api.getMyProperties();
      setProperties(props.filter((p) => p.isAvailable));
      if (user.role === 'admin') {
        const allUsers = await api.getUsers();
        setUsers(allUsers.filter((u) => u.role === 'tenant'));
      } else {
        setUsers([
          {
            _id: '670000000000000000000003',
            name: 'Priya Nair',
            email: 'tenant@ledgerrent.local',
            role: 'tenant',
            isActive: true,
            createdAt: '',
          },
          {
            _id: '670000000000000000000004',
            name: 'Daniel Okafor',
            email: 'daniel.okafor@example.com',
            role: 'tenant',
            isActive: true,
            createdAt: '',
          },
        ]);
      }
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (createSignal > 0 && user.role !== 'tenant') {
      setModalOpen(true);
    }
  }, [createSignal, user.role]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.createLease({
      propertyId: form.propertyId || properties[0]?._id,
      tenantId: form.tenantId || users[0]?._id,
      startDate: form.startDate,
      endDate: form.endDate,
      monthlyRent: Number(form.monthlyRent),
      securityDeposit: Number(form.securityDeposit),
      dueDay: Number(form.dueDay),
      terms: form.terms,
    });
    setModalOpen(false);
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
                <th className="py-2.5 px-4">Property</th>
                <th className="py-2.5 px-4">Tenant</th>
                <th className="py-2.5 px-4">Term</th>
                <th className="py-2.5 px-4 text-right">Monthly rent</th>
                <th className="py-2.5 px-4">Status</th>
                <th className="py-2.5 px-4 text-right">Document</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {leases.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 px-4 text-center text-sm text-slate-500">
                    No lease agreements found.
                  </td>
                </tr>
              ) : (
                leases.map((lease) => {
                  const prop = typeof lease.property === 'object' ? lease.property : null;
                  const tenant = typeof lease.tenant === 'object' ? lease.tenant : null;
                  return (
                    <tr key={lease._id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4">
                        <p className="font-medium text-slate-900">{prop?.title || '—'}</p>
                        <p className="text-xs font-mono text-slate-400">LEASE-{lease._id.slice(-8).toUpperCase()}</p>
                      </td>
                      <td className="py-3 px-4">
                        <p className="text-slate-900">{tenant?.name || '—'}</p>
                        <p className="text-xs text-slate-500">{tenant?.email || ''}</p>
                      </td>
                      <td className="py-3 px-4 text-xs font-mono tabular-nums text-slate-600">
                        {lease.startDate.slice(0, 10)} → {lease.endDate.slice(0, 10)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-medium text-slate-900">
                        ${lease.monthlyRent.toLocaleString()}
                      </td>
                      <td className="py-3 px-4">
                        <StatusBadge value={lease.status} />
                      </td>
                      <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => api.downloadLeasePdf(lease)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded hover:bg-slate-50 cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          PDF
                        </button>
                        {user.role !== 'tenant' && lease.status === 'active' && (
                          <button
                            type="button"
                            onClick={async () => {
                              await api.updateLeaseStatus(lease._id, 'terminated');
                              await load();
                              onDataChanged();
                            }}
                            className="text-xs font-medium text-red-700 hover:underline cursor-pointer"
                          >
                            Terminate
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={modalOpen} title="Create lease agreement" onClose={() => setModalOpen(false)}>
        <form onSubmit={handleCreate} className="space-y-3.5">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Available property</label>
            <select
              required
              value={form.propertyId || properties[0]?._id || ''}
              onChange={(e) => {
                const chosen = properties.find((p) => p._id === e.target.value);
                setForm({
                  ...form,
                  propertyId: e.target.value,
                  monthlyRent: chosen ? String(chosen.rent) : form.monthlyRent,
                  securityDeposit: chosen ? String(chosen.deposit) : form.securityDeposit,
                });
              }}
              className="w-full h-9 px-2.5 text-sm border border-slate-200 rounded"
            >
              {properties.map((p) => (
                <option key={p._id} value={p._id}>
                  {p.title} (${p.rent.toLocaleString()}/mo)
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Tenant</label>
            <select
              required
              value={form.tenantId || users[0]?._id || ''}
              onChange={(e) => setForm({ ...form, tenantId: e.target.value })}
              className="w-full h-9 px-2.5 text-sm border border-slate-200 rounded"
            >
              {users.map((u) => (
                <option key={u._id} value={u._id}>
                  {u.name} ({u.email})
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Start date</label>
              <input
                required
                type="date"
                value={form.startDate}
                onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                className="w-full h-9 px-2.5 text-sm font-mono border border-slate-200 rounded"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">End date</label>
              <input
                required
                type="date"
                value={form.endDate}
                onChange={(e) => setForm({ ...form, endDate: e.target.value })}
                className="w-full h-9 px-2.5 text-sm font-mono border border-slate-200 rounded"
              />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Rent ($)</label>
              <input
                required
                type="number"
                value={form.monthlyRent}
                onChange={(e) => setForm({ ...form, monthlyRent: e.target.value })}
                className="w-full h-9 px-2.5 text-sm font-mono border border-slate-200 rounded"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Deposit ($)</label>
              <input
                type="number"
                value={form.securityDeposit}
                onChange={(e) => setForm({ ...form, securityDeposit: e.target.value })}
                className="w-full h-9 px-2.5 text-sm font-mono border border-slate-200 rounded"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Due day</label>
              <input
                type="number"
                min={1}
                max={28}
                value={form.dueDay}
                onChange={(e) => setForm({ ...form, dueDay: e.target.value })}
                className="w-full h-9 px-2.5 text-sm font-mono border border-slate-200 rounded"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Agreement terms</label>
            <textarea
              rows={3}
              value={form.terms}
              onChange={(e) => setForm({ ...form, terms: e.target.value })}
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
              disabled={!properties.length}
              className="h-9 px-4 text-xs font-medium text-white bg-slate-900 rounded hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
            >
              Issue lease
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
