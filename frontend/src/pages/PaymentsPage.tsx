import React, { useEffect, useState } from 'react';
import { Download, Play } from 'lucide-react';
import { api } from '../api/client';
import type { LeaseDoc, PaymentDoc, UserDoc } from '../api/types';
import { Modal } from '../components/Modal';
import { StatusBadge } from '../components/StatusBadge';

interface PaymentsPageProps {
  user: UserDoc;
  createSignal: number;
  onDataChanged: () => void;
}

export function PaymentsPage({ user, createSignal, onDataChanged }: PaymentsPageProps) {
  const [payments, setPayments] = useState<PaymentDoc[]>([]);
  const [leases, setLeases] = useState<LeaseDoc[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [notice, setNotice] = useState('');
  const [form, setForm] = useState({
    leaseId: '',
    forMonth: '2027-02',
    amount: '5200',
    status: 'paid' as PaymentDoc['status'],
    method: 'ach' as PaymentDoc['method'],
    reference: '',
    notes: '',
  });

  const load = async () => {
    const [payList, leaseList] = await Promise.all([api.getPayments(), api.getLeases()]);
    setPayments(payList);
    setLeases(leaseList);
  };

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    if (createSignal > 0 && user.role !== 'tenant') {
      setModalOpen(true);
    }
  }, [createSignal, user.role]);

  const handleRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.createPayment({
      leaseId: form.leaseId || leases[0]?._id,
      forMonth: form.forMonth,
      amount: Number(form.amount),
      status: form.status,
      method: form.method,
      reference: form.reference,
      notes: form.notes,
    });
    setModalOpen(false);
    await load();
    onDataChanged();
  };

  const handleRunScan = async () => {
    const res = await api.runOverdueScan();
    setNotice(`Overdue scan complete: ${res.markedOverdue} marked overdue, ${res.remindersFlagged} upcoming reminders flagged.`);
    await load();
    onDataChanged();
  };

  return (
    <div className="space-y-5">
      {notice && (
        <div className="px-4 py-2.5 text-xs text-slate-900 bg-white border border-slate-200 rounded flex items-center justify-between">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice('')} className="text-slate-500 hover:underline cursor-pointer">
            Dismiss
          </button>
        </div>
      )}

      {user.role === 'admin' && (
        <div className="flex items-center justify-between bg-white border border-slate-200 rounded-md px-4 py-3 text-xs">
          <span className="text-slate-600">
            Scheduled job (`node-cron`): flags past-due pending invoices as overdue and sets reminders 3 days before due date.
          </span>
          <button
            type="button"
            onClick={handleRunScan}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 font-medium text-slate-800 bg-slate-50 border border-slate-200 rounded hover:bg-slate-100 cursor-pointer shrink-0"
          >
            <Play className="w-3 h-3" />
            Run overdue scan
          </button>
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-500">
              <tr>
                <th className="py-2.5 px-4">Period</th>
                <th className="py-2.5 px-4">Property</th>
                <th className="py-2.5 px-4">Tenant</th>
                <th className="py-2.5 px-4">Due date</th>
                <th className="py-2.5 px-4 text-right">Amount</th>
                <th className="py-2.5 px-4">Status</th>
                <th className="py-2.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {payments.map((pay) => {
                const prop = typeof pay.property === 'object' ? pay.property : null;
                const tenant = typeof pay.tenant === 'object' ? pay.tenant : null;
                return (
                  <tr key={pay._id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono tabular-nums text-xs font-medium text-slate-900">
                      {pay.forMonth}
                      {pay.receiptNumber && <p className="text-[11px] font-normal text-slate-400">{pay.receiptNumber}</p>}
                    </td>
                    <td className="py-3 px-4 text-slate-900">{prop?.title || '—'}</td>
                    <td className="py-3 px-4 text-xs text-slate-600">{tenant?.name || '—'}</td>
                    <td className="py-3 px-4 text-xs font-mono tabular-nums text-slate-600">
                      {pay.dueDate.slice(0, 10)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-medium text-slate-900">
                      ${pay.amount.toLocaleString()}
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge value={pay.status} />
                    </td>
                    <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                      {pay.status !== 'paid' && (
                        <button
                          type="button"
                          onClick={async () => {
                            await api.markPaymentPaid(pay._id);
                            await load();
                            onDataChanged();
                          }}
                          className="px-2.5 py-1 text-xs font-medium text-white bg-slate-900 rounded hover:bg-slate-800 cursor-pointer"
                        >
                          Mark paid
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => api.downloadReceiptPdf(pay)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded hover:bg-slate-50 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Receipt
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={modalOpen} title="Record rent payment" onClose={() => setModalOpen(false)}>
        <form onSubmit={handleRecord} className="space-y-3.5">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Lease</label>
            <select
              required
              value={form.leaseId || leases[0]?._id || ''}
              onChange={(e) => setForm({ ...form, leaseId: e.target.value })}
              className="w-full h-9 px-2.5 text-sm border border-slate-200 rounded"
            >
              {leases.map((l) => {
                const prop = typeof l.property === 'object' ? l.property : null;
                return (
                  <option key={l._id} value={l._id}>
                    {prop?.title || l._id} (${l.monthlyRent}/mo)
                  </option>
                );
              })}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Billing month</label>
              <input
                required
                type="month"
                value={form.forMonth}
                onChange={(e) => setForm({ ...form, forMonth: e.target.value })}
                className="w-full h-9 px-2.5 text-sm font-mono border border-slate-200 rounded"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Amount ($)</label>
              <input
                required
                type="number"
                value={form.amount}
                onChange={(e) => setForm({ ...form, amount: e.target.value })}
                className="w-full h-9 px-2.5 text-sm font-mono border border-slate-200 rounded"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as PaymentDoc['status'] })}
                className="w-full h-9 px-2.5 text-sm border border-slate-200 rounded"
              >
                <option value="paid">Paid</option>
                <option value="pending">Pending</option>
                <option value="overdue">Overdue</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Method</label>
              <select
                value={form.method}
                onChange={(e) => setForm({ ...form, method: e.target.value as PaymentDoc['method'] })}
                className="w-full h-9 px-2.5 text-sm border border-slate-200 rounded"
              >
                <option value="ach">ACH</option>
                <option value="bank_transfer">Bank transfer</option>
                <option value="card">Card</option>
                <option value="check">Check</option>
                <option value="cash">Cash</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Reference</label>
            <input
              value={form.reference}
              onChange={(e) => setForm({ ...form, reference: e.target.value })}
              placeholder="ACH-920144"
              className="w-full h-9 px-3 text-sm font-mono border border-slate-200 rounded"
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
              Save payment
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
