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
  /** Nilai total cart (IDR), untuk insurance calculation Biteship. */
  valueIdr: number;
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
  if (!key) {
    console.warn("[biteship] BITESHIP_API_KEY not set — skipping quote");
    return [];
  }
  if (!Number.isFinite(originLat) || !Number.isFinite(originLng)) {
    console.warn("[biteship] BITESHIP_PICKUP_LAT/LNG not set or invalid — skipping quote");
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
        items: [
          {
            name: "Order Healthila",
            value: Math.max(1, Math.round(items.valueIdr)),
            weight: items.weightGrams,
            quantity: 1,
          },
        ],
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) {
      console.error("[biteship] rate request failed", res.status, await res.text().catch(() => ""));
      return [];
    }
    const data = (await res.json()) as { pricing?: BiteshipPricing[] };
    const all = data.pricing ?? [];
    // Awalnya filter ketat ke instant|same_day — tapi sebagian courier Biteship
    // pakai service_type berbeda (misal "scheduled", "express"). Kita loose:
    // kalau salah satu field type/service_type mengandung "instant"/"same"/"express",
    // atau courier_code ∈ daftar instant kita, di-include semua.
    const instant = all
      .filter((p) => {
        const typeStr = `${p.type ?? ""} ${p.service_type ?? ""}`.toLowerCase();
        if (/instant|same|express|hour/.test(typeStr)) return true;
        return INSTANT_COURIERS.split(",").includes(p.courier_code);
      })
      .map((p) => ({
        courierCode: p.courier_code,
        serviceCode: p.courier_service_code,
        label: `${p.courier_name} ${p.courier_service_name}`.replace(/\s+/g, " ").trim(),
        price: p.price,
        duration: p.duration || null,
      }))
      .sort((a, b) => a.price - b.price);
    if (all.length === 0) {
      console.warn("[biteship] empty pricing[]", { origin: [originLat, originLng], destination, weight: items.weightGrams, value: items.valueIdr });
    } else if (instant.length === 0) {
      const samples = all.slice(0, 5).map((p) => `${p.courier_code}/${p.courier_service_code}[${p.type}]`).join(", ");
      console.warn("[biteship] no instant found;", all.length, "total pricing. samples:", samples);
    } else {
      console.info("[biteship] returned", instant.length, "instant rates (of", all.length, "total) for", destination);
    }
    return instant;
  } catch (e) {
    console.error("[biteship] fetch exception", e instanceof Error ? e.message : e);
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
  /** Alternate type field some versions of the API return. */
  service_type?: string;
};

export type GeocodedAddress = {
  lat: number;
  lng: number;
  /** Google locality (kota), misal "Malang City" / "Surabaya". */
  city: string | null;
  /** Google administrative_area_level_1 (provinsi), misal "East Java". */
  province: string | null;
};

/**
 * Geocode alamat free-text ke lat/lng + city/province via Google Maps
 * Geocoding API. Fallback null kalau tidak ditemukan.
 */
export async function geocodeAddress(address: string): Promise<GeocodedAddress | null> {
  // Pakai dedicated server-side key (tanpa HTTP referrer restriction, scope
  // ke Geocoding API saja). Fallback ke GOOGLE_MAPS_API_KEY supaya projek
  // yang belum di-split tidak langsung putus.
  const geocodeKey = process.env.GOOGLE_GEOCODE_API_KEY?.trim();
  const mapsKey = process.env.GOOGLE_MAPS_API_KEY?.trim();
  const key = geocodeKey || mapsKey;
  const keySource = geocodeKey ? "GOOGLE_GEOCODE_API_KEY" : mapsKey ? "GOOGLE_MAPS_API_KEY (fallback)" : "none";
  if (!key) {
    console.warn("[geocode] neither GOOGLE_GEOCODE_API_KEY nor GOOGLE_MAPS_API_KEY set");
    return null;
  }
  console.info("[geocode] using", keySource, "key suffix:", key.slice(-6));
  if (address.trim().length < 8) return null;
  try {
    const url = new URL("https://maps.googleapis.com/maps/api/geocode/json");
    url.searchParams.set("address", address.trim());
    url.searchParams.set("region", "id");
    url.searchParams.set("key", key);
    const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(6000) });
    if (!res.ok) {
      console.error("[geocode] Google HTTP", res.status);
      return null;
    }
    const data = (await res.json()) as {
      status: string;
      error_message?: string;
      results?: Array<{
        geometry: { location: { lat: number; lng: number } };
        address_components?: Array<{ long_name: string; short_name: string; types: string[] }>;
      }>;
    };
    if (data.status !== "OK" || !data.results?.length) {
      console.warn("[geocode] Google status", data.status, data.error_message ?? "", "for:", address.trim().slice(0, 80));
      return null;
    }
    const r = data.results[0];
    const { lat, lng } = r.geometry.location;
    const comp = r.address_components ?? [];
    const pick = (type: string) => comp.find((c) => c.types.includes(type))?.long_name ?? null;
    const city = pick("locality") ?? pick("administrative_area_level_2");
    const province = pick("administrative_area_level_1");
    return { lat, lng, city, province };
  } catch (e) {
    console.error("[geocode] exception", e instanceof Error ? e.message : e);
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
