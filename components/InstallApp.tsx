"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { MoreVertical, Share, Smartphone, SquarePlus, X } from "lucide-react";
import { Hila } from "@/components/Hila";

/**
 * "Pasang di HP": puts Healthila on the phone's home screen (app/manifest.ts).
 * Android Chrome/Edge/Samsung fire `beforeinstallprompt`, so one tap opens
 * the browser's own "Instal" dialog. Browsers can't add it silently, and
 * Safari (iPhone) has no such event — there the button shows the 2 steps
 * (Bagikan → Tambah ke Layar Utama). Hidden once opened from the home screen.
 */

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

// The event fires once per page load, often before the button mounts (it lives
// in the mobile menu/footer), so InstallCatcher in the layout keeps it here.
let deferred: InstallEvent | null = null;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
const subscribe = (f: () => void) => {
  subs.add(f);
  return () => subs.delete(f);
};

export function InstallCatcher() {
  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault(); // keep Chrome's mini-bar away; our button shows the dialog
      deferred = e as InstallEvent;
      emit();
    };
    const onInstalled = () => {
      deferred = null;
      emit();
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);
  return null;
}

const noSub = () => () => {};
const isStandalone = () =>
  window.matchMedia("(display-mode: standalone)").matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true;

type Platform = "ios" | "inapp" | "android" | "desktop";
function detect(): Platform {
  const ua = navigator.userAgent;
  if (/Instagram|FBAN|FBAV|FB_IAB|Line\/|TikTok|musical_ly/i.test(ua)) return "inapp";
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return "ios";
  if (/Android/.test(ua)) return "android";
  return "desktop";
}

export function InstallAppButton({ className = "", label = "Pasang Healthila di HP" }: { className?: string; label?: string }) {
  const standalone = useSyncExternalStore(noSub, isStandalone, () => false);
  useSyncExternalStore(subscribe, () => deferred, () => null);
  const [help, setHelp] = useState<Platform | null>(null);

  if (standalone) return null;

  const onClick = async () => {
    if (deferred) {
      const ev = deferred;
      await ev.prompt();
      await ev.userChoice.catch(() => null);
      deferred = null; // a prompt event works only once
      emit();
      return;
    }
    setHelp(detect());
  };

  return (
    <>
      <button type="button" onClick={onClick} className={`inline-flex items-center gap-2 ${className}`}>
        <Smartphone className="h-4 w-4 shrink-0" aria-hidden />
        {label}
      </button>
      {help && <InstallHelp platform={help} onClose={() => setHelp(null)} />}
    </>
  );
}

function InstallHelp({ platform, onClose }: { platform: Platform; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const steps: { icon: React.ReactNode; text: React.ReactNode }[] =
    platform === "ios"
      ? [
          { icon: <Share className="h-5 w-5" />, text: <>Ketuk tombol <b>Bagikan</b> (kotak dengan panah ke atas) di bawah layar Safari.</> },
          { icon: <SquarePlus className="h-5 w-5" />, text: <>Gulir lalu pilih <b>Tambah ke Layar Utama</b>, kemudian ketuk <b>Tambah</b>.</> },
        ]
      : platform === "inapp"
        ? [
            { icon: <MoreVertical className="h-5 w-5" />, text: <>Ketuk menu <b>⋯</b> di pojok kanan atas, pilih <b>Buka di browser</b> (Chrome/Safari).</> },
            { icon: <Smartphone className="h-5 w-5" />, text: <>Di browser, ketuk lagi tombol <b>Pasang Healthila di HP</b>.</> },
          ]
        : platform === "android"
          ? [
              { icon: <MoreVertical className="h-5 w-5" />, text: <>Ketuk menu <b>⋮</b> di pojok kanan atas browser.</> },
              { icon: <SquarePlus className="h-5 w-5" />, text: <>Pilih <b>Tambahkan ke layar utama</b> atau <b>Instal aplikasi</b>, lalu <b>Tambah</b>.</> },
            ]
          : [
              { icon: <Smartphone className="h-5 w-5" />, text: <>Buka <b>healthila.id</b> di HP Kakak.</> },
              { icon: <SquarePlus className="h-5 w-5" />, text: <>Ketuk tombol <b>Pasang Healthila di HP</b> di menu atau bagian bawah halaman.</> },
            ];

  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/40 p-3 sm:items-center" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="install-title"
        className="relative w-full max-w-sm rounded-3xl bg-white p-5 text-left text-ink shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button type="button" onClick={onClose} aria-label="Tutup" className="absolute top-3 right-3 rounded-full p-1.5 text-muted hover:bg-black/5">
          <X className="h-5 w-5" />
        </button>
        <Hila pose="bisa-banget" className="mx-auto w-32" />
        <h2 id="install-title" className="mt-2 text-center text-lg font-extrabold">
          Pasang Healthila di HP
        </h2>
        <p className="mt-1 text-center text-sm text-muted">Sekali pasang, tinggal ketuk ikon Healthila di layar HP untuk belanja.</p>
        <ol className="mt-4 space-y-3">
          {steps.map((s, i) => (
            <li key={i} className="flex items-start gap-3 rounded-2xl bg-leaf-50 p-3 text-sm leading-snug">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-white text-leaf-700">{s.icon}</span>
              <span>
                <span className="font-bold text-leaf-700">{i + 1}. </span>
                {s.text}
              </span>
            </li>
          ))}
        </ol>
        <button type="button" onClick={onClose} className="mt-4 w-full rounded-full bg-leaf-700 py-2.5 text-sm font-bold text-white">
          Oke, mengerti
        </button>
      </div>
    </div>
  );
}
