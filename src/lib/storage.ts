import type {
  AppStateSnapshot,
  ChatMessage,
  CircleInfo,
  Member,
  University,
  UniversityEntry,
} from '../types';
import {
  QUICK_ACCESS_CIRCLE_ID,
  QUICK_ACCESS_USER_A_ID,
  QUICK_ACCESS_USER_B_ID,
} from './constants';
import { createSampleSnapshot } from './sampleData';
import { supabase } from './supabase';

const STORAGE_KEY = 'uniatlas_state_v1';
const ACTIVE_USER_KEY = 'uniatlas_active_user_v1';

export function loadLocalState(): AppStateSnapshot {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const sample = createSampleSnapshot();
      saveLocalState(sample);
      return sample;
    }
    const parsed = JSON.parse(raw) as AppStateSnapshot;
    if (!parsed || !Array.isArray(parsed.members) || !Array.isArray(parsed.universities)) {
      throw new Error('Invalid local state');
    }
    // Migrate legacy "(You)" / "(Friend)" and old user-a/user-b IDs cleanly
    const mapUserId = (id: string) =>
      id === 'user-a'
        ? QUICK_ACCESS_USER_A_ID
        : id === 'user-b'
          ? QUICK_ACCESS_USER_B_ID
          : id;

    const cleanedMembers = parsed.members.map((m) => {
      const nextId = mapUserId(m.id);
      const stripped = m.displayName.replace(/\s*\((You|Friend)\)\s*$/i, '').trim() || m.displayName;
      if (nextId === QUICK_ACCESS_USER_A_ID && /^user\s*a$/i.test(stripped)) {
        return { ...m, id: nextId, displayName: 'Yuvraj', initials: 'Y' };
      }
      if (nextId === QUICK_ACCESS_USER_B_ID && /^user\s*b$/i.test(stripped)) {
        return { ...m, id: nextId, displayName: 'Hunny', initials: 'H' };
      }
      return { ...m, id: nextId, displayName: stripped };
    });

    const cleanedEntries = (parsed.entries ?? []).map((e) => ({
      ...e,
      userId: mapUserId(e.userId),
    }));

    const cleanedUniversities = parsed.universities.map((u) => ({
      ...u,
      createdBy: mapUserId(u.createdBy),
    }));

    const cleanedMessages = Array.isArray(parsed.messages)
      ? parsed.messages.map((msg) => ({ ...msg, userId: mapUserId(msg.userId) }))
      : [];

    const rawRead = parsed.chatLastRead ?? {};
    const cleanedRead: Record<string, string> = {};
    for (const [k, v] of Object.entries(rawRead)) {
      cleanedRead[mapUserId(k)] = v;
    }

    return {
      ...parsed,
      circle:
        parsed.circle.id === 'local-circle-1'
          ? { ...parsed.circle, id: QUICK_ACCESS_CIRCLE_ID }
          : parsed.circle,
      members: cleanedMembers,
      universities: cleanedUniversities,
      entries: cleanedEntries,
      messages: cleanedMessages,
      chatLastRead: cleanedRead,
    };
  } catch {
    const sample = createSampleSnapshot();
    saveLocalState(sample);
    return sample;
  }
}

export function saveLocalState(state: AppStateSnapshot): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    console.warn('Could not persist UniAtlas state locally:', err);
  }
}

export function loadActiveUserId(fallback: string): string {
  try {
    return localStorage.getItem(ACTIVE_USER_KEY) || fallback;
  } catch {
    return fallback;
  }
}

export function saveActiveUserId(userId: string): void {
  try {
    localStorage.setItem(ACTIVE_USER_KEY, userId);
  } catch {
    // ignore
  }
}

export function exportSnapshotJson(state: AppStateSnapshot): void {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `uniatlas-${state.circle.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${new Date()
    .toISOString()
    .slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export function parseSnapshotJson(text: string): AppStateSnapshot {
  const parsed = JSON.parse(text) as Partial<AppStateSnapshot>;
  if (
    !parsed ||
    !parsed.circle ||
    !Array.isArray(parsed.members) ||
    !Array.isArray(parsed.universities) ||
    !Array.isArray(parsed.entries)
  ) {
    throw new Error('That file is not a valid UniAtlas JSON export.');
  }
  return {
    version: parsed.version ?? 1,
    circle: parsed.circle,
    members: parsed.members,
    universities: parsed.universities,
    entries: parsed.entries,
    isSampleData: false,
  };
}

// =====================================================================
// Supabase Cloud Sync helpers (activated when VITE_SUPABASE_* env vars exist)
// =====================================================================

interface DbCircle {
  id: string;
  name: string;
  invite_code: string;
}

interface DbMember {
  user_id: string;
  display_name: string;
  email: string | null;
  initials: string;
  token_color: string;
  role: 'owner' | 'member';
}

interface DbUniversity {
  id: string;
  name: string;
  city: string;
  country: string;
  address: string;
  latitude: number;
  longitude: number;
  place_key: string;
  created_by: string | null;
  created_at: string;
}

interface DbEntry {
  id: string;
  university_id: string;
  user_id: string;
  status: UniversityEntry['status'];
  courses: UniversityEntry['courses'];
  requirements: UniversityEntry['requirements'];
  funding: UniversityEntry['funding'];
  extra_notes: string;
  pasted_blocks?: UniversityEntry['pastedBlocks'];
  created_at: string;
  updated_at: string;
}

export function mapDbMember(row: DbMember): Member {
  return {
    id: row.user_id,
    displayName: row.display_name,
    email: row.email ?? undefined,
    initials: row.initials,
    tokenColor: row.token_color,
    role: row.role,
  };
}

export function mapDbUniversity(row: DbUniversity): University {
  return {
    id: row.id,
    name: row.name,
    city: row.city,
    country: row.country,
    address: row.address,
    latitude: row.latitude,
    longitude: row.longitude,
    placeKey: row.place_key,
    createdBy: row.created_by ?? '',
    createdAt: row.created_at,
  };
}

export function mapDbEntry(row: DbEntry): UniversityEntry {
  return {
    id: row.id,
    universityId: row.university_id,
    userId: row.user_id,
    status: row.status,
    courses: Array.isArray(row.courses) ? row.courses : [],
    requirements: row.requirements ?? {
      gpa: '',
      greGmat: '',
      englishTest: '',
      lors: '',
      sopNotes: '',
      otherRequirements: '',
    },
    funding: row.funding ?? {
      currency: 'USD',
      tuitionEstimate: '',
      livingCostEstimate: '',
      scholarships: '',
      fundingNotes: '',
    },
    extraNotes: row.extra_notes ?? '',
    pastedBlocks: Array.isArray(row.pasted_blocks) ? row.pasted_blocks : [],
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function fetchUserCircles(): Promise<CircleInfo[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('circles')
    .select('id, name, invite_code')
    .order('created_at', { ascending: true });
  if (error) throw error;
  return (data as DbCircle[]).map((c) => ({
    id: c.id,
    name: c.name,
    inviteCode: c.invite_code,
  }));
}

interface DbMessage {
  id: string;
  user_id: string;
  body: string;
  created_at: string;
}

export function mapDbMessage(row: DbMessage): ChatMessage {
  return {
    id: row.id,
    userId: row.user_id,
    text: row.body,
    createdAt: row.created_at,
  };
}

const CHAT_READ_KEY = 'uniatlas_chat_last_read_v1';

export function loadChatLastRead(): Record<string, string> {
  try {
    const raw = localStorage.getItem(CHAT_READ_KEY);
    return raw ? (JSON.parse(raw) as Record<string, string>) : {};
  } catch {
    return {};
  }
}

export function saveChatLastRead(map: Record<string, string>): void {
  try {
    localStorage.setItem(CHAT_READ_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

export async function fetchCircleSnapshot(circle: CircleInfo): Promise<AppStateSnapshot> {
  if (!supabase) throw new Error('Supabase not configured');
  const [membersRes, unisRes, entriesRes, msgsRes] = await Promise.all([
    supabase
      .from('circle_members')
      .select('user_id, display_name, email, initials, token_color, role')
      .eq('circle_id', circle.id)
      .order('joined_at', { ascending: true }),
    supabase
      .from('universities')
      .select('id, name, city, country, address, latitude, longitude, place_key, created_by, created_at')
      .eq('circle_id', circle.id)
      .order('created_at', { ascending: false }),
    supabase
      .from('university_entries')
      .select('id, university_id, user_id, status, courses, requirements, funding, extra_notes, pasted_blocks, created_at, updated_at')
      .eq('circle_id', circle.id),
    supabase
      .from('circle_messages')
      .select('id, user_id, body, created_at')
      .eq('circle_id', circle.id)
      .order('created_at', { ascending: true }),
  ]);

  if (membersRes.error) throw membersRes.error;
  if (unisRes.error) throw unisRes.error;
  if (entriesRes.error) throw entriesRes.error;

  return {
    version: 1,
    circle,
    members: (membersRes.data as DbMember[]).map(mapDbMember),
    universities: (unisRes.data as DbUniversity[]).map(mapDbUniversity),
    entries: (entriesRes.data as DbEntry[]).map(mapDbEntry),
    messages: msgsRes.error ? [] : (msgsRes.data as DbMessage[]).map(mapDbMessage),
    chatLastRead: loadChatLastRead(),
    isSampleData: false,
  };
}
