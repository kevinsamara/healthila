import "server-only";
/**
 * Cek alamat checkout: rancu, kurang lengkap, atau nama tempat ada di beberapa
 * lokasi Google Maps. Salinan logika healthila-crm lib/shipping/addressCheck.ts
 * (pembeli dan admin melihat peringatan yang sama). SERVER-ONLY.
 */
export interface LatLng { lat: number; lng: number }

export function distanceM(a: LatLng, b: LatLng): number {
  const R = 6371000;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(s)));
}


// ── Kelengkapan alamat teks ────────────────────────────────────────────────
// Kelurahan Kota Malang, kecamatan + desa Kota Batu, kecamatan Kab. Malang dan
// desa yang sering dikirimi di pinggir kota.
const AREA_NAMES = [
  // Klojen
  "klojen", "bareng", "gading ?kasri", "kasin", "kauman", "kidul ?dalem", "oro[- ]?oro ?dowo", "penanggungan", "rampal ?celaket", "samaan", "sukoharjo",
  // Blimbing
  "blimbing", "arjosari", "balearjosari", "bunul ?rejo", "jodipan", "kesatrian", "pandanwangi", "polehan", "polowijen", "purwantoro", "purwodadi",
  // Kedungkandang
  "kedung ?kandang", "arjowinangun", "bumiayu", "buring", "cemoro ?kandang", "kota ?lama", "lesanpuro", "madyopuro", "mergosono", "sawojajar", "tlogowaru", "wonokoyo",
  // Lowokwaru
  "lowokwaru", "dinoyo", "jatimulyo", "ketawang ?gede", "merjosari", "mojolangu", "sumbersari", "tasikmadu", "tlogomas", "tulusrejo", "tunggulwulung", "tunjungsekar",
  // Sukun
  "sukun", "bakalan ?krajan", "bandulan", "bandungrejosari", "ciptomulyo", "gadang", "karang ?besuki", "kebonsari", "mulyorejo", "pisang ?candi", "tanjungrejo",
  // Kota Batu
  "bumiaji", "junrejo", "sisir", "ngaglik", "temas", "songgokerto", "pesanggrahan", "oro[- ]?oro ?ombo", "punten", "tulungrejo", "sidomulyo", "bulukerto",
  "gunungsari", "giripurno", "torongrejo", "beji", "mojorejo", "dadaprejo", "tlekung", "pendem", "sumberejo", "pandanrejo", "sumbergondo",
  // Kecamatan Kab. Malang
  "ampelgading", "bantur", "bululawang", "dampit", "dau", "donomulyo", "gedangan", "gondanglegi", "jabung", "kalipare", "karang ?ploso", "kasembon",
  "kepanjen", "kromengan", "lawang", "ngajum", "ngantang", "pagak", "pagelaran", "pakis", "pakisaji", "poncokusumo", "pujon", "singosari",
  "sumbermanjing", "sumberpucung", "tajinan", "tirtoyudo", "tumpang", "turen", "wagir", "wajak", "wonosari",
  // Desa pinggir kota yang sering dikirimi
  "landungsari", "mulyoagung", "tegalgondo", "kalisongo", "karangwidoro", "sitirejo", "pandanlandung", "jedong", "ardimulyo", "banjararum",
  "asrikaton", "saptorenggo", "ampeldento", "tunjungtirto", "kepuharjo", "girimoyo", "ngijo", "donowarih", "tawangargo", "sumbersekar",
  "petungsewu", "selorejo", "kucur", "candirenggo", "pagentan", "losari", "banjarejo", "ketindan", "toyomarto", "randuagung", "bedali",
  "kalirejo", "mangliawan", "pakiskembar", "bunut ?wetan", "kedungrejo", "kebonagung", "sukodadi",
];
const AREA_RE = new RegExp(
  `\\b(kel|kec|kelurahan|kecamatan|desa|ds)\\b|\\b65\\d{3}\\b|\\b(${AREA_NAMES.join("|")})\\b`,
  "i"
);

/** True kalau alamat teks menyebut kelurahan/kecamatan/desa atau kode pos. */
export function hasAreaName(address: string | null | undefined): boolean {
  return !!address && AREA_RE.test(address);
}


/** Tipe hasil Google yang berarti titik rumah/gedung/jalan bernomor. */
const PRECISE_TYPES = new Set(["street_address", "premise", "subpremise", "establishment", "point_of_interest", "plus_code_exact"]);
/** Tipe yang berarti Google hanya menemukan wilayah (desa/kecamatan/kota/jalan panjang). */
const AREA_TYPES = new Set(["locality", "sublocality", "sublocality_level_1", "sublocality_level_2", "sublocality_level_3", "sublocality_level_4",
  "administrative_area_level_1", "administrative_area_level_2", "administrative_area_level_3", "administrative_area_level_4",
  "administrative_area_level_5", "administrative_area_level_6", "administrative_area_level_7", "political", "postal_code", "plus_code", "route", "neighborhood", "colloquial_area"]);

function isPreciseResult(top: { geometry?: { location_type?: string }; partial_match?: boolean; types?: string[]; formatted_address?: string }): boolean {
  const lt = top.geometry?.location_type ?? "";
  const types = top.types ?? [];
  if (/^[23456789CFGHJMPQRVWX]{4,8}\+/i.test(top.formatted_address ?? "")) return false;
  if (top.partial_match) return types.some((t) => PRECISE_TYPES.has(t)) && (lt === "ROOFTOP" || lt === "RANGE_INTERPOLATED");
  if (lt === "ROOFTOP" || lt === "RANGE_INTERPOLATED") return true;
  if (types.some((t) => PRECISE_TYPES.has(t))) return true;
  if (types.length > 0 && types.every((t) => AREA_TYPES.has(t))) return false;
  return lt !== "APPROXIMATE";
}

// Bounding box covering Kota/Kabupaten Malang + Kota Batu (with margin).
export const MALANG_BOUNDS = {
  south: -8.55,
  west: 112.30,
  north: -7.70,
  east: 113.00,
};

/** Google Geocoding `bounds` param value (south,west|north,east). */
export const MALANG_BOUNDS_PARAM = `${MALANG_BOUNDS.south},${MALANG_BOUNDS.west}|${MALANG_BOUNDS.north},${MALANG_BOUNDS.east}`;

/** True when a coordinate falls within Malang Raya. */
export function isWithinMalang(lat: number, lng: number): boolean {
  return (
    lat >= MALANG_BOUNDS.south &&
    lat <= MALANG_BOUNDS.north &&
    lng >= MALANG_BOUNDS.west &&
    lng <= MALANG_BOUNDS.east
  );
}


/**
 * Append a Malang locality to an address that doesn't already name Malang/Batu,
 * so Google resolves the intended city. Idempotent-ish: never doubles it.
 */
export function biasAddressToMalang(address: string): string {
  const a = address.trim();
  if (/\bmalang\b|\bbatu\b/i.test(a)) return a;
  return `${a}, Malang, Jawa Timur, Indonesia`;
}

export interface AddressCandidate extends LatLng { name: string; address: string }
export interface AddressCheckResult {
  /** True = minta konfirmasi sebelum lanjut. */
  needsConfirm: boolean;
  reasons: string[];
  /** Lokasi-lokasi yang mungkin dimaksud (untuk dipilih). */
  candidates: AddressCandidate[];
  /** Hasil Google teratas (titik yang akan dipakai kalau lanjut). */
  top: (AddressCandidate & { precise: boolean }) | null;
}

// Kata umum yang bukan nama tempat.
const STOP = new Set([
  "jl", "jln", "jalan", "gg", "gang", "no", "nomor", "nomer", "blok", "block", "blk", "rt", "rw", "kav", "kavling", "lantai", "lt",
  "rumah", "kost", "kos", "kamar", "depan", "belakang", "samping", "sebelah", "dekat", "masuk", "pagar", "warna", "cat", "pintu",
  "kota", "kab", "kabupaten", "malang", "batu", "jawa", "timur", "jatim", "indonesia", "kec", "kecamatan", "kel", "kelurahan", "desa", "ds", "dusun",
  "perum", "perumahan", "residence", "residences", "regency", "cluster", "klaster", "griya", "graha", "villa", "vila", "town", "house",
  "raya", "utara", "selatan", "barat", "timur", "tengah", "baru", "indah", "permai", "asri", "green", "park", "city", "land", "garden",
  "apartemen", "apartment", "tower", "ruko", "komplek", "kompleks", "the", "and", "dan", "atau", "yang", "ini", "itu", "kak", "mas", "mbak", "bu", "pak",
]);

/** Kata nama tempat (bukan angka/kata umum), huruf kecil. */
export function placeWords(address: string): string[] {
  return [...new Set(
    address.toLowerCase().replace(/[^a-z0-9\s]/g, " ").split(/\s+/)
      .filter((w) => w.length >= 4 && !/\d/.test(w) && !STOP.has(w))
  )];
}

/** Nama perumahan/kompleks yang ditulis, untuk dicari di Google Places. */
export function estateName(address: string): string | null {
  const a = address.replace(/\s+/g, " ").trim();
  const m =
    a.match(/\b(?:perum(?:ahan)?|cluster|klaster|griya|graha|villa|vila|komplek(?:s)?|apartemen(?:t)?)\s+([a-z][a-z .'-]{2,40}?)(?=\s*(?:,|\bblo?k\b|\bblock\b|\bno\b|\bnomor\b|\d|$))/i) ??
    a.match(/\b([a-z][a-z .'-]{2,40}?\s(?:residence|residences|regency|town ?house|park|city|land|garden|hills?|village))\b/i);
  const name = m?.[1]?.replace(/\b(blok|block|blk|no)\b.*$/i, "").trim();
  return name && name.length >= 4 ? name : null;
}

const HOUSE_NO_RE = /\b(no\.?|nomor|nomer)\s*\d|\bbl?o?c?k\.?\s*[a-z]{0,2}\s*-?\s*\d|\b[a-z]{1,2}\s?-?\d{1,3}\b|\d{1,4}\s*[a-z]?\b/i;

interface GeoResult {
  formatted_address?: string;
  geometry?: { location?: { lat: number; lng: number }; location_type?: string };
  partial_match?: boolean;
  types?: string[];
}

/** Penilaian murni dari teks + hasil geocode + hasil Places (untuk tes). */
export function judgeAddress(address: string, geo: GeoResult[], places: AddressCandidate[]): AddressCheckResult {
  const reasons: string[] = [];
  const a = address.trim();
  const inMalang = geo.filter((g) => g.geometry?.location && isWithinMalang(g.geometry.location.lat, g.geometry.location.lng));
  const t = inMalang[0] ?? null;
  const top = t?.geometry?.location
    ? { name: "", address: t.formatted_address ?? "", lat: t.geometry.location.lat, lng: t.geometry.location.lng, precise: isPreciseResult(t) }
    : null;

  if (a.length < 15) reasons.push("Alamat terlalu pendek");
  if (!HOUSE_NO_RE.test(a)) reasons.push("Tidak ada nomor rumah atau blok");
  if (!hasAreaName(a)) reasons.push("Tidak ada kelurahan atau kecamatan");
  if (!top) reasons.push("Alamat tidak ditemukan di Google Maps");
  else if (!top.precise) reasons.push("Google hanya menemukan area, bukan rumahnya");

  // Nama tempat yang ditulis tidak muncul di hasil Google → kemungkinan tempat lain.
  const words = placeWords(a);
  if (top && words.length) {
    const f = top.address.toLowerCase();
    if (!words.some((w) => f.includes(w))) reasons.push(`Google menemukan "${shorten(top.address)}", nama tempat yang ditulis tidak cocok`);
  }

  // Lebih dari satu lokasi.
  const candidates: AddressCandidate[] = [];
  const push = (c: AddressCandidate) => {
    if (!candidates.some((x) => distanceM(x, c) < 400)) candidates.push(c);
  };
  for (const g of inMalang.slice(0, 5)) {
    const loc = g.geometry!.location!;
    push({ name: "", address: g.formatted_address ?? "", lat: loc.lat, lng: loc.lng });
  }
  for (const p of places) push(p);
  const est = estateName(a);
  const samePlaces = places.length;
  if (samePlaces > 1) reasons.push(`Ada ${samePlaces} tempat bernama "${est ?? words.join(" ")}" di Google Maps`);
  else if (inMalang.length > 1 && spread(inMalang) > 800) reasons.push("Google menemukan beberapa lokasi untuk alamat ini");

  // Hal kecil saja (mis. tanpa kelurahan tapi titik Google pasti dan cocok) tidak perlu konfirmasi.
  const serious = reasons.filter((r) => r !== "Tidak ada kelurahan atau kecamatan");
  return { needsConfirm: serious.length > 0, reasons, candidates: candidates.slice(0, 5), top };
}

function spread(gs: GeoResult[]): number {
  const pts = gs.map((g) => g.geometry!.location!);
  let max = 0;
  for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) max = Math.max(max, distanceM(pts[i]!, pts[j]!));
  return max;
}
const shorten = (s: string) => s.replace(/, (Jawa Timur|East Java).*$/i, "").slice(0, 70);

/** Panggil Google Geocoding (semua hasil) + Places Text Search (nama perumahan). */
export async function checkAddress(address: string): Promise<AddressCheckResult> {
  const key = process.env.GOOGLE_GEOCODE_API_KEY?.trim() || process.env.GOOGLE_MAPS_API_KEY?.trim() || "";
  const placesKey = process.env.GOOGLE_PLACES_API_KEY?.trim() || process.env.GOOGLE_MAPS_API_KEY?.trim() || "";
  const a = address.trim().slice(0, 300);
  if (!key || !a) return judgeAddress(a, [], []);

  let geo: GeoResult[] = [];
  try {
    const url = "https://maps.googleapis.com/maps/api/geocode/json?address=" + encodeURIComponent(biasAddressToMalang(a)) +
      "&region=id&components=country:ID&bounds=" + encodeURIComponent(MALANG_BOUNDS_PARAM) + "&key=" + encodeURIComponent(key);
    const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(6000) });
    const j = (await res.json().catch(() => null)) as { status?: string; results?: GeoResult[] } | null;
    if (j?.status === "OK") geo = j.results ?? [];
  } catch { /* lanjut tanpa geocode */ }

  const places: AddressCandidate[] = [];
  // Nama perumahan; kalau tidak ada nama jalan, pakai kata nama tempat (mis. "Bridgetown").
  const words = placeWords(a);
  const est = estateName(a) ?? (!/\b(jl|jln|jalan|gg|gang)\b/i.test(a) && words.length ? words.slice(0, 3).join(" ") : null);
  if (est && placesKey) {
    try {
      const res = await fetch("https://places.googleapis.com/v1/places:searchText", {
        method: "POST",
        cache: "no-store",
        signal: AbortSignal.timeout(6000),
        headers: {
          "Content-Type": "application/json",
          "X-Goog-Api-Key": placesKey,
          "X-Goog-FieldMask": "places.displayName,places.formattedAddress,places.location",
        },
        body: JSON.stringify({
          textQuery: `${est} Malang`,
          languageCode: "id",
          regionCode: "ID",
          pageSize: 10,
          locationRestriction: { rectangle: { low: { latitude: -8.55, longitude: 112.3 }, high: { latitude: -7.7, longitude: 113.0 } } },
        }),
      });
      if (res.ok) {
        const j = (await res.json()) as { places?: { displayName?: { text?: string }; formattedAddress?: string; location?: { latitude: number; longitude: number } }[] };
        const key0 = placeWords(est);
        for (const p of j.places ?? []) {
          const name = p.displayName?.text ?? "";
          const n = name.toLowerCase();
          // Hanya tempat yang namanya benar-benar memuat nama perumahan itu.
          if (!p.location || !key0.length || !key0.every((w) => n.includes(w))) continue;
          places.push({ name, address: p.formattedAddress ?? "", lat: p.location.latitude, lng: p.location.longitude });
        }
      } else {
        console.warn(`[address-check] places http=${res.status}`);
      }
    } catch { /* Places API mungkin belum aktif untuk key ini */ }
  }
  // Tempat dengan nama sama yang berjauhan (>400 m) dihitung terpisah.
  const distinct: AddressCandidate[] = [];
  for (const p of places) if (!distinct.some((d) => distanceM(d, p) < 400)) distinct.push(p);
  return judgeAddress(a, geo, distinct);
}
