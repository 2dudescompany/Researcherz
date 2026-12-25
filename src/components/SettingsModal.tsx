import { useRef, useState } from 'react';
import {
  Check,
  Cloud,
  Copy,
  Database,
  Download,
  Palette,
  Plus,
  RotateCcw,
  Share2,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import type { AppStateSnapshot, CircleInfo, Member } from '../types';
import { TOKEN_PALETTE, getInitials } from '../lib/constants';
import { exportSnapshotJson, parseSnapshotJson } from '../lib/storage';
import { uid } from '../lib/utils';

interface SettingsModalProps {
  mode: 'local' | 'supabase';
  snapshot: AppStateSnapshot;
  activeUserId: string;
  onClose: () => void;
  onUpdateCircleName: (name: string) => void;
  onUpdateMember: (memberId: string, patch: Partial<Pick<Member, 'displayName' | 'tokenColor' | 'initials'>>) => void;
  onAddLocalMember: (member: Member) => void;
  onImportSnapshot: (snapshot: AppStateSnapshot) => void;
  onClearAllData: () => void;
  onResetSampleData: () => void;
  onSignOut?: () => void;
  circle: CircleInfo;
}

export function SettingsModal({
  mode,
  snapshot,
  activeUserId,
  onClose,
  onUpdateCircleName,
  onUpdateMember,
  onAddLocalMember,
  onImportSnapshot,
  onClearAllData,
  onResetSampleData,
  onSignOut,
  circle,
}: SettingsModalProps) {
  const [newName, setNewName] = useState('');
  const [newColor, setNewColor] = useState(
    TOKEN_PALETTE[snapshot.members.length % TOKEN_PALETTE.length].hex
  );
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [importMsg, setImportMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const inviteUrl = `${window.location.origin}${window.location.pathname}?invite=${encodeURIComponent(
    circle.inviteCode
  )}`;

  const handleCopyInvite = async () => {
    try {
      await navigator.clipboard.writeText(
        mode === 'supabase' ? inviteUrl : circle.inviteCode
      );
      setCopiedInvite(true);
      window.setTimeout(() => setCopiedInvite(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleAddMember = () => {
    const trimmed = newName.trim();
    if (!trimmed) return;
    onAddLocalMember({
      id: uid('user'),
      displayName: trimmed,
      initials: getInitials(trimmed),
      tokenColor: newColor,
      role: 'member',
    });
    setNewName('');
    setNewColor(TOKEN_PALETTE[(snapshot.members.length + 1) % TOKEN_PALETTE.length].hex);
  };

  const handleFileImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseSnapshotJson(text);
      onImportSnapshot(parsed);
      setImportMsg({
        type: 'ok',
        text: `Imported ${parsed.universities.length} universities and ${parsed.members.length} members!`,
      });
    } catch (err) {
      setImportMsg({
        type: 'err',
        text: (err as Error).message || 'Could not import JSON file.',
      });
    }
    e.target.value = '';
  };

  return (
    <div
      className="fixed inset-0 z-[1200] flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="slim-scroll max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-2xl border-2 border-stone-900 bg-[#fffdf7] p-6 shadow-[8px_8px_0_0_#1c1917]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-5 flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900">
              Members & Sync Settings
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Customize member names and token colors, export backups, or connect Supabase for multi-device sync.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-6">
          {/* Sync Status & Invite Share */}
          <section className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                {mode === 'supabase' ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-2.5 py-1 text-[11px] font-bold text-emerald-700">
                    <Cloud className="h-3.5 w-3.5" />
                    Supabase Live Sync Active
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-bold text-amber-800">
                    <Database className="h-3.5 w-3.5" />
                    Local Demo Mode (saved on this device)
                  </span>
                )}
              </div>
              {onSignOut && (
                <button
                  type="button"
                  onClick={onSignOut}
                  className="text-xs font-semibold text-slate-600 hover:text-rose-600"
                >
                  Sign out
                </button>
              )}
            </div>

            <div className="mt-3">
              <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                Circle Name
              </label>
              <input
                type="text"
                value={circle.name}
                onChange={(e) => onUpdateCircleName(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-900 focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div className="mt-3 rounded-xl border border-slate-200 bg-white p-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                    <Share2 className="h-3.5 w-3.5 text-blue-600" />
                    Multi-Device Access
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-500">
                    {mode === 'supabase'
                      ? 'Send this link so User B can open this exact workspace on another device.'
                      : 'In Local Mode, data stays on this device. Connect Supabase + deploy online for live multi-device sync.'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleCopyInvite}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  {copiedInvite ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedInvite ? 'Copied!' : mode === 'supabase' ? 'Copy Link' : 'Copy Code'}
                </button>
              </div>
              <div className="font-mono-code mt-2 truncate rounded-lg bg-slate-50 px-2.5 py-1.5 text-[11px] text-slate-600">
                {mode === 'supabase' ? inviteUrl : `Invite code: ${circle.inviteCode}`}
              </div>
            </div>
          </section>

          {/* Members & Token Colors */}
          <section>
            <h3 className="mb-2.5 flex items-center gap-1.5 text-xs font-bold tracking-wide text-slate-800 uppercase">
              <Users className="h-3.5 w-3.5 text-blue-600" />
              Members & Map Token Colors ({snapshot.members.length})
            </h3>

            <div className="space-y-2.5">
              {snapshot.members.map((m) => {
                const canEdit = mode === 'local' || m.id === activeUserId;
                return (
                  <div
                    key={m.id}
                    className="flex flex-col gap-2 rounded-2xl border border-slate-200 bg-white p-3 sm:flex-row sm:items-center"
                  >
                    <div className="flex flex-1 items-center gap-2.5">
                      <span
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white shadow-sm ring-2 ring-white"
                        style={{ backgroundColor: m.tokenColor }}
                      >
                        {m.initials}
                      </span>
                      <input
                        type="text"
                        value={m.displayName}
                        disabled={!canEdit}
                        onChange={(e) =>
                          onUpdateMember(m.id, {
                            displayName: e.target.value,
                            initials: getInitials(e.target.value),
                          })
                        }
                        className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-800 disabled:bg-slate-50 disabled:text-slate-500"
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-1">
                      <Palette className="mr-1 h-3.5 w-3.5 text-slate-400" />
                      {TOKEN_PALETTE.map((swatch) => (
                        <button
                          key={swatch.hex}
                          type="button"
                          disabled={!canEdit}
                          title={swatch.name}
                          onClick={() => onUpdateMember(m.id, { tokenColor: swatch.hex })}
                          className={`h-5 w-5 rounded-full transition ${
                            m.tokenColor === swatch.hex
                              ? 'scale-110 ring-2 ring-slate-900 ring-offset-1'
                              : 'opacity-75 hover:opacity-100'
                          } disabled:cursor-not-allowed`}
                          style={{ backgroundColor: swatch.hex }}
                        />
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>

            {mode === 'local' && (
              <div className="mt-3 flex flex-wrap items-center gap-2 rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-3">
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Add another user (e.g. User C)..."
                  className="min-w-[180px] flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-blue-500 focus:outline-none"
                />
                <div className="flex items-center gap-1">
                  {TOKEN_PALETTE.slice(0, 6).map((s) => (
                    <button
                      key={s.hex}
                      type="button"
                      onClick={() => setNewColor(s.hex)}
                      className={`h-5 w-5 rounded-full ${
                        newColor === s.hex ? 'ring-2 ring-slate-900 ring-offset-1' : 'opacity-75'
                      }`}
                      style={{ backgroundColor: s.hex }}
                    />
                  ))}
                </div>
                <button
                  type="button"
                  onClick={handleAddMember}
                  className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Member
                </button>
              </div>
            )}
          </section>

          {/* Backup / Offline Share JSON */}
          <section className="rounded-2xl border border-slate-200 p-4">
            <h3 className="text-xs font-bold tracking-wide text-slate-800 uppercase">
              Backup & Transfer (JSON)
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Export or import your university records as a JSON file to back up or move them between devices.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => exportSnapshotJson(snapshot)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
              >
                <Download className="h-3.5 w-3.5" /> Export JSON
              </button>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
              >
                <Upload className="h-3.5 w-3.5" /> Import JSON
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="application/json"
                onChange={handleFileImport}
                className="hidden"
              />
            </div>
            {importMsg && (
              <p
                className={`mt-2 text-xs font-medium ${
                  importMsg.type === 'ok' ? 'text-emerald-600' : 'text-rose-600'
                }`}
              >
                {importMsg.text}
              </p>
            )}
          </section>

          {/* Supabase Setup Instructions when in Local Mode */}
          {mode === 'local' && (
            <section className="rounded-2xl border border-blue-200 bg-blue-50/50 p-4">
              <h3 className="text-xs font-bold tracking-wide text-blue-900 uppercase">
                Enable Real-Time Sync with Supabase (2+ Users)
              </h3>
              <ol className="mt-2 list-decimal space-y-1 pl-4 text-xs text-blue-950/80">
                <li>Create a free project at supabase.com and run <code className="font-mono-code rounded bg-white px-1">supabase/migrations/0001_initial_schema.sql</code> in the SQL Editor.</li>
                <li>Copy <code className="font-mono-code rounded bg-white px-1">.env.example</code> to <code className="font-mono-code rounded bg-white px-1">.env.local</code> and paste <code className="font-mono-code rounded bg-white px-1">VITE_SUPABASE_URL</code> and <code className="font-mono-code rounded bg-white px-1">VITE_SUPABASE_ANON_KEY</code>.</li>
                <li>Deploy to Vercel/Netlify (free) and send User B the workspace link so both devices sync live.</li>
              </ol>
            </section>
          )}

          {/* Reset / Clear Sample Data */}
          {mode === 'local' && (
            <section className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={onResetSampleData}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Restore Sample Pins
              </button>
              <button
                type="button"
                onClick={onClearAllData}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
              >
                <Trash2 className="h-3.5 w-3.5" /> Clear All Universities
              </button>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
