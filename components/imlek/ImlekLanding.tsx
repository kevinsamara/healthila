import Image from "next/image";
import Link from "next/link";
import { Building2, CalendarHeart, Gift, MapPin, PenLine, QrCode, ShoppingBasket, Truck } from "lucide-react";
import type { Product } from "@/lib/catalog";
import type { OccasionPage } from "@/lib/occasion-pages";
import { imlekSerif } from "@/lib/imlek-font";
import { waLink } from "@/lib/site";
import { ProductCard } from "@/components/ProductCard";
import { OtherOccasions } from "@/components/OtherOccasions";
import { WhatsAppIcon } from "@/components/WhatsAppFab";

// CNY 2027 brand guideline: lacquer red, champagne gold, warm ivory, jade.
const RED = "#8e1620";
const RED_DEEP = "#5c0a14";
const GOLD = "#e9c46a";
const IVORY = "#fbf5ea";
const JADE = "#2f7d62";

const WA_TEXT = "Halo Healthila, saya mau kirim gift box Imlek ke Malang";

// Only what the site already does or Kevin already offers (ribbon and card).
const PERKS = [
  { icon: Gift, title: "Pita merah & kartu Imlek gratis", text: "Di setiap gift box dan parcel." },
  { icon: MapPin, title: "Kirim dari kota mana saja", text: "Isi data penerima di Malang, kami yang antar." },
  { icon: Truck, title: "Link lacak via WhatsApp", text: "Pantau kurir Healthila sampai box diterima." },
  { icon: ShoppingBasket, title: "Dipilih tim kami di Malang", text: "Buah dicek sebelum berangkat, bukan dikirim jauh." },
];

const STEPS = [
  { icon: ShoppingBasket, title: "Pilih gift box", text: "Pilih gift box atau parcel Imlek, lalu masukkan ke keranjang." },
  { icon: PenLine, title: "Isi penerima & ucapan", text: "Centang \"untuk orang lain\", isi nama, WhatsApp, dan alamat penerima, lalu tulis kartu ucapan Imlek." },
  { icon: CalendarHeart, title: "Pilih tanggal kirim", text: "Slot menjelang Imlek cepat penuh. Kalau kuota tanggal itu habis, keranjang memberi tahu sebelum Kakak memesan." },
  { icon: QrCode, title: "Bayar dengan QRIS", text: "Admin mengonfirmasi lewat WhatsApp, lalu box diantar ke penerima." },
];

/** /imlek: Imlek 2027 landing for gift boxes, Imlek hampers and the fruit that carries a wish. All products come from Healthila OS. */
export function ImlekLanding({
  page,
  giftBoxes,
  imlekParcels,
  parcels,
  fruit,
  days,
}: {
  page: OccasionPage;
  /** Imlek products that are not parcels (gift boxes), sold-out ones last. */
  giftBoxes: Product[];
  /** Parcels marked for Imlek in Healthila OS. */
  imlekParcels: Product[];
  /** All parcels in stock, shown while no parcel is marked for Imlek. */
  parcels: Product[];
  /** In-stock jeruk, apel and pir by category. */
  fruit: { category: string; meaning: string; items: Product[] }[];
  days: number | null;
}) {
  const hampers = imlekParcels.length ? imlekParcels : parcels;
  const heroPhotos = [...giftBoxes.filter((p) => p.in_stock), ...imlekParcels, ...fruit.flatMap((f) => f.items.slice(0, 2)), ...giftBoxes]
    .filter((p, i, all) => p.photo_url && all.indexOf(p) === i)
    .slice(0, 4);

  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden text-white" style={{ background: `linear-gradient(135deg, ${RED_DEEP}, ${RED} 55%, #a51d26)` }}>
        <HeroDecor />
        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 pt-14 pb-20 md:grid-cols-2 md:pt-20 md:pb-28">
          <div className="text-center md:text-left">
            {days != null && days >= 0 && (
              <p className="inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-bold" style={{ background: GOLD, color: RED_DEEP }}>
                {days === 0 ? "Gong Xi Fa Cai! Selamat Tahun Baru Imlek" : `${days} hari lagi menuju Imlek · ${page.dateNote ?? ""}`}
              </p>
            )}
            <h1 className={`mt-5 text-5xl leading-[1.05] font-extrabold sm:text-6xl ${imlekSerif.className}`}>
              Gift Box <span style={{ color: GOLD }}>Imlek</span> 2027
              <span className="mt-2 block font-sans text-2xl font-bold text-white/90 sm:text-3xl">Kirim ke Malang, pesan dari mana saja</span>
            </h1>
            <p className="mx-auto mt-5 max-w-xl text-lg text-white/85 md:mx-0">{page.intro}</p>
            <div className="mt-8 flex flex-wrap justify-center gap-3 md:justify-start">
              <a href="#giftbox" className="flex h-12 items-center rounded-full px-7 font-bold hover:brightness-105" style={{ background: GOLD, color: RED_DEEP }}>
                Lihat Gift Box
              </a>
              <Link href="/korporat" className="flex h-12 items-center rounded-full bg-white/10 px-6 font-bold ring-1 ring-white/40 hover:bg-white/20">
                <Building2 className="mr-2 h-5 w-5" />
                Pesan untuk Kantor
              </Link>
              <a
                href={waLink(WA_TEXT)}
                target="_blank"
                rel="noopener noreferrer"
                className="flex h-12 items-center gap-2 rounded-full px-5 font-semibold ring-1 ring-white/40 hover:bg-white/10"
              >
                <WhatsAppIcon className="h-5 w-5" /> Tanya via WhatsApp
              </a>
            </div>
          </div>

          {heroPhotos.length > 0 && (
            <div className="relative mx-auto grid w-full max-w-md grid-cols-2 gap-4">
              {heroPhotos.map((p, i) => (
                <Link
                  key={p.id}
                  href={`/produk/${p.slug}`}
                  className={`group relative aspect-square overflow-hidden rounded-[2rem] bg-white/10 shadow-2xl ring-4 shadow-black/30 transition hover:-translate-y-1 ${
                    ["-rotate-2", "rotate-2 translate-y-6", "rotate-1 -translate-y-2", "-rotate-1 translate-y-4"][i]
                  }`}
                  style={{ ["--tw-ring-color" as string]: i % 2 ? "#d7261e" : GOLD }}
                >
                  <Image src={p.photo_url!} alt={p.name} fill sizes="(min-width: 768px) 220px, 45vw" className="object-cover transition duration-500 group-hover:scale-105" priority={i < 2} />
                </Link>
              ))}
            </div>
          )}
        </div>
        {/* Cloud-scallop edge into the perks band. */}
        <svg viewBox="0 0 1440 40" preserveAspectRatio="none" className="absolute bottom-0 left-0 h-6 w-full" aria-hidden>
          <path d="M0 40V24Q36 4 72 24T144 24T216 24T288 24T360 24T432 24T504 24T576 24T648 24T720 24T792 24T864 24T936 24T1008 24T1080 24T1152 24T1224 24T1296 24T1368 24T1440 24V40Z" fill={GOLD} />
        </svg>
      </section>

      {/* Perks */}
      <section style={{ background: GOLD, color: RED_DEEP }}>
        <ul className="mx-auto grid max-w-7xl grid-cols-2 gap-x-4 gap-y-6 px-4 py-8 lg:grid-cols-4">
          {PERKS.map(({ icon: Icon, title, text }) => (
            <li key={title} className="flex items-start gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[#e9c46a]" style={{ background: RED_DEEP }}>
                <Icon className="h-5 w-5" />
              </span>
              <span>
                <span className="block leading-tight font-bold">{title}</span>
                <span className="mt-0.5 block text-sm opacity-75">{text}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      {/* Gift boxes */}
      <section id="giftbox" className="scroll-mt-28" style={{ background: IVORY }}>
        <div className="mx-auto max-w-7xl px-4 py-16">
          <Ornament />
          <h2 className={`mt-3 text-center text-4xl font-extrabold sm:text-5xl ${imlekSerif.className}`} style={{ color: RED_DEEP }}>
            Gift Box Imlek
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-center text-muted">
            Gift box buah impor pilihan, diberi pita merah dan kartu ucapan Imlek sebelum diantar.
          </p>
          {giftBoxes.length > 0 ? (
            <Grid products={giftBoxes} />
          ) : (
            <Empty text="Lineup gift box Imlek 2027 sedang kami siapkan. Chat kami untuk pesan lebih dulu." />
          )}
        </div>
      </section>

      {/* Hampers & parcels */}
      <section id="hampers" className="scroll-mt-28 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-16">
          <Ornament />
          <h2 className={`mt-3 text-center text-4xl font-extrabold sm:text-5xl ${imlekSerif.className}`} style={{ color: RED_DEEP }}>
            Hampers & Parcel Imlek
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-center text-muted">
            {imlekParcels.length
              ? "Rangkaian buah segar bernuansa merah-emas, untuk tampilan yang lebih besar."
              : "Semua parcel bisa diberi pita merah dan kartu ucapan Imlek. Tulis permintaan Kakak di kartu ucapan atau catatan pesanan."}
          </p>
          {hampers.length > 0 ? <Grid products={hampers.slice(0, 8)} /> : <Empty text="Silakan rancang parcel sendiri atau chat kami." />}
          <div className="mt-10 flex justify-center">
            <Link href="/parcel/custom" className="flex h-12 items-center rounded-full px-7 font-bold text-white hover:brightness-110" style={{ background: RED }}>
              <ShoppingBasket className="mr-2 h-5 w-5" />
              Mau isi & budget sendiri? Rancang Parcel
            </Link>
          </div>
        </div>
      </section>

      {/* Lucky fruit */}
      {fruit.some((f) => f.items.length) && (
        <section style={{ background: IVORY }}>
          <div className="mx-auto max-w-7xl px-4 py-16">
            <h2 className={`text-center text-3xl font-extrabold sm:text-4xl ${imlekSerif.className}`} style={{ color: RED_DEEP }}>
              Buah pembawa doa baik
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-center text-muted">Stok hari ini, untuk melengkapi gift box atau sajian di rumah.</p>
            {fruit
              .filter((f) => f.items.length)
              .map((f) => (
                <div key={f.category} className="mt-10">
                  <div className="flex items-baseline justify-between gap-3">
                    <h3 className="text-xl font-extrabold text-ink">
                      {f.category} <span className="ml-1 text-sm font-semibold" style={{ color: JADE }}>{f.meaning}</span>
                    </h3>
                    <Link href="/buah-segar" className="shrink-0 text-sm font-semibold underline" style={{ color: RED }}>
                      Lihat semua
                    </Link>
                  </div>
                  <div className="mt-4 grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
                    {f.items.slice(0, 4).map((p) => (
                      <ProductCard key={p.id} product={p} />
                    ))}
                  </div>
                </div>
              ))}
          </div>
        </section>
      )}

      {/* How to send from another city */}
      <section className="bg-white">
        <div className="mx-auto max-w-7xl px-4 py-16">
          <h2 className={`text-center text-3xl font-extrabold sm:text-4xl ${imlekSerif.className}`} style={{ color: RED_DEEP }}>
            Cara kirim gift box ke Malang
          </h2>
          <ol className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
            {STEPS.map(({ icon: Icon, title, text }, i) => (
              <li key={title} className="relative rounded-3xl p-6" style={{ background: i % 2 ? "#fdecea" : IVORY }}>
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl text-white" style={{ background: i % 2 ? "#d7261e" : RED }}>
                  <Icon className="h-6 w-6" />
                </span>
                <span className="absolute top-5 right-6 font-display text-5xl font-extrabold text-black/5">{i + 1}</span>
                <h3 className="mt-4 text-lg font-bold text-ink">{title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-muted">{text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Corporate */}
      <section id="korporat" className="relative overflow-hidden text-white" style={{ background: `linear-gradient(90deg, ${RED_DEEP}, ${RED})` }}>
        <div className="relative mx-auto flex max-w-7xl flex-col items-center gap-5 px-4 py-12 text-center md:flex-row md:text-left">
          <Building2 className="h-12 w-12 shrink-0" style={{ color: GOLD }} />
          <div className="flex-1">
            <h2 className={`text-2xl font-extrabold ${imlekSerif.className}`}>Kirim gift box Imlek ke banyak klien di Malang?</h2>
            <p className="mt-1 text-white/85">Satu pesanan untuk banyak alamat. Kartu ucapan bisa memakai nama perusahaan, dan tim kami bantu atur jadwal kirimnya.</p>
          </div>
          <Link href="/korporat" className="flex h-12 shrink-0 items-center rounded-full px-7 font-bold hover:brightness-105" style={{ background: GOLD, color: RED_DEEP }}>
            Pesanan Korporat
          </Link>
        </div>
      </section>

      {/* FAQ */}
      <div className="mx-auto max-w-7xl px-4 py-14">
        <section className="mx-auto max-w-3xl">
          <h2 className="text-2xl font-extrabold text-ink">Pertanyaan seputar gift box Imlek</h2>
          <div className="mt-4 space-y-3">
            {page.tips.map((t) => (
              <details key={t.q} className="rounded-2xl bg-white p-4 ring-1 ring-leaf-100">
                <summary className="cursor-pointer font-semibold text-ink">{t.q}</summary>
                <p className="mt-2 text-sm leading-relaxed text-muted">{t.a}</p>
              </details>
            ))}
          </div>
          <p className="mt-6 text-sm text-muted">
            Semua gift box dan parcel dilindungi{" "}
            <Link href="/garansi" className="font-semibold text-leaf-700 underline">
              Garansi Healthila
            </Link>
            .
          </p>
        </section>
        <OtherOccasions current={page.key} parcels={parcels} />
      </div>
    </>
  );
}

function Grid({ products }: { products: Product[] }) {
  return (
    <div className="mt-10 grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-3 xl:grid-cols-4">
      {products.map((p) => (
        <ProductCard key={p.id} product={p} />
      ))}
    </div>
  );
}

function Empty({ text }: { text: string }) {
  return (
    <div className="mx-auto mt-10 flex max-w-lg flex-col items-center gap-4 rounded-3xl bg-white p-8 text-center ring-1 ring-[#e9c46a]/60">
      <p className="text-muted">{text}</p>
      <a
        href={waLink(WA_TEXT)}
        target="_blank"
        rel="noopener noreferrer"
        className="flex h-11 items-center gap-2 rounded-full px-6 font-bold text-white"
        style={{ background: RED }}
      >
        <WhatsAppIcon className="h-5 w-5" /> Chat WhatsApp
      </a>
    </div>
  );
}

/** Gold glow, auspicious clouds and a faint 福 (fu, good fortune). */
function HeroDecor() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      <span className="absolute -top-40 -right-40 h-[36rem] w-[36rem] rounded-full bg-[#e9c46a]/15 blur-3xl" />
      <span className="absolute -bottom-10 -left-6 font-serif text-[14rem] leading-none font-bold text-[#e9c46a]/[0.07] select-none md:text-[22rem]">福</span>
      <svg viewBox="0 0 120 48" className="absolute top-10 right-[8%] hidden w-44 text-[#e9c46a]/25 md:block" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
        <path d="M6 40h96a12 12 0 0 0 0-24 16 16 0 0 0-30-6 14 14 0 0 0-24 4 11 11 0 0 0-18 8A10 10 0 0 0 6 40Z" />
        <path d="M40 30a8 8 0 0 1 14 0M66 26a9 9 0 0 1 16 2" />
      </svg>
    </div>
  );
}

function Ornament() {
  return (
    <div className="flex items-center justify-center gap-3" aria-hidden>
      <span className="h-px w-16 bg-[#8e1620]/35" />
      <span className="h-3 w-3 rotate-45 bg-[#e9c46a]" />
      <span className="h-4 w-4 rotate-45 border-2 border-[#8e1620]" />
      <span className="h-3 w-3 rotate-45 bg-[#e9c46a]" />
      <span className="h-px w-16 bg-[#8e1620]/35" />
    </div>
  );
}

