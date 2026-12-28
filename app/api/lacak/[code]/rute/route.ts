import { NextResponse } from "next/server";
import { loadTrack } from "@/lib/tracking/track";
import { roadRoute } from "@/lib/tracking/route";

export const dynamic = "force-dynamic";

/** GET /api/lacak/<kode>/rute — rute jalan kurir → alamat (Google Routes, di-cache sebentar). */
export async function GET(_req: Request, ctx: RouteContext<"/api/lacak/[code]/rute">) {
  const { code } = await ctx.params;
  const headers = { "Cache-Control": "no-store" };
  try {
    const t = await loadTrack(code);
    if (t.state === "perlu_login") return NextResponse.json({ route: null }, { status: 401, headers });
    const target = t.destKind === "toko" ? t.store : t.dest;
    if (t.state !== "diantar" || !t.last || !target) return NextResponse.json({ route: null }, { headers });
    const r = await roadRoute(t.last, target);
    return NextResponse.json({ route: r ? { coords: r.coords, meters: r.meters, seconds: r.seconds } : null }, { headers });
  } catch {
    return NextResponse.json({ route: null }, { headers });
  }
}
