import "server-only";
import { decodePolyline } from "./polyline";
import { haversineKm } from "./geo";

/**
 * Rute jalan kurir → tujuan untuk tampilan ala Waze, dari Google Routes API
 * (Compute Routes, mode DRIVE = SKU Essentials). Hasil disimpan sebentar per
 * tujuan supaya tidak dihitung ulang tiap kali halaman diperbarui: dihitung
 * lagi hanya kalau kurir sudah pindah > 150 m dari titik awal rute terakhir
 * atau rute sudah lebih dari 2 menit.
 */

type Pt = { lat: number; lng: number };
export interface RoadRoute { coords: [number, number][]; meters: number; seconds: number | null; from: Pt; at: number }

const cache = new Map<string, RoadRoute>();
const MAX_AGE_MS = 120_000;
const MOVE_M = 150;

function key(dest: Pt): string { return `${dest.lat.toFixed(5)},${dest.lng.toFixed(5)}`; }

export async function roadRoute(from: Pt, dest: Pt): Promise<RoadRoute | null> {
  const k = key(dest);
  const hit = cache.get(k);
  if (hit && Date.now() - hit.at < MAX_AGE_MS && haversineKm(hit.from, from) * 1000 < MOVE_M) return hit;
  const apiKey = process.env.GOOGLE_MAPS_API_KEY?.trim();
  if (!apiKey) return null;
  try {
    const res = await fetch("https://routes.googleapis.com/directions/v2:computeRoutes", {
      method: "POST", cache: "no-store",
      headers: {
        "Content-Type": "application/json", "X-Goog-Api-Key": apiKey,
        "X-Goog-FieldMask": "routes.distanceMeters,routes.duration,routes.polyline.encodedPolyline",
      },
      body: JSON.stringify({
        origin: { location: { latLng: { latitude: from.lat, longitude: from.lng } } },
        destination: { location: { latLng: { latitude: dest.lat, longitude: dest.lng } } },
        travelMode: "DRIVE", routingPreference: "TRAFFIC_UNAWARE",
      }),
    });
    if (!res.ok) { console.warn(`[lacak] routes http=${res.status}`); return null; }
    const j = (await res.json()) as { routes?: { distanceMeters?: number; duration?: string; polyline?: { encodedPolyline?: string } }[] };
    const r = j.routes?.[0];
    if (!r?.polyline?.encodedPolyline) return null;
    const sec = r.duration ? parseInt(r.duration.replace(/s$/, ""), 10) : NaN;
    const out: RoadRoute = { coords: decodePolyline(r.polyline.encodedPolyline), meters: r.distanceMeters ?? 0, seconds: Number.isFinite(sec) ? sec : null, from, at: Date.now() };
    cache.set(k, out);
    if (cache.size > 300) cache.delete(cache.keys().next().value!);
    return out;
  } catch {
    return null;
  }
}
