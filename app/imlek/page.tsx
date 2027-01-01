import type { Metadata } from "next";
import { JsonLd } from "@/components/JsonLd";
import { ImlekLanding } from "@/components/imlek/ImlekLanding";
import { getProducts } from "@/lib/catalog";
import { isImlekParcel, isImlekProduct, LUCKY_FRUIT } from "@/lib/imlek";
import { daysUntil, occasionPage } from "@/lib/occasion-pages";

export const revalidate = 3600; // CRM edits dibust lewat /api/revalidate tag — interval ini cuma fallback

const page = occasionPage("imlek")!;

export const metadata: Metadata = {
  title: page.title,
  description: page.description,
  alternates: { canonical: "/imlek" },
};

/**
 * /imlek: Imlek 2027 landing. Everything on it comes from the live catalog
 * (web_products), so new gift boxes show up as soon as they are added in
 * Healthila OS: a category with "Imlek", the Imlek occasion, or "gift box" /
 * "Imlek" in the name (lib/imlek).
 */
export default async function ImlekPage() {
  const all = await getProducts();
  const imlek = all.filter(isImlekProduct);
  // Gift boxes are often pre-order: show sold-out ones too (last), so the lineup is visible.
  const giftBoxes = imlek.filter((p) => p.section !== "parcel").sort((a, b) => Number(b.in_stock) - Number(a.in_stock) || a.sort_order - b.sort_order);
  const parcels = all.filter((p) => p.section === "parcel" && p.in_stock);
  const imlekParcels = parcels.filter(isImlekParcel);
  const fruit = LUCKY_FRUIT.map((f) => ({
    ...f,
    items: all.filter((p) => p.section === "buah" && p.in_stock && p.photo_url && p.category === f.category && !isImlekProduct(p)).sort((a, b) => a.sort_order - b.sort_order),
  }));

  return (
    <>
      <ImlekLanding page={page} giftBoxes={giftBoxes} imlekParcels={imlekParcels} parcels={parcels} fruit={fruit} days={page.date ? daysUntil(page.date) : null} />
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
