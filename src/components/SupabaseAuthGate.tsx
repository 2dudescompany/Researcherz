import { useState } from 'react';
import { Globe2, Loader2, LogIn, UserPlus, Users } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { TOKEN_PALETTE, getInitials } from '../lib/constants';
import type { CircleInfo } from '../types';

interface SupabaseAuthGateProps {
  onAuthenticated: () => void;
}

export function SupabaseAuthGate({ onAuthenticated }: SupabaseAuthGateProps) {
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    setLoading(true);
    setError(null);
    setMsg(null);
    try {
      if (isSignUp) {
        const { error: err } = await supabase.auth.signUp({ email, password });
        if (err) throw err;
        setMsg('Account created! Check your email to confirm (or sign in if email confirmation is disabled).');
      } else {
        const { error: err } = await supabase.auth.signInWithPassword({ email, password });
        if (err) throw err;
        onAuthenticated();
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-slate-100 via-blue-50 to-slate-100 p-4">
      <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-7 shadow-2xl shadow-slate-900/10">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-900 text-white shadow-md">
            <Globe2 className="h-6 w-6" />
          </div>
          <div>
            <h1 className="font-display text-xl font-extrabold text-slate-900">UniAtlas</h1>
            <p className="text-xs text-slate-500">Higher Studies World Map</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/15"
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
              placeholder="At least 6 characters"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/15"
            />
          </div>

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

        <button
          type="button"
          onClick={() => {
            setIsSignUp((v) => !v);
            setError(null);
            setMsg(null);
          }}
          className="mt-4 w-full text-center text-xs font-medium text-slate-600 hover:text-slate-900"
        >
          {isSignUp ? 'Already have an account? Sign in' : 'New here? Create an account'}
        </button>
      </div>
    </div>
  );
}

interface CircleOnboardingProps {
  userId: string;
  userEmail: string;
  initialInviteCode: string;
  onReady: (circle: CircleInfo) => void;
}

export function CircleOnboarding({
  userId,
  userEmail,
  initialInviteCode,
  onReady,
}: CircleOnboardingProps) {
  const [tab, setTab] = useState<'join' | 'create'>(initialInviteCode ? 'join' : 'create');
  const [circleName, setCircleName] = useState('Higher Studies Hub');
  const [inviteCode, setInviteCode] = useState(initialInviteCode);
  const [displayName, setDisplayName] = useState(userEmail.split('@')[0] || 'Researcher');
  const [tokenColor, setTokenColor] = useState(
    initialInviteCode ? TOKEN_PALETTE[1].hex : TOKEN_PALETTE[0].hex
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    setLoading(true);
    setError(null);
    try {
      const { data: circle, error: cErr } = await supabase
        .from('circles')
        .insert({ name: circleName.trim() || 'Higher Studies Hub', created_by: userId })
        .select('id, name, invite_code')
        .single();
      if (cErr) throw cErr;

      const { error: mErr } = await supabase.from('circle_members').insert({
        circle_id: circle.id,
        user_id: userId,
        display_name: displayName.trim() || 'User',
        email: userEmail,
        token_color: tokenColor,
        initials: getInitials(displayName),
        role: 'owner',
      });
      if (mErr) throw mErr;

      onReady({ id: circle.id, name: circle.name, inviteCode: circle.invite_code });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    setLoading(true);
    setError(null);
    try {
      const { data: circleId, error: rpcErr } = await supabase.rpc('join_circle_by_code', {
        p_invite_code: inviteCode.trim(),
        p_display_name: displayName.trim() || 'User',
        p_token_color: tokenColor,
      });
      if (rpcErr) throw rpcErr;

      const { data: circle, error: cErr } = await supabase
        .from('circles')
        .select('id, name, invite_code')
        .eq('id', circleId)
        .single();
      if (cErr) throw cErr;

      onReady({ id: circle.id, name: circle.name, inviteCode: circle.invite_code });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-slate-100 via-blue-50 to-slate-100 p-4">
      <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-7 shadow-2xl">
        <div className="mb-5 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-slate-900 text-white">
            <Users className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900">Set up your Study Circle</h2>
            <p className="text-xs text-slate-500">Pick your map token color to get started</p>
          </div>
        </div>

        <div className="mb-4 grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setTab('create')}
            className={`rounded-lg py-1.5 transition ${
              tab === 'create' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
            }`}
          >
            Create New Circle
          </button>
          <button
            type="button"
            onClick={() => setTab('join')}
            className={`rounded-lg py-1.5 transition ${
              tab === 'join' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
            }`}
          >
            Join Workspace
          </button>
        </div>

        <form onSubmit={tab === 'create' ? handleCreate : handleJoin} className="space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Your Name</label>
            <input
              type="text"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-600">
              Your Map Token Color
            </label>
            <div className="flex flex-wrap gap-2">
              {TOKEN_PALETTE.map((swatch) => (
                <button
                  key={swatch.hex}
                  type="button"
                  onClick={() => setTokenColor(swatch.hex)}
                  title={swatch.name}
                  className={`h-7 w-7 rounded-full transition ${
                    tokenColor === swatch.hex ? 'scale-110 ring-2 ring-slate-900 ring-offset-2' : 'opacity-80 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: swatch.hex }}
                />
              ))}
            </div>
          </div>

          {tab === 'create' ? (
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Circle Name</label>
              <input
                type="text"
                required
                value={circleName}
                onChange={(e) => setCircleName(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              />
            </div>
          ) : (
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Invite Code</label>
              <input
                type="text"
                required
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value)}
                placeholder="Paste workspace invite code"
                className="font-mono-code w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              />
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            {tab === 'create' ? 'Create Circle & Open Map' : 'Join Circle & Open Map'}
          </button>
        </form>
      </div>
    </div>
  );
}
