import React, { useState } from 'react';
import type { UserRole } from '../api/types';

interface AuthViewProps {
  mode: 'live' | 'preview';
  onLogin: (email: string, password: string) => Promise<void>;
  onRegister: (payload: { name: string; email: string; password: string; role: UserRole; phone?: string }) => Promise<void>;
}

const PREVIEW_ACCOUNTS = [
  { label: 'Admin', email: 'admin@ledgerrent.local', roleDesc: 'Verification queue, RBAC, DB Explorer' },
  { label: 'Landlord', email: 'landlord@ledgerrent.local', roleDesc: 'Listings, leases, payment ledger' },
  { label: 'Tenant', email: 'tenant@ledgerrent.local', roleDesc: 'Search, receipts, maintenance tickets' },
];

export function AuthView({ mode, onLogin, onRegister }: AuthViewProps) {
  const [tab, setTab] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('admin@ledgerrent.local');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState<UserRole>('landlord');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (tab === 'login') {
        await onLogin(email, password || 'preview-access');
      } else {
        await onRegister({ name, email, password, role, phone });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setBusy(false);
    }
  };

  const quickEnter = async (targetEmail: string) => {
    setError('');
    setBusy(true);
    try {
      await onLogin(targetEmail, 'preview-access');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center px-4 py-10">
      <div className="max-w-md w-full mx-auto space-y-6">
        <div className="space-y-1">
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">LedgerRent</h1>
          <p className="text-sm text-slate-500">
            Rental property operations, lease accounting, and verification console.
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
          <div className="grid grid-cols-2 border-b border-slate-200 text-sm font-medium">
            <button
              type="button"
              onClick={() => {
                setTab('login');
                setError('');
              }}
              className={`py-2.5 text-center transition-colors cursor-pointer ${
                tab === 'login' ? 'bg-white text-slate-900 border-b-2 border-slate-900' : 'bg-slate-50 text-slate-500 hover:text-slate-900'
              }`}
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('register');
                setError('');
              }}
              className={`py-2.5 text-center transition-colors cursor-pointer ${
                tab === 'register' ? 'bg-white text-slate-900 border-b-2 border-slate-900' : 'bg-slate-50 text-slate-500 hover:text-slate-900'
              }`}
            >
              Create account
            </button>
          </div>

          <form onSubmit={handleSubmit} className="p-6 space-y-4">
            {error && (
              <div className="px-3 py-2 text-xs text-red-800 bg-red-50 border border-red-200 rounded">
                {error}
              </div>
            )}

            {tab === 'register' && (
              <>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1" htmlFor="auth-name">
                    Full name
                  </label>
                  <input
                    id="auth-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Jordan Ellis"
                    className="w-full h-9 px-3 text-sm bg-white border border-slate-200 rounded focus:outline-none focus:border-slate-900"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1" htmlFor="auth-role">
                      Account role
                    </label>
                    <select
                      id="auth-role"
                      value={role}
                      onChange={(e) => setRole(e.target.value as UserRole)}
                      className="w-full h-9 px-2.5 text-sm bg-white border border-slate-200 rounded focus:outline-none focus:border-slate-900"
                    >
                      <option value="landlord">Landlord</option>
                      <option value="tenant">Tenant</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1" htmlFor="auth-phone">
                      Phone
                    </label>
                    <input
                      id="auth-phone"
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+1 415 555 0101"
                      className="w-full h-9 px-3 text-sm bg-white border border-slate-200 rounded focus:outline-none focus:border-slate-900"
                    />
                  </div>
                </div>
              </>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1" htmlFor="auth-email">
                Email address
              </label>
              <input
                id="auth-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@company.com"
                className="w-full h-9 px-3 text-sm bg-white border border-slate-200 rounded focus:outline-none focus:border-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1" htmlFor="auth-password">
                Password
              </label>
              <input
                id="auth-password"
                type="password"
                required={mode === 'live' || tab === 'register'}
                minLength={tab === 'register' ? 8 : undefined}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === 'preview' && tab === 'login' ? 'Optional in preview store' : 'Minimum 8 characters'}
                className="w-full h-9 px-3 text-sm bg-white border border-slate-200 rounded focus:outline-none focus:border-slate-900"
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full h-9 text-sm font-medium text-white bg-slate-900 rounded hover:bg-slate-800 disabled:opacity-60 transition-colors cursor-pointer"
            >
              {busy ? 'Authenticating...' : tab === 'login' ? 'Sign in' : 'Create account'}
            </button>
          </form>
        </div>

        {mode === 'preview' && (
          <div className="bg-white border border-slate-200 rounded-md p-4 space-y-2.5">
            <p className="text-xs font-medium text-slate-600">
              Preview workspace (MongoDB not attached) — open as a seeded role:
            </p>
            <div className="divide-y divide-slate-100">
              {PREVIEW_ACCOUNTS.map((acct) => (
                <button
                  key={acct.email}
                  type="button"
                  disabled={busy}
                  onClick={() => quickEnter(acct.email)}
                  className="w-full py-2 flex items-center justify-between gap-4 text-left hover:bg-slate-50 px-2 -mx-2 rounded transition-colors cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-slate-900">{acct.label}</p>
                    <p className="text-xs text-slate-500 truncate">{acct.roleDesc}</p>
                  </div>
                  <span className="text-xs font-mono text-slate-500 shrink-0">{acct.email}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
