import type { Metadata } from "next";
import { getDeliverySlots } from "@/lib/slots";
import { getHolidays } from "@/lib/holidays";
import { getBundles } from "@/lib/bundles";
import { getProducts, type Product } from "@/lib/catalog";
import { CartView, type BundleRule } from "./CartView";

export const metadata: Metadata = { title: "Keranjang", robots: { index: false } };

export default async function KeranjangPage() {
  const [slots, holidays, bundles, products] = await Promise.all([getDeliverySlots(), getHolidays(), getBundles(), getProducts()]);
  const bundleRules: Record<string, BundleRule> = {};
  for (const b of bundles) {
    bundleRules[b.id] = {
      max_qty_per_customer: b.max_qty_per_customer,
      min_companion_subtotal_idr: b.min_companion_subtotal_idr,
      min_companion_qty: b.min_companion_qty,
    };
  }
  // Rekomendasi "Mungkin Kamu Juga Suka": in-stock, bukan parcel/MTO (perlu
  // konsultasi), prefer hot & punya harga. CartView filter out yg sudah di cart.
  const recs: Product[] = products
    .filter((p) => p.in_stock && p.section !== "parcel" && !p.made_to_order && (p.price != null || p.packagings.length > 0))
    .sort((a, b) => Number(b.is_hot) - Number(a.is_hot) || a.sort_order - b.sort_order)
    .slice(0, 12);

  return (
    <div className="mx-auto max-w-[1400px] px-4 pt-6 pb-24 sm:px-8 sm:pt-8 lg:px-14 lg:pb-12">
      <CartView slots={slots} holidays={holidays} bundleRules={bundleRules} recs={recs} />
    </div>
  );
}
