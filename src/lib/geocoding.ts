import type { GeocodeResult } from '../types';

const cache = new Map<string, GeocodeResult[]>();
const geoapifyKey = (import.meta.env.VITE_GEOAPIFY_KEY as string | undefined)?.trim();

function buildPlaceKey(name: string, country: string): string {
  return `${name.trim().toLowerCase()}|${country.trim().toLowerCase()}`;
}

interface PhotonFeature {
  geometry: { coordinates: [number, number] };
  properties: {
    osm_id?: number;
    osm_type?: string;
    name?: string;
    city?: string;
    town?: string;
    state?: string;
    country?: string;
    street?: string;
    housenumber?: string;
    postcode?: string;
    osm_key?: string;
    osm_value?: string;
    type?: string;
  };
}

interface NominatimItem {
  place_id: number;
  name?: string;
  display_name: string;
  lat: string;
  lon: string;
  class?: string;
  type?: string;
  importance?: number;
  address?: {
    amenity?: string;
    university?: string;
    city?: string;
    town?: string;
    village?: string;
    municipality?: string;
    state?: string;
    country?: string;
  };
}

function formatCategory(key?: string, value?: string): string {
  const v = (value || '').toLowerCase();
  const k = (key || '').toLowerCase();
  if (v === 'university' || v === 'college') return 'University';
  if (v === 'school' || v === 'research_institute' || v === 'library') return 'Institute';
  if (k === 'amenity' || v === 'campus') return 'Campus';
  if (v === 'city' || v === 'town' || v === 'administrative') return 'City';
  return 'Place';
}

function scoreResult(r: GeocodeResult, queryLower: string): number {
  let score = 0;
  const nameLower = r.name.toLowerCase();
  if (r.category === 'University') score += 50;
  else if (r.category === 'Institute' || r.category === 'Campus') score += 30;
  else if (r.category === 'City') score += 5;

  if (/\b(university|univ\.?|institute of technology|college|school of|polytechnic|eth|mit|iit|tu\s)/i.test(r.name)) {
    score += 20;
  }
  if (nameLower === queryLower) score += 25;
  else if (nameLower.startsWith(queryLower)) score += 12;
  else if (nameLower.includes(queryLower)) score += 8;

  // Slightly prefer Photon / Geoapify campus hits with exact country & city
  if (r.city) score += 3;
  if (r.country) score += 2;
  return score;
}

function mapPhotonFeature(f: PhotonFeature): GeocodeResult {
  const [lon, lat] = f.geometry.coordinates;
  const p = f.properties;
  const name = p.name || p.city || p.town || 'Unknown location';
  const city = p.city || p.town || p.state || '';
  const country = p.country || '';
  const addressParts = [
    p.housenumber && p.street ? `${p.street} ${p.housenumber}` : p.street,
    city,
    p.postcode,
    p.state && p.state !== city ? p.state : '',
    country,
  ].filter(Boolean);

  return {
    placeKey: buildPlaceKey(name, country),
    name,
    displayName: [name, city && city !== name ? city : '', country].filter(Boolean).join(', '),
    city,
    country,
    address: addressParts.join(', '),
    latitude: lat,
    longitude: lon,
    category: formatCategory(p.osm_key, p.osm_value || p.type),
    provider: 'photon',
  };
}

async function searchPhoton(query: string, signal?: AbortSignal): Promise<GeocodeResult[]> {
  // Query university-tagged places first in parallel with a general query for maximum accuracy
  const uniUrl = new URL('https://photon.komoot.io/api/');
  uniUrl.searchParams.set('q', query);
  uniUrl.searchParams.set('osm_tag', 'amenity:university');
  uniUrl.searchParams.set('limit', '6');
  uniUrl.searchParams.set('lang', 'en');

  const generalUrl = new URL('https://photon.komoot.io/api/');
  generalUrl.searchParams.set('q', query);
  generalUrl.searchParams.set('limit', '6');
  generalUrl.searchParams.set('lang', 'en');

  const [uniRes, genRes] = await Promise.allSettled([
    fetch(uniUrl.toString(), { signal }),
    fetch(generalUrl.toString(), { signal }),
  ]);

  const collected: GeocodeResult[] = [];
  for (const res of [uniRes, genRes]) {
    if (res.status === 'fulfilled' && res.value.ok) {
      const data = (await res.value.json()) as { features?: PhotonFeature[] };
      for (const f of data.features ?? []) {
        if (f.geometry?.coordinates?.length === 2 && (f.properties.name || f.properties.city)) {
          collected.push(mapPhotonFeature(f));
        }
      }
    }
  }
  return collected;
}

async function searchNominatim(query: string, signal?: AbortSignal): Promise<GeocodeResult[]> {
  const url = new URL('https://nominatim.openstreetmap.org/search');
  url.searchParams.set('q', query);
  url.searchParams.set('format', 'jsonv2');
  url.searchParams.set('addressdetails', '1');
  url.searchParams.set('limit', '8');
  url.searchParams.set('accept-language', 'en');

  const res = await fetch(url.toString(), { signal });
  if (!res.ok) throw new Error(`Nominatim error: ${res.status}`);
  const items = (await res.json()) as NominatimItem[];

  return items.map((item) => {
    const addr = item.address ?? {};
    const name =
      item.name ||
      addr.university ||
      addr.amenity ||
      item.display_name.split(',')[0]?.trim() ||
      query;
    const city = addr.city || addr.town || addr.municipality || addr.village || addr.state || '';
    const country = addr.country || '';

    return {
      placeKey: buildPlaceKey(name, country),
      name,
      displayName: [name, city && city !== name ? city : '', country].filter(Boolean).join(', '),
      city,
      country,
      address: item.display_name,
      latitude: parseFloat(item.lat),
      longitude: parseFloat(item.lon),
      category: formatCategory(item.class, item.type),
      provider: 'nominatim',
    };
  });
}

async function searchGeoapify(query: string, signal?: AbortSignal): Promise<GeocodeResult[]> {
  if (!geoapifyKey) return [];
  const url = new URL('https://api.geoapify.com/v1/geocode/autocomplete');
  url.searchParams.set('text', query);
  url.searchParams.set('limit', '8');
  url.searchParams.set('lang', 'en');
  url.searchParams.set('apiKey', geoapifyKey);

  const res = await fetch(url.toString(), { signal });
  if (!res.ok) throw new Error(`Geoapify error: ${res.status}`);
  const data = (await res.json()) as {
    features?: Array<{
      geometry: { coordinates: [number, number] };
      properties: {
        name?: string;
        city?: string;
        state?: string;
        country?: string;
        formatted?: string;
        result_type?: string;
        category?: string;
      };
    }>;
  };

  return (data.features ?? []).map((f) => {
    const [lon, lat] = f.geometry.coordinates;
    const p = f.properties;
    const name = p.name || p.formatted?.split(',')[0]?.trim() || query;
    const city = p.city || p.state || '';
    const country = p.country || '';
    const isUni = (p.category || '').includes('university') || (p.category || '').includes('college');
    return {
      placeKey: buildPlaceKey(name, country),
      name,
      displayName: [name, city && city !== name ? city : '', country].filter(Boolean).join(', '),
      city,
      country,
      address: p.formatted || '',
      latitude: lat,
      longitude: lon,
      category: isUni ? 'University' : formatCategory(p.result_type, p.result_type),
      provider: 'photon',
    };
  });
}

function dedupeAndRank(results: GeocodeResult[], rawQuery: string): GeocodeResult[] {
  const qLower = rawQuery.trim().toLowerCase();
  const seen = new Set<string>();
  const out: GeocodeResult[] = [];
  const sorted = [...results].sort((a, b) => scoreResult(b, qLower) - scoreResult(a, qLower));

  for (const r of sorted) {
    const key = `${r.name.toLowerCase()}|${r.latitude.toFixed(2)}|${r.longitude.toFixed(2)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(r);
  }
  return out.slice(0, 8);
}

export async function geocodeUniversities(
  rawQuery: string,
  signal?: AbortSignal
): Promise<GeocodeResult[]> {
  const query = rawQuery.trim();
  if (query.length < 2) return [];

  const cacheKey = query.toLowerCase();
  if (cache.has(cacheKey)) return cache.get(cacheKey)!;

  let results: GeocodeResult[] = [];

  if (geoapifyKey) {
    try {
      results = await searchGeoapify(query, signal);
    } catch (err) {
      if ((err as Error).name === 'AbortError') throw err;
    }
  }

  if (results.length === 0) {
    try {
      results = await searchPhoton(query, signal);
    } catch (err) {
      if ((err as Error).name === 'AbortError') throw err;
    }
  }

  // Fallback to Nominatim if Photon returned fewer than 2 hits or failed
  if (results.length < 2) {
    try {
      const nom = await searchNominatim(query, signal);
      results = [...results, ...nom];
    } catch (err) {
      if ((err as Error).name === 'AbortError') throw err;
    }
  }

  const ranked = dedupeAndRank(results, query);
  cache.set(cacheKey, ranked);
  return ranked;
}
