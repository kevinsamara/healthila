"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { Gift, Plus } from "lucide-react";
import { rupiah } from "@/lib/format";
import { addItem, type CartItem } from "@/lib/cart";
import { getCartRedeemOffers, type CartRedeemOffer } from "./actions";

/**
 * Banner "Tebus Murah" di /keranjang. Muncul saat subtotal cart sudah lewat
 * threshold salah satu offer. Klik → push ke localStorage cart dgn flag
 * isRedeem=true + label "🎁 Tebus". Setelah placeOrder, markRedeemLines
 * server action stamp order_items.is_redeem=true di CRM.
 */
export function CartRedeemBanner({ cart }: { cart: CartItem[] }) {
  const [offers, setOffers] = useState<CartRedeemOffer[]>([]);
  const subtotal = cart.reduce((n, i) => n + i.qty * i.price, 0);

  useEffect(() => {
    if (!(subtotal > 0)) { setOffers([]); return; }
    let live = true;
    const t = setTimeout(() => {
      void getCartRedeemOffers(subtotal).then((d) => { if (live) setOffers(d); });
    }, 350);
    return () => { live = false; clearTimeout(t); };
  }, [subtotal]);

  // Hide offer yg sudah ditambahkan (anti-duplicate client-side)
  const addedKeys = new Set(cart.filter((c) => c.isRedeem).map((c) => c.productId));
  const visible = offers.filter((o) => !addedKeys.has(o.productId));
  if (visible.length === 0) return null;

  function pick(o: CartRedeemOffer) {
    addItem({
      productId: o.productId,
      packagingId: o.packagingId,
      slug: o.productSlug ?? o.productId,
      name: `🎁 Tebus: ${o.productName}`,
      variant: o.packagingName,
      unitLabel: o.packagingName,
      price: o.tebusPrice,
      photo: o.productPhoto,
      isRedeem: true,
      redeemOfferId: o.id,
    }, 1);
  }

  return (
    <div className="my-4 rounded-2xl bg-gradient-to-br from-amber-100 via-sun-100 to-coral-100 p-4 ring-1 ring-amber-300">
      <div className="mb-2 flex items-center gap-2">
        <Gift className="h-5 w-5 text-coral-700" strokeWidth={2.4} />
        <p className="font-bold text-leaf-900">🎁 Tebus Murah — berhak ambil!</p>
      </div>
      <p className="mb-3 text-xs text-leaf-900/80">
        Belanja Kakak sudah memenuhi syarat. Tebus produk berikut dengan harga spesial:
      </p>
      <div className="space-y-2">
        {visible.map((o) => (
          <button
            key={o.id}
            type="button"
            onClick={() => pick(o)}
            className="group flex w-full items-center gap-3 rounded-xl bg-white p-3 text-left ring-1 ring-amber-200 hover:bg-amber-50"
          >
            {o.productPhoto && (
              <Image src={o.productPhoto} alt="" width={48} height={48} className="h-12 w-12 shrink-0 rounded-lg object-cover" unoptimized />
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
            <span
              aria-label="Tambah tebus murah"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-coral-600 text-white ring-2 ring-white/60 transition group-hover:bg-coral-700"
            >
              <Plus className="h-5 w-5" strokeWidth={3} />
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
