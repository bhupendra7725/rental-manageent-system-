import React from 'react';

const TONE_MAP: Record<string, string> = {
  verified: 'text-emerald-800 bg-emerald-50 border-emerald-200',
  active: 'text-emerald-800 bg-emerald-50 border-emerald-200',
  paid: 'text-emerald-800 bg-emerald-50 border-emerald-200',
  resolved: 'text-emerald-800 bg-emerald-50 border-emerald-200',
  available: 'text-emerald-800 bg-emerald-50 border-emerald-200',
  pending: 'text-amber-800 bg-amber-50 border-amber-200',
  in_progress: 'text-amber-800 bg-amber-50 border-amber-200',
  investigating: 'text-amber-800 bg-amber-50 border-amber-200',
  partial: 'text-amber-800 bg-amber-50 border-amber-200',
  high: 'text-amber-800 bg-amber-50 border-amber-200',
  overdue: 'text-red-800 bg-red-50 border-red-200',
  rejected: 'text-red-800 bg-red-50 border-red-200',
  terminated: 'text-red-800 bg-red-50 border-red-200',
  urgent: 'text-red-800 bg-red-50 border-red-200',
  inactive: 'text-red-800 bg-red-50 border-red-200',
  open: 'text-sky-800 bg-sky-50 border-sky-200',
  create: 'text-sky-800 bg-sky-50 border-sky-200',
  verify: 'text-emerald-800 bg-emerald-50 border-emerald-200',
  reject: 'text-red-800 bg-red-50 border-red-200',
  delete: 'text-red-800 bg-red-50 border-red-200',
};

interface StatusBadgeProps {
  value: string;
  label?: string;
}

export function StatusBadge({ value, label }: StatusBadgeProps) {
  const key = String(value || '').toLowerCase();
  const tone = TONE_MAP[key] || 'text-slate-700 bg-slate-100 border-slate-200';
  const display = label ?? String(value || '—').replace(/_/g, ' ');

  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 text-[11px] font-medium border rounded whitespace-nowrap capitalize ${tone}`}
    >
      {display}
    </span>
  );
}
