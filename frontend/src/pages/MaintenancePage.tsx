import React, { useEffect, useState } from 'react';
import { api } from '../api/client';
import type { MaintenanceTicketDoc, PropertyDoc, TicketCategory, TicketPriority, UserDoc } from '../api/types';
import { Modal } from '../components/Modal';
import { StatusBadge } from '../components/StatusBadge';

interface MaintenancePageProps {
  user: UserDoc;
  createSignal: number;
  onDataChanged: () => void;
}

export function MaintenancePage({ user, createSignal, onDataChanged }: MaintenancePageProps) {
  const [tickets, setTickets] = useState<MaintenanceTicketDoc[]>([]);
  const [properties, setProperties] = useState<PropertyDoc[]>([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<MaintenanceTicketDoc | null>(null);
  const [assignText, setAssignText] = useState('');
  const [noteText, setNoteText] = useState('');
  const [nextStatus, setNextStatus] = useState<MaintenanceTicketDoc['status']>('in_progress');

  const [form, setForm] = useState({
    propertyId: '',
    title: '',
    description: '',
    category: 'plumbing' as TicketCategory,
    priority: 'medium' as TicketPriority,
  });

  const load = async () => {
    const [tList, pRes] = await Promise.all([api.getTickets(), api.searchProperties({ limit: 50 })]);
    setTickets(tList);
    setProperties(pRes.data);
  };

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    if (createSignal > 0) setModalOpen(true);
  }, [createSignal]);

  const filtered = statusFilter ? tickets.filter((t) => t.status === statusFilter) : tickets;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.createTicket({
      propertyId: form.propertyId || properties[0]?._id,
      title: form.title,
      description: form.description,
      category: form.category,
      priority: form.priority,
    });
    setModalOpen(false);
    setForm({ ...form, title: '', description: '' });
    await load();
    onDataChanged();
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    await api.updateTicket(editing._id, {
      status: nextStatus,
      assignedTo: assignText,
      resolutionNotes: noteText,
    });
    setEditing(null);
    await load();
    onDataChanged();
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md w-fit">
        {[
          { key: '', label: 'All' },
          { key: 'open', label: 'Open' },
          { key: 'in_progress', label: 'In progress' },
          { key: 'resolved', label: 'Resolved' },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setStatusFilter(tab.key)}
            className={`px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
              statusFilter === tab.key ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-500">
              <tr>
                <th className="py-2.5 px-4">Issue</th>
                <th className="py-2.5 px-4">Property</th>
                <th className="py-2.5 px-4">Category</th>
                <th className="py-2.5 px-4">Priority</th>
                <th className="py-2.5 px-4">Status</th>
                <th className="py-2.5 px-4">Assigned</th>
                <th className="py-2.5 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 px-4 text-center text-sm text-slate-500">
                    No maintenance tickets match this filter.
                  </td>
                </tr>
              ) : (
                filtered.map((t) => {
                  const prop = typeof t.property === 'object' ? t.property : null;
                  return (
                    <tr key={t._id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 max-w-xs">
                        <p className="font-medium text-slate-900">{t.title}</p>
                        <p className="text-xs text-slate-500 truncate">{t.description}</p>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-700">{prop?.title || '—'}</td>
                      <td className="py-3 px-4 text-xs text-slate-600 capitalize">{t.category}</td>
                      <td className="py-3 px-4">
                        <StatusBadge value={t.priority} />
                      </td>
                      <td className="py-3 px-4">
                        <StatusBadge value={t.status} />
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600">{t.assignedTo || 'Unassigned'}</td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setEditing(t);
                            setNextStatus(t.status);
                            setAssignText(t.assignedTo || '');
                            setNoteText(t.resolutionNotes || '');
                          }}
                          className="text-xs font-medium text-slate-700 hover:text-slate-900 hover:underline cursor-pointer"
                        >
                          Manage
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={modalOpen} title="Submit maintenance ticket" onClose={() => setModalOpen(false)}>
        <form onSubmit={handleCreate} className="space-y-3.5">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Property</label>
            <select
              required
              value={form.propertyId || properties[0]?._id || ''}
              onChange={(e) => setForm({ ...form, propertyId: e.target.value })}
              className="w-full h-9 px-2.5 text-sm border border-slate-200 rounded"
            >
              {properties.map((p) => (
                <option key={p._id} value={p._id}>
                  {p.title}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Title</label>
            <input
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="Bedroom window latch loose"
              className="w-full h-9 px-3 text-sm border border-slate-200 rounded"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Category</label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value as TicketCategory })}
                className="w-full h-9 px-2.5 text-sm border border-slate-200 rounded"
              >
                <option value="plumbing">Plumbing</option>
                <option value="electrical">Electrical</option>
                <option value="hvac">HVAC</option>
                <option value="appliance">Appliance</option>
                <option value="structural">Structural</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Priority</label>
              <select
                value={form.priority}
                onChange={(e) => setForm({ ...form, priority: e.target.value as TicketPriority })}
                className="w-full h-9 px-2.5 text-sm border border-slate-200 rounded"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Description</label>
            <textarea
              required
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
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
              Open ticket
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(editing)} title="Update ticket workflow" onClose={() => setEditing(null)}>
        <form onSubmit={handleUpdate} className="space-y-3.5">
          <p className="text-xs font-medium text-slate-900">{editing?.title}</p>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
            <select
              value={nextStatus}
              onChange={(e) => setNextStatus(e.target.value as MaintenanceTicketDoc['status'])}
              className="w-full h-9 px-2.5 text-sm border border-slate-200 rounded"
            >
              <option value="open">Open</option>
              <option value="in_progress">In progress</option>
              <option value="resolved">Resolved</option>
              <option value="closed">Closed</option>
            </select>
          </div>
          {user.role !== 'tenant' && (
            <>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Assigned vendor / technician</label>
                <input
                  value={assignText}
                  onChange={(e) => setAssignText(e.target.value)}
                  placeholder="Bay HVAC Contractors"
                  className="w-full h-9 px-3 text-sm border border-slate-200 rounded"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Resolution notes</label>
                <textarea
                  rows={3}
                  value={noteText}
                  onChange={(e) => setNoteText(e.target.value)}
                  className="w-full p-2.5 text-sm border border-slate-200 rounded"
                />
              </div>
            </>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="h-9 px-4 text-xs font-medium text-slate-700 border border-slate-200 rounded hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="h-9 px-4 text-xs font-medium text-white bg-slate-900 rounded hover:bg-slate-800 cursor-pointer"
            >
              Save update
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
