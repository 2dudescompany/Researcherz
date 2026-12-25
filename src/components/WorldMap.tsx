import { useEffect, useMemo, useRef } from 'react';
import L from 'leaflet';
import { Globe, Maximize2, Minus, Plus, Sun } from 'lucide-react';
import type { EntryStatus, GeocodeResult, Member, University, UniversityEntry } from '../types';
import { ATLAS_TILE_LAYER, STATUS_META } from '../lib/constants';
import { buildNightPolygon, getSubsolarPoint } from '../lib/solarTerminator';

interface WorldMapProps {
  universities: University[];
  entries: UniversityEntry[]; // already filtered to active view (Yuvraj / Hunny / Both)
  members: Member[];
  visibleMembers: Member[];
  selectedUniversityId: string | null;
  previewPlace: GeocodeResult | null;
  showSunShadow: boolean;
  onToggleSunShadow: () => void;
  onSelectUniversity: (universityId: string) => void;
  onClearSelection: () => void;
  fitSignal: number;
}

/** Collects one status dot color per course (falls back to entry status when no courses exist) */
function collectStatusDots(uniEntries: UniversityEntry[]): EntryStatus[] {
  const statuses: EntryStatus[] = [];
  for (const entry of uniEntries) {
    const filledCourses = entry.courses.filter((c) => c.name.trim().length > 0);
    if (filledCourses.length > 0) {
      for (const course of filledCourses) {
        statuses.push(course.status ?? entry.status);
      }
    } else {
      statuses.push(entry.status);
    }
  }
  return statuses.length > 0 ? statuses : ['eyeing'];
}

/** Symmetric coordinates inside the classic teardrop's white circular window (cx=14, cy=13.5) */
function getTeardropDotLayout(count: number): Array<{ cx: number; cy: number; r: number }> {
  const cx = 14;
  const cy = 13.5;
  if (count <= 1) return [{ cx, cy, r: 3.6 }];
  if (count === 2) {
    return [
      { cx: cx - 3.1, cy, r: 2.5 },
      { cx: cx + 3.1, cy, r: 2.5 },
    ];
  }
  if (count === 3) {
    return [
      { cx, cy: cy - 2.6, r: 2.3 },
      { cx: cx - 2.9, cy: cy + 2.1, r: 2.3 },
      { cx: cx + 2.9, cy: cy + 2.1, r: 2.3 },
    ];
  }
  if (count === 4) {
    return [
      { cx: cx - 2.6, cy: cy - 2.5, r: 2.1 },
      { cx: cx + 2.6, cy: cy - 2.5, r: 2.1 },
      { cx: cx - 2.6, cy: cy + 2.5, r: 2.1 },
      { cx: cx + 2.6, cy: cy + 2.5, r: 2.1 },
    ];
  }
  if (count === 5) {
    return [
      { cx: cx - 3.2, cy: cy - 2.2, r: 1.9 },
      { cx: cx + 3.2, cy: cy - 2.2, r: 1.9 },
      { cx, cy, r: 1.9 },
      { cx: cx - 3.2, cy: cy + 2.5, r: 1.9 },
      { cx: cx + 3.2, cy: cy + 2.5, r: 1.9 },
    ];
  }
  return Array.from({ length: 6 }, (_, i) => {
    const angle = (i * Math.PI * 2) / 6 - Math.PI / 2;
    return {
      cx: cx + Math.cos(angle) * 3.9,
      cy: cy + Math.sin(angle) * 3.9,
      r: 1.75,
    };
  });
}

let pinUid = 0;

/**
 * Classic Minimal Teardrop Pin (Google/Apple Maps iconic silhouette):
 * - Solid user-colored body (split left/right for Both) with crisp thin white outline
 * - Pure white circular window inside holding one flat status dot per course
 * - Zero letters, zero heavy gloss, exact coordinate tip anchoring
 */
function buildTokenIcon(
  ownerMembers: Member[],
  uniEntries: UniversityEntry[],
  isSelected: boolean
): L.DivIcon {
  const id = ++pinUid;
  const isMulti = ownerMembers.length >= 2;
  const statuses = collectStatusDots(uniEntries);
  const visibleStatuses = statuses.slice(0, 6);
  const extraCount = Math.max(0, statuses.length - 6);
  const layout = getTeardropDotLayout(visibleStatuses.length);

  const primary = ownerMembers[0]?.tokenColor ?? '#2563eb';
  const secondary = ownerMembers[1]?.tokenColor ?? primary;

  const w = isMulti ? 31 : 27;
  const h = isMulti ? 40 : 35;

  // Timeless classic map teardrop silhouette (viewBox 0 0 28 36, tip at 14,34.5)
  const teardropPath =
    'M 14 2 C 7.6 2 2.5 7.1 2.5 13.4 C 2.5 21.8 14 34.5 14 34.5 C 14 34.5 25.5 21.8 25.5 13.4 C 25.5 7.1 20.4 2 14 2 Z';

  const bodySvg = isMulti
    ? `
      <clipPath id="tdL-${id}"><rect x="0" y="0" width="14" height="36"/></clipPath>
      <clipPath id="tdR-${id}"><rect x="14" y="0" width="14" height="36"/></clipPath>
      <path d="${teardropPath}" fill="${primary}" clip-path="url(#tdL-${id})"/>
      <path d="${teardropPath}" fill="${secondary}" clip-path="url(#tdR-${id})"/>
      <path d="${teardropPath}" fill="none" stroke="#ffffff" stroke-width="1.8" stroke-linejoin="round"/>
    `
    : `<path d="${teardropPath}" fill="${primary}" stroke="#ffffff" stroke-width="1.8" stroke-linejoin="round"/>`;

  const dotsSvg = visibleStatuses
    .map((status, idx) => {
      const { cx, cy, r } = layout[idx];
      const hex = STATUS_META[status].hex;
      return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${hex}"/>`;
    })
    .join('');

  const extraDot =
    extraCount > 0 ? `<circle cx="22" cy="5.5" r="2.2" fill="#0f172a" stroke="#fff" stroke-width="0.9"/>` : '';

  const shadowFilter = isSelected
    ? `drop-shadow(0 0 5px ${primary}aa) drop-shadow(0 4px 8px rgba(15,23,42,0.3))`
    : `drop-shadow(0 3px 6px rgba(15,23,42,0.28))`;

  return L.divIcon({
    className: 'uni-token-wrapper',
    iconSize: [w, h + 3],
    // Exact bottom point of teardrop anchored directly on [lat, lng]
    iconAnchor: [w / 2, h - 1],
    html: `
      <div class="uni-pin-root" style="position:relative;width:${w}px;height:${h + 3}px;display:flex;flex-direction:column;align-items:center;">
        <svg class="uni-token ${isSelected ? 'uni-token-selected' : ''}"
             width="${w}" height="${h}" viewBox="0 0 28 36"
             xmlns="http://www.w3.org/2000/svg"
             style="overflow:visible;filter:${shadowFilter};">
          ${bodySvg}
          <!-- Clean white circular window for course status dots -->
          <circle cx="14" cy="13.5" r="7.4" fill="#ffffff"/>
          ${dotsSvg}
          ${extraDot}
        </svg>
        <span style="
          width:9px;
          height:3px;
          margin-top:-1px;
          border-radius:9999px;
          background:rgba(15,23,42,0.26);
        "></span>
      </div>
    `,
  });
}

function getWorldZoomForWidth(width: number): number {
  if (width >= 1250) return 2.25;
  if (width >= 950) return 1.85;
  if (width >= 700) return 1.5;
  return 1.25;
}

export function WorldMap({
  universities,
  entries,
  members,
  visibleMembers,
  selectedUniversityId,
  previewPlace,
  showSunShadow,
  onToggleSunShadow,
  onSelectUniversity,
  onClearSelection,
  fitSignal,
}: WorldMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerLayerRef = useRef<L.LayerGroup | null>(null);
  const shadowLayerRef = useRef<L.LayerGroup | null>(null);
  const previewMarkerRef = useRef<L.Marker | null>(null);

  const memberMap = useMemo(() => {
    const m = new Map<string, Member>();
    for (const member of members) m.set(member.id, member);
    return m;
  }, [members]);

  const entriesByUni = useMemo(() => {
    const map = new Map<string, UniversityEntry[]>();
    for (const e of entries) {
      const list = map.get(e.universityId) ?? [];
      list.push(e);
      map.set(e.universityId, list);
    }
    return map;
  }, [entries]);

  // Initialize Leaflet map once with fractional zoom precision + ResizeObserver
  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const initialZoom = getWorldZoomForWidth(el.clientWidth || 1000);

    const map = L.map(el, {
      center: [22, 12],
      zoom: initialZoom,
      minZoom: 1.25,
      maxZoom: 19,
      zoomSnap: 0.25,
      zoomDelta: 0.5,
      wheelPxPerZoomLevel: 90,
      worldCopyJump: true,
      zoomControl: false,
      attributionControl: true,
      maxBounds: [
        [-85, -Infinity],
        [85, Infinity],
      ],
      maxBoundsViscosity: 0.9,
    });

    L.tileLayer(ATLAS_TILE_LAYER.url, {
      attribution: ATLAS_TILE_LAYER.attribution,
      maxZoom: 19,
      tileSize: ATLAS_TILE_LAYER.tileSize,
      zoomOffset: ATLAS_TILE_LAYER.zoomOffset,
      noWrap: false,
    }).addTo(map);

    shadowLayerRef.current = L.layerGroup().addTo(map);
    markerLayerRef.current = L.layerGroup().addTo(map);

    map.on('click', () => {
      onClearSelection();
    });

    mapRef.current = map;

    const ro = new ResizeObserver(() => {
      map.invalidateSize({ animate: false });
    });
    ro.observe(el);

    const resizeTimer = window.setTimeout(() => map.invalidateSize({ animate: false }), 150);

    return () => {
      window.clearTimeout(resizeTimer);
      ro.disconnect();
      map.remove();
      mapRef.current = null;
      markerLayerRef.current = null;
      shadowLayerRef.current = null;
      previewMarkerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Render real-time solar terminator shadow regions when toggled ON
  useEffect(() => {
    const layer = shadowLayerRef.current;
    if (!layer) return;

    const renderShadow = () => {
      layer.clearLayers();
      if (!showSunShadow) return;

      const now = new Date();
      const { subsolarLat, subsolarLng } = getSubsolarPoint(now);

      [-360, 0, 360].forEach((offset) => {
        const poly = buildNightPolygon(now, offset);
        L.polygon(poly, {
          stroke: true,
          color: '#1e293b',
          weight: 1,
          opacity: 0.35,
          fillColor: '#0f172a',
          fillOpacity: 0.32,
          interactive: false,
          smoothFactor: 0.8,
          noClip: true,
        }).addTo(layer);

        L.circleMarker([subsolarLat, subsolarLng + offset], {
          radius: 7,
          stroke: true,
          color: '#f59e0b',
          weight: 2,
          opacity: 0.88,
          fillColor: '#fde047',
          fillOpacity: 0.92,
          interactive: false,
        }).addTo(layer);

        L.circleMarker([subsolarLat, subsolarLng + offset], {
          radius: 15,
          stroke: false,
          fillColor: '#facc15',
          fillOpacity: 0.22,
          interactive: false,
        }).addTo(layer);
      });
    };

    renderShadow();
    if (!showSunShadow) return;

    const interval = window.setInterval(renderShadow, 60_000);
    return () => window.clearInterval(interval);
  }, [showSunShadow]);

  // Render sculpted letterless SVG pin tokens with per-course status gem dots (click only!)
  useEffect(() => {
    const layer = markerLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    const coordCounts = new Map<string, number>();

    universities.forEach((uni) => {
      const uniEntries = entriesByUni.get(uni.id) ?? [];
      const ownerMembers = uniEntries
        .map((e) => memberMap.get(e.userId))
        .filter((m): m is Member => Boolean(m));

      if (ownerMembers.length === 0) return;

      const key = `${uni.latitude.toFixed(4)},${uni.longitude.toFixed(4)}`;
      const dupIdx = coordCounts.get(key) ?? 0;
      coordCounts.set(key, dupIdx + 1);
      const offsetLat = dupIdx === 0 ? 0 : Math.sin(dupIdx * 2.1) * 0.002 * dupIdx;
      const offsetLng = dupIdx === 0 ? 0 : Math.cos(dupIdx * 2.1) * 0.002 * dupIdx;

      const isSelected = uni.id === selectedUniversityId;
      const marker = L.marker([uni.latitude + offsetLat, uni.longitude + offsetLng], {
        icon: buildTokenIcon(ownerMembers, uniEntries, isSelected),
        zIndexOffset: isSelected ? 1000 : ownerMembers.length > 1 ? 500 : 100,
      });

      marker.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
        onSelectUniversity(uni.id);
      });

      marker.addTo(layer);
    });
  }, [universities, entriesByUni, memberMap, selectedUniversityId, onSelectUniversity]);

  // Smoothly fly to selected university
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selectedUniversityId) return;
    const uni = universities.find((u) => u.id === selectedUniversityId);
    if (!uni) return;
    const targetZoom = Math.max(map.getZoom(), 5.5);
    map.flyTo([uni.latitude, uni.longitude], Math.min(targetZoom, 13), {
      duration: 0.85,
      easeLinearity: 0.25,
    });
  }, [selectedUniversityId, universities]);

  // Preview pin when browsing geocoding autocomplete results
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (previewMarkerRef.current) {
      map.removeLayer(previewMarkerRef.current);
      previewMarkerRef.current = null;
    }

    if (previewPlace) {
      const icon = L.divIcon({
        className: 'uni-token-wrapper',
        iconSize: [24, 24],
        iconAnchor: [12, 12],
        html: `<div class="preview-pin-pulse"><div class="preview-pin-core"></div></div>`,
      });
      previewMarkerRef.current = L.marker([previewPlace.latitude, previewPlace.longitude], {
        icon,
        zIndexOffset: 1200,
      }).addTo(map);

      map.flyTo([previewPlace.latitude, previewPlace.longitude], Math.max(map.getZoom(), 9), {
        duration: 0.85,
      });
    }
  }, [previewPlace]);

  const handleFitAll = () => {
    const map = mapRef.current;
    if (!map) return;
    if (universities.length === 0) {
      handleResetWorld();
      return;
    }
    const bounds = L.latLngBounds(
      universities.map((u) => [u.latitude, u.longitude] as [number, number])
    );
    map.flyToBounds(bounds, { padding: [70, 70], maxZoom: 7, duration: 0.8 });
  };

  useEffect(() => {
    if (fitSignal > 0) handleFitAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fitSignal]);

  const handleResetWorld = () => {
    const el = containerRef.current;
    const z = getWorldZoomForWidth(el?.clientWidth || 1000);
    mapRef.current?.flyTo([22, 12], z, { duration: 0.8 });
  };

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#d6e4ec]">
      <div ref={containerRef} className="h-full w-full" style={{ background: 'transparent' }} />

      {/* Separate Icon-Only Sun Shadow Button (just above bottom-right legend) */}
      <button
        type="button"
        onClick={onToggleSunShadow}
        title={showSunShadow ? 'Hide sun coverage shadow' : 'Show live sun coverage shadow'}
        aria-label={showSunShadow ? 'Hide sun coverage shadow' : 'Show live sun coverage shadow'}
        className={`pointer-events-auto absolute right-4 bottom-[68px] z-[400] flex h-8 w-8 items-center justify-center rounded-full border-2 border-stone-900 shadow-[2px_2px_0_0_#1c1917] transition hover:translate-x-[1px] hover:translate-y-[1px] hover:shadow-[1px_1px_0_0_#1c1917] ${
          showSunShadow
            ? 'bg-stone-900 text-amber-300'
            : 'bg-[#fffdf7] text-amber-600 hover:bg-[#ebe1ca]'
        }`}
      >
        <Sun className={`h-4 w-4 ${showSunShadow ? 'text-amber-300' : 'text-amber-500'}`} />
      </button>

      {/* Bottom-Right Compact User Key (classic mini user color circles) */}
      <div className="pointer-events-auto absolute right-4 bottom-8 z-[400] flex max-w-[calc(100%-120px)] flex-wrap items-center gap-2.5 rounded-full border-2 border-stone-900 bg-[#fffdf7] px-3 py-1.5 shadow-[3px_3px_0_0_#1c1917]">
        {visibleMembers.map((m) => (
          <div key={m.id} className="flex items-center gap-1.5 text-[11px] font-medium text-slate-800">
            <span
              className="flex h-3 w-3 items-center justify-center rounded-full"
              style={{ backgroundColor: m.tokenColor }}
            >
              <span className="h-1.5 w-1.5 rounded-full bg-white" />
            </span>
            <span className="max-w-[90px] truncate">{m.displayName}</span>
          </div>
        ))}
        {visibleMembers.length >= 2 && (
          <div className="flex items-center gap-1.5 border-l border-slate-200 pl-2 text-[11px] font-medium text-slate-700">
            <span
              className="flex h-3 w-3 items-center justify-center rounded-full p-[2.5px]"
              style={{
                background: `linear-gradient(90deg, ${visibleMembers[0].tokenColor} 50%, ${visibleMembers[1].tokenColor} 50%)`,
              }}
            >
              <span className="block h-full w-full rounded-full bg-white" />
            </span>
            <span>Both</span>
          </div>
        )}
      </div>

      {/* Bottom-Left Map Zoom Controls (cleanly above Chat pill & 1-line preview) */}
      <div className="pointer-events-auto absolute bottom-[116px] left-4 z-[400] flex flex-col overflow-hidden rounded-xl border-2 border-stone-900 bg-[#fffdf7] text-stone-800 shadow-[3px_3px_0_0_#1c1917]">
        <button
          type="button"
          onClick={() => mapRef.current?.zoomIn()}
          title="Zoom in"
          className="flex h-8.5 w-8.5 items-center justify-center border-b border-stone-300 transition hover:bg-[#ebe1ca]"
        >
          <Plus className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => mapRef.current?.zoomOut()}
          title="Zoom out"
          className="flex h-8.5 w-8.5 items-center justify-center border-b border-stone-300 transition hover:bg-[#ebe1ca]"
        >
          <Minus className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={handleFitAll}
          title="Fit all pinned universities"
          className="flex h-8.5 w-8.5 items-center justify-center border-b border-stone-300 transition hover:bg-[#ebe1ca]"
        >
          <Maximize2 className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={handleResetWorld}
          title="Reset world view"
          className="flex h-8.5 w-8.5 items-center justify-center transition hover:bg-[#ebe1ca]"
        >
          <Globe className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
