import Image from "next/image";
import Link from "next/link";
import { Building2 } from "lucide-react";

/**
 * /parcel "Dipercaya oleh banyak mitra": companies that ordered Healthila
 * parcels (owner's list, Nov 2026). Logos are cut from the owner's
 * "Healthila Gifts" poster (public/mitra). Government bodies and political
 * parties are named in text only — no state emblems or party logos.
 */
const LOGOS: [file: string, name: string][] = [
  ["bca", "BCA"], ["mandiri", "Bank Mandiri"], ["bri", "BRI"], ["bsi", "Bank Syariah Indonesia"], ["cimb-niaga", "CIMB Niaga"],
  ["pln", "PLN"], ["djp", "Direktorat Jenderal Pajak"], ["bank-jatim", "Bank Jatim"], ["btpn", "Bank BTPN"], ["jenius", "Jenius"],
  ["smbc", "Bank SMBC Indonesia"], ["muamalat", "Bank Muamalat"], ["nobu", "Nobu National Bank"], ["bank-bukopin", "Bank Bukopin"], ["kb", "KB"],
  ["ccb", "China Construction Bank"], ["mirae-asset", "Mirae Asset"], ["jamkrindo", "Jamkrindo"], ["kbru", "KBRU Insurance Brokers"],
  ["indomak", "Indomak"], ["thursina-iibs", "Thursina IIBS"], ["sari-bahari", "Sari Bahari"], ["sinar-mas", "PT Sinar Mas Baja Perkasa"],
  ["nusantara-steelmills", "Nusantara Steelmills Indonesia"], ["mikatasa", "Mikatasa"], ["dove-chemcos", "Dove Chemcos Indonesia"],
  ["omi", "PT Oxy Management Indonesia"], ["element", "Element"], ["kdm", "Kaltim Daya Mandiri"],
];
const TEXT_ONLY = ["MPR RI", "Pemerintah Kota Malang", "Otoritas Jasa Keuangan", "Partai Demokrat", "Partai Amanat Nasional"];

const half = Math.ceil(LOGOS.length / 2);
const ROWS = [LOGOS.slice(0, half), LOGOS.slice(half)];

export function TrustedPartners() {
  return (
    <section className="mx-auto max-w-7xl px-4 pt-14">
      <div className="text-center">
        <p className="text-sm font-bold tracking-wide text-leaf-500 uppercase">Healthila Gifts untuk perusahaan</p>
        <h2 className="mt-1 text-3xl font-extrabold text-ink sm:text-4xl">Dipercaya oleh banyak mitra</h2>
        <p className="mx-auto mt-2 max-w-xl text-muted">
          Parcel buah Healthila sudah dikirim untuk bank, BUMN, instansi, dan perusahaan di Malang, Jawa Timur, dan seluruh Indonesia.
        </p>
      </div>

      <div className="mt-8 space-y-3 [mask-image:linear-gradient(90deg,transparent,#000_6%,#000_94%,transparent)]">
        {ROWS.map((row, r) => (
          <div key={r} className="brand-marquee overflow-hidden motion-reduce:overflow-x-auto">
            <ul
              className="brand-marquee-track flex w-max"
              style={{ animationDuration: `${row.length * 4}s`, animationDirection: r ? "reverse" : undefined }}
            >
              {[0, 1].map((n) =>
                row.map(([file, name]) => (
                  <li key={`${n}-${file}`} aria-hidden={n === 1 || undefined} className="px-1.5 sm:px-2">
                    <span
                      className="flex h-16 w-32 items-center justify-center rounded-2xl bg-white px-4 ring-1 ring-black/5 sm:h-20 sm:w-40"
                      title={name}
                    >
                      <span className="relative h-full max-h-11 w-full sm:max-h-12">
                        <Image
                          src={`/mitra/${file}.webp`}
                          alt={n === 1 ? "" : name}
                          fill
                          sizes="160px"
                          className="object-contain transition sm:opacity-80 sm:grayscale sm:hover:opacity-100 sm:hover:grayscale-0"
                        />
                      </span>
                    </span>
                  </li>
                )),
              )}
            </ul>
          </div>
        ))}
      </div>

      <p className="mx-auto mt-5 flex max-w-3xl flex-wrap items-center justify-center gap-2 text-sm text-muted">
        <span>Juga dipercaya oleh</span>
        {TEXT_ONLY.map((t) => (
          <span key={t} className="rounded-full bg-white px-3 py-1 font-semibold text-ink ring-1 ring-black/5">
            {t}
          </span>
        ))}
      </p>

      <div className="mt-6 text-center">
        <Link
          href="/korporat"
          className="inline-flex items-center gap-2 rounded-full bg-leaf-700 px-6 py-3 font-bold text-white shadow-sm hover:bg-leaf-500"
        >
          <Building2 className="h-5 w-5" aria-hidden />
          Pesan parcel untuk kantor
        </Link>
      </div>
    </section>
  );
}
