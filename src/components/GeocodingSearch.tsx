import { useEffect, useRef, useState } from 'react';
import { GraduationCap, Loader2, MapPin, Plus, Search, Users, X } from 'lucide-react';
import type { GeocodeResult, Member, University, UniversityEntry } from '../types';
import { geocodeUniversities } from '../lib/geocoding';
import { findMatchingUniversity, formatCoords } from '../lib/utils';

interface GeocodingSearchProps {
  existingUniversities: University[];
  entries: UniversityEntry[];
  members: Member[];
  activeUserId: string;
  onPreview: (place: GeocodeResult | null) => void;
  onSelectResult: (result: GeocodeResult, matchedUniversity?: University) => void;
}

export function GeocodingSearch({
  existingUniversities,
  entries,
  members,
  activeUserId,
  onPreview,
  onSelectResult,
}: GeocodingSearchProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<GeocodeResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  // Close dropdown on outside click
  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
        onPreview(null);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [onPreview]);

  // Debounced geocoding lookup
  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults([]);
      setLoading(false);
      setErrorMsg(null);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setErrorMsg(null);
      try {
        const hits = await geocodeUniversities(trimmed, controller.signal);
        setResults(hits);
        setActiveIndex(hits.length > 0 ? 0 : -1);
        setOpen(true);
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          setErrorMsg('Could not reach geocoding service. Check your internet connection.');
        }
      } finally {
        setLoading(false);
      }
    }, 300);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  const handleChoose = (hit: GeocodeResult) => {
    const matched = findMatchingUniversity(hit, existingUniversities);
    setOpen(false);
    setQuery('');
    setResults([]);
    onPreview(null);
    onSelectResult(hit, matched);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!open || results.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      const next = (activeIndex + 1) % results.length;
      setActiveIndex(next);
      onPreview(results[next]);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      const prev = (activeIndex - 1 + results.length) % results.length;
      setActiveIndex(prev);
      onPreview(results[prev]);
    } else if (e.key === 'Enter' && activeIndex >= 0) {
      e.preventDefault();
      handleChoose(results[activeIndex]);
    } else if (e.key === 'Escape') {
      setOpen(false);
      onPreview(null);
      inputRef.current?.blur();
    }
  };

  return (
    <div ref={wrapperRef} className="relative w-full max-w-xl">
      <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/90 px-3 py-2 shadow-inner transition focus-within:border-blue-500 focus-within:bg-white focus-within:ring-4 focus-within:ring-blue-500/10">
        {loading ? (
          <Loader2 className="h-4 w-4 shrink-0 animate-spin text-blue-600" />
        ) : (
          <Search className="h-4 w-4 shrink-0 text-slate-400" />
        )}
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            if (!open) setOpen(true);
          }}
          onFocus={() => {
            if (results.length > 0) setOpen(true);
          }}
          onKeyDown={handleKeyDown}
          placeholder="Search any university to pin on the map (e.g. Oxford, MIT, TU Delft)..."
          className="w-full bg-transparent text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none"
        />
        {query && (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setResults([]);
              setOpen(false);
              onPreview(null);
            }}
            className="rounded-md p-0.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
            title="Clear search"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {open && (query.trim().length >= 2 || errorMsg) && (
        <div className="absolute top-[calc(100%+8px)] right-0 left-0 z-[1000] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl shadow-slate-900/15">
          {errorMsg && (
            <div className="px-4 py-3 text-xs font-medium text-rose-600">{errorMsg}</div>
          )}

          {!errorMsg && !loading && results.length === 0 && (
            <div className="px-4 py-5 text-center text-xs text-slate-500">
              No matching locations found for <span className="font-semibold text-slate-700">“{query}”</span>.
              Try adding the city or country name.
            </div>
          )}

          {results.length > 0 && (
            <ul className="slim-scroll max-h-80 divide-y divide-slate-100 overflow-y-auto">
              {results.map((hit, idx) => {
                const matched = findMatchingUniversity(hit, existingUniversities);
                const matchedEntries = matched
                  ? entries.filter((e) => e.universityId === matched.id)
                  : [];
                const alreadyMine = matchedEntries.some((e) => e.userId === activeUserId);
                const matchedMembers = matchedEntries
                  .map((e) => members.find((m) => m.id === e.userId))
                  .filter((m): m is Member => Boolean(m));

                return (
                  <li key={`${hit.placeKey}-${idx}`}>
                    <button
                      type="button"
                      onMouseEnter={() => {
                        setActiveIndex(idx);
                        onPreview(hit);
                      }}
                      onClick={() => handleChoose(hit)}
                      className={`flex w-full items-start gap-3 px-4 py-3 text-left transition ${
                        idx === activeIndex ? 'bg-blue-50/80' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div
                        className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                          hit.category === 'University'
                            ? 'bg-blue-100 text-blue-700'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {hit.category === 'University' ? (
                          <GraduationCap className="h-4 w-4" />
                        ) : (
                          <MapPin className="h-4 w-4" />
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="truncate text-sm font-semibold text-slate-900">
                            {hit.name}
                          </span>
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500">
                            {hit.category}
                          </span>
                        </div>
                        <div className="mt-0.5 truncate text-xs text-slate-500">
                          {[hit.city, hit.country].filter(Boolean).join(', ') || hit.address}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-2">
                          <span className="font-mono-code text-[10px] text-slate-400">
                            {formatCoords(hit.latitude, hit.longitude)}
                          </span>
                          {matched && matchedMembers.length > 0 && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-violet-50 px-2 py-0.5 text-[10px] font-semibold text-violet-700 ring-1 ring-violet-200">
                              <Users className="h-3 w-3" />
                              {alreadyMine
                                ? 'Already pinned — open'
                                : `Pinned by ${matchedMembers.map((m) => m.displayName).join(', ')}`}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="mt-1 shrink-0 rounded-lg bg-slate-900 px-2 py-1 text-[11px] font-semibold text-white">
                        {alreadyMine ? (
                          'Open'
                        ) : (
                          <span className="inline-flex items-center gap-1">
                            <Plus className="h-3 w-3" />
                            {matched ? 'Add' : 'Pin'}
                          </span>
                        )}
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50 px-4 py-1.5 text-[10px] text-slate-400">
            <span>Hover to preview coordinate • Enter to select</span>
            <span>Geocoding via OpenStreetMap / Photon</span>
          </div>
        </div>
      )}
    </div>
  );
}
