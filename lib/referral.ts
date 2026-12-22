/**
 * Kode referral dari link berbagi (healthila.id/?ref=KODE). Disimpan di browser
 * 30 hari supaya terisi otomatis di keranjang. Hanya dipakai di sisi klien.
 */
const KEY = "healthila_ref";
const TTL_MS = 30 * 24 * 60 * 60 * 1000;

export function cleanReferral(raw: unknown): string {
  return String(raw ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 20);
}

export function storeReferral(code: string) {
  const c = cleanReferral(code);
  if (!c) return;
  try {
    localStorage.setItem(KEY, JSON.stringify({ code: c, at: Date.now() }));
  } catch {
    // not critical
  }
}

export function readStoredReferral(): string | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as { code?: string; at?: number };
    if (!v.code || !v.at || Date.now() - v.at > TTL_MS) return null;
    return cleanReferral(v.code) || null;
  } catch {
    return null;
  }
}

export function clearStoredReferral() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // not critical
  }
}
