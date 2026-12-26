import React, { useState } from 'react';
import { Check, Copy, X } from 'lucide-react';

interface RawDocumentDrawerProps {
  open: boolean;
  title: string;
  collectionName: string;
  document: Record<string, unknown> | null;
  onClose: () => void;
}

export function RawDocumentDrawer({
  open,
  title,
  collectionName,
  document: doc,
  onClose,
}: RawDocumentDrawerProps) {
  const [copied, setCopied] = useState(false);

  if (!open || !doc) return null;

  const formattedJson = JSON.stringify(doc, null, 2);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(formattedJson);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard API may be unavailable in restricted contexts
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label={title}>
      <div className="fixed inset-0 bg-slate-900/30" onClick={onClose} />
      <div className="relative w-full max-w-xl bg-white border-l border-slate-200 flex flex-col h-full">
        <div className="h-14 px-5 flex items-center justify-between border-b border-slate-200 shrink-0">
          <div className="min-w-0">
            <p className="text-xs font-mono text-slate-400">{collectionName}</p>
            <h2 className="text-sm font-semibold text-slate-900 truncate">{title}</h2>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded hover:bg-slate-50 cursor-pointer whitespace-nowrap"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied' : 'Copy JSON'}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close drawer"
              className="p-1.5 text-slate-500 hover:text-slate-900 rounded hover:bg-slate-100 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          <div className="divide-y divide-slate-100 border border-slate-200 rounded">
            <div className="px-3.5 py-2 flex items-center justify-between gap-4 text-xs">
              <span className="text-slate-500">Document ID</span>
              <span className="font-mono text-slate-900 truncate">{String(doc._id || '—')}</span>
            </div>
            <div className="px-3.5 py-2 flex items-center justify-between gap-4 text-xs">
              <span className="text-slate-500">Created At</span>
              <span className="font-mono tabular-nums text-slate-900">
                {doc.createdAt ? String(doc.createdAt).slice(0, 19).replace('T', ' ') : '—'}
              </span>
            </div>
            <div className="px-3.5 py-2 flex items-center justify-between gap-4 text-xs">
              <span className="text-slate-500">Top-level Fields</span>
              <span className="font-mono tabular-nums text-slate-900">{Object.keys(doc).length}</span>
            </div>
          </div>

          <div>
            <p className="text-xs font-medium text-slate-500 mb-2">Raw Document</p>
            <pre className="p-4 bg-slate-950 text-slate-100 text-xs font-mono leading-relaxed rounded overflow-x-auto border border-slate-800">
              {formattedJson}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
