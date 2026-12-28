import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { isTrackCode, loadTrack } from "@/lib/tracking/track";
import { LacakMap } from "./LacakMap";
import { switchAccount } from "./actions";

export const metadata: Metadata = { title: "Lacak kiriman", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/**
 * Lacak kurir Healthila. Wajib masuk dengan nomor WhatsApp dulu; posisi kurir
 * hanya untuk nomor pemesan atau penerima order ini.
 */
export default async function LacakPage({ params }: PageProps<"/lacak/[code]">) {
  const { code } = await params;
  if (!isTrackCode(code)) return <Shell><p className="text-center text-muted">Link lacak tidak dikenal.</p></Shell>;
  const data = await loadTrack(code).catch(() => null);
  if (!data) return <Shell><p className="text-center text-muted">Posisi kurir belum bisa dimuat. Coba buka lagi sebentar lagi.</p></Shell>;
  if (data.state === "perlu_login") redirect(`/masuk?next=${encodeURIComponent(`/lacak/${code}`)}`);
  if (data.state === "tidak_dikenal") return <Shell><p className="text-center text-muted">Link lacak tidak dikenal.</p></Shell>;
  if (data.state === "bukan_pemilik") {
    return (
      <Shell>
        <h1 className="text-center text-xl font-extrabold text-leaf-900">Link ini untuk pemesan</h1>
        <p className="mt-2 text-center text-muted">
          Posisi kurir hanya bisa dilihat dengan nomor WhatsApp yang dipakai memesan atau nomor penerima pesanan ini.
        </p>
        <form action={switchAccount.bind(null, code)} className="mt-5 flex justify-center">
          <button type="submit" className="flex h-11 items-center rounded-full bg-leaf-700 px-6 font-bold text-white hover:bg-leaf-900">
            Masuk dengan nomor lain
          </button>
        </form>
      </Shell>
    );
  }
  return <LacakMap code={code} initial={data} />;
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-lg px-4 py-10">
      <div className="rounded-3xl bg-white/70 p-6 ring-1 ring-leaf-100 sm:p-8">{children}</div>
    </div>
  );
}
