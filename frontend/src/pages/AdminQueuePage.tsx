import React, { useEffect, useState } from 'react';
import { api } from '../api/client';
import type { PropertyDoc, UserDoc, UserRole } from '../api/types';
import { Modal } from '../components/Modal';
import { StatusBadge } from '../components/StatusBadge';

interface AdminQueuePageProps {
  onDataChanged: () => void;
}

export function AdminQueuePage({ onDataChanged }: AdminQueuePageProps) {
  const [filter, setFilter] = useState<'pending' | 'verified' | 'rejected' | 'all'>('pending');
  const [properties, setProperties] = useState<PropertyDoc[]>([]);
  const [users, setUsers] = useState<UserDoc[]>([]);
  const [reviewing, setReviewing] = useState<{ prop: PropertyDoc; decision: 'verified' | 'rejected' } | null>(null);
  const [note, setNote] = useState('');
  const [notice, setNotice] = useState('');

  const load = async (status = filter) => {
    const [propList, userList] = await Promise.all([api.getAdminProperties(status), api.getUsers()]);
    setProperties(propList);
    setUsers(userList);
  };

  useEffect(() => {
    load(filter);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter]);

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewing) return;
    await api.verifyProperty(reviewing.prop._id, reviewing.decision, note);
    setNotice(
      `"${reviewing.prop.title}" marked ${reviewing.decision}. ${
        reviewing.decision === 'verified' ? 'It is now visible in public geo search.' : 'Hidden from public search.'
      }`
    );
    setReviewing(null);
    setNote('');
    await load(filter);
    onDataChanged();
  };

  return (
    <div className="space-y-8">
      {notice && (
        <div className="px-4 py-2.5 text-xs text-emerald-900 bg-emerald-50 border border-emerald-200 rounded flex items-center justify-between">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice('')} className="hover:underline cursor-pointer">
            Dismiss
          </button>
        </div>
      )}

      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Property verification queue</h2>
            <p className="text-xs text-slate-500">
              Executes <span className="font-mono">PATCH /api/admin/properties/:id/verify</span> and records an AuditLog entry.
            </p>
          </div>
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md w-fit">
            {(['pending', 'verified', 'rejected', 'all'] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setFilter(status)}
                className={`px-3 py-1 text-xs font-medium rounded capitalize cursor-pointer ${
                  filter === status ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {status}
              </button>
            ))}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-500">
                <tr>
                  <th className="py-2.5 px-4">Listing</th>
                  <th className="py-2.5 px-4">Landlord</th>
                  <th className="py-2.5 px-4">Geo coordinates</th>
                  <th className="py-2.5 px-4 text-right">Rent</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4 text-right">Decision</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {properties.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 px-4 text-center text-xs text-slate-400">
                      No properties in this queue.
                    </td>
                  </tr>
                ) : (
                  properties.map((prop) => {
                    const landlord = typeof prop.landlord === 'object' ? prop.landlord : null;
                    return (
                      <tr key={prop._id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4">
                          <p className="font-medium text-slate-900">{prop.title}</p>
                          <p className="text-xs text-slate-500">
                            {prop.address.street}, {prop.address.city}
                          </p>
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600">{landlord?.email || '—'}</td>
                        <td className="py-3 px-4 text-xs font-mono tabular-nums text-slate-500">
                          {prop.location.coordinates[1].toFixed(4)}, {prop.location.coordinates[0].toFixed(4)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-medium text-slate-900">
                          ${prop.rent.toLocaleString()}
                        </td>
                        <td className="py-3 px-4">
                          <StatusBadge value={prop.verificationStatus} />
                        </td>
                        <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                          {prop.verificationStatus !== 'verified' && (
                            <button
                              type="button"
                              onClick={() => {
                                setReviewing({ prop, decision: 'verified' });
                                setNote('Ownership and geo coordinates verified.');
                              }}
                              className="px-2.5 py-1 text-xs font-medium text-white bg-emerald-700 rounded hover:bg-emerald-800 cursor-pointer"
                            >
                              Approve
                            </button>
                          )}
                          {prop.verificationStatus !== 'rejected' && (
                            <button
                              type="button"
                              onClick={() => {
                                setReviewing({ prop, decision: 'rejected' });
                                setNote('');
                              }}
                              className="px-2.5 py-1 text-xs font-medium text-red-700 bg-white border border-red-200 rounded hover:bg-red-50 cursor-pointer"
                            >
                              Reject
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
      </section>

      <section className="space-y-4">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">User management &amp; RBAC</h2>
          <p className="text-xs text-slate-500">Manage account roles and active status across the workspace.</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-500">
                <tr>
                  <th className="py-2.5 px-4">User</th>
                  <th className="py-2.5 px-4">Role</th>
                  <th className="py-2.5 px-4">Account status</th>
                  <th className="py-2.5 px-4">Joined</th>
                  <th className="py-2.5 px-4 text-right">Access</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => (
                  <tr key={u._id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <p className="font-medium text-slate-900">{u.name}</p>
                      <p className="text-xs font-mono text-slate-500">{u.email}</p>
                    </td>
                    <td className="py-3 px-4">
                      <select
                        aria-label={`Role for ${u.email}`}
                        value={u.role}
                        onChange={async (e) => {
                          await api.updateUserAccess(u._id, { role: e.target.value as UserRole });
                          await load(filter);
                          onDataChanged();
                        }}
                        className="h-8 px-2 text-xs bg-white border border-slate-200 rounded"
                      >
                        <option value="admin">Admin</option>
                        <option value="landlord">Landlord</option>
                        <option value="tenant">Tenant</option>
                      </select>
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge value={u.isActive ? 'active' : 'inactive'} />
                    </td>
                    <td className="py-3 px-4 text-xs font-mono tabular-nums text-slate-500">
                      {u.createdAt ? u.createdAt.slice(0, 10) : '—'}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await api.updateUserAccess(u._id, { isActive: !u.isActive });
                            await load(filter);
                            onDataChanged();
                          } catch (err) {
                            setNotice(err instanceof Error ? err.message : 'Update failed.');
                          }
                        }}
                        className="text-xs font-medium text-slate-700 hover:text-slate-900 hover:underline cursor-pointer"
                      >
                        {u.isActive ? 'Deactivate' : 'Reactivate'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <Modal
        open={Boolean(reviewing)}
        title={reviewing?.decision === 'verified' ? 'Approve listing' : 'Reject listing'}
        onClose={() => setReviewing(null)}
      >
        <form onSubmit={handleVerify} className="space-y-4">
          <p className="text-xs text-slate-600">
            Property: <strong className="text-slate-900">{reviewing?.prop.title}</strong>
          </p>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Review note</label>
            <textarea
              required={reviewing?.decision === 'rejected'}
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={
                reviewing?.decision === 'verified'
                  ? 'Optional approval note'
                  : 'Explain why this submission was rejected...'
              }
              className="w-full p-2.5 text-sm border border-slate-200 rounded"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setReviewing(null)}
              className="h-9 px-4 text-xs font-medium text-slate-700 border border-slate-200 rounded hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className={`h-9 px-4 text-xs font-medium text-white rounded cursor-pointer ${
                reviewing?.decision === 'verified'
                  ? 'bg-emerald-700 hover:bg-emerald-800'
                  : 'bg-red-700 hover:bg-red-800'
              }`}
            >
              Confirm {reviewing?.decision === 'verified' ? 'approval' : 'rejection'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
