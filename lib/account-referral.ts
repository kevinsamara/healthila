import "server-only";
import { sessionToken } from "./session";
import { webRpc } from "./web-rpc";

/** Kode referral milik pembeli yang login (healthila-crm 0209). Kode dibuat otomatis kalau belum ada. */
export type MyReferral = {
  code: string;
  enabled: boolean;
  referrerPoints: number;
  referredPoints: number;
  invited: number;
  rewarded: number;
};

export async function getMyReferral(): Promise<MyReferral | null> {
  const token = await sessionToken();
  if (!token) return null;
  try {
    const r = await webRpc<{ ok: boolean; code: string | null; enabled: boolean; referrer_points: number; referred_points: number; invited: number; rewarded: number }>(
      "web_my_referral",
      { p_session_token: token },
    );
    if (!r?.ok || !r.code) return null;
    return {
      code: r.code,
      enabled: r.enabled !== false,
      referrerPoints: Number(r.referrer_points) || 0,
      referredPoints: Number(r.referred_points) || 0,
      invited: Number(r.invited) || 0,
      rewarded: Number(r.rewarded) || 0,
    };
  } catch {
    // Sebelum migrasi 0209 terpasang: kartu referral tidak tampil.
    return null;
  }
}
