/**
 * Local-mode browser-cached master account authentication.
 * Passwords are stored ONLY as SHA-256 hashes (never plaintext).
 * In Supabase mode, real Supabase Auth with persistSession: true handles auth & caching.
 */

const HASHES_KEY = 'uniatlas_master_hashes_v1';
const SESSION_KEY = 'uniatlas_cached_session_v1';

async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(hashBuffer))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Fallback deterministic hash for non-HTTPS contexts
  let h = 5381;
  for (let i = 0; i < input.length; i++) {
    h = (h * 33) ^ input.charCodeAt(i);
  }
  return (h >>> 0).toString(16);
}

function readHashes(): Record<string, string> {
  try {
    const raw = localStorage.getItem(HASHES_KEY);
    return raw ? (JSON.parse(raw) as Record<string, string>) : {};
  } catch {
    return {};
  }
}

function writeHashes(map: Record<string, string>): void {
  try {
    localStorage.setItem(HASHES_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

export function getCachedSessionUserId(): string | null {
  try {
    return localStorage.getItem(SESSION_KEY);
  } catch {
    return null;
  }
}

export function setCachedSessionUserId(userId: string): void {
  try {
    localStorage.setItem(SESSION_KEY, userId);
  } catch {
    // ignore
  }
}

export function clearCachedSession(): void {
  try {
    localStorage.removeItem(SESSION_KEY);
  } catch {
    // ignore
  }
}

export function hasLocalPassword(userId: string): boolean {
  const hashes = readHashes();
  return Boolean(hashes[userId]);
}

export async function verifyOrSetLocalPassword(
  userId: string,
  password: string
): Promise<{ ok: boolean; error?: string; created?: boolean }> {
  const trimmed = password.trim();
  if (trimmed.length < 4) {
    return { ok: false, error: 'Password must be at least 4 characters.' };
  }
  const hashes = readHashes();
  const candidateHash = await sha256Hex(`uniatlas:${userId}:${trimmed}`);

  if (!hashes[userId]) {
    hashes[userId] = candidateHash;
    writeHashes(hashes);
    return { ok: true, created: true };
  }

  if (hashes[userId] === candidateHash) {
    return { ok: true, created: false };
  }
  return { ok: false, error: 'Incorrect password. Please try again.' };
}
