import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Hila } from "./Hila";
import { JsonLd } from "./JsonLd";

/**
 * Homepage FAQ, two columns: Hila + title + CS link on the left, questions on
 * the right (one column on phones). Answers target "toko buah / parcel buah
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
    <section className="bg-white">
      <div className="mx-auto grid max-w-6xl items-start gap-8 px-4 py-16 lg:grid-cols-[minmax(0,4fr)_minmax(0,7fr)] lg:gap-12">
        <div className="flex items-center gap-4 lg:flex-col lg:items-start">
          <Hila pose="siap-membantu" className="w-24 shrink-0 sm:w-28 lg:w-44" />
          <div>
            <h2 className="text-3xl font-extrabold text-ink sm:text-4xl">Pertanyaan yang sering ditanyakan</h2>
            <p className="mt-2 text-muted">Masih ada pertanyaan lain?</p>
            <Link href="/cs" className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-leaf-700 px-4 py-2 text-sm font-bold text-white hover:bg-leaf-500">
              Tanya CS 24 Jam
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </div>
        </div>
        <div className="space-y-3">
          {FAQ.map(([q, a]) => (
            <details key={q} className="group rounded-2xl bg-cream p-4 ring-1 ring-leaf-100">
              <summary className="cursor-pointer font-semibold text-ink">{q}</summary>
              <p className="mt-2 text-sm leading-relaxed text-muted">{a}</p>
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
