import { useState } from 'react';
import { ArrowLeft, ArrowRight, Loader2, LogIn, Mail, UserPlus } from 'lucide-react';
import { supabase } from '../lib/supabase';
import {
  QUICK_ACCESS_ENABLED,
  QUICK_ACCESS_USER_A_ID,
  QUICK_ACCESS_USER_B_ID,
} from '../lib/constants';
import { InteractiveMeshBackground } from './InteractiveMeshBackground';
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

export function QuickAccessGate({
  supabaseConfigured,
  quickMembers,
  onPickQuickUser,
  onEmailAuthenticated,
}: QuickAccessGateProps) {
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
    <div className="relative flex h-full w-full items-center justify-center overflow-hidden bg-[#f5efe1] p-4">
      <InteractiveMeshBackground />

      {/* Retro Editorial Parchment Card with Crisp Ink Border & Hard Offset Shadow */}
      <div className="animate-modal-pop relative z-10 w-full max-w-md rounded-2xl border-2 border-stone-900 bg-[#fffdf7]/95 p-8 shadow-[7px_7px_0_0_#1c1917] backdrop-blur-sm">
        {/* Top corner registration ticks for vintage print feel */}
        <span className="pointer-events-none absolute top-2.5 left-2.5 h-2.5 w-2.5 border-t-2 border-l-2 border-stone-400/70" />
        <span className="pointer-events-none absolute top-2.5 right-2.5 h-2.5 w-2.5 border-t-2 border-r-2 border-stone-400/70" />
        <span className="pointer-events-none absolute bottom-2.5 left-2.5 h-2.5 w-2.5 border-b-2 border-l-2 border-stone-400/70" />
        <span className="pointer-events-none absolute right-2.5 bottom-2.5 h-2.5 w-2.5 border-r-2 border-b-2 border-stone-400/70" />

        {/* Brand */}
        <div className="mb-7 flex flex-col items-center text-center">
          <div className="font-mono-code mb-2 inline-flex items-center gap-2 rounded-full border border-stone-900 bg-[#f5efe1] px-3 py-0.5 text-[10px] font-medium tracking-[0.16em] text-stone-800 uppercase">
            <span>Est. 2026</span>
            <span className="h-1 w-1 rounded-full bg-stone-900" />
            <span>World Atlas</span>
          </div>

          <h1 className="font-display text-3xl font-extrabold tracking-tight text-stone-900">
            Researcherz
          </h1>
          <p className="mt-1.5 text-xs font-medium text-stone-600">
            {showEmailAuth
              ? isSignUp
                ? 'Create an account to start pinning'
                : 'Sign in with your email & password'
              : 'Select your stamp to enter'}
          </p>
        </div>

        {!showEmailAuth ? (
          <div>
            <div className="grid grid-cols-2 gap-3.5">
              {profiles.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onPickQuickUser(m)}
                  className="group flex flex-col items-center gap-3 rounded-xl border-2 border-stone-900 bg-[#faf6eb] px-4 py-5 shadow-[4px_4px_0_0_#1c1917] transition duration-150 hover:translate-x-[2px] hover:translate-y-[2px] hover:bg-white hover:shadow-[2px_2px_0_0_#1c1917] active:translate-x-[4px] active:translate-y-[4px] active:shadow-none"
                >
                  {/* Vintage Stamp Medallion */}
                  <div
                    className="flex h-15 w-15 items-center justify-center rounded-full border-2 border-stone-900 text-2xl font-extrabold text-white shadow-[inset_0_0_0_3px_rgba(255,255,255,0.45)] transition group-hover:scale-105"
                    style={{ backgroundColor: m.tokenColor }}
                  >
                    {m.initials.slice(0, 1)}
                  </div>
                  <div className="flex items-center gap-1">
                    <span className="font-display text-sm font-bold text-stone-900">
                      {m.displayName}
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 text-stone-500 transition group-hover:translate-x-0.5 group-hover:text-stone-900" />
                  </div>
                </button>
              ))}
            </div>

            <p className="font-mono-code mt-5 text-center text-[10.5px] text-stone-500">
              Saved automatically in this browser
            </p>

            <div className="mt-5 border-t border-dashed border-stone-300 pt-4 text-center">
              <button
                type="button"
                onClick={() => {
                  setShowEmailAuth(true);
                  setError(null);
                  setMsg(null);
                }}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-700 underline decoration-stone-400 underline-offset-4 transition hover:text-stone-900 hover:decoration-stone-900"
              >
                <Mail className="h-3.5 w-3.5" />
                Other user? Sign in / Sign up
              </button>
            </div>
          </div>
        ) : (
          <div>
            <div className="mb-4 grid grid-cols-2 gap-1 rounded-xl border-2 border-stone-900 bg-[#f5efe1] p-1 text-xs font-bold">
              <button
                type="button"
                onClick={() => {
                  setIsSignUp(false);
                  setError(null);
                  setMsg(null);
                }}
                className={`rounded-lg py-1.5 transition ${
                  !isSignUp ? 'bg-stone-900 text-[#fffdf7]' : 'text-stone-600 hover:text-stone-900'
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
                  isSignUp ? 'bg-stone-900 text-[#fffdf7]' : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                Create Account
              </button>
            </div>

            <form onSubmit={handleEmailSubmit} className="space-y-3.5">
              <div>
                <label className="font-mono-code mb-1 block text-[11px] font-semibold text-stone-700 uppercase">
                  Email
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-lg border-2 border-stone-900 bg-white px-3 py-2 text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-stone-900/20"
                />
              </div>
              <div>
                <label className="font-mono-code mb-1 block text-[11px] font-semibold text-stone-700 uppercase">
                  Password
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-lg border-2 border-stone-900 bg-white px-3 py-2 text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-stone-900/20"
                />
              </div>

              {!supabaseConfigured && (
                <div className="rounded-lg border border-amber-400 bg-amber-50 px-3 py-2 text-[11px] text-amber-900">
                  Email login activates once Supabase keys are configured in <code className="font-mono-code">.env.local</code>.
                </div>
              )}
              {error && (
                <div className="rounded-lg border-2 border-rose-700 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800">
                  {error}
                </div>
              )}
              {msg && (
                <div className="rounded-lg border-2 border-emerald-700 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
                  {msg}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-stone-900 bg-stone-900 px-4 py-2.5 text-sm font-bold text-[#fffdf7] shadow-[3px_3px_0_0_#78716c] transition hover:translate-x-[1px] hover:translate-y-[1px] hover:shadow-[2px_2px_0_0_#78716c] disabled:opacity-60"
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
              <div className="mt-5 border-t border-dashed border-stone-300 pt-4 text-center">
                <button
                  type="button"
                  onClick={() => {
                    setShowEmailAuth(false);
                    setError(null);
                    setMsg(null);
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-700 hover:text-stone-900"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Back to Yuvraj & Hunny
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
