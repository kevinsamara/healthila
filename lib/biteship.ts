import "server-only";

/**
 * Biteship integration — instant courier rates (GoSend, GrabExpress, Borzo,
 * Paxel, Lalamove). API docs: https://biteship.com/en/docs/api.
 *
 * MVP scope: quote only. Admin masih book manual lewat app ojol setelah
 * buyer checkout. Weight dihitung dari cart items (basePerUnit kalau ada,
 * else parse "500gr"/"1kg" dari variant, else fallback 500g/item), clamp
 * ke [500g, 20kg].
 */

export type InstantRate = {
  /** Biteship courier_code: "gojek" | "grab" | "borzo" | "paxel" | "lalamove" | … */
  courierCode: string;
  /** Biteship courier_service_code: "instant" | "same_day" | … */
  serviceCode: string;
  /** Display name, e.g. "GoSend Instant" */
  label: string;
  /** Idr. */
  price: number;
  /** "40 menit" / "same day" / null. */
  duration: string | null;
};

export type RateItem = {
  /** Berat total order dalam gram. Biteship cap untuk instant: 20.000g (20kg). */
  weightGrams: number;
};

const BASE = "https://api.biteship.com";
const INSTANT_COURIERS = ["gojek", "grab", "borzo", "paxel", "lalamove"].join(",");

export async function fetchInstantRates(
  destination: { lat: number; lng: number },
  items: RateItem,
): Promise<InstantRate[]> {
  const key = process.env.BITESHIP_API_KEY;
  const originLat = Number(process.env.BITESHIP_PICKUP_LAT);
  const originLng = Number(process.env.BITESHIP_PICKUP_LNG);
  if (!key || !Number.isFinite(originLat) || !Number.isFinite(originLng)) {
    return [];
  }
  try {
    const res = await fetch(`${BASE}/v1/rates/couriers`, {
      method: "POST",
      headers: { Authorization: key, "Content-Type": "application/json" },
      body: JSON.stringify({
        origin_latitude: originLat,
        origin_longitude: originLng,
        destination_latitude: destination.lat,
        destination_longitude: destination.lng,
        couriers: INSTANT_COURIERS,
        items: [{ name: "Order Healthila", weight: items.weightGrams, quantity: 1 }],
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) {
      console.error("[biteship]", res.status, await res.text().catch(() => ""));
      return [];
    }
    const data = (await res.json()) as { pricing?: BiteshipPricing[] };
    return (data.pricing ?? [])
      .filter((p) => p.type === "instant" || p.type === "same_day")
      .map((p) => ({
        courierCode: p.courier_code,
        serviceCode: p.courier_service_code,
        label: `${p.courier_name} ${p.courier_service_name}`.replace(/\s+/g, " ").trim(),
        price: p.price,
        duration: p.duration || null,
      }))
      // Cheapest first for each courier; dedup by courier when they return multiple tiers.
      .sort((a, b) => a.price - b.price);
  } catch (e) {
    console.error("[biteship]", e instanceof Error ? e.message : e);
    return [];
  }
}

type BiteshipPricing = {
  courier_name: string;
  courier_code: string;
  courier_service_name: string;
  courier_service_code: string;
  price: number;
  duration: string | null;
  /** "instant" | "same_day" | "regular" | "cargo" … */
  type: string;
};

/**
 * Geocode alamat free-text ke lat/lng via Google Maps Geocoding API.
 * Fallback null kalau tidak ditemukan.
 */
export async function geocodeAddress(address: string): Promise<{ lat: number; lng: number } | null> {
  const key = process.env.GOOGLE_MAPS_API_KEY;
  if (!key || address.trim().length < 8) return null;
  try {
    const url = new URL("https://maps.googleapis.com/maps/api/geocode/json");
    url.searchParams.set("address", address.trim());
    url.searchParams.set("region", "id");
    url.searchParams.set("key", key);
    const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(6000) });
    if (!res.ok) return null;
    const data = (await res.json()) as { status: string; results?: Array<{ geometry: { location: { lat: number; lng: number } } }> };
    if (data.status !== "OK" || !data.results?.length) return null;
    const { lat, lng } = data.results[0].geometry.location;
    return { lat, lng };
  } catch {
    return null;
  }
}

/**
 * Estimasi berat total cart dalam gram.
 * Heuristik urut:
 * 1. item.basePerUnit (kg per cart unit) × qty → yang paling akurat
 * 2. parse variant text ("500gr", "1kg", "2 kg") × qty
 * 3. fallback 500g per unit
 * Clamp final [500, 20000].
 */
export function estimateCartWeightGrams(
  items: Array<{ qty: number; variant?: string | null; basePerUnit?: number | null }>,
): number {
  let total = 0;
  for (const i of items) {
    if (i.basePerUnit && i.basePerUnit > 0) {
      total += i.qty * i.basePerUnit * 1000;
      continue;
    }
    const parsed = parseWeightFromText(i.variant ?? "");
    if (parsed != null) {
      total += i.qty * parsed;
      continue;
    }
    total += i.qty * 500;
  }
  return Math.max(500, Math.min(20000, Math.round(total)));
}

function parseWeightFromText(text: string): number | null {
  const m = text.toLowerCase().match(/(\d+(?:[.,]\d+)?)\s*(kg|kilogram|gr|gram|g)\b/);
  if (!m) return null;
  const n = Number(m[1].replace(",", "."));
  if (!Number.isFinite(n)) return null;
  const unit = m[2];
  return unit.startsWith("k") ? n * 1000 : n;
}
