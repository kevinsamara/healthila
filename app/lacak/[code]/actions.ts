"use server";

import { redirect } from "next/navigation";
import { clearSession, sessionToken } from "@/lib/session";
import { webRpc } from "@/lib/web-rpc";

/** Keluar lalu masuk lagi dengan nomor lain, kembali ke halaman lacak ini. */
export async function switchAccount(code: string) {
  const safe = /^[A-Za-z0-9_-]{34,35}$/.test(code) ? code : "";
  const token = await sessionToken();
  if (token) await webRpc("web_session_end", { p_token: token }).catch(() => undefined);
  await clearSession();
  redirect(safe ? `/masuk?next=${encodeURIComponent(`/lacak/${safe}`)}` : "/masuk");
}
