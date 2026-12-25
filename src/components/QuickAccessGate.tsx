import { useState } from 'react';
import { ArrowLeft, ArrowRight, Loader2, LogIn, Mail, UserPlus } from 'lucide-react';
import { supabase } from '../lib/supabase';
import {
  QUICK_ACCESS_ENABLED,
  QUICK_ACCESS_USER_A_ID,
  QUICK_ACCESS_USER_B_ID,
} from '../lib/constants';
import type { Member } from '../types';

interface QuickAccessGateProps {
  supabaseConfigured: boolean;
  quickMembers?: Member[];
  onPickQuickUser: (member: Member) => void;
  onEmailAuthenticated: () => void;
}

const DEFAULT_QUICK_MEMBERS: Member[] = [
  {
    id: QUICK_ACCESS_USER_A_ID,
    displayName: 'Yuvraj',
    initials: 'Y',
    tokenColor: '#2563eb',
    role: 'owner',
  },
  {
    id: QUICK_ACCESS_USER_B_ID,
    displayName: 'Hunny',
    initials: 'H',
    tokenColor: '#f97316',
    role: 'member',
  },
];

function shadeHex(hex: string, percent: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const num = parseInt(clean, 16);
  const amt = Math.round(2.55 * percent);
  const r = Math.min(255, Math.max(0, (num >> 16) + amt));
  const g = Math.min(255, Math.max(0, ((num >> 8) & 0x00ff) + amt));
  const b = Math.min(255, Math.max(0, (num & 0x0000ff) + amt));
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

export function QuickAccessGate({
  supabaseConfigured,
  quickMembers,
  onPickQuickUser,
  onEmailAuthenticated,
}: QuickAccessGateProps) {
  // Show instant Yuvraj/Hunny picker while QUICK_ACCESS_ENABLED is true;
  // automatically drops straight into Email/Password Auth once disabled!
  const [showEmailAuth, setShowEmailAuth] = useState(!QUICK_ACCESS_ENABLED);
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const profiles =
    quickMembers && quickMembers.length >= 2 ? quickMembers.slice(0, 2) : DEFAULT_QUICK_MEMBERS;

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) {
      setError('Email login is active once Supabase keys are configured in .env.local.');
      return;
    }
    setLoading(true);
    setError(null);
    setMsg(null);
    try {
      if (isSignUp) {
        const { error: err } = await supabase.auth.signUp({ email, password });
        if (err) throw err;
        setMsg('Account created! Check your email to confirm, then sign in.');
      } else {
        const { error: err } = await supabase.auth.signInWithPassword({ email, password });
        if (err) throw err;
        onEmailAuthenticated();
      }
    } catch (err) {
      setError((err as Error).message || 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative flex h-full w-full items-center justify-center overflow-hidden bg-slate-50 p-4">
      {/* Subtle moving abstract background */}
      <div className="entry-grid-bg pointer-events-none absolute inset-0" />
      <div
        className="entry-orb-a pointer-events-none absolute -top-28 -left-24 h-[420px] w-[420px] rounded-full blur-3xl"
        style={{
          background:
            'radial-gradient(circle, rgba(37, 99, 235, 0.24) 0%, rgba(37, 99, 235, 0) 70%)',
        }}
      />
      <div
        className="entry-orb-b pointer-events-none absolute -right-24 -bottom-28 h-[460px] w-[460px] rounded-full blur-3xl"
        style={{
          background:
            'radial-gradient(circle, rgba(249, 115, 22, 0.22) 0%, rgba(249, 115, 22, 0) 70%)',
        }}
      />
      <div
        className="entry-orb-c pointer-events-none absolute top-1/4 right-1/4 h-[340px] w-[340px] rounded-full blur-3xl"
        style={{
          background:
            'radial-gradient(circle, rgba(14, 165, 233, 0.16) 0%, rgba(14, 165, 233, 0) 70%)',
        }}
      />

      <div className="animate-modal-pop relative z-10 w-full max-w-md rounded-3xl border border-white/80 bg-white/88 p-8 shadow-xl shadow-slate-900/10 backdrop-blur-xl">
        {/* Brand (text only, no logo) */}
        <div className="mb-7 flex flex-col items-center text-center">
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-slate-900">
            Researcherz
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            {showEmailAuth
              ? isSignUp
                ? 'Create your account to start researching'
                : 'Sign in with your email & password'
              : 'Pick your profile to enter — no password needed'}
          </p>
        </div>

        {!showEmailAuth ? (
          /* ================= INSTANT ONE-CLICK PICKER (Yuvraj & Hunny) ================= */
          <div>
            <div className="grid grid-cols-2 gap-3.5">
              {profiles.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onPickQuickUser(m)}
                  className="group relative flex flex-col items-center gap-3 rounded-2xl border-2 border-slate-100 bg-slate-50/70 px-4 py-6 transition hover:-translate-y-0.5 hover:border-transparent hover:bg-white hover:shadow-xl"
                  style={{
                    // subtle colored hover aura
                    boxShadow: undefined,
                  }}
                >
                  <div
                    className="relative flex h-16 w-16 items-center justify-center rounded-full text-2xl font-extrabold text-white shadow-lg ring-4 ring-white transition group-hover:scale-105"
                    style={{
                      background: `radial-gradient(circle at 30% 24%, ${shadeHex(
                        m.tokenColor,
                        34
                      )}, ${m.tokenColor} 58%, ${shadeHex(m.tokenColor, -22)})`,
                      boxShadow: `0 10px 24px -6px ${m.tokenColor}99`,
                    }}
                  >
                    <span className="uni-pin-gloss" />
                    <span className="relative z-10">{m.initials.slice(0, 1)}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="font-display text-sm font-bold text-slate-900">
                      {m.displayName}
                    </span>
                    <ArrowRight
                      className="h-3.5 w-3.5 opacity-0 transition group-hover:translate-x-0.5 group-hover:opacity-100"
                      style={{ color: m.tokenColor }}
                    />
                  </div>
                </button>
              ))}
            </div>

            <p className="mt-4 text-center text-[11px] text-slate-400">
              Your choice is remembered automatically on this browser.
            </p>

            {/* Scalable Email/Password entry for other / future users */}
            <div className="mt-6 border-t border-slate-100 pt-4 text-center">
              <button
                type="button"
                onClick={() => {
                  setShowEmailAuth(true);
                  setError(null);
                  setMsg(null);
                }}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 transition hover:text-slate-900"
              >
                <Mail className="h-3.5 w-3.5" />
                Other user? Sign in / Sign up with email
              </button>
            </div>
          </div>
        ) : (
          /* ================= SCALABLE EMAIL & PASSWORD AUTH ================= */
          <div>
            <div className="mb-4 grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 text-xs font-semibold">
              <button
                type="button"
                onClick={() => {
                  setIsSignUp(false);
                  setError(null);
                  setMsg(null);
                }}
                className={`rounded-lg py-1.5 transition ${
                  !isSignUp ? 'bg-white text-indigo-700 shadow-xs' : 'text-slate-500'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsSignUp(true);
                  setError(null);
                  setMsg(null);
                }}
                className={`rounded-lg py-1.5 transition ${
                  isSignUp ? 'bg-white text-indigo-700 shadow-xs' : 'text-slate-500'
                }`}
              >
                Create Account
              </button>
            </div>

            <form onSubmit={handleEmailSubmit} className="space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/15"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Password</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/15"
                />
              </div>

              {!supabaseConfigured && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-800">
                  Email/password login activates once Supabase keys are added to <code className="font-mono-code">.env.local</code>.
                </div>
              )}
              {error && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                  {error}
                </div>
              )}
              {msg && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
                  {msg}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60"
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : isSignUp ? (
                  <UserPlus className="h-4 w-4" />
                ) : (
                  <LogIn className="h-4 w-4" />
                )}
                {isSignUp ? 'Create Account' : 'Sign In'}
              </button>
            </form>

            {QUICK_ACCESS_ENABLED && (
              <div className="mt-5 border-t border-slate-100 pt-4 text-center">
                <button
                  type="button"
                  onClick={() => {
                    setShowEmailAuth(false);
                    setError(null);
                    setMsg(null);
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Back to Yuvraj & Hunny quick entry
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
