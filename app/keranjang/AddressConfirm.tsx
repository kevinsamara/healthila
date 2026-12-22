"use client";

import type { CheckoutAddressCheck } from "./actions";

/**
 * Konfirmasi alamat di checkout bila alamat rancu / kurang lengkap / nama
 * tempat ada di beberapa lokasi. Pembeli bisa memilih lokasi yang benar,
 * membagikan lokasi, melengkapi alamat, atau tetap lanjut.
 */
export default function AddressConfirm({
  address,
  check,
  onPick,
  onShareLocation,
  onEdit,
  onProceed,
}: {
  address: string;
  check: CheckoutAddressCheck;
  onPick: (c: { lat: number; lng: number; label: string }) => void;
  onShareLocation: () => void;
  onEdit: () => void;
  onProceed: () => void;
}) {
  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/40 p-3 sm:items-center" role="dialog" aria-modal="true">
      <div className="max-h-[88vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-5 shadow-xl">
        <h3 className="text-base font-bold text-leaf-900">Cek lagi alamatnya ya, Kak</h3>
        <p className="mt-1 text-sm text-muted">{address}</p>
        <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-plum-700">
          {check.reasons.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
        {check.candidates.length > 1 && (
          <div className="mt-4">
            <p className="text-sm font-semibold text-ink">Yang mana lokasinya?</p>
            <div className="mt-2 space-y-2">
              {check.candidates.map((c) => (
                <button
                  key={`${c.lat},${c.lng}`}
                  type="button"
                  onClick={() => onPick({ lat: c.lat, lng: c.lng, label: c.name || c.address })}
                  className="block w-full rounded-xl px-3 py-2 text-left text-xs ring-1 ring-leaf-100 hover:ring-leaf-500"
                >
                  {c.name && <span className="block font-semibold text-ink">{c.name}</span>}
                  <span className="block text-muted">{c.address}</span>
                </button>
              ))}
            </div>
          </div>
        )}
        <div className="mt-5 grid gap-2">
          <button type="button" onClick={onShareLocation} className="rounded-full bg-leaf-700 py-2.5 text-sm font-bold text-white hover:bg-leaf-900">
            📍 Bagikan lokasi saya
          </button>
          <button type="button" onClick={onEdit} className="rounded-full py-2.5 text-sm font-semibold text-leaf-700 ring-1 ring-leaf-200">
            Lengkapi alamat (kelurahan, kecamatan, patokan)
          </button>
          <button type="button" onClick={onProceed} className="py-2 text-xs font-medium text-muted underline">
            Alamat sudah benar, lanjutkan pesanan
          </button>
        </div>
      </div>
    </div>
  );
}
