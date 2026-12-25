import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Cloud,
  Database,
  LogOut,
  Map as MapIcon,
  MapPin,
  Search,
  Settings2,
  SlidersHorizontal,
  Table2,
  X,
} from 'lucide-react';
import type { Session } from '@supabase/supabase-js';
import type {
  AppStateSnapshot,
  ChatMessage,
  CircleInfo,
  CourseItem,
  EntryStatus,
  GeocodeResult,
  Member,
  University,
  UniversityEntry,
} from './types';
import {
  QUICK_ACCESS_CIRCLE_ID,
  QUICK_ACCESS_ENABLED,
  QUICK_ACCESS_USER_A_ID,
  QUICK_ACCESS_USER_B_ID,
  STATUS_META,
} from './lib/constants';
import { createSampleSnapshot } from './lib/sampleData';
import {
  clearCachedSession,
  getCachedSessionUserId,
  setCachedSessionUserId,
} from './lib/masterAuth';
import {
  fetchCircleSnapshot,
  fetchUserCircles,
  loadLocalState,
  mapDbEntry,
  mapDbMember,
  mapDbMessage,
  mapDbUniversity,
  saveChatLastRead,
  saveLocalState,
} from './lib/storage';
import { isSupabaseConfigured, supabase } from './lib/supabase';
import { emptyEntry, uid } from './lib/utils';
import { WorldMap } from './components/WorldMap';
import { GeocodingSearch } from './components/GeocodingSearch';
import { UniversityDrawer } from './components/UniversityDrawer';
import { CompareTable } from './components/CompareTable';
import { SettingsModal } from './components/SettingsModal';
import { ChatWidget } from './components/ChatWidget';
import { QuickAccessGate } from './components/QuickAccessGate';
import { CircleOnboarding } from './components/SupabaseAuthGate';

// 'both' shows all members together; any member.id shows strictly that user's world markings
type WorldView = 'both' | string;

export default function App() {
  const mode: 'local' | 'supabase' = isSupabaseConfigured && supabase ? 'supabase' : 'local';

  // ---------------- Supabase Auth State ----------------
  const [session, setSession] = useState<Session | null>(null);
  const [authChecked, setAuthChecked] = useState(mode === 'local');
  const [activeCircle, setActiveCircle] = useState<CircleInfo | null>(null);
  const [circleLoading, setCircleLoading] = useState(mode === 'supabase');

  // ---------------- Core App State ----------------
  const [snapshot, setSnapshot] = useState<AppStateSnapshot>(() =>
    mode === 'local'
      ? loadLocalState()
      : {
          version: 1,
          circle: { id: '', name: 'Loading...', inviteCode: '' },
          members: [],
          universities: [],
          entries: [],
        }
  );
  const [quickUserId, setQuickUserId] = useState<string>(() => {
    if (!QUICK_ACCESS_ENABLED) return '';
    const cached = getCachedSessionUserId();
    if (cached === 'user-a') return QUICK_ACCESS_USER_A_ID;
    if (cached === 'user-b') return QUICK_ACCESS_USER_B_ID;
    if (cached === QUICK_ACCESS_USER_A_ID || cached === QUICK_ACCESS_USER_B_ID) return cached;
    return '';
  });

  const [activeUserId, setActiveUserId] = useState<string>(() => {
    if (QUICK_ACCESS_ENABLED) {
      const cached = getCachedSessionUserId();
      if (cached === 'user-a') return QUICK_ACCESS_USER_A_ID;
      if (cached === 'user-b') return QUICK_ACCESS_USER_B_ID;
      if (cached === QUICK_ACCESS_USER_A_ID || cached === QUICK_ACCESS_USER_B_ID) return cached;
    }
    if (mode === 'local') {
      const local = loadLocalState();
      const cached = getCachedSessionUserId();
      if (cached && local.members.some((m) => m.id === cached)) return cached;
      return '';
    }
    return '';
  });
  const [localAuthenticated, setLocalAuthenticated] = useState<boolean>(() => {
    if (mode !== 'local') return false;
    const cached = getCachedSessionUserId();
    if (cached === 'user-a' || cached === 'user-b') return true;
    const local = loadLocalState();
    return Boolean(cached && local.members.some((m) => m.id === cached));
  });

  // ---------------- UI State ----------------
  const [viewMode, setViewMode] = useState<'map' | 'table'>('map');
  // Default the Map View to the logged-in user himself (never "Both / All")
  const [worldView, setWorldView] = useState<WorldView>(() => {
    const cached = getCachedSessionUserId();
    if (cached === 'user-a') return QUICK_ACCESS_USER_A_ID;
    if (cached === 'user-b') return QUICK_ACCESS_USER_B_ID;
    return cached || 'both';
  });
  const [showSunShadow, setShowSunShadow] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [selectedUniId, setSelectedUniId] = useState<string | null>(null);
  const [drawerInitialUser, setDrawerInitialUser] = useState<string | null>(null);
  const [previewPlace, setPreviewPlace] = useState<GeocodeResult | null>(null);
  const [fitSignal, setFitSignal] = useState(0);

  // Subtle filters
  const [statusFilter, setStatusFilter] = useState<EntryStatus | 'all'>('all');
  const [countryFilter, setCountryFilter] = useState<string>('all');
  const [listSearch, setListSearch] = useState('');

  // Subtle cloud sync feedback (Supabase mode)
  const [syncNotice, setSyncNotice] = useState<{ kind: 'saving' | 'saved' | 'error'; text: string } | null>(null);
  const noticeTimerRef = useRef<number | null>(null);

  const reportSync = useCallback((kind: 'saving' | 'saved' | 'error', text: string) => {
    setSyncNotice({ kind, text });
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    if (kind !== 'saving') {
      noticeTimerRef.current = window.setTimeout(
        () => setSyncNotice(null),
        kind === 'error' ? 6000 : 2000
      );
    }
  }, []);

  // Debounce timer for Supabase entry updates
  const saveTimersRef = useRef<Map<string, number>>(new Map());

  const initialInviteCode = useMemo(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('invite') ?? '';
  }, []);

  // Persist local mode changes immediately
  useEffect(() => {
    if (mode === 'local') {
      saveLocalState(snapshot);
    }
  }, [mode, snapshot]);

  // Keep worldView valid once members are loaded (fall back to active user if valid)
  useEffect(() => {
    if (snapshot.members.length === 0) return;
    if (worldView !== 'both' && !snapshot.members.some((m) => m.id === worldView)) {
      if (activeUserId && snapshot.members.some((m) => m.id === activeUserId)) {
        setWorldView(activeUserId);
      } else {
        setWorldView(snapshot.members[0].id);
      }
    }
  }, [snapshot.members, worldView, activeUserId]);

  // ---------------- Supabase Bootstrap & Realtime ----------------
  const loadQuickSupabaseWorkspace = useCallback(
    async (chosenUserId: string) => {
      if (!supabase) return;
      setCircleLoading(true);
      try {
        const quickCircle: CircleInfo = {
          id: QUICK_ACCESS_CIRCLE_ID,
          name: 'Higher Studies Hub',
          inviteCode: 'ATLAS-YH',
        };
        const snap = await fetchCircleSnapshot(quickCircle);
        setActiveCircle(quickCircle);
        setSnapshot(snap);
        setActiveUserId(chosenUserId);
        setWorldView(chosenUserId);
      } catch (err) {
        console.error('Quick-access Supabase load error:', err);
        reportSync('error', 'Run 0004_quick_access_toggle.sql in Supabase SQL Editor.');
      } finally {
        setCircleLoading(false);
      }
    },
    [reportSync]
  );

  const loadSupabaseData = useCallback(async (userId: string) => {
    if (!supabase) return;
    setCircleLoading(true);
    try {
      const circles = await fetchUserCircles();
      if (circles.length === 0) {
        setActiveCircle(null);
      } else {
        const chosen = circles[0];
        setActiveCircle(chosen);
        const snap = await fetchCircleSnapshot(chosen);
        setSnapshot(snap);
        setActiveUserId(userId);
        setWorldView(userId);
      }
    } catch (err) {
      console.error('Supabase bootstrap error:', err);
    } finally {
      setCircleLoading(false);
    }
  }, []);

  useEffect(() => {
    if (mode !== 'supabase' || !supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setAuthChecked(true);
      if (data.session?.user) {
        loadSupabaseData(data.session.user.id);
      } else if (QUICK_ACCESS_ENABLED && quickUserId) {
        loadQuickSupabaseWorkspace(quickUserId);
      } else {
        setCircleLoading(false);
      }
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      if (nextSession?.user) {
        loadSupabaseData(nextSession.user.id);
      } else if (!quickUserId) {
        setActiveCircle(null);
      }
    });
    return () => sub.subscription.unsubscribe();
  }, [mode, loadSupabaseData, loadQuickSupabaseWorkspace, quickUserId]);

  // Realtime subscriptions for live multi-device updates
  useEffect(() => {
    if (mode !== 'supabase' || !supabase || !activeCircle) return;
    const channel = supabase
      .channel(`circle-${activeCircle.id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'circle_members', filter: `circle_id=eq.${activeCircle.id}` },
        (payload) => {
          setSnapshot((prev) => {
            if (payload.eventType === 'DELETE') {
              return {
                ...prev,
                members: prev.members.filter((m) => m.id !== (payload.old as { user_id: string }).user_id),
              };
            }
            const next = mapDbMember(payload.new as never);
            const exists = prev.members.some((m) => m.id === next.id);
            return {
              ...prev,
              members: exists
                ? prev.members.map((m) => (m.id === next.id ? next : m))
                : [...prev.members, next],
            };
          });
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'universities', filter: `circle_id=eq.${activeCircle.id}` },
        (payload) => {
          setSnapshot((prev) => {
            if (payload.eventType === 'DELETE') {
              const delId = (payload.old as { id: string }).id;
              return {
                ...prev,
                universities: prev.universities.filter((u) => u.id !== delId),
                entries: prev.entries.filter((e) => e.universityId !== delId),
              };
            }
            const next = mapDbUniversity(payload.new as never);
            const exists = prev.universities.some((u) => u.id === next.id);
            return {
              ...prev,
              universities: exists
                ? prev.universities.map((u) => (u.id === next.id ? next : u))
                : [next, ...prev.universities],
            };
          });
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'university_entries', filter: `circle_id=eq.${activeCircle.id}` },
        (payload) => {
          setSnapshot((prev) => {
            if (payload.eventType === 'DELETE') {
              const delId = (payload.old as { id: string }).id;
              return { ...prev, entries: prev.entries.filter((e) => e.id !== delId) };
            }
            const next = mapDbEntry(payload.new as never);
            const exists = prev.entries.some((e) => e.id === next.id);
            return {
              ...prev,
              entries: exists
                ? prev.entries.map((e) => (e.id === next.id ? next : e))
                : [...prev.entries, next],
            };
          });
        }
      )
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'circle_messages', filter: `circle_id=eq.${activeCircle.id}` },
        (payload) => {
          const next = mapDbMessage(payload.new as never);
          setSnapshot((prev) => {
            const list = prev.messages ?? [];
            if (list.some((m) => m.id === next.id)) return prev;
            return { ...prev, messages: [...list, next] };
          });
        }
      )
      .subscribe();

    return () => {
      supabase?.removeChannel(channel);
    };
  }, [mode, activeCircle]);

  // ---------------- Derived Data & Strict World View Filtering ----------------
  const memberMap = useMemo(
    () => new Map(snapshot.members.map((m) => [m.id, m])),
    [snapshot.members]
  );

  // Entries visible in the active world section (User A only / User B only / Both)
  const worldEntries = useMemo(() => {
    if (worldView === 'both') return snapshot.entries;
    return snapshot.entries.filter((e) => e.userId === worldView);
  }, [snapshot.entries, worldView]);

  const visibleMembers = useMemo(() => {
    if (worldView === 'both') return snapshot.members;
    return snapshot.members.filter((m) => m.id === worldView);
  }, [snapshot.members, worldView]);

  const visibleEntriesByUni = useMemo(() => {
    const map = new Map<string, UniversityEntry[]>();
    for (const e of worldEntries) {
      const list = map.get(e.universityId) ?? [];
      list.push(e);
      map.set(e.universityId, list);
    }
    return map;
  }, [worldEntries]);

  const allEntriesByUni = useMemo(() => {
    const map = new Map<string, UniversityEntry[]>();
    for (const e of snapshot.entries) {
      const list = map.get(e.universityId) ?? [];
      list.push(e);
      map.set(e.universityId, list);
    }
    return map;
  }, [snapshot.entries]);

  const countries = useMemo(() => {
    const set = new Set<string>();
    snapshot.universities.forEach((u) => {
      if ((visibleEntriesByUni.get(u.id) ?? []).length > 0 && u.country) {
        set.add(u.country);
      }
    });
    return Array.from(set).sort();
  }, [snapshot.universities, visibleEntriesByUni]);

  const filteredUniversities = useMemo(() => {
    const q = listSearch.trim().toLowerCase();
    return snapshot.universities.filter((uni) => {
      const uniEntries = visibleEntriesByUni.get(uni.id) ?? [];
      if (uniEntries.length === 0) return false;

      if (countryFilter !== 'all' && uni.country !== countryFilter) return false;

      if (statusFilter !== 'all') {
        if (!uniEntries.some((e) => e.status === statusFilter)) return false;
      }

      if (q) {
        const hay = [
          uni.name,
          uni.city,
          uni.country,
          ...uniEntries.flatMap((e) => [
            e.extraNotes,
            e.funding.scholarships,
            e.requirements.greGmat,
            e.requirements.englishTest,
            ...(e.pastedBlocks ?? []).map((b) => `${b.title} ${b.content}`),
            ...e.courses.map((c) => `${c.name} ${c.degree} ${c.notes}`),
          ]),
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }

      return true;
    });
  }, [snapshot.universities, visibleEntriesByUni, countryFilter, statusFilter, listSearch]);

  const filteredEntriesForTable = useMemo(() => {
    const uniIds = new Set(filteredUniversities.map((u) => u.id));
    return worldEntries.filter((e) => {
      if (!uniIds.has(e.universityId)) return false;
      if (statusFilter !== 'all' && e.status !== statusFilter) return false;
      return true;
    });
  }, [filteredUniversities, worldEntries, statusFilter]);

  const activeFilterCount = (statusFilter !== 'all' ? 1 : 0) + (countryFilter !== 'all' ? 1 : 0);

  // ---------------- CRUD Actions ----------------
  const persistEntryRemote = useCallback(
    (entry: UniversityEntry) => {
      if (mode !== 'supabase' || !supabase || !activeCircle) return;
      const existingTimer = saveTimersRef.current.get(entry.id);
      if (existingTimer) window.clearTimeout(existingTimer);
      reportSync('saving', 'Saving...');
      const timer = window.setTimeout(async () => {
        const { error } = await supabase!.from('university_entries').upsert(
          {
            id: entry.id,
            circle_id: activeCircle.id,
            university_id: entry.universityId,
            user_id: entry.userId,
            status: entry.status,
            courses: entry.courses,
            requirements: entry.requirements,
            funding: entry.funding,
            extra_notes: entry.extraNotes,
            pasted_blocks: entry.pastedBlocks ?? [],
          },
          { onConflict: 'university_id,user_id' }
        );
        if (error) {
          console.error('Supabase entry save failed:', error);
          reportSync('error', `Save failed: ${error.message}`);
        } else {
          reportSync('saved', 'Saved to Supabase');
        }
      }, 450);
      saveTimersRef.current.set(entry.id, timer);
    },
    [mode, activeCircle, reportSync]
  );

  const handleSaveEntry = useCallback(
    (updated: UniversityEntry) => {
      setSnapshot((prev) => ({
        ...prev,
        entries: prev.entries.map((e) => (e.id === updated.id ? updated : e)),
      }));
      persistEntryRemote(updated);
    },
    [persistEntryRemote]
  );

  const handleJoinUniversity = useCallback(
    async (universityId: string) => {
      const exists = snapshot.entries.find(
        (e) => e.universityId === universityId && e.userId === activeUserId
      );
      if (exists) {
        setDrawerInitialUser(activeUserId);
        return;
      }
      const created = emptyEntry(universityId, activeUserId);
      setSnapshot((prev) => ({
        ...prev,
        entries: [...prev.entries, created],
      }));
      setDrawerInitialUser(activeUserId);

      if (mode === 'supabase' && supabase && activeCircle) {
        reportSync('saving', 'Saving...');
        const { error } = await supabase.from('university_entries').insert({
          id: created.id,
          circle_id: activeCircle.id,
          university_id: created.universityId,
          user_id: created.userId,
          status: created.status,
          courses: created.courses,
          requirements: created.requirements,
          funding: created.funding,
          extra_notes: created.extraNotes,
          pasted_blocks: created.pastedBlocks ?? [],
        });
        if (error) {
          console.error('Supabase join university failed:', error);
          reportSync('error', `Could not save: ${error.message}`);
        } else {
          reportSync('saved', 'Saved to Supabase');
        }
      }
    },
    [snapshot.entries, activeUserId, mode, activeCircle, reportSync]
  );

  const handleSelectGeocodeResult = useCallback(
    async (result: GeocodeResult, matchedUniversity?: University) => {
      if (worldView !== 'both' && worldView !== activeUserId) {
        setWorldView(activeUserId);
      }

      if (matchedUniversity) {
        setSelectedUniId(matchedUniversity.id);
        setViewMode('map');
        const alreadyMine = snapshot.entries.some(
          (e) => e.universityId === matchedUniversity.id && e.userId === activeUserId
        );
        if (!alreadyMine) {
          await handleJoinUniversity(matchedUniversity.id);
        } else {
          setDrawerInitialUser(activeUserId);
        }
        return;
      }

      const now = new Date().toISOString();
      const newUni: University = {
        id: uid(),
        name: result.name,
        city: result.city,
        country: result.country,
        address: result.address,
        latitude: result.latitude,
        longitude: result.longitude,
        placeKey: result.placeKey,
        createdBy: activeUserId,
        createdAt: now,
      };
      const newEntry = emptyEntry(newUni.id, activeUserId);

      setSnapshot((prev) => ({
        ...prev,
        isSampleData: false,
        universities: [newUni, ...prev.universities],
        entries: [...prev.entries, newEntry],
      }));
      setViewMode('map');
      setSelectedUniId(newUni.id);
      setDrawerInitialUser(activeUserId);

      if (mode === 'supabase' && supabase && activeCircle) {
        reportSync('saving', 'Pinning to Supabase...');
        const { error: uniErr } = await supabase.from('universities').insert({
          id: newUni.id,
          circle_id: activeCircle.id,
          name: newUni.name,
          city: newUni.city,
          country: newUni.country,
          address: newUni.address,
          latitude: newUni.latitude,
          longitude: newUni.longitude,
          place_key: newUni.placeKey,
          created_by: activeUserId,
        });
        if (uniErr) {
          console.error('Supabase university insert failed:', uniErr);
          reportSync('error', `Pin failed: ${uniErr.message}`);
          return;
        }
        const { error: entryErr } = await supabase.from('university_entries').insert({
          id: newEntry.id,
          circle_id: activeCircle.id,
          university_id: newEntry.universityId,
          user_id: newEntry.userId,
          status: newEntry.status,
          courses: newEntry.courses,
          requirements: newEntry.requirements,
          funding: newEntry.funding,
          extra_notes: newEntry.extraNotes,
          pasted_blocks: newEntry.pastedBlocks ?? [],
        });
        if (entryErr) {
          console.error('Supabase entry insert failed:', entryErr);
          reportSync('error', `Entry failed: ${entryErr.message}`);
        } else {
          reportSync('saved', 'Pinned & synced');
        }
      }
    },
    [snapshot.entries, activeUserId, worldView, handleJoinUniversity, mode, activeCircle, reportSync]
  );

  const handleDeleteEntry = useCallback(
    async (entryId: string) => {
      const target = snapshot.entries.find((e) => e.id === entryId);
      if (!target) return;
      const remainingForUni = snapshot.entries.filter(
        (e) => e.universityId === target.universityId && e.id !== entryId
      );

      setSnapshot((prev) => ({
        ...prev,
        entries: prev.entries.filter((e) => e.id !== entryId),
        universities:
          remainingForUni.length === 0
            ? prev.universities.filter((u) => u.id !== target.universityId)
            : prev.universities,
      }));

      if (remainingForUni.length === 0) {
        setSelectedUniId(null);
      }

      if (mode === 'supabase' && supabase) {
        reportSync('saving', 'Removing...');
        const { error: eErr } = await supabase.from('university_entries').delete().eq('id', entryId);
        if (eErr) {
          console.error('Supabase entry delete failed:', eErr);
          reportSync('error', `Delete failed: ${eErr.message}`);
          return;
        }
        if (remainingForUni.length === 0) {
          await supabase.from('universities').delete().eq('id', target.universityId);
        }
        reportSync('saved', 'Removed');
      }
    },
    [snapshot.entries, mode, reportSync]
  );

  const handleCopyCourseToMine = useCallback(
    async (universityId: string, course: CourseItem) => {
      const copied: CourseItem = { ...course, id: uid('course') };
      const existing = snapshot.entries.find(
        (e) => e.universityId === universityId && e.userId === activeUserId
      );
      if (existing) {
        const updated: UniversityEntry = {
          ...existing,
          courses: [...existing.courses.filter((c) => c.name.trim() !== ''), copied],
          updatedAt: new Date().toISOString(),
        };
        handleSaveEntry(updated);
      } else {
        const created: UniversityEntry = {
          ...emptyEntry(universityId, activeUserId),
          courses: [copied],
        };
        setSnapshot((prev) => ({
          ...prev,
          entries: [...prev.entries, created],
        }));
        persistEntryRemote(created);
      }
    },
    [snapshot.entries, activeUserId, handleSaveEntry, persistEntryRemote]
  );

  const handleUpdateCircleName = async (name: string) => {
    setSnapshot((prev) => ({ ...prev, circle: { ...prev.circle, name } }));
    if (mode === 'supabase' && supabase && activeCircle) {
      setActiveCircle({ ...activeCircle, name });
      const { error } = await supabase.from('circles').update({ name }).eq('id', activeCircle.id);
      if (error) reportSync('error', `Could not rename: ${error.message}`);
    }
  };

  const handleUpdateMember = async (
    memberId: string,
    patch: Partial<Pick<Member, 'displayName' | 'tokenColor' | 'initials'>>
  ) => {
    setSnapshot((prev) => ({
      ...prev,
      members: prev.members.map((m) => (m.id === memberId ? { ...m, ...patch } : m)),
    }));
    if (mode === 'supabase' && supabase && activeCircle && memberId === activeUserId) {
      const { error } = await supabase
        .from('circle_members')
        .update({
          ...(patch.displayName !== undefined && { display_name: patch.displayName }),
          ...(patch.tokenColor !== undefined && { token_color: patch.tokenColor }),
          ...(patch.initials !== undefined && { initials: patch.initials }),
        })
        .eq('circle_id', activeCircle.id)
        .eq('user_id', memberId);
      if (error) reportSync('error', `Profile save failed: ${error.message}`);
      else reportSync('saved', 'Profile saved');
    }
  };

  const handleAddLocalMember = (member: Member) => {
    setSnapshot((prev) => ({ ...prev, members: [...prev.members, member] }));
  };

  const handleClearAllData = () => {
    setSelectedUniId(null);
    setSnapshot((prev) => ({
      ...prev,
      isSampleData: false,
      universities: [],
      entries: [],
    }));
    setSettingsOpen(false);
  };

  const handleResetSampleData = () => {
    const sample = createSampleSnapshot();
    setSnapshot(sample);
    const nextUser = sample.members[0].id;
    setActiveUserId(nextUser);
    setWorldView(nextUser);
    setSelectedUniId(null);
    setSettingsOpen(false);
    setFitSignal((n) => n + 1);
  };

  // Switch active section view cleanly and clear drawer if selected pin isn't in that section
  const handleSelectWorldView = (nextView: WorldView) => {
    setWorldView(nextView);
    setCountryFilter('all');
    if (selectedUniId && nextView !== 'both') {
      const stillVisible = snapshot.entries.some(
        (e) => e.universityId === selectedUniId && e.userId === nextView
      );
      if (!stillVisible) {
        setSelectedUniId(null);
      } else {
        setDrawerInitialUser(nextView);
      }
    }
  };

  const handleSendMessage = useCallback(
    async (text: string) => {
      if (!activeUserId) return;
      const msg: ChatMessage = {
        id: uid(),
        userId: activeUserId,
        text,
        createdAt: new Date().toISOString(),
      };
      setSnapshot((prev) => {
        const nextRead = { ...(prev.chatLastRead ?? {}), [activeUserId]: msg.createdAt };
        saveChatLastRead(nextRead);
        return {
          ...prev,
          messages: [...(prev.messages ?? []), msg],
          chatLastRead: nextRead,
        };
      });
      if (mode === 'supabase' && supabase && activeCircle) {
        const { error } = await supabase.from('circle_messages').insert({
          id: msg.id,
          circle_id: activeCircle.id,
          user_id: activeUserId,
          body: msg.text,
          created_at: msg.createdAt,
        });
        if (error) {
          console.error('Supabase chat insert failed:', error);
          reportSync('error', `Message failed: ${error.message}`);
        }
      }
    },
    [activeUserId, mode, activeCircle, reportSync]
  );

  const handleMarkChatRead = useCallback(() => {
    if (!activeUserId) return;
    const now = new Date().toISOString();
    setSnapshot((prev) => {
      const nextRead = { ...(prev.chatLastRead ?? {}), [activeUserId]: now };
      saveChatLastRead(nextRead);
      return {
        ...prev,
        chatLastRead: nextRead,
      };
    });
  }, [activeUserId]);

  const handleSignOut = () => {
    setSelectedUniId(null);
    clearCachedSession();
    setQuickUserId('');
    setLocalAuthenticated(false);
    setActiveUserId('');
    if (mode === 'supabase' && supabase && session) {
      supabase.auth.signOut();
    } else if (mode === 'supabase') {
      setActiveCircle(null);
    }
  };

  const handlePickQuickUser = (member: Member) => {
    setCachedSessionUserId(member.id);
    setQuickUserId(member.id);
    setActiveUserId(member.id);
    setWorldView(member.id);
    setSelectedUniId(null);
    setCountryFilter('all');
    if (mode === 'local') {
      setLocalAuthenticated(true);
    } else if (mode === 'supabase') {
      loadQuickSupabaseWorkspace(member.id);
    }
  };

  // ---------------- Entry Gate: Passwordless for Yuvraj & Hunny, Email+Password for Others ----------------
  if (mode === 'local' && !localAuthenticated) {
    return (
      <QuickAccessGate
        supabaseConfigured={false}
        quickMembers={snapshot.members}
        onPickQuickUser={handlePickQuickUser}
        onEmailAuthenticated={() => {}}
      />
    );
  }

  if (mode === 'supabase') {
    if (!authChecked || circleLoading) {
      return (
        <div className="flex h-full w-full items-center justify-center bg-slate-50 text-sm text-slate-500">
          Connecting to Researcherz...
        </div>
      );
    }
    const hasQuickSession = QUICK_ACCESS_ENABLED && Boolean(quickUserId);
    if (!session && !hasQuickSession) {
      return (
        <QuickAccessGate
          supabaseConfigured={true}
          onPickQuickUser={handlePickQuickUser}
          onEmailAuthenticated={() => {}}
        />
      );
    }
    if (session && !activeCircle) {
      return (
        <CircleOnboarding
          userId={session.user.id}
          userEmail={session.user.email ?? ''}
          initialInviteCode={initialInviteCode}
          onReady={(circle) => {
            setActiveCircle(circle);
            loadSupabaseData(session.user.id);
          }}
        />
      );
    }
  }

  const activeMember = memberMap.get(activeUserId) ?? snapshot.members[0];
  const selectedUni = selectedUniId
    ? snapshot.universities.find((u) => u.id === selectedUniId) ?? null
    : null;
  // Drawer shows entries matching the active world view (so User A view stays strictly User A)
  const selectedUniEntries = selectedUni
    ? worldView === 'both'
      ? allEntriesByUni.get(selectedUni.id) ?? []
      : (allEntriesByUni.get(selectedUni.id) ?? []).filter((e) => e.userId === worldView)
    : [];

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-slate-50 text-slate-900">
      {/* ==================== TOP HEADER ==================== */}
      <header className="z-[1000] flex h-15 shrink-0 items-center justify-between gap-3 border-b-2 border-stone-900 bg-[#ebe1ca] px-4">
        {/* Clean wordmark with tiny festive Santa hat perched on 'z' */}
        <span className="font-display group relative shrink-0 cursor-default select-none pr-1 text-base font-extrabold tracking-tight text-stone-900">
          Researcher
          <span className="relative inline-block">
            z
            <svg
              aria-hidden="true"
              viewBox="0 0 18 14"
              className="santa-hat pointer-events-none absolute -top-[2.5px] -right-[5.5px] h-[12px] w-[15px]"
            >
              {/* Hat body */}
              <path
                d="M2.2 10.2 C3.4 4.2 8.2 1.6 13.8 4.4 C11.6 5.2 10.6 7.4 10.4 10.2 Z"
                fill="#dc2626"
                stroke="#1c1917"
                strokeWidth="0.7"
                strokeLinejoin="round"
              />
              {/* Soft white brim */}
              <rect
                x="1.2"
                y="9.4"
                width="10.4"
                height="2.7"
                rx="1.35"
                fill="#ffffff"
                stroke="#1c1917"
                strokeWidth="0.65"
              />
              {/* Tiny pom-pom */}
              <circle
                cx="14.5"
                cy="4.8"
                r="1.9"
                fill="#ffffff"
                stroke="#1c1917"
                strokeWidth="0.65"
              />
            </svg>
          </span>
        </span>

        {/* Autocomplete Geocoding Search Bar */}
        <div className="flex flex-1 justify-center px-1">
          <GeocodingSearch
            existingUniversities={snapshot.universities}
            entries={worldEntries}
            members={snapshot.members}
            activeUserId={activeUserId}
            onPreview={setPreviewPlace}
            onSelectResult={handleSelectGeocodeResult}
          />
        </div>

        {/* Right Controls: Map/Table, Compact Profile Picker, Settings */}
        <div className="flex shrink-0 items-center gap-2">
          <div className="flex items-center rounded-xl border-2 border-stone-900 bg-[#fffdf7] p-0.5 shadow-[2px_2px_0_0_#1c1917]">
            <button
              type="button"
              onClick={() => setViewMode('map')}
              className={`inline-flex h-7 w-7.5 items-center justify-center rounded-lg transition ${
                viewMode === 'map'
                  ? 'bg-stone-900 text-[#fffdf7]'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
              title="Map view"
              aria-label="Map view"
            >
              <MapIcon className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`inline-flex h-7 w-7.5 items-center justify-center rounded-lg transition ${
                viewMode === 'table'
                  ? 'bg-stone-900 text-[#fffdf7]'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
              title="Table view"
              aria-label="Table view"
            >
              <Table2 className="h-4 w-4" />
            </button>
          </div>

          {activeMember && (
            <div className="inline-flex h-8.5 items-center gap-1.5 rounded-xl border-2 border-stone-900 bg-[#fffdf7] px-2.5 text-xs font-bold text-stone-900 shadow-[2px_2px_0_0_#1c1917]">
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full border border-stone-900"
                style={{ backgroundColor: activeMember.tokenColor }}
              />
              <span className="hidden sm:inline">{activeMember.displayName}</span>
              <button
                type="button"
                onClick={handleSignOut}
                title="Sign out / switch account"
                className="ml-0.5 rounded-md p-0.5 text-stone-500 transition hover:bg-stone-200/70 hover:text-stone-900"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="inline-flex h-8.5 items-center gap-1.5 rounded-xl border-2 border-stone-900 bg-[#fffdf7] px-2.5 text-xs font-semibold text-stone-800 shadow-[2px_2px_0_0_#1c1917] transition hover:translate-x-[1px] hover:translate-y-[1px] hover:shadow-[1px_1px_0_0_#1c1917]"
            title="Members & Sync Settings"
          >
            {mode === 'supabase' ? (
              <Cloud className="h-3.5 w-3.5 text-emerald-600" />
            ) : (
              <Database className="h-3.5 w-3.5 text-amber-600" />
            )}
            <Settings2 className="h-3.5 w-3.5 text-slate-400" />
          </button>
        </div>
      </header>

      {/* ==================== MAIN BODY ==================== */}
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {/* Main Canvas (left/center — map icons & chat live cleanly on the left) */}
        <main className="isolate relative z-0 min-w-0 flex-1 overflow-hidden">
          {viewMode === 'map' ? (
            <WorldMap
              universities={filteredUniversities}
              entries={worldEntries}
              members={snapshot.members}
              visibleMembers={visibleMembers}
              selectedUniversityId={selectedUniId}
              previewPlace={previewPlace}
              showSunShadow={showSunShadow}
              onToggleSunShadow={() => setShowSunShadow((v) => !v)}
              onSelectUniversity={(id) => {
                setSelectedUniId(id);
                setDrawerInitialUser(worldView === 'both' ? null : worldView);
              }}
              onClearSelection={() => setSelectedUniId(null)}
              fitSignal={fitSignal}
            />
          ) : (
            <CompareTable
              universities={filteredUniversities}
              entries={filteredEntriesForTable}
              members={snapshot.members}
              onOpenUniversity={(uniId, userId) => {
                setSelectedUniId(uniId);
                setDrawerInitialUser(userId ?? null);
              }}
            />
          )}
        </main>

        {/* Sidebar Collapse Toggle (attached to left edge of the RIGHT panel) */}
        <button
          type="button"
          onClick={() => setSidebarOpen((v) => !v)}
          title={sidebarOpen ? 'Collapse panel' : 'Expand panel'}
          className="absolute top-3 z-[550] flex h-8 w-6 items-center justify-center rounded-l-lg border-2 border-r-0 border-stone-900 bg-[#ebe1ca] text-stone-800 shadow-[-2px_2px_0_0_#1c1917] transition-all duration-200 hover:bg-[#e2d5b7]"
          style={{ right: sidebarOpen ? '300px' : '0px' }}
        >
          {sidebarOpen ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
        </button>

        {/* Retro Parchment Right Panel */}
        <aside
          className={`z-[500] flex shrink-0 flex-col border-l-2 border-stone-900 bg-[#faf6eb] transition-all duration-200 ${
            sidebarOpen ? 'w-[300px] max-w-[82vw]' : 'w-0 overflow-hidden border-l-0'
          }`}
        >
          {/* 3-Section World View Switch: Yuvraj | Hunny | Both */}
          <div className="border-b-2 border-stone-900 bg-[#ebe1ca] p-3">
            <div className="mb-1.5 flex items-center justify-between">
              <span className="font-mono-code text-[10px] font-bold tracking-[0.14em] text-stone-700 uppercase">
                Map View
              </span>
              <span className="font-mono-code rounded-full border border-stone-900 bg-[#fffdf7] px-2 py-0.5 text-[10px] font-bold text-stone-900">
                {filteredUniversities.length} {filteredUniversities.length === 1 ? 'pin' : 'pins'}
              </span>
            </div>
            <div className="flex items-center gap-1 rounded-xl border-2 border-stone-900 bg-[#fffdf7] p-1">
              {/* Active user's own view stays prominent; other user & Both stay smaller and quieter */}
              {(() => {
                const ordered = [...snapshot.members].sort((a, b) =>
                  a.id === activeUserId ? -1 : b.id === activeUserId ? 1 : 0
                );
                return ordered.map((m) => {
                  const active = worldView === m.id;
                  const isMine = m.id === activeUserId;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => handleSelectWorldView(m.id)}
                      className={`inline-flex items-center justify-center rounded-lg whitespace-nowrap transition ${
                        isMine
                          ? 'flex-1 gap-1.5 px-2.5 py-1.5 text-xs font-semibold'
                          : 'shrink-0 gap-1 px-2 py-1 text-[10.5px] font-medium'
                      } ${
                        active
                          ? 'text-white shadow-xs'
                          : isMine
                            ? 'text-slate-700 hover:bg-white/70 hover:text-slate-900'
                            : 'text-slate-400 hover:bg-white/60 hover:text-slate-700'
                      }`}
                      style={active ? { backgroundColor: m.tokenColor } : undefined}
                    >
                      <span
                        className={`${isMine ? 'h-2 w-2' : 'h-1.5 w-1.5'} rounded-full`}
                        style={{ backgroundColor: active ? '#ffffff' : m.tokenColor }}
                      />
                      {m.displayName}
                    </button>
                  );
                });
              })()}
              <button
                type="button"
                onClick={() => handleSelectWorldView('both')}
                className={`inline-flex shrink-0 items-center justify-center rounded-lg px-2 py-1 text-[10.5px] font-medium whitespace-nowrap transition ${
                  worldView === 'both'
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'text-slate-400 hover:bg-white/60 hover:text-slate-700'
                }`}
              >
                {snapshot.members.length <= 2 ? 'Both' : 'All'}
              </button>
            </div>
          </div>

          {/* Search + Collapsible Filters */}
          <div className="border-b border-dashed border-stone-300 px-3 py-2.5">
            <div className="flex items-center gap-1.5">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-stone-500" />
                <input
                  type="text"
                  value={listSearch}
                  onChange={(e) => setListSearch(e.target.value)}
                  placeholder="Filter list..."
                  className="w-full rounded-lg border-2 border-stone-900 bg-[#fffdf7] py-1.5 pr-7 pl-8 text-xs text-stone-900 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-stone-900/15"
                />
                {listSearch && (
                  <button
                    type="button"
                    onClick={() => setListSearch('')}
                    className="absolute top-1/2 right-2 -translate-y-1/2 text-stone-500 hover:text-stone-900"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => setFiltersOpen((v) => !v)}
                title="Status & country filters"
                className={`inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border-2 border-stone-900 px-2 text-xs font-bold transition ${
                  filtersOpen || activeFilterCount > 0
                    ? 'bg-stone-900 text-[#fffdf7]'
                    : 'bg-[#fffdf7] text-stone-800 hover:bg-[#ebe1ca]'
                }`}
              >
                <SlidersHorizontal className="h-3 w-3" />
                {activeFilterCount > 0 && <span>{activeFilterCount}</span>}
              </button>
            </div>

            {filtersOpen && (
              <div className="mt-2 grid grid-cols-2 gap-1.5">
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as EntryStatus | 'all')}
                  className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 focus:border-blue-500 focus:outline-none"
                >
                  <option value="all">All Statuses</option>
                  {(Object.keys(STATUS_META) as EntryStatus[]).map((st) => (
                    <option key={st} value={st}>
                      {STATUS_META[st].label}
                    </option>
                  ))}
                </select>
                <select
                  value={countryFilter}
                  onChange={(e) => setCountryFilter(e.target.value)}
                  className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 focus:border-blue-500 focus:outline-none"
                >
                  <option value="all">All Countries</option>
                  {countries.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* Subtle Sample Clear link */}
          {mode === 'local' && snapshot.isSampleData && (
            <div className="flex items-center justify-between border-b border-amber-100 bg-amber-50/70 px-3 py-1.5 text-[11px] text-amber-800">
              <span>Sample pins loaded</span>
              <button
                type="button"
                onClick={handleClearAllData}
                className="font-semibold underline hover:text-amber-600"
              >
                Clear
              </button>
            </div>
          )}

          {/* Clean University Card List */}
          <div className="slim-scroll flex-1 space-y-1.5 overflow-y-auto p-3">
            {filteredUniversities.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-8 text-center">
                <MapPin className="mx-auto h-5 w-5 text-slate-300" />
                <p className="mt-2 text-xs font-semibold text-slate-600">No pins in this view</p>
                <p className="mt-1 text-[11px] text-slate-400">
                  Search a university above to pin it on the map.
                </p>
              </div>
            ) : (
              filteredUniversities.map((uni) => {
                const uniEntries = visibleEntriesByUni.get(uni.id) ?? [];
                const owners = uniEntries
                  .map((e) => memberMap.get(e.userId))
                  .filter((m): m is Member => Boolean(m));
                const isSelected = uni.id === selectedUniId;
                const accentStyle =
                  owners.length >= 2
                    ? { borderLeftWidth: '3.5px', borderLeftColor: '#6366f1' }
                    : owners[0]
                      ? { borderLeftWidth: '3.5px', borderLeftColor: owners[0].tokenColor }
                      : undefined;

                return (
                  <button
                    key={uni.id}
                    type="button"
                    onClick={() => {
                      setSelectedUniId(uni.id);
                      setDrawerInitialUser(worldView === 'both' ? null : worldView);
                    }}
                    style={isSelected ? undefined : accentStyle}
                    className={`w-full rounded-xl border-2 border-stone-900 px-3 py-2.5 text-left transition ${
                      isSelected
                        ? 'bg-stone-900 text-[#fffdf7] shadow-[3px_3px_0_0_#78716c]'
                        : 'bg-[#fffdf7] text-stone-900 shadow-[3px_3px_0_0_#1c1917] hover:translate-x-[1px] hover:translate-y-[1px] hover:shadow-[2px_2px_0_0_#1c1917]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="truncate text-xs font-bold">{uni.name}</div>
                        <div
                          className={`mt-0.5 truncate text-[11px] ${
                            isSelected ? 'text-stone-300' : 'text-stone-500'
                          }`}
                        >
                          {[uni.city, uni.country].filter(Boolean).join(', ')}
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        {uniEntries.map((entry) => {
                          const member = memberMap.get(entry.userId);
                          if (!member) return null;
                          const filled = entry.courses.filter((c) => c.name.trim());
                          const dotStatuses =
                            filled.length > 0
                              ? filled.map((c) => c.status ?? entry.status)
                              : [entry.status];
                          return (
                            <span
                              key={entry.id}
                              title={member.displayName}
                              className="inline-flex h-5.5 min-w-5.5 items-center justify-center rounded-full px-1 shadow-xs"
                              style={{ backgroundColor: member.tokenColor }}
                            >
                              <span className="flex items-center justify-center gap-[2.5px] rounded-full bg-white px-1 py-1">
                                {dotStatuses.slice(0, 4).map((st, i) => (
                                  <span
                                    key={i}
                                    className="h-1.5 w-1.5 rounded-full"
                                    style={{ backgroundColor: STATUS_META[st].hex }}
                                  />
                                ))}
                              </span>
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Slide-over University Drawer (opens on the right when a pin or card is clicked) */}
        {selectedUni && (
          <UniversityDrawer
            university={selectedUni}
            entries={selectedUniEntries}
            members={snapshot.members}
            activeUserId={activeUserId}
            initialTabUserId={drawerInitialUser}
            onClose={() => setSelectedUniId(null)}
            onSaveEntry={handleSaveEntry}
            onJoinUniversity={handleJoinUniversity}
            onDeleteEntry={handleDeleteEntry}
            onCopyCourseToMine={handleCopyCourseToMine}
          />
        )}
      </div>

      {/* Subtle cloud sync toast (Supabase mode only) */}
      {syncNotice && (
        <div
          className={`fixed top-18 left-1/2 z-[1250] -translate-x-1/2 rounded-full border-2 border-stone-900 px-3.5 py-1.5 text-xs font-bold shadow-[3px_3px_0_0_#1c1917] ${
            syncNotice.kind === 'error'
              ? 'bg-rose-100 text-rose-900'
              : syncNotice.kind === 'saved'
                ? 'bg-emerald-100 text-emerald-900'
                : 'bg-[#fffdf7] text-stone-900'
          }`}
        >
          {syncNotice.text}
        </div>
      )}

      {/* Async Bottom-Left Chat Window (with one-line incoming preview) */}
      <ChatWidget
        messages={snapshot.messages ?? []}
        members={snapshot.members}
        activeUserId={activeUserId}
        lastReadAt={snapshot.chatLastRead?.[activeUserId]}
        onSendMessage={handleSendMessage}
        onMarkRead={handleMarkChatRead}
      />

      {/* Settings Modal */}
      {settingsOpen && (
        <SettingsModal
          mode={mode}
          snapshot={snapshot}
          circle={snapshot.circle}
          activeUserId={activeUserId}
          onClose={() => setSettingsOpen(false)}
          onUpdateCircleName={handleUpdateCircleName}
          onUpdateMember={handleUpdateMember}
          onAddLocalMember={handleAddLocalMember}
          onImportSnapshot={(imported) => {
            setSnapshot(imported);
            const nextUser = imported.members[0]?.id ?? activeUserId;
            setActiveUserId(nextUser);
            setWorldView(nextUser);
            setFitSignal((n) => n + 1);
          }}
          onClearAllData={handleClearAllData}
          onResetSampleData={handleResetSampleData}
          onSignOut={handleSignOut}
        />
      )}
    </div>
  );
}
