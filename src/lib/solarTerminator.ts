/**
 * Computes an accurate real-time Solar Terminator (Day/Night shadow polygon)
 * for Leaflet maps without any external dependencies.
 *
 * Returns one or more GeoJSON-style [lat, lng][] polygons covering the night side
 * across [-360, 360] longitude so world panning / worldCopyJump never shows seams.
 */

const DEG = Math.PI / 180;
const RAD = 180 / Math.PI;

export interface SolarPosition {
  subsolarLat: number;
  subsolarLng: number;
}

export function getSubsolarPoint(date: Date = new Date()): SolarPosition {
  // Julian Day
  const jd = date.getTime() / 86400000 + 2440587.5;
  const n = jd - 2451545.0;

  // Mean longitude & mean anomaly of the Sun (degrees)
  const L = ((280.46 + 0.9856474 * n) % 360 + 360) % 360;
  const g = ((357.528 + 0.9856003 * n) % 360 + 360) % 360;

  // Ecliptic longitude (degrees)
  const lambda = L + 1.915 * Math.sin(g * DEG) + 0.02 * Math.sin(2 * g * DEG);

  // Obliquity of the ecliptic (degrees)
  const epsilon = 23.439 - 0.0000004 * n;

  // Declination = subsolar latitude
  const sinDec = Math.sin(epsilon * DEG) * Math.sin(lambda * DEG);
  const dec = Math.asin(Math.max(-1, Math.min(1, sinDec))) * RAD;

  // Equation of time approximation via right ascension
  const raRad = Math.atan2(
    Math.cos(epsilon * DEG) * Math.sin(lambda * DEG),
    Math.cos(lambda * DEG)
  );
  const raDeg = ((raRad * RAD) % 360 + 360) % 360;

  // Greenwich Mean Sidereal Time (degrees)
  const gmst = ((280.46061837 + 360.98564736629 * n) % 360 + 360) % 360;

  // Subsolar longitude normalized to [-180, 180]
  let lng = raDeg - gmst;
  lng = ((((lng + 180) % 360) + 360) % 360) - 180;

  return {
    subsolarLat: dec,
    subsolarLng: lng,
  };
}

/**
 * Generates [lat, lng][] polygon coordinates covering the night side of Earth
 * for a given longitude window (e.g. [-180, 180], or shifted by ±360).
 */
export function buildNightPolygon(
  date: Date = new Date(),
  lngOffset = 0
): [number, number][] {
  const { subsolarLat, subsolarLng } = getSubsolarPoint(date);
  const decRad = subsolarLat * DEG;
  const tanDec = Math.tan(decRad);

  const curve: [number, number][] = [];
  const step = 2; // degrees

  for (let lng = -180; lng <= 180; lng += step) {
    const hourAngleRad = (lng - subsolarLng) * DEG;
    let lat: number;
    if (Math.abs(tanDec) < 1e-6) {
      // Equinox edge case
      lat = Math.cos(hourAngleRad) > 0 ? -85 : 85;
    } else {
      lat = Math.atan(-Math.cos(hourAngleRad) / tanDec) * RAD;
    }
    // Clamp gently inside Web Mercator visible bounds
    lat = Math.max(-85, Math.min(85, lat));
    curve.push([lat, lng + lngOffset]);
  }

  // Close the polygon on whichever pole is currently in night/polar darkness
  const nightPoleLat = subsolarLat >= 0 ? -85 : 85;
  return [
    ...curve,
    [nightPoleLat, 180 + lngOffset],
    [nightPoleLat, -180 + lngOffset],
  ];
}
