"use client";

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import type { TrackData } from "@/lib/tracking/track";
import { WazeMap, type WazeRoute } from "@/lib/tracking/WazeMap";

/**
 * Lacak kiriman untuk pelanggan yang sudah login: tampilan ala Waze yang
 * mengikuti motor kurir Healthila, rute jalan ke alamat, dan perkiraan tiba.
 * Diperbarui tiap 10 detik selama pesanan diantar.
 */

const REFRESH_MS = 10_000;
const noop = () => () => {};
/** HP (layar sempit) langsung membuka peta layar penuh. */
const isNarrow = () => typeof window !== "undefined" && window.matchMedia("(max-width: 767px)").matches;

function agoText(iso: string, now: number): string {
  const s = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000));
  if (s < 45) return "baru saja";
  const m = Math.round(s / 60);
  if (m < 60) return `${m} menit lalu`;
  return `${Math.round(m / 60)} jam lalu`;
}

function clock(iso: string): string {
  return new Date(iso).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" });
}

export function LacakMap({ code, initial }: { code: string; initial: TrackData }) {
  const [data, setData] = useState<TrackData>(initial);
  const [route, setRoute] = useState<WazeRoute | null>(null);
  const [err, setErr] = useState("");
  const [now, setNow] = useState(() => Date.now());
  // Peta baru digambar di browser (layar penuh memakai portal ke <body>).
  const mounted = useSyncExternalStore(noop, () => true, () => false);
  const [full, setFull] = useState<boolean | null>(null);
  const fullscreen = full ?? (mounted && isNarrow());

  const load = useCallback(async () => {
    try {
      const r = await fetch(`/api/lacak/${encodeURIComponent(code)}`, { cache: "no-store" });
      if (r.status === 401) { window.location.reload(); return; }
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { setErr(j.error ?? "Gagal memuat posisi kurir."); return; }
      setErr(""); setData(j as TrackData);
      if ((j as TrackData).state === "diantar") {
        const rr = await fetch(`/api/lacak/${encodeURIComponent(code)}/rute`, { cache: "no-store" }).then((x) => x.json()).catch(() => null);
        setRoute((rr?.route ?? null) as WazeRoute | null);
      }
    } catch { setErr("Gagal terhubung. Cek sinyal lalu coba lagi."); }
  }, [code]);

  useEffect(() => {
    if (initial.state !== "diantar") return;
    const t = setTimeout(() => void load(), 0);
    return () => clearTimeout(t);
  }, [initial.state, load]);
  useEffect(() => {
    const t = setInterval(() => { setNow(Date.now()); if (!document.hidden) void load(); }, REFRESH_MS);
    return () => clearInterval(t);
  }, [load]);

  const courier = useMemo(() => data.last ? { ...data.last, label: "Kurir Healthila" } : null, [data.last]);
  const target = data.destKind === "toko" ? data.store ?? null : data.dest ?? null;
  const uji = data.code === "UJI";
  const statusText = data.last
    ? data.last.stale
      ? `Sinyal kurir terakhir ${agoText(data.last.at, now)}. Posisi bisa belum terbaru.`
      : `Kurir Healthila sedang mengantar · posisi diperbarui ${agoText(data.last.at, now)}`
    : "Kurir sudah berangkat. Menunggu posisi pertama dari HP kurir…";

  return (
    <div className="mx-auto max-w-2xl px-3 py-5">
      <div className="mb-3 flex items-center gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/kurir/logo-bulat.png" alt="" width={40} height={40} className="rounded-full" />
        <div>
          <h1 className="text-lg font-extrabold text-leaf-900">Lacak kiriman Healthila</h1>
          {data.code && <p className="text-sm text-muted">{uji ? "Perjalanan uji" : `Pesanan ${data.code}`}</p>}
        </div>
      </div>

      {err && <Box tone="bg-red-50">{err}</Box>}

      {data.state === "menunggu" && (
        <Box>
          <b>Kurir belum berangkat.</b>
          <p className="mt-1 text-sm text-muted">Posisi kurir muncul di sini begitu pesananmu mulai diantar. Halaman ini memperbarui sendiri.</p>
        </Box>
      )}
      {data.state === "terkirim" && (
        <Box tone="bg-leaf-50">
          <b>{uji ? "Perjalanan uji sudah selesai." : "Pesananmu sudah sampai."}</b>
          {data.deliveredAt && !uji && <p className="mt-1 text-sm">Diterima pukul {clock(data.deliveredAt)} WIB. Terima kasih sudah belanja di Healthila!</p>}
        </Box>
      )}
      {data.state === "batal" && <Box>Pesanan ini dibatalkan.</Box>}

      {data.state === "diantar" && (
        <>
          <p className="mb-2 text-sm text-muted">{statusText}</p>
          {courier && mounted && (
            <>
              {!fullscreen && (
                <button onClick={() => setFull(true)} className="mb-2 rounded-full bg-leaf-700 px-4 py-2 text-sm font-bold text-white">
                  ⛶ Buka layar penuh
                </button>
              )}
              <WazeMap
                key={fullscreen ? "penuh" : "biasa"}
                courier={courier} dest={target} destLabel={uji ? "Toko Healthila" : "Alamatmu"} route={route}
                fullscreen={fullscreen}
                onExit={fullscreen ? () => setFull(false) : undefined}
                topInfo={fullscreen ? statusText : undefined}
              />
            </>
          )}
          <p className="mt-2 text-xs text-muted">
            Waktu tiba adalah perkiraan. Kurir bisa mengantar beberapa pesanan dalam satu perjalanan, jadi rutenya mungkin mampir ke alamat lain dulu.
          </p>
        </>
      )}
    </div>
  );
}

function Box({ tone = "bg-white/80", children }: { tone?: string; children: React.ReactNode }) {
  return <div className={`rounded-2xl p-4 ring-1 ring-leaf-100 ${tone}`}>{children}</div>;
}
