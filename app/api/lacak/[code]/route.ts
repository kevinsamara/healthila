import { NextResponse } from "next/server";
import { loadTrack } from "@/lib/tracking/track";

export const dynamic = "force-dynamic";

/** GET /api/lacak/<kode> — data peta lacak untuk pelanggan yang sudah login. */
export async function GET(_req: Request, ctx: RouteContext<"/api/lacak/[code]">) {
  const { code } = await ctx.params;
  try {
    const data = await loadTrack(code);
    return NextResponse.json(data, { status: data.state === "perlu_login" ? 401 : 200, headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Gagal memuat posisi kurir" }, { status: 500, headers: { "Cache-Control": "no-store" } });
  }
}
