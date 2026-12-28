/** Jarak & perkiraan waktu tiba untuk halaman lacak (bisa dipakai di server dan browser). */

const R_KM = 6371;
/** Jalan di kota tidak lurus: jarak garis lurus dikali faktor ini. */
export const ROAD_FACTOR = 1.35;
/** Kecepatan rata-rata motor kurir di kota (km/jam), termasuk lampu merah. */
export const AVG_SPEED_KMH = 24;

export function haversineKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Perkiraan jarak jalan (km, 1 desimal) dan menit tiba (dibulatkan ke atas, min 1). */
export function roadEstimate(from: { lat: number; lng: number }, to: { lat: number; lng: number }): { km: number; minutes: number } {
  const km = haversineKm(from, to) * ROAD_FACTOR;
  return { km: Math.round(km * 10) / 10, minutes: Math.max(1, Math.ceil((km / AVG_SPEED_KMH) * 60)) };
}

/** Arah (derajat, 0 = utara, searah jarum jam) dari a ke b. */
export function bearingDeg(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const y = Math.sin(toRad(b.lng - a.lng)) * Math.cos(toRad(b.lat));
  const x = Math.cos(toRad(a.lat)) * Math.sin(toRad(b.lat)) - Math.sin(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.cos(toRad(b.lng - a.lng));
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}
