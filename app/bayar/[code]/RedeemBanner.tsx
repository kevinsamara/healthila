"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Gift } from "lucide-react";
import { rupiah } from "@/lib/format";
import { addRedeemTebus } from "./actions";

export type RedeemOffer = {
  id: string;
  productId: string;
  productName: string;
  productPhoto: string | null;
  packagingId: string | null;
  packagingName: string | null;
  tebusPrice: number;
  normalPrice: number;
  savings: number;
  label: string | null;
  maxPerOrder: number;
};

/**
 * Banner "Tebus Murah" — muncul di invoice preview /bayar/[code] saat
 * subtotal order sudah lewat threshold offer. Buyer klik → server action
 * tambahin line item ke order + rekalkulasi web_pay_amount QRIS.
 */
export function RedeemBanner({
  code, k, offers,
}: {
  code: string; k: string | null; offers: RedeemOffer[];
}) {
  const router = useRouter();
  const [busy, startTx] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  const [adding, setAdding] = useState<string | null>(null);

  if (offers.length === 0) return null;

  function pickOffer(offerId: string) {
    setErr(null); setAdding(offerId);
    startTx(async () => {
      const r = await addRedeemTebus(code, k, offerId);
      setAdding(null);
      if (!r.ok) { setErr(r.error); return; }
      router.refresh();
    });
  }

  return (
    <div className="mb-5 rounded-2xl bg-gradient-to-br from-amber-100 via-sun-100 to-coral-100 p-4 ring-1 ring-amber-300">
      <div className="mb-3 flex items-center gap-2">
        <Gift className="h-5 w-5 text-coral-700" strokeWidth={2.4} />
        <p className="font-bold text-leaf-900">🎁 Tebus Murah — berhak ambil!</p>
      </div>
      <p className="mb-3 text-xs text-leaf-900/80">
        Belanja Kakak sudah memenuhi syarat untuk menebus produk berikut dengan harga spesial:
      </p>
      <div className="space-y-2">
        {offers.map((o) => {
          const isAdding = adding === o.id && busy;
          return (
            <button
              key={o.id}
              onClick={() => pickOffer(o.id)}
              disabled={busy}
              className="flex w-full items-center gap-3 rounded-xl bg-white p-3 text-left ring-1 ring-amber-200 hover:bg-amber-50 disabled:opacity-60"
            >
              {o.productPhoto && (
                <img src={o.productPhoto} alt="" className="h-12 w-12 shrink-0 rounded-lg object-cover" />
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-ink">
                  {o.productName}
                  {o.packagingName && <span className="font-normal text-muted"> ({o.packagingName})</span>}
                </p>
                <p className="mt-0.5 text-xs">
                  <span className="text-muted line-through">{rupiah(o.normalPrice)}</span>
                  <span className="mx-1.5 font-bold text-coral-700">→ {rupiah(o.tebusPrice)}</span>
                  <span className="font-semibold text-leaf-700">hemat {rupiah(o.savings)}</span>
                </p>
              </div>
              <span className="shrink-0 rounded-full bg-coral-600 px-3 py-1.5 text-xs font-bold text-white">
                {isAdding ? "Menambah…" : "+ Tebus"}
              </span>
            </button>
          );
        })}
      </div>
      {err && <p className="mt-2 text-xs font-semibold text-red-700">{err}</p>}
    </div>
  );
}
