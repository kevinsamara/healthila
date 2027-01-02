import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { getProducts, type Product } from "@/lib/catalog";
import { isNatalParcel } from "@/lib/natal";
import { imlekSeason, isImlekProduct } from "@/lib/imlek";
import { daysUntil, OCCASION_PAGES } from "@/lib/occasion-pages";
import { OCCASIONS } from "@/lib/occasions";

/**
 * What makes up a moment's own collection. Imlek is the /imlek page: every
 * Imlek product, gift boxes (section buah) and parcels, sold out or coming
 * soon included, like the page itself. Other moments: their tagged parcels.
 */
function collectionOf(key: string, parcels: Product[], imlek: Product[]) {
  if (key === "imlek") return imlek;
  return parcels.filter((p) => (key === "natal" ? isNatalParcel(p) : p.occasions.includes(key)));
}

/**
 * Cards linking to the occasion landing pages (/hampers/[momen], /imlek). Only moments
 * with their own collection are shown — a moment without tagged parcels would
 * land on the generic parcel range. Tag parcels in Healthila OS and the card
 * appears by itself.
 */
export async function OtherOccasions({ current, parcels }: { current?: string; parcels: Product[] }) {
  const imlek = current === "imlek" ? [] : (await getProducts()).filter(isImlekProduct);
  const moments = OCCASION_PAGES.filter((p) => p.key !== current)
    .map((page) => ({ page, items: collectionOf(page.key, parcels, imlek) }))
    .filter((m) => m.items.length > 0)
    // During the Imlek campaign its card comes first.
    .sort((a, b) => Number(imlekSeason() && b.page.key === "imlek") - Number(imlekSeason() && a.page.key === "imlek"));
  if (!moments.length) return null;
  const single = moments.length === 1;

  return (
    <section className="mt-14">
      <div className="text-center">
        <h2 className="text-2xl font-extrabold text-ink sm:text-3xl">{current ? "Hampers untuk momen lainnya" : "Hampers per momen"}</h2>
        <p className="mt-1.5 text-sm text-muted">Koleksi khusus tiap momen, lengkap dengan kartu ucapan gratis.</p>
      </div>
      <div className={single ? "mx-auto mt-6 max-w-2xl" : "mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3"}>
        {moments.map(({ page, items }) => {
          const Icon = OCCASIONS.find((o) => o.key === page.key)?.icon;
          const photo = items.find((p) => p.photo_url)?.photo_url;
          const days = page.date ? daysUntil(page.date) : null;
          return (
            <Link
              key={page.key}
              href={page.key === "imlek" ? "/imlek" : `/hampers/${page.key}`}
              className={`group relative block aspect-[16/10] overflow-hidden rounded-3xl bg-gradient-to-br ${page.gradient} text-white shadow-sm ring-1 ring-black/5 transition hover:-translate-y-1 hover:shadow-xl hover:shadow-leaf-900/15`}
            >
              {photo && (
                <Image
                  src={photo}
                  alt=""
                  fill
                  sizes={single ? "(min-width: 672px) 672px, 100vw" : "(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 100vw"}
                  className="object-cover transition duration-500 group-hover:scale-105"
                />
              )}
              <span className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-black/0" aria-hidden />
              <span className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-5 sm:p-6">
                <span className="min-w-0">
                  {days != null && days >= 0 ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-sun-400 px-3 py-1 text-xs font-bold text-leaf-900">
                      {Icon && <Icon className="h-3.5 w-3.5" aria-hidden />}
                      {days === 0 ? "Hari ini!" : `${days} hari lagi`}
                    </span>
                  ) : (
                    Icon && (
                      <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/20 backdrop-blur">
                        <Icon className="h-4 w-4" aria-hidden />
                      </span>
                    )
                  )}
                  <span className="mt-2 block text-2xl leading-tight font-extrabold sm:text-3xl">{page.h1}</span>
                  <span className="mt-0.5 block text-sm text-white/85">
                    {items.length} pilihan {page.key === "imlek" ? (items.some((p) => p.section === "parcel") ? "gift box & parcel" : "gift box") : "parcel"}
                  </span>
                </span>
                <span className="flex h-11 shrink-0 items-center gap-1.5 rounded-full bg-white px-4 text-sm font-bold text-leaf-900 transition group-hover:bg-sun-300">
                  Lihat koleksi
                  <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" aria-hidden />
                </span>
              </span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
