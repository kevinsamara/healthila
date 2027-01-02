import type { Metadata } from "next";
import { JsonLd } from "@/components/JsonLd";
import { ImlekLanding } from "@/components/imlek/ImlekLanding";
import { getProducts } from "@/lib/catalog";
import { isImlekParcel, isImlekProduct } from "@/lib/imlek";
import { daysUntil, occasionPage } from "@/lib/occasion-pages";

export const revalidate = 3600; // CRM edits dibust lewat /api/revalidate tag — interval ini cuma fallback

const page = occasionPage("imlek")!;

export const metadata: Metadata = {
  title: page.title,
  description: page.description,
  alternates: { canonical: "/imlek" },
};

/**
 * /imlek: Imlek 2027 landing. It shows the products ticked "Imlek" in
 * Healthila OS › Produk (lib/imlek), straight from web_products, so the page
 * changes as soon as a product is ticked or unticked.
 */
export default async function ImlekPage() {
  const all = await getProducts();
  const imlek = all.filter(isImlekProduct);
  // Gift boxes are often pre-order: show sold-out ones too (last), so the lineup is visible.
  const byStock = (a: (typeof all)[number], b: (typeof all)[number]) => Number(b.in_stock) - Number(a.in_stock) || a.sort_order - b.sort_order;
  const giftBoxes = imlek.filter((p) => p.section !== "parcel").sort(byStock);
  const imlekParcels = imlek.filter(isImlekParcel).sort(byStock);
  const parcels = all.filter((p) => p.section === "parcel" && p.in_stock);

  return (
    <>
      <ImlekLanding page={page} giftBoxes={giftBoxes} imlekParcels={imlekParcels} parcels={parcels} days={page.date ? daysUntil(page.date) : null} />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: page.tips.map((t) => ({ "@type": "Question", name: t.q, acceptedAnswer: { "@type": "Answer", text: t.a } })),
        }}
      />
    </>
  );
}
