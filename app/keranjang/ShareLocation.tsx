"use client";

import { useState } from "react";

export type BuyerGps = { lat: number; lng: number; accuracy: number; /** Diisi kalau pembeli memilih dari daftar lokasi, bukan GPS. */ label?: string };

/** Minta lokasi GPS dari browser. Ditolak/gagal → Error berisi pesan untuk pembeli. */
export function requestBuyerGps(): Promise<BuyerGps> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      reject(new Error("HP ini tidak bisa membagikan lokasi. Tulis kelurahan dan kecamatan di alamat ya."));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy ?? 0 }),
      (e) =>
        reject(
          new Error(
            e.code === e.PERMISSION_DENIED
              ? "Izin lokasi ditolak. Aktifkan izin lokasi di browser, atau tulis kelurahan dan kecamatan di alamat."
              : "Lokasi belum terbaca. Coba lagi di tempat terbuka.",
          ),
        ),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  });
}

function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(s)));
}

/** Catatan order untuk CRM (CRM mengenali "Lokasi GPS pembeli" sebagai titik pasti). */
export function gpsNote(gps: BuyerGps | null): string | null {
  if (!gps) return null;
  const at = `https://maps.google.com/?q=${gps.lat.toFixed(6)},${gps.lng.toFixed(6)}`;
  return gps.label
    ? `📍 Lokasi dipilih pembeli: ${at} (${gps.label.slice(0, 80)})`
    : `📍 Lokasi GPS pembeli: ${at} (±${Math.round(gps.accuracy)} m)`;
}

/**
 * Tombol "Bagikan lokasi saya" di checkout. Opsional: membantu kurir
 * menemukan rumah pembeli tanpa menebak dari alamat teks.
 */
export default function ShareLocation({
  value,
  onChange,
  guess,
}: {
  value: BuyerGps | null;
  onChange: (v: BuyerGps | null) => void;
  /** Titik hasil tebakan alamat teks, untuk memperingatkan kalau GPS jauh. */
  guess: { lat: number; lng: number } | null;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  function share() {
    setError("");
    setBusy(true);
    requestBuyerGps()
      .then((g) => onChange(g))
      .catch((e: unknown) => setError(e instanceof Error ? e.message : "Lokasi belum terbaca."))
      .finally(() => setBusy(false));
  }

  const farKm = value && guess ? distanceKm(value, guess) : null;

  return (
    <div className="-mt-2 mb-4 rounded-xl bg-leaf-50 px-3 py-2.5 text-xs ring-1 ring-leaf-100">
      {value ? (
        <div className="space-y-1">
          <p className="font-semibold text-leaf-700">
            ✓ {value.label ? `Lokasi dipilih: ${value.label}` : `Lokasi tersimpan (akurasi ±${Math.round(value.accuracy)} m)`}{" "}
            <a
              href={`https://www.google.com/maps/search/?api=1&query=${value.lat},${value.lng}`}
              target="_blank"
              rel="noopener noreferrer"
              className="font-normal underline"
            >
              lihat di peta
            </a>
          </p>
          {!value.label && farKm !== null && farKm > 2 && (
            <p className="text-amber-700">
              Lokasi kamu sekarang sekitar {farKm.toFixed(1).replace(".", ",")} km dari alamat yang ditulis. Pakai lokasi ini hanya kalau kamu sedang di alamat pengiriman.
            </p>
          )}
          {!value.label && value.accuracy > 200 && <p className="text-amber-700">Akurasinya rendah. Coba bagikan lagi dengan GPS menyala.</p>}
          <button type="button" onClick={() => onChange(null)} className="text-muted underline">
            Hapus lokasi
          </button>
        </div>
      ) : (
        <div className="space-y-1">
          <button
            type="button"
            onClick={share}
            disabled={busy}
            className="rounded-lg bg-white px-3 py-1.5 font-semibold text-leaf-700 ring-1 ring-leaf-200 hover:ring-leaf-500 disabled:opacity-60"
          >
            {busy ? "Membaca lokasi…" : "📍 Bagikan lokasi saya"}
          </button>
          <p className="text-muted">
            Sedang di alamat pengiriman? Bagikan lokasi supaya kurir tidak salah arah. Kalau tidak, tulis kelurahan dan kecamatan di alamat.
          </p>
          {error && <p className="text-amber-700">{error}</p>}
        </div>
      )}
    </div>
  );
}
