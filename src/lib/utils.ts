import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import type { GeocodeResult, University, UniversityEntry } from '../types';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Returns a valid RFC 4122 UUID v4 so IDs work cleanly with PostgreSQL `uuid`
 * columns in Supabase as well as in Local Mode.
 */
export function uid(_prefix?: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function normalizeName(value: string): string {
  return value
    .toLowerCase()
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\b(the|of|and|university|institute|college|technology|school)\b/g, (m) => m)
    .replace(/\s+/g, ' ')
    .trim();
}

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return R * (2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

/**
 * Checks whether a geocoded suggestion matches an existing university pin in the circle
 * so both friends automatically share the same split-ring map token.
 */
export function findMatchingUniversity(
  candidate: Pick<GeocodeResult, 'name' | 'country' | 'latitude' | 'longitude' | 'placeKey'>,
  existing: University[]
): University | undefined {
  const cKey = candidate.placeKey.toLowerCase();
  const cNorm = normalizeName(candidate.name);

  return existing.find((uni) => {
    if (uni.placeKey && cKey && uni.placeKey.toLowerCase() === cKey) return true;
    const uNorm = normalizeName(uni.name);
    if (cNorm && uNorm && cNorm === uNorm && uni.country.toLowerCase() === candidate.country.toLowerCase()) {
      return true;
    }
    const dist = haversineKm(uni.latitude, uni.longitude, candidate.latitude, candidate.longitude);
    if (dist < 1.2 && uNorm && cNorm && (uNorm.includes(cNorm) || cNorm.includes(uNorm))) {
      return true;
    }
    return false;
  });
}

export function emptyEntry(universityId: string, userId: string): UniversityEntry {
  const now = new Date().toISOString();
  return {
    id: uid('entry'),
    universityId,
    userId,
    status: 'eyeing',
    courses: [
      {
        id: uid('course'),
        name: '',
        degree: 'MS / MSc',
        intake: '',
        duration: '',
        deadline: '',
        tuition: '',
        programUrl: '',
        notes: '',
      },
    ],
    requirements: {
      gpa: '',
      greGmat: '',
      englishTest: '',
      lors: '',
      sopNotes: '',
      otherRequirements: '',
    },
    funding: {
      currency: 'USD',
      tuitionEstimate: '',
      livingCostEstimate: '',
      scholarships: '',
      fundingNotes: '',
    },
    extraNotes: '',
    pastedBlocks: [],
    createdAt: now,
    updatedAt: now,
  };
}

export function formatCoords(lat: number, lng: number): string {
  const latDir = lat >= 0 ? 'N' : 'S';
  const lngDir = lng >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(3)}°${latDir}, ${Math.abs(lng).toFixed(3)}°${lngDir}`;
}
