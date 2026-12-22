"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Clock, Zap } from "lucide-react";
import { rupiah } from "@/lib/format";

/**
 * "Flash sale soon" marks for products on the flash-sale list while their
 * window has not started (lib/catalog flashSoon). Times are Jakarta time.
 * Both hide once the window starts; the notice also refreshes the page so the
 * flash price takes over.
 */

const TZ = { timeZone: "Asia/Jakarta" } as const;
const dayOf = (d: Date) => d.toLocaleDateString("en-CA", TZ);
const clock = (d: Date) => d.toLocaleTimeString("id-ID", { ...TZ, hour: "2-digit", minute: "2-digit" });

/** "hari ini 08.00" / "besok 08.00" / "Sen, 28 Des 08.00". */
function whenLabel(at: string, now = new Date()) {
  const start = new Date(at);
  const time = clock(start);
  if (dayOf(start) === dayOf(now)) return `hari ini ${time}`;
  if (dayOf(start) === dayOf(new Date(now.getTime() + 86_400_000))) return `besok ${time}`;
  return `${start.toLocaleDateString("id-ID", { ...TZ, weekday: "short", day: "numeric", month: "short" })} ${time}`;
}

/** Milliseconds left until `target`, ticking on the client only (null on the server and first render). */
function useLeft(target: string, everyMs: number) {
  const [left, setLeft] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setLeft(Math.max(0, Date.parse(target) - Date.now()));
    tick();
    const id = setInterval(tick, everyMs);
    return () => clearInterval(id);
  }, [target, everyMs]);
  return left;
}

/** Strip at the bottom of a product thumbnail: "⚡ Flash sale besok 08.00". */
export function FlashSoonTag({ startsAt, compact = false }: { startsAt: string; compact?: boolean }) {
  const left = useLeft(startsAt, 30_000);
  if (left === 0) return null;
  return (
    <span
      suppressHydrationWarning
      className={`absolute inset-x-0 bottom-0 flex items-center justify-center gap-1 bg-coral-500/95 text-center font-bold text-white ${
        compact ? "py-0.5 text-[9px]" : "py-1.5 text-[11px] sm:text-xs"
      }`}
    >
      <Zap className={`${compact ? "h-2.5 w-2.5" : "h-3 w-3"} shrink-0 fill-sun-400 text-sun-400`} />
      Flash sale {whenLabel(startsAt)}
    </span>
  );
}

/** "14 jam 32 menit" / "32 menit 10 detik" / "2 hari 3 jam". */
function leftLabel(ms: number) {
  const sec = Math.floor(ms / 1000);
  const d = Math.floor(sec / 86400);
  const h = Math.floor((sec % 86400) / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (d > 0) return `${d} hari ${h} jam`;
  if (h > 0) return `${h} jam ${m} menit`;
  return `${m} menit ${s} detik`;
}

/** Product page notice: the flash sale starts in X, at what price, so shoppers can wait for it. */
export function FlashSoonNotice({
  startsAt,
  endsAt,
  price,
  promoPrice,
  unit,
}: {
  startsAt: string;
  endsAt: string | null;
  price: number;
  promoPrice: number;
  unit: string | null;
}) {
  const router = useRouter();
  const left = useLeft(startsAt, 1000);
  const refreshed = useRef(false);
  useEffect(() => {
    if (left === 0 && !refreshed.current) {
      refreshed.current = true;
      router.refresh();
    }
  }, [left, router]);
  if (left === 0) return null;
  const pct = Math.round((1 - promoPrice / price) * 100);
  const window = `${whenLabel(startsAt)}${endsAt ? `–${clock(new Date(endsAt))}` : ""} WIB`;
  return (
    <div className="mt-4 overflow-hidden rounded-2xl ring-1 ring-coral-500/40">
      <div className="flex items-center gap-2 bg-coral-500 px-4 py-2 text-white">
        <Zap className="h-4 w-4 shrink-0 fill-sun-400 text-sun-400" />
        <span className="text-sm font-extrabold tracking-wide uppercase">Produk ini masuk Flash Sale</span>
      </div>
      <div className="bg-coral-500/5 px-4 py-3">
        <p className="flex flex-wrap items-center gap-x-1.5 text-base font-bold text-ink">
          <Clock className="h-4 w-4 shrink-0 text-coral-500" />
          Mulai{" "}
          <span suppressHydrationWarning className="tabular-nums text-coral-500">
            {left == null ? whenLabel(startsAt) : `${leftLabel(left)} lagi`}
          </span>
        </p>
        <p className="mt-1 text-sm text-ink">
          Harga flash sale <span className="font-extrabold text-coral-500">{rupiah(promoPrice)}</span>
          {unit ? <span className="text-muted"> / {unit}</span> : null}{" "}
          <span className="text-muted line-through">{rupiah(price)}</span>
          {pct > 0 && <span className="ml-1 font-bold text-coral-500">-{pct}%</span>}
        </p>
        <p suppressHydrationWarning className="mt-1 text-xs text-muted">
          Berlaku {window}.
        </p>
      </div>
    </div>
  );
}
