import { env } from './env';

export type LatLng = { lat: number; lng: number };
export type Matrix = { durations: number[][]; distances: number[][] }; // seconds, meters

/** Pluggable routing provider. Add Google/Mapbox/ORS by implementing this interface. */
export interface RoutingProvider {
  name: string;
  approximate: boolean;
  matrix(points: LatLng[]): Promise<Matrix>;
  geometry(points: LatLng[]): Promise<[number, number][]>;
}

const fetchJson = async (url: string, timeoutMs = 8000) => {
  const res = await fetch(url, { signal: AbortSignal.timeout(timeoutMs), headers: { 'User-Agent': 'physio-pms/1.0' } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json() as Promise<any>; // eslint-disable-line @typescript-eslint/no-explicit-any
};

export function haversine(a: LatLng, b: LatLng) {
  const R = 6371000;
  const toRad = (x: number) => (x * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Fallback: straight-line distance × road factor at an average urban speed. Clearly approximate. */
export const fallbackProvider: RoutingProvider = {
  name: 'approximate',
  approximate: true,
  async matrix(points) {
    const ROAD_FACTOR = 1.35;
    const SPEED = 30 / 3.6; // 30 km/h in m/s
    const distances = points.map((a) => points.map((b) => haversine(a, b) * ROAD_FACTOR));
    return { distances, durations: distances.map((row) => row.map((d) => d / SPEED)) };
  },
  async geometry(points) {
    return points.map((p) => [p.lat, p.lng]);
  },
};

const osrmProvider: RoutingProvider = {
  name: 'osrm',
  approximate: false,
  async matrix(points) {
    const coords = points.map((p) => `${p.lng},${p.lat}`).join(';');
    const j = await fetchJson(`${env.osrmUrl}/table/v1/driving/${coords}?annotations=duration,distance`);
    if (j.code !== 'Ok') throw new Error(j.code);
    return { durations: j.durations, distances: j.distances };
  },
  async geometry(points) {
    const coords = points.map((p) => `${p.lng},${p.lat}`).join(';');
    const j = await fetchJson(`${env.osrmUrl}/route/v1/driving/${coords}?overview=full&geometries=geojson`);
    if (j.code !== 'Ok') throw new Error(j.code);
    return (j.routes[0].geometry.coordinates as [number, number][]).map(([lng, lat]) => [lat, lng]);
  },
};

export const routingProvider: RoutingProvider = env.routingProvider === 'osrm' ? osrmProvider : fallbackProvider;

/** Geocode a free-text address. Returns null when no geocoder is configured or reachable. */
export async function geocode(q: string): Promise<LatLng | null> {
  if (env.geocoder !== 'nominatim' || !q.trim()) return null;
  try {
    const j = await fetchJson(`${env.nominatimUrl}/search?format=json&limit=1&q=${encodeURIComponent(q)}`, 5000);
    return j[0] ? { lat: Number(j[0].lat), lng: Number(j[0].lon) } : null;
  } catch {
    return null;
  }
}
