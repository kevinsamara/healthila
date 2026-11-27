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
import { SeoBlock } from "@/components/SeoBlock";
import { getArticles } from "@/lib/articles";
import { getBundles } from "@/lib/bundles";
import { getProducts, getUpcomingFlash, promoRunning, type Product } from "@/lib/catalog";
import { getHeroSlideKeys } from "@/lib/hero-slides";
import { waLink, type SectionKey } from "@/lib/site";
import { Citrus, CupSoda, ShoppingBasket } from "lucide-react";
import { DynIcon } from "@/lib/icons";
import { isNatalParcel } from "@/lib/natal";

export const revalidate = 3600;

// Root needs an explicit canonical: the layout's "./" resolves to "/index" here.
export const metadata: Metadata = { alternates: { canonical: "/" } };

export default async function Home() {
  const [all, articles, bundles, slideKeys] = await Promise.all([getProducts(), getArticles(), getBundles(), getHeroSlideKeys()]);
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
      <HeroCarousel slides={heroSlides(available, slideKeys)} />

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
      <SeoBlock
        title="Toko buah Malang untuk buah segar, parcel buah & jus"
        paragraphs={[
          <>
            Healthila adalah toko buah di Malang (Jl. Tidar Tengah No.15, Karangbesuki, Sukun) yang melayani pesanan online. Pilih{" "}
            <Link href="/buah-segar" className="font-semibold text-leaf-700 underline">
              buah segar
            </Link>{" "}
            lokal dan impor, rangkaian{" "}
            <Link href="/parcel" className="font-semibold text-leaf-700 underline">
              parcel buah Malang
            </Link>{" "}
            untuk ulang tahun, jenguk, lamaran, hari raya, sampai kebutuhan kantor, atau{" "}
            <Link href="/jus-dessert" className="font-semibold text-leaf-700 underline">
              jus cold-pressed
            </Link>{" "}
            tanpa gula & air tambahan.
          </>,
          <>
            Buah disortir dan dicek manisnya sebelum dikirim. Pesanan diantar ke Kota Malang, Kota Batu, dan Kabupaten Malang sesuai jam antar
            yang Kakak pilih, dengan pembayaran QRIS atau konfirmasi lewat WhatsApp.
          </>,
        ]}
        faq={[
          ["Di mana alamat toko buah Healthila di Malang?", "Jl. Tidar Tengah No.15, Karangbesuki, Kec. Sukun, Kota Malang. Kakak bisa datang langsung atau pesan online lewat healthila.id untuk diantar. Jam buka ada di halaman Kontak."],
          ["Apakah Healthila mengantar buah ke Batu dan Kabupaten Malang?", "Bisa. Kami mengantar ke Kota Malang, Kota Batu, dan Kabupaten Malang. Ongkir dihitung otomatis dari alamat saat checkout."],
          ["Bisa pesan parcel buah di Malang untuk dikirim hari ini?", "Parcel dari koleksi bisa same-day selama slot antar hari itu masih tersedia (batas jam pesan terlihat di keranjang). Untuk parcel custom atau jumlah banyak, pesan 2–7 hari sebelumnya."],
          ["Bagaimana cara pesan buah online di Healthila?", "Pilih produk di website, masukkan ke keranjang, pilih tanggal dan jam antar, lalu bayar dengan QRIS atau konfirmasi pesanan lewat WhatsApp."],
        ]}
      />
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
function heroSlides(available: Product[], keys: string[]): HeroSlide[] {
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
  const shown = keys.flatMap((k) => slides.filter((sl) => sl.key === k && sl.photos.length >= 2));
  // Never an empty cover, even if the visible slides have no photos.
  return shown.length ? shown : slides.filter((sl) => sl.key === "parcel");
}

