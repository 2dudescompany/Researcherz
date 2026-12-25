import type { EntryStatus } from '../types';

export const QUICK_ACCESS_ENABLED =
  String(import.meta.env.VITE_QUICK_ACCESS_MODE ?? 'true').toLowerCase() !== 'false';

export const QUICK_ACCESS_CIRCLE_ID = '00000000-0000-4000-8000-000000000001';
export const QUICK_ACCESS_USER_A_ID = '00000000-0000-4000-8000-00000000000a';
export const QUICK_ACCESS_USER_B_ID = '00000000-0000-4000-8000-00000000000b';

export const TOKEN_PALETTE: { name: string; hex: string }[] = [
  { name: 'Cobalt Blue', hex: '#2563eb' },
  { name: 'Coral Ember', hex: '#f97316' },
  { name: 'Emerald', hex: '#10b981' },
  { name: 'Rose', hex: '#e11d48' },
  { name: 'Violet', hex: '#7c3aed' },
  { name: 'Teal', hex: '#0d9488' },
  { name: 'Amber Gold', hex: '#d97706' },
  { name: 'Slate Indigo', hex: '#4f46e5' },
  { name: 'Fuchsia', hex: '#c026d3' },
  { name: 'Crimson', hex: '#dc2626' },
];

export const STATUS_META: Record<
  EntryStatus,
  { label: string; hex: string; bg: string; text: string; dot: string; border: string }
> = {
  eyeing: {
    label: 'Eyeing',
    hex: '#0ea5e9',
    bg: 'bg-sky-50',
    text: 'text-sky-700',
    dot: 'bg-sky-500',
    border: 'border-sky-200',
  },
  shortlisted: {
    label: 'Shortlisted',
    hex: '#f59e0b',
    bg: 'bg-amber-50',
    text: 'text-amber-800',
    dot: 'bg-amber-500',
    border: 'border-amber-200',
  },
  applied: {
    label: 'Applied',
    hex: '#6366f1',
    bg: 'bg-indigo-50',
    text: 'text-indigo-700',
    dot: 'bg-indigo-500',
    border: 'border-indigo-200',
  },
  admitted: {
    label: 'Admitted',
    hex: '#10b981',
    bg: 'bg-emerald-50',
    text: 'text-emerald-700',
    dot: 'bg-emerald-500',
    border: 'border-emerald-200',
  },
  declined: {
    label: 'Archived',
    hex: '#94a3b8',
    bg: 'bg-slate-100',
    text: 'text-slate-600',
    dot: 'bg-slate-400',
    border: 'border-slate-200',
  },
};

export const CURRENCIES = ['USD', 'EUR', 'GBP', 'CAD', 'AUD', 'CHF', 'SGD', 'JPY', 'INR', 'SEK'];

export const DEGREE_OPTIONS = [
  'MS / MSc',
  'MEng',
  'MBA',
  'MA',
  'PhD',
  'MRes',
  'LLM',
  'BSc / BA',
  'Diploma / Cert',
  'Other',
];

const mapTilerKey = (import.meta.env.VITE_MAPTILER_KEY as string | undefined)?.trim();
const geoapifyKey = (import.meta.env.VITE_GEOAPIFY_KEY as string | undefined)?.trim();

export const ATLAS_TILE_LAYER = mapTilerKey
  ? {
      url: `https://api.maptiler.com/maps/streets-v2/{z}/{x}/{y}@2x.png?key=${mapTilerKey}`,
      attribution:
        '&copy; <a href="https://www.maptiler.com/copyright/">MapTiler</a> &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      tileSize: 512,
      zoomOffset: -1,
    }
  : geoapifyKey
    ? {
        url: `https://maps.geoapify.com/v1/tile/osm-bright/{z}/{x}/{y}@2x.png?apiKey=${geoapifyKey}`,
        attribution:
          '&copy; <a href="https://www.geoapify.com/">Geoapify</a> &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        tileSize: 256,
        zoomOffset: 0,
      }
    : {
        // Default zero-key global cartography (crisp, consistent & accurate at every zoom)
        url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
        attribution:
          'Tiles &copy; Esri &mdash; Source: Esri, DeLorme, NAVTEQ, USGS, Intermap, iPC',
        tileSize: 256,
        zoomOffset: 0,
      };

export function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}
