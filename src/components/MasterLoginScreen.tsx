import { useState } from 'react';
import { ArrowRight, Globe2, KeyRound, Loader2, Lock } from 'lucide-react';
import type { Member } from '../types';
import { supabase } from '../lib/supabase';
import { hasLocalPassword, verifyOrSetLocalPassword } from '../lib/masterAuth';

const masterEmailA = (import.meta.env.VITE_MASTER_USER_A_EMAIL as string | undefined)?.trim() || '';
const masterEmailB = (import.meta.env.VITE_MASTER_USER_B_EMAIL as string | undefined)?.trim() || '';

interface MasterLoginScreenProps {
  mode: 'local' | 'supabase';
  members: Member[];
  onLocalLogin: (userId: string, remember: boolean) => void;
  onSupabaseLogin: () => void;
}

export function MasterLoginScreen({
  mode,
  members,
  onLocalLogin,
  onSupabaseLogin,
}: MasterLoginScreenProps) {
  const displayMembers: Member[] =
    members.length >= 2
      ? members
      : [
          {
            id: 'user-a',
            displayName: 'Yuvraj',
            email: masterEmailA || 'yuvraj@example.com',
            initials: 'Y',
            tokenColor: '#2563eb',
            role: 'owner',
          },
          {
            id: 'user-b',
            displayName: 'Hunny',
            email: masterEmailB || 'hunny@example.com',
            initials: 'H',
            tokenColor: '#f97316',
            role: 'member',
          },
        ];

  const [selectedId, setSelectedId] = useState<string>(displayMembers[0].id);
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedMember = displayMembers.find((m) => m.id === selectedId) ?? displayMembers[0];
  const isFirstLocalSetup = mode === 'local' && !hasLocalPassword(selectedMember.id);
  const needsEmailInput =
    mode === 'supabase' &&
    !(selectedMember.id === 'user-a' ? masterEmailA : selectedMember.id === 'user-b' ? masterEmailB : '');
  const [customEmail, setCustomEmail] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      if (mode === 'local') {
        const res = await verifyOrSetLocalPassword(selectedMember.id, password);
        if (!res.ok) {
          setError(res.error ?? 'Could not sign in.');
          return;
        }
        onLocalLogin(selectedMember.id, remember);
      } else if (supabase) {
        const email =
          selectedMember.id === 'user-a'
            ? masterEmailA || customEmail.trim()
            : selectedMember.id === 'user-b'
              ? masterEmailB || customEmail.trim()
              : customEmail.trim();
        if (!email) {
          setError('Enter the email configured for this master account.');
          return;
        }
        const { error: err } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (err) throw err;
        onSupabaseLogin();
      }
    } catch (err) {
      setError((err as Error).message || 'Sign in failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-slate-100 via-sky-50 to-slate-100 p-4">
      <div className="w-full max-w-sm rounded-3xl border border-slate-200 bg-white p-7 shadow-2xl shadow-slate-900/10">
        {/* Brand */}
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 via-blue-600 to-violet-600 text-white shadow-md shadow-indigo-500/25">
            <Globe2 className="h-6 w-6" />
          </div>
          <div>
            <h1 className="font-display bg-gradient-to-r from-indigo-700 to-blue-600 bg-clip-text text-xl font-extrabold tracking-tight text-transparent">
              UniAtlas
            </h1>
            <p className="text-xs text-slate-500">Sign in to your master account</p>
          </div>
        </div>

        {/* Pre-created Master Account Selector */}
        <div className="mb-4 grid grid-cols-2 gap-2">
          {displayMembers.slice(0, 4).map((m) => {
            const active = m.id === selectedMember.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setSelectedId(m.id);
                  setPassword('');
                  setError(null);
                }}
                className={`flex items-center gap-2.5 rounded-2xl border p-3 text-left transition ${
                  active
                    ? 'border-slate-900 bg-slate-900 text-white shadow-sm'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <span
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white ring-2 ring-white/80"
                  style={{ backgroundColor: m.tokenColor }}
                >
                  {m.initials.slice(0, 2)}
                </span>
                <span className="truncate text-xs font-bold">{m.displayName}</span>
              </button>
            );
          })}
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {needsEmailInput && (
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Account Email
              </label>
              <input
                type="email"
                required
                value={customEmail}
                onChange={(e) => setCustomEmail(e.target.value)}
                placeholder="email@example.com"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/15"
              />
            </div>
          )}

          <div>
            <label className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-slate-600">
              {isFirstLocalSetup ? (
                <>
                  <KeyRound className="h-3.5 w-3.5 text-amber-600" />
                  Set {selectedMember.displayName} password (first login)
                </>
              ) : (
                <>
                  <Lock className="h-3.5 w-3.5 text-slate-400" />
                  {selectedMember.displayName} password
                </>
              )}
            </label>
            <input
              type="password"
              required
              autoFocus
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={
                isFirstLocalSetup
                  ? `Create password for ${selectedMember.displayName}`
                  : 'Enter password'
              }
              className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/15"
            />
            {isFirstLocalSetup && (
              <p className="mt-1 text-[11px] text-slate-500">
                Stored securely as a hash in browser cache on this device.
              </p>
            )}
          </div>

          <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-600">
            <input
              type="checkbox"
              checked={remember}
              onChange={(e) => setRemember(e.target.checked)}
              className="h-3.5 w-3.5 rounded border-slate-300 accent-slate-900"
            />
            Keep me logged in on this browser
          </label>

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-indigo-500/20 transition hover:brightness-110 disabled:opacity-60"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <>
                Sign in as {selectedMember.displayName}
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
