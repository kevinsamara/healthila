"use client";

import { useState } from "react";
import { Check, Copy, Gift, Share2 } from "lucide-react";

/** Kartu "Ajak teman": kode referral pembeli + tombol salin dan bagikan. */
export function ReferralShare({
  code,
  shareUrl,
  referrerPoints,
  referredPoints,
  invited,
  rewarded,
}: {
  code: string;
  shareUrl: string;
  referrerPoints: number;
  referredPoints: number;
  invited: number;
  rewarded: number;
}) {
  const [copied, setCopied] = useState(false);
  const text = `Aku langganan buah segar di Healthila. Pakai kode referral ${code} di pesanan pertamamu ya, nanti kamu dapat ${referredPoints} poin bonus. Pesan di sini: ${shareUrl}`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // clipboard ditolak browser: kode tetap terlihat untuk disalin manual
    }
  }

  async function share() {
    if (typeof navigator !== "undefined" && "share" in navigator) {
      try {
        await navigator.share({ title: "Healthila", text, url: shareUrl });
        return;
      } catch {
        // dibatalkan pembeli, atau tidak didukung: pakai WhatsApp
      }
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
  }

  return (
    <div className="rounded-2xl bg-white p-5 ring-1 ring-leaf-100 sm:col-span-2">
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-plum-700">
        <Gift className="h-4 w-4" /> Ajak teman
      </div>
      <p className="mt-2 text-sm text-muted">
        Bagikan kode ini. Saat teman Kakak memakainya di pesanan pertama, Kakak dapat <b className="text-ink">{referrerPoints} poin</b> dan
        teman dapat <b className="text-ink">{referredPoints} poin</b> setelah invoicenya terbit.
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className="rounded-xl bg-leaf-50 px-4 py-2 font-mono text-2xl font-extrabold tracking-widest text-leaf-900 ring-1 ring-leaf-100">{code}</span>
        <button
          type="button"
          onClick={copy}
          className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-leaf-700 px-4 text-sm font-semibold text-leaf-700 hover:bg-leaf-50"
        >
          {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} {copied ? "Tersalin" : "Salin"}
        </button>
        <button
          type="button"
          onClick={share}
          className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-leaf-700 px-4 text-sm font-semibold text-white hover:bg-leaf-900"
        >
          <Share2 className="h-4 w-4" /> Bagikan
        </button>
      </div>
      {invited > 0 && (
        <p className="mt-3 text-xs text-muted">
          {invited} teman sudah memakai kode Kakak{rewarded > 0 ? `, ${rewarded} di antaranya sudah memberi bonus poin` : ""}.
        </p>
      )}
    </div>
  );
}
