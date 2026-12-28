import "server-only";
import { webRpc } from "@/lib/web-rpc";
import { sessionToken } from "@/lib/session";
import { roadEstimate } from "./geo";

/**
 * Data halaman lacak kurir (healthila.id/lacak/<kode>). RPC web_track_get
 * (healthila-crm migrasi 0226) hanya memberi posisi kurir kalau nomor WhatsApp
 * yang login adalah nomor pemesan atau penerima order itu.
 */

type Pt = { lat: number; lng: number };
export type TrackState = "perlu_login" | "tidak_dikenal" | "bukan_pemilik" | "menunggu" | "diantar" | "terkirim" | "batal";
export interface TrackData {
  state: TrackState;
  code?: string | null;
  deliveredAt?: string | null;
  last?: { lat: number; lng: number; at: string; heading: number | null; speed: number | null; stale: boolean } | null;
  store?: Pt | null;
  dest?: Pt | null;
  destKind?: "alamat" | "toko";
  estimate?: { km: number; minutes: number } | null;
}

/** Posisi terakhir lebih tua dari ini ditandai "sinyal hilang". */
const STALE_AFTER_MS = 5 * 60_000;

type Raw = {
  state: TrackState; code?: string | null; delivered_at?: string | null; dest_kind?: "alamat" | "toko";
  last?: { lat: number; lng: number; at: string; heading: number | null; speed: number | null } | null;
  store?: Pt | null; dest?: Pt | null;
};

export function isTrackCode(code: string): boolean {
  return /^[A-Za-z0-9_-]{34,35}$/.test(code);
}

export async function loadTrack(code: string): Promise<TrackData> {
  if (!isTrackCode(code)) return { state: "tidak_dikenal" };
  const token = await sessionToken();
  if (!token) return { state: "perlu_login" };
  const raw = await webRpc<Raw | null>("web_track_get", { p_token: token, p_code: code });
  if (!raw) return { state: "tidak_dikenal" };
  const last = raw.last ? { ...raw.last, stale: Date.now() - new Date(raw.last.at).getTime() > STALE_AFTER_MS } : null;
  const target = raw.dest_kind === "toko" ? raw.store ?? null : raw.dest ?? null;
  return {
    state: raw.state,
    code: raw.code ?? null,
    deliveredAt: raw.delivered_at ?? null,
    last,
    store: raw.store ?? null,
    dest: raw.dest ?? null,
    destKind: raw.dest_kind,
    estimate: last && target ? roadEstimate(last, target) : null,
  };
}
