import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { waLink } from "@/lib/site";
import { WhatsAppIcon } from "./WhatsAppFab";
import { Hila } from "./Hila";
import { JsonLd } from "./JsonLd";

/**
 * Homepage FAQ panel: Hila + "Ada yang ingin Kakak tanyakan?" + WhatsApp and
 * CS 24 Jam on the left, numbered questions on the right (stacked on phones). Answers target "toko buah / parcel buah
 * Malang" searches and are marked up as FAQPage — keep them factual.
 */
const FAQ: [string, string][] = [
  ["Di mana alamat toko buah Healthila di Malang?", "Jl. Tidar Tengah No.15, Karangbesuki, Kec. Sukun, Kota Malang. Kakak bisa datang langsung atau pesan online lewat healthila.id untuk diantar. Jam buka ada di halaman Kontak."],
  ["Apakah Healthila mengantar buah ke Batu dan Kabupaten Malang?", "Bisa. Kami mengantar ke Kota Malang, Kota Batu, dan Kabupaten Malang. Ongkir dihitung otomatis dari alamat saat checkout."],
  ["Bisa pesan parcel buah di Malang untuk dikirim hari ini?", "Parcel dari koleksi bisa same-day selama slot antar hari itu masih tersedia (batas jam pesan terlihat di keranjang). Untuk parcel custom atau jumlah banyak, pesan 2–7 hari sebelumnya."],
  ["Bagaimana cara pesan buah online di Healthila?", "Pilih produk di website, masukkan ke keranjang, pilih tanggal dan jam antar, lalu bayar dengan QRIS atau konfirmasi pesanan lewat WhatsApp."],
];

export function HomeFaq() {
  return (
    <section className="bg-white px-4 pb-16">
      <div className="relative mx-auto grid max-w-7xl items-center gap-8 overflow-hidden rounded-[2rem] bg-gradient-to-br from-leaf-50 via-white to-leaf-50 p-6 ring-1 ring-leaf-100 sm:p-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-10">
        <div className="pointer-events-none absolute -bottom-10 -left-10 h-32 w-32 rounded-full bg-leaf-100/70" />
        <div className="pointer-events-none absolute -top-12 -right-8 h-32 w-32 rounded-full bg-leaf-100/70" />

        <div className="relative flex flex-col items-center gap-5 text-center sm:flex-row sm:text-left">
          <Hila pose="siap-membantu" className="w-40 shrink-0 sm:w-52" />
          <div>
            <h2 className="text-4xl leading-[1.05] font-extrabold text-leaf-900">Ada yang ingin Kakak tanyakan?</h2>
            <p className="mt-2 text-muted">Kami siap membantu Kakak menemukan buah favorit.</p>
            <a
              href={waLink()}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 inline-flex items-center gap-2 rounded-full bg-leaf-700 px-5 py-2.5 font-bold text-white shadow-sm hover:bg-leaf-500"
            >
              <WhatsAppIcon className="h-5 w-5" />
              Chat WhatsApp Healthila
            </a>
            <Link href="/cs" className="mt-2.5 flex w-fit items-center gap-2 rounded-full bg-white px-3 py-1 text-sm font-semibold text-leaf-700 ring-1 ring-leaf-100 max-sm:mx-auto hover:bg-leaf-50">
              <span className="h-2 w-2 rounded-full bg-leaf-500" aria-hidden />
              Tanya Hila, CS 24 Jam
            </Link>
          </div>
        </div>

        <div className="relative space-y-3">
          {FAQ.map(([q, a], i) => (
            <details key={q} className="group rounded-2xl bg-white shadow-sm ring-1 ring-black/5">
              <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3.5 font-semibold text-ink [&::-webkit-details-marker]:hidden">
                <span className="shrink-0 rounded-lg bg-leaf-50 px-2 py-0.5 text-sm font-bold text-leaf-700">{String(i + 1).padStart(2, "0")}</span>
                <span className="min-w-0 flex-1">{q}</span>
                <ChevronDown className="h-5 w-5 shrink-0 text-muted transition group-open:rotate-180" aria-hidden />
              </summary>
              <p className="px-4 pb-4 sm:pl-[3.6rem] text-sm leading-relaxed text-muted">{a}</p>
            </details>
          ))}
        </div>
      </div>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: FAQ.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
        }}
      />
    </section>
  );
}
