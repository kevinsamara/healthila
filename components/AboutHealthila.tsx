import Link from "next/link";
import { getGoogleReviews, type GooglePhoto } from "@/lib/google-reviews";
import { site } from "@/lib/site";
import { ArrowRight, Camera, Gift, ShieldCheck, ShoppingCart, Star, Truck } from "lucide-react";

/**
 * Home "Buah istimewa" — Google Maps listing photos + rating on the left; the
 * promise, three points and the two main ways in (buah segar, parcel) on the
 * right. The map lives on /kontak.
 */
export async function AboutHealthila() {
  const place = await getGoogleReviews();
  const photos = (place?.photos ?? []).filter((p) => p.width >= p.height * 0.6).slice(0, 4);

  // One wide shot on top, three below (reference layout, Nov 2026).
  const big = photos.find((p) => p.width >= p.height) ?? photos[0];
  const small = photos.filter((p) => p !== big).slice(0, 3);

  return (
    <section className="bg-white">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 pt-16 pb-10 lg:grid-cols-[1fr_1.05fr] lg:items-center lg:gap-14">
        {/* Left: the real store (Google Maps listing photos) */}
        <div className="space-y-3">
          {big && <Photo p={big} className="aspect-[16/9] rounded-3xl" />}
          {small.length > 0 && (
            <div className="grid grid-cols-3 gap-3">
              {small.map((p) => (
                <Photo key={p.name} p={p} className="aspect-[4/3] rounded-2xl" />
              ))}
            </div>
          )}
          {place?.rating ? (
            <div className="flex items-center gap-4 rounded-2xl bg-cream px-5 py-3.5 ring-1 ring-black/5">
              <Star className="h-7 w-7 shrink-0 fill-sun-400 text-sun-400" aria-hidden />
              <p className="text-3xl font-extrabold text-ink">
                {place.rating.toFixed(1)}
                <span className="text-xl text-muted">/5</span>
              </p>
              <div className="min-w-0 flex-1 text-sm leading-tight">
                <p className="font-bold text-ink">Dipercaya pelanggan Healthila</p>
                <p className="mt-0.5 text-muted">{place.count} ulasan di Google</p>
              </div>
              <a
                href={site.googleMaps}
                target="_blank"
                rel="noopener noreferrer"
                className="hidden shrink-0 items-center gap-1 text-sm font-bold text-leaf-700 hover:underline sm:inline-flex"
              >
                Lihat ulasan <ArrowRight className="h-4 w-4" aria-hidden />
              </a>
            </div>
          ) : null}
        </div>

        {/* Right: the promise, three proofs, two ways in */}
        <div>
          <p className="text-sm font-bold tracking-wide text-leaf-500 uppercase">Toko buah online di Malang</p>
          <h2 className="mt-2 text-5xl leading-[1.02] font-extrabold text-leaf-900 sm:text-6xl">
            Buah istimewa, untuk hidup yang lebih{" "}
            <span className="relative inline-block">
              baik.
              <svg viewBox="0 0 120 12" className="absolute -bottom-2 left-0 h-3 w-full text-lime-400" aria-hidden>
                <path d="M2 8c20-6 40-6 60-2s38 4 56-3" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
              </svg>
            </span>
          </h2>
          <p className="mt-5 text-lg leading-relaxed text-muted">
            Kami percaya buah berkualitas bukan sekadar makanan. Setiap buah punya cerita, rasa, dan pengalaman yang layak dinikmati lebih banyak
            orang.
          </p>

          <ul className="mt-7 grid gap-3 sm:grid-cols-3">
            <Point icon={<ShieldCheck />} title="Dipilih dengan teliti">
              Setiap buah dipilih dan disortir sebelum dikirim, dilindungi{" "}
              <Link href="/garansi" className="font-semibold text-leaf-700 underline">
                Garansi Healthila
              </Link>
              .
            </Point>
            <Point icon={<Truck />} title="Dikirim dengan perhatian">
              Packing rapi, diantar se-Kota Malang, Batu, dan Kabupaten Malang.
            </Point>
            <Point icon={<Gift />} title="Untuk setiap momen">
              Buah segar, jus, dessert, sampai parcel & hampers spesial.
            </Point>
          </ul>

          <div className="mt-7 flex flex-wrap gap-3">
            <Link
              href="/buah-segar"
              className="inline-flex items-center gap-2 rounded-full bg-leaf-700 px-6 py-3 font-bold text-white shadow-sm hover:bg-leaf-500"
            >
              <ShoppingCart className="h-5 w-5" aria-hidden />
              Jelajahi Buah Segar
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
            <Link
              href="/parcel"
              className="inline-flex items-center gap-2 rounded-full px-6 py-3 font-bold text-leaf-700 ring-2 ring-leaf-700 hover:bg-leaf-50"
            >
              <Gift className="h-5 w-5" aria-hidden />
              Lihat Hampers & Parcel
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

/** Google listing photo; the photographer credit is required by Google. */
function Photo({ p, className }: { p: GooglePhoto; className: string }) {
  return (
    <figure className={`group relative overflow-hidden bg-leaf-50 ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element -- Google listing photo via /api/place-photo */}
      <img
        src={`/api/place-photo?n=${encodeURIComponent(p.name)}&w=900`}
        alt="Foto toko Healthila di Google Maps"
        loading="lazy"
        className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
      />
      {p.author && (
        <figcaption className="absolute right-1.5 bottom-1.5 max-w-[90%] truncate rounded-full bg-black/40 px-2 py-0.5 text-[9px] text-white">
          {p.authorUri ? (
            <a href={p.authorUri} target="_blank" rel="noopener noreferrer">
              <Camera className="mr-0.5 inline h-2.5 w-2.5" />
              {p.author}
            </a>
          ) : (
            <>
              <Camera className="mr-0.5 inline h-2.5 w-2.5" />
              {p.author}
            </>
          )}
        </figcaption>
      )}
    </figure>
  );
}

function Point({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <li className="rounded-2xl bg-leaf-50/70 p-4 ring-1 ring-leaf-100">
      <span className="text-leaf-700 [&>svg]:h-8 [&>svg]:w-8 [&>svg]:stroke-[1.6]">{icon}</span>
      <p className="mt-3 font-bold leading-snug text-ink">{title}</p>
      <p className="mt-1 text-sm leading-relaxed text-muted">{children}</p>
    </li>
  );
}
