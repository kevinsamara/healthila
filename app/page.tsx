import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { AboutHealthila } from "@/components/AboutHealthila";
import { ArticleCard } from "@/components/ArticleCard";
import { BulkSection } from "@/components/BulkSection";
import { FlashStrip } from "@/components/FlashStrip";
import { HeroCarousel, type HeroPhoto, type HeroSlide } from "@/components/HeroCarousel";
import { CtaBand, SectionTitle, Testimonials, WhyHealthila } from "@/components/HomeSections";
import { HowToOrder } from "@/components/HowToOrder";
import { HotAndFlash } from "@/components/HotAndFlash";
import { ProductCard } from "@/components/ProductCard";
import { HomeFaq } from "@/components/HomeFaq";
import { getArticles } from "@/lib/articles";
import { bundleSaving, getBundles, type Bundle } from "@/lib/bundles";
import { rupiah } from "@/lib/format";
import { NEW_YEAR, newYearArrived, newYearSeason } from "@/lib/new-year";
import { displayPrice, parcelStartPrice } from "@/lib/price";
import { getProducts, getUpcomingFlash, promoRunning, type Product } from "@/lib/catalog";
import { getHeroSlides, type HeroSlideRow } from "@/lib/hero-slides";
import { waLink, type SectionKey } from "@/lib/site";
import { Citrus, CupSoda, ShoppingBasket } from "lucide-react";
import { DynIcon } from "@/lib/icons";
import { isNatalParcel } from "@/lib/natal";
import { IMLEK, imlekArrived, imlekSeason, isImlekProduct } from "@/lib/imlek";
import { imlekSerif } from "@/lib/imlek-font";

export const revalidate = 3600;

// Root needs an explicit canonical: the layout's "./" resolves to "/index" here.
export const metadata: Metadata = { alternates: { canonical: "/" } };

export default async function Home() {
  const [all, articles, bundles, slideRows] = await Promise.all([getProducts(), getArticles(), getBundles(), getHeroSlides()]);
  // Showcase only what can be ordered today; sold-out items still appear in the catalog.
  const available = all.filter((p) => p.in_stock);
  const promos = available.filter((p) => p.promo_price != null || p.packagings.some((k) => k.promo_price != null));
  const featured = pick(available.filter((p) => p.photo_url), promos, 8);
  // HOT: admin-tagged (products.catalog_is_hot) + stok ada + ada foto; sort
  // ikut catalog_sort_order (sort_order di view). Max 4.
  const hotProducts = available
    .filter((p) => p.is_hot && p.photo_url)
    .sort((a, b) => a.sort_order - b.sort_order)
    .slice(0, 8);
  // Flash sale: promo publik aktif dengan harga diskon riil + punya waktu
  // tutup (expires_at ATAU daily_end_time). Max 4, sort by soonest ending.
  const flashProducts = available
    .filter((p) => p.photo_url && p.promo_price != null && p.price != null && p.promo_price < p.price && promoRunning(p.promo_ends_at))
    .sort((a, b) => (a.promo_ends_at ?? "").localeCompare(b.promo_ends_at ?? ""))
    .slice(0, 8);
  // No flash sale running (e.g. the evening for daily 08:00–15:30 promos):
  // show the next one with "mulai dalam …".
  const upcoming = flashProducts.length
    ? { startsAt: null, products: [] as Product[] }
    : await getUpcomingFlash(available.filter((p) => p.photo_url));
  const upcomingProducts = upcoming.products.slice(0, 8);
  const photoOf = (keys: SectionKey[]) => all.find((p) => keys.includes(p.section) && p.photo_url)?.photo_url ?? null;

  const categories = [
    {
      href: "/buah-segar",
      title: "Buah Segar",
      text: "Lokal & impor, disortir setiap pagi.",
      gradient: "from-sun-400 via-[#ff8a3d] to-coral-500",
      photo: photoOf(["buah"]),
      icon: Citrus,
      cta: "Lihat Buah",
    },
    {
      href: "/jus-dessert",
      title: "Jus & Dessert",
      text: "Cold-pressed tanpa gula & air tambahan, dibuat fresh setiap hari.",
      gradient: "from-leaf-900 via-leaf-700 to-[#5fcf8f]",
      photo: photoOf(["jus", "dessert"]),
      icon: CupSoda,
      cta: "Lihat Jus",
    },
    {
      href: "/parcel",
      title: "Parcel & Hampers",
      text: "Dirangkai elegan, hadiah terbaik untuk orang tersayang.",
      gradient: "from-plum-700 via-[#b8245e] to-coral-500",
      photo: photoOf(["parcel"]),
      icon: ShoppingBasket,
      cta: "Lihat Hampers",
    },
  ];

  return (
    <>
      {flashProducts.length + upcomingProducts.length + hotProducts.length + bundles.length > 0 && (
        <FlashStrip
          count={flashProducts.length}
          upcomingCount={upcomingProducts.length}
          startsAt={upcomingProducts.length ? upcoming.startsAt : null}
          maxPct={Math.max(0, ...flashProducts.map((p) => (p.price && p.promo_price ? Math.round((1 - p.promo_price / p.price) * 100) : 0)))}
          endsAt={flashProducts[0]?.promo_ends_at ?? null}
          fallback={[hotProducts.length && "Produk HOT", bundles.length && "Bundling hemat"].filter(Boolean).join(" & ")}
        />
      )}
      <HeroCarousel slides={heroSlides(available, slideRows, bundles, all)} />

      {/* Category banners */}
      <section className="mx-auto max-w-7xl px-4 py-16">
        <div className="grid gap-5 md:grid-cols-3">
          {categories.map((c) => (
            <Link
              key={c.href}
              href={c.href}
              className={`group relative flex min-h-64 flex-col overflow-hidden rounded-3xl bg-gradient-to-br p-7 text-white ${c.gradient}`}
            >
              <div className="absolute -right-8 -bottom-8 h-44 w-44 overflow-hidden rounded-full bg-white/20 ring-8 ring-white/10 transition duration-500 group-hover:scale-110">
                {c.photo ? (
                  <Image src={c.photo} alt="" fill sizes="176px" className="object-cover" />
                ) : (
                  <span className="flex h-full items-center justify-center">
                    <DynIcon icon={c.icon} className="h-16 w-16 text-white" strokeWidth={1.4} />
                  </span>
                )}
              </div>
              <h2 className="relative text-4xl font-extrabold">{c.title}</h2>
              <p className="relative mt-2 max-w-[60%] text-white/90">{c.text}</p>
              <span className="relative mt-auto w-fit rounded-full bg-sun-400 px-5 py-2.5 font-bold text-leaf-900 group-hover:bg-sun-300">
                {c.cta}
              </span>
            </Link>
          ))}
        </div>
      </section>

      <BulkSection />

      <HotAndFlash hot={hotProducts} flash={flashProducts} upcoming={upcomingProducts} upcomingStart={upcoming.startsAt} bundles={bundles} />

      {/* Featured */}
      {featured.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 pt-16 pb-20">
          <SectionTitle title="Produk Unggulan" subtitle="Pilihan terbaik yang siap dikirim hari ini" />
          <div className="mt-12 grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
            {featured.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
          <div className="mt-10 text-center">
            <Link href="/katalog" className="inline-flex h-12 items-center rounded-full border-2 border-leaf-700 px-7 font-bold text-leaf-700 hover:bg-leaf-50">
              Lihat semua produk
            </Link>
          </div>
        </section>
      )}

      <WhyHealthila />
      <HowToOrder />
      <Testimonials />

      {/* Articles */}
      <section className="bg-leaf-50">
        <div className="mx-auto max-w-7xl px-4 py-20">
          <SectionTitle title="Artikel Edukasi" subtitle="Cerita & tips, supaya hidup sehat gak ribet" />
          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {articles.slice(0, 3).map((a) => (
              <ArticleCard key={a.slug} article={a} />
            ))}
          </div>
        </div>
      </section>

      <CtaBand />
      <AboutHealthila />
      <HomeFaq />
    </>
  );
}

function pick(base: Product[], priority: Product[], n: number) {
  const seen = new Set<string>();
  const out: Product[] = [];
  for (const p of [...priority.filter((p) => p.photo_url), ...base]) {
    if (seen.has(p.id)) continue;
    seen.add(p.id);
    out.push(p);
    if (out.length === n) break;
  }
  return out;
}

/** Hero slides, each with its own photos; Healthila OS › Carousel Beranda picks which show and their order. */
function heroSlides(available: Product[], rows: HeroSlideRow[], bundles: Bundle[], all: Product[] = available): HeroSlide[] {
  const photos = (keys: SectionKey[]): HeroPhoto[] =>
    available
      .filter((p) => keys.includes(p.section) && p.photo_url)
      .map((p) => ({ id: p.id, slug: p.slug, name: p.name, photo: p.photo_url! }));
  // Parcels in "Parcel Natal" or tagged Natal; topped up with other parcels until the Christmas catalog fills the grid.
  const parcels = photos(["parcel"]);
  const natal = available.filter(isNatalParcel).map((p) => p.id);
  const tagged = parcels.filter((p) => natal.includes(p.id));
  const natalPhotos = tagged.length >= 4 ? tagged : [...tagged, ...parcels.filter((p) => !natal.includes(p.id))].slice(0, 4);
  const slides: HeroSlide[] = [
    {
      key: "natal",
      bg: "bg-gradient-to-br from-[#0a3b2c] to-[#0f5a3f]",
      badge: "Spesial Natal · Parcel buah Malang",
      badgeClass: "bg-[#f3c969] text-[#0a3b2c]",
      heading: "Natal lebih manis dengan parcel buah segar.",
      text: "Rangkaian buah segar bernuansa merah-hijau, lengkap dengan kartu ucapan Natal. Bisa custom isi dan budget.",
      textClass: "text-white/90",
      cta: { href: "/hampers/natal", label: "Lihat Hampers Natal", className: "bg-[#f3c969] text-[#0a3b2c] hover:bg-[#f8dc97]" },
      secondary: { href: "/parcel/custom", label: "Rancang Parcel" },
      whatsapp: waLink("Halo Healthila, saya mau pesan hampers Natal"),
      photos: natalPhotos,
      snow: true,
      model: { src: "/hero/natal-model.webp", alt: "Model memegang dua parcel buah Natal Healthila", width: 825, height: 1100 },
    },
    {
      key: "parcel",
      bg: "bg-gradient-to-br from-plum-700 via-[#b8245e] to-coral-500",
      badge: "Toko buah & parcel buah Malang",
      badgeClass: "bg-sun-400 text-plum-700",
      heading: "Parcel buah & hampers untuk setiap momen.",
      text: "Ulang tahun, jenguk, lamaran, hari raya — dirangkai elegan, bisa custom isi dan budget.",
      textClass: "text-white/90",
      cta: { href: "/parcel", label: "Lihat Parcel", className: "bg-sun-400 text-leaf-900 hover:bg-sun-300" },
      secondary: { href: "/parcel/custom", label: "Rancang Parcel" },
      whatsapp: waLink("Halo Healthila, saya mau tanya parcel"),
      photos: parcels,
    },
    {
      key: "buah",
      bg: "bg-leaf-700",
      badge: "fruitful heart, eating smart",
      badgeClass: "bg-lime-400 text-leaf-900",
      heading: "Buah segar pilihan, diantar ke rumah Kakak di Malang.",
      text: "Buah lokal & impor, disortir setiap pagi. Pesan online, konfirmasi cepat via WhatsApp.",
      textClass: "text-leaf-100",
      cta: { href: "/buah-segar", label: "Order Sekarang", className: "bg-sun-400 text-leaf-900 hover:bg-sun-300" },
      whatsapp: waLink("Halo Healthila, saya mau tanya produk"),
      photos: photos(["buah"]),
    },
    {
      key: "jus",
      bg: "bg-gradient-to-br from-sun-400 via-[#ff8a3d] to-coral-500",
      badge: "Dibuat fresh setiap hari",
      badgeClass: "bg-white text-coral-500",
      heading: "Jus cold-pressed tanpa gula & air tambahan, plus dessert buah.",
      text: "Diperas dari buah segar pilihan, plus dessert buah yang ringan untuk teman santai. Siap diantar se-Malang.",
      textClass: "text-white/90",
      cta: { href: "/jus-dessert", label: "Lihat Jus & Dessert", className: "bg-leaf-900 text-white hover:bg-leaf-700" },
      whatsapp: waLink("Halo Healthila, saya mau pesan jus / dessert"),
      photos: photos(["jus", "dessert"]),
    },
  ];
  // Imlek slides are built-ins too ("imlek", "imlek-korporat"), so Healthila OS
  // › Carousel Beranda lists, orders and hides them like the others.
  // Imlek gift boxes are often pre-order (stock 0), so sold-out and coming-soon ones still show.
  const imlekBuiltIns = imlekSlides(all);
  slides.push(...imlekBuiltIns);
  const shown = rows.flatMap((row) => {
    const sl = applyContent(slides, row);
    // A slide needs two photos; the Imlek cover has its drawn gift box instead.
    return sl && (sl.photos.length >= 2 || sl.giftArt) ? [sl] : [];
  });
  // Never an empty cover, even if the visible slides have no photos.
  const base = shown.length ? shown : slides.filter((sl) => sl.key === "parcel");
  // Once the CRM has Imlek rows, the carousel is exactly what the CRM shows.
  if (rows.some((r) => (r.theme ?? r.key).startsWith("imlek"))) return base;
  // Until then: Imlek (lib/imlek) leads during its campaign and the Natal slide
  // steps aside; Tahun Baru (lib/new-year) follows while its window lasts.
  const imlek = imlekSeason() ? imlekBuiltIns.filter((sl) => sl.photos.length >= 2 || sl.giftArt) : [];
  const nonNatal = parcels.filter((p) => !natal.includes(p.id));
  const newYear = newYearSeason() ? newYearSlides(available.filter((p) => nonNatal.some((n) => n.id === p.id)), nonNatal, bundles) : [];
  if (!imlek.length && !newYear.length) return base;
  return [...imlek, ...newYear, ...base.filter((sl) => sl.key !== "natal")];
}

const IMLEK_BG = "bg-gradient-to-br from-[#6d0f18] via-[#8e1620] to-[#a51d26]";
const IMLEK_BADGE = "bg-[#e9c46a] text-[#5c0a14]";
/** Kevin's Imlek 2027 artwork (public/imlek), backgrounds made transparent. */
const IMLEK_ART = {
  year: { src: "/imlek/imlek-2027-kambing.webp", alt: "2027, tahun Kambing", width: 1400, height: 554 },
  goat: { src: "/imlek/imlek-kambing-api.webp", alt: "", width: 1000, height: 1064 },
  // 喜气洋洋 (xǐ qì yáng yáng): full of joy.
  couplet: { src: "/imlek/imlek-xiqiyangyang.webp", alt: "喜气洋洋", width: 306, height: 1100 },
};

const IMLEK_CTA = "bg-[#e9c46a] text-[#5c0a14] hover:bg-[#f2d88f]";

/**
 * Imlek 2027 cover and corporate slides. Photos are the products ticked
 * "Imlek" in Healthila OS (lib/imlek). The cover slide always shows, with a
 * drawn gift box until at least two Imlek products have photos (Kevin wants
 * Imlek leading the home page from 2 Jan); the corporate slide needs two photos.
 */
function imlekSlides(products: Product[]): HeroSlide[] {
  const toPhoto = (p: Product): HeroPhoto => ({ id: p.id, slug: p.slug, name: p.name, photo: p.photo_url! });
  const imlekItems = products.filter((p) => p.photo_url && isImlekProduct(p)).sort((a, b) => Number(b.in_stock) - Number(a.in_stock));
  // Cover: gift boxes and fruit first; corporate: parcels first.
  const cover = [...imlekItems.filter((p) => p.section !== "parcel"), ...imlekItems.filter((p) => p.section === "parcel")].slice(0, 4).map(toPhoto);
  const corporate = [...imlekItems.filter((p) => p.section === "parcel"), ...imlekItems.filter((p) => p.section !== "parcel")].slice(0, 4).map(toPhoto);
  const arrived = imlekArrived();
  const greeting = {
    badge: "Gong Xi Fa Cai 2027",
    heading: "Selamat Tahun Baru Imlek 2578.",
    text: "Semoga tahun Kambing Api membawa kesehatan dan rezeki yang lancar. Terima kasih sudah memilih Healthila.",
  };
  const slides: HeroSlide[] = [
    {
      key: "imlek",
      bg: IMLEK_BG,
      ...(arrived
        ? greeting
        : {
            badge: "Gift Box Imlek 2027 · Healthila Malang",
            heading: "Kirim gift box Imlek ke Malang, pesan dari mana saja.",
            text: "Apel, pir, dan jeruk mandarin pilihan, lengkap dengan pita merah dan kartu ucapan Imlek gratis. Dipilih dan diantar tim kami di Malang.",
          }),
      badgeClass: IMLEK_BADGE,
      textClass: "text-white/85",
      headingClass: `text-4xl sm:text-6xl ${imlekSerif.className}`,
      cta: { href: "/imlek", label: "Lihat Gift Box Imlek", className: IMLEK_CTA },
      secondary: { href: "/korporat", label: "Pesan untuk Kantor" },
      whatsapp: waLink("Halo Healthila, saya mau kirim gift box Imlek ke Malang"),
      photos: cover,
      lanterns: true,
      giftArt: true,
      emblem: IMLEK_ART.year,
      overlay: { ...IMLEK_ART.goat, className: "-bottom-6 -left-6 w-32 sm:w-44 md:-bottom-10 md:-left-16 md:w-60" },
      countdown: arrived ? undefined : { at: IMLEK.at, label: "Menuju Imlek, Sabtu 6 Februari 2027", done: greeting },
    },
    {
      key: "imlek-korporat",
      bg: IMLEK_BG,
      badge: "Hadiah Imlek untuk klien & karyawan",
      badgeClass: IMLEK_BADGE,
      heading: "Satu pesanan, banyak penerima di Malang.",
      text: "Kartu ucapan bisa memakai nama perusahaan, dan tim kami bantu atur isi serta jadwal kirim ke setiap alamat.",
      textClass: "text-white/85",
      headingClass: `text-4xl sm:text-6xl ${imlekSerif.className}`,
      cta: { href: "/korporat", label: "Isi Form Korporat", className: IMLEK_CTA },
      secondary: { href: "/imlek", label: "Lihat Gift Box" },
      whatsapp: waLink("Halo Healthila, saya mau pesan gift box Imlek untuk kantor"),
      photos: corporate,
      lanterns: true,
      overlay: { ...IMLEK_ART.couplet, className: "-top-4 -left-3 w-16 sm:w-20 md:-left-12 md:w-24" },
    },
  ];
  // The caller applies the two-photo rule (the cover has its drawn gift box).
  return slides;
}

const PARCEL_FLOOR = 50_000;
const NY_BG = "bg-gradient-to-br from-[#0b1736] via-[#1d2366] to-[#4a1450]";
const NY_BADGE = "bg-[#f3c969] text-[#0b1736]";
const NY_CTA = "bg-[#f3c969] text-[#0b1736] hover:bg-[#f8dc97]";

/** Countdown, parcel and bundling slides for Tahun Baru 2027, from live parcel and bundle data. */
function newYearSlides(parcelProducts: Product[], parcelPhotos: HeroPhoto[], bundles: Bundle[]): HeroSlide[] {
  const live = bundles.filter((b) => b.in_stock);
  const bundlePhotos: HeroPhoto[] = live
    .map((b) => ({ b, photo: b.photo_url ?? b.items.find((i) => i.photo)?.photo ?? null }))
    .filter((x): x is { b: Bundle; photo: string } => !!x.photo)
    .map(({ b, photo }) => ({
      id: `bundle-${b.id}`,
      slug: "",
      name: b.name,
      photo,
      href: `/bundling/${b.slug}`,
      tag: { price: rupiah(b.bundle_price), was: bundleSaving(b) > 0 ? rupiah(b.regular_price) : undefined },
    }));
  // From Rp 50.000: cheaper "parcel" rows (e.g. a foam wrap at 15rb) are add-ons, not a gift parcel.
  const prices = parcelProducts.map((p) => parcelStartPrice(p) ?? displayPrice(p).price).filter((n): n is number => n != null && n >= PARCEL_FLOOR);
  const from = prices.length ? Math.min(...prices) : null;
  const bestPct = Math.max(0, ...live.map((b) => (b.regular_price > 0 ? Math.round((bundleSaving(b) / b.regular_price) * 100) : 0)));
  const arrived = newYearArrived();
  const greeting = {
    badge: "Selamat Tahun Baru 2027",
    heading: "Happy New Year 2027! Awali tahun dengan yang segar.",
    text: "Terima kasih sudah menemani Healthila sepanjang 2026. Parcel kunjungan dan bundling hemat masih siap diantar se-Malang.",
  };
  const slides: HeroSlide[] = [
    {
      key: "tahunbaru",
      bg: NY_BG,
      ...(arrived
        ? greeting
        : {
            badge: "Countdown Tahun Baru 2027",
            heading: "Sambut 2027 dengan yang manis & segar.",
            text: "Parcel buah untuk kunjungan awal tahun dan bundling hemat untuk kumpul keluarga, diantar se-Malang.",
          }),
      badgeClass: NY_BADGE,
      textClass: "text-white/85",
      cta: { href: "/bundling", label: "Lihat Bundling", className: NY_CTA },
      secondary: { href: "/parcel", label: "Lihat Parcel" },
      whatsapp: waLink("Halo Healthila, saya mau pesan untuk Tahun Baru"),
      // Two bundles and two parcels, so the cover shows both offers.
      photos: [...bundlePhotos.slice(0, 2), ...parcelPhotos.slice(0, 4 - Math.min(2, bundlePhotos.length))],
      fireworks: true,
      countdown: arrived ? undefined : { at: NEW_YEAR.at, label: "Menuju 1 Januari 2027, 00.00 WIB", done: greeting },
    },
    {
      key: "tahunbaru-parcel",
      bg: NY_BG,
      badge: "Parcel Tahun Baru",
      badgeClass: NY_BADGE,
      heading: "Parcel buah untuk kunjungan & hadiah awal tahun.",
      text: `Untuk keluarga, klien, dan rekan kantor. Bisa custom isi dan budget${from ? `, mulai ${rupiah(from)}` : ""}.`,
      textClass: "text-white/85",
      cta: { href: "/parcel", label: "Lihat Parcel", className: NY_CTA },
      secondary: { href: "/parcel/custom", label: "Rancang Parcel" },
      whatsapp: waLink("Halo Healthila, saya mau pesan parcel Tahun Baru"),
      photos: parcelPhotos,
      fireworks: true,
    },
    {
      key: "tahunbaru-bundling",
      bg: NY_BG,
      badge: bestPct > 0 ? `Bundling hemat s.d. ${bestPct}%` : "Bundling hemat",
      badgeClass: NY_BADGE,
      heading: "Bundling buah hemat buat kumpul tahun baru.",
      text: `${live.length} paket pilihan dalam satu klik, lebih hemat dibanding beli satuan.`,
      textClass: "text-white/85",
      cta: { href: "/bundling", label: "Lihat Bundling", className: NY_CTA },
      whatsapp: waLink("Halo Healthila, saya mau tanya bundling Tahun Baru"),
      photos: bundlePhotos,
      fireworks: true,
    },
  ];
  // Same rule as the CRM slides: a slide needs at least two photos.
  return slides.filter((sl) => sl.photos.length >= 2);
}

const safeHref = (h: string | null | undefined) => (h && /^(\/|https:\/\/)/.test(h) ? h : null);

/**
 * A built-in slide with the CRM's copy laid over it, or a CRM-made slide in a
 * built-in slide's colours. Own photos (2+) replace the product photos.
 */
function applyContent(slides: HeroSlide[], row: HeroSlideRow): HeroSlide | null {
  const base = slides.find((sl) => sl.key === (row.theme ?? row.key));
  if (!base) return null;
  const custom = !!row.theme;
  if (custom && !row.heading) return null;
  const ctaHref = safeHref(row.cta_href) ?? (custom ? "/katalog" : base.cta.href);
  const ctaLabel = row.cta_label || (custom ? "Lihat Produk" : base.cta.label);
  const secHref = safeHref(row.secondary_href);
  const secondary = row.secondary_label && secHref
    ? { href: secHref, label: row.secondary_label }
    : custom ? undefined : base.secondary;
  const own = (row.image_urls ?? []).filter((u) => /^https:\/\//.test(u));
  const photos: HeroPhoto[] = own.length >= 2
    ? own.slice(0, 4).map((u, i) => ({ id: `${row.key}-${i}`, slug: "", name: row.heading || base.heading, photo: u, href: ctaHref }))
    : base.photos;
  return {
    ...base,
    key: row.key,
    badge: row.badge || base.badge,
    heading: row.heading || base.heading,
    text: row.body || (custom ? "" : base.text),
    cta: { ...base.cta, href: ctaHref, label: ctaLabel },
    secondary,
    whatsapp: row.wa_text ? waLink(row.wa_text) : base.whatsapp,
    photos,
    // The Natal cut-out and its card belong to the built-in Natal slide only.
    model: custom || own.length >= 2 ? undefined : base.model,
  };
}
