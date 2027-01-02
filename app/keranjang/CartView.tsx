"use client";

import { checkCheckoutAddress, type CheckoutAddressCheck } from "./actions";
import ShareLocation, { gpsNote, requestBuyerGps, type BuyerGps } from "./ShareLocation";
import AddressConfirm from "./AddressConfirm";
import { Hila } from "@/components/Hila";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { cartTotal, clearCart, setQty, useCart, type CartItem } from "@/lib/cart";
import { qtyLabel, rupiah } from "@/lib/format";
import { trackEvent } from "@/lib/analytics";
import {
  dayLabel,
  INSTANT_APPS,
  isSunday,
  isClosedDay,
  closedDayReason,
  type Holidays,
  jakartaNow,
  nextDeliveryDate,
  earliestDeliveryDate,
  firstShipDate,
  isLateSameDay,
  SAME_DAY_CLOSE_LABEL,
  sameDayClosed,
  sameDayCutoff,
  slotOpen,
  slotTime,
  type DeliverySlot,
  type InstantApp,
} from "@/lib/delivery";
import { FREE_SHIPPING, waLink } from "@/lib/site";
import { clearStoredReferral, readStoredReferral, storeReferral } from "@/lib/referral";
import { applyRedeemToWebOrder, checkPreorderQuota, checkReferral, checkVoucher, confirmOnlyNames, getCheckoutProfile, hasImlekProduct, hasNatalParcel, hasParcelInCart, placeOrder, type PreorderQuotaHit } from "./actions";
import { CartRedeemBanner } from "./CartRedeemBanner";
import { NATAL_FREE_DELIVERY, natalShippingDiscount } from "@/lib/natal";
import { IMLEK_FREE_ONGKIR, imlekFreeOngkirOpen, imlekShippingDiscount } from "@/lib/imlek";
import { type OngkirState, useOngkir } from "./useOngkir";
import { useInstantRates } from "./useInstantRates";
import type { InstantRateOption } from "./actions";
import { AlarmClock, Bike, Cake, CalendarX, Gift, Headphones, Leaf, Lock, ShieldCheck, Ticket, Trash2, Truck, Wallet } from "lucide-react";
import type { Product } from "@/lib/catalog";
import { QuickAdd } from "@/components/QuickAdd";
import { displayPrice } from "@/lib/price";

type Form = {
  name: string;
  phone: string;
  address: string;
  date: string;
  notes: string;
  slot: number | null;
  /** Checkout parcel: penerima berbeda dari pemesan. Default false — pemesan =
   *  penerima. True = tampilkan + kirim recipient fields ke web_place_order. */
  giftMode: boolean;
  recipientName: string;
  recipientPhone: string;
  giftCardTo: string;
  giftCardFrom: string;
  giftCardMessage: string;
  /**
   * Shipping mode:
   * - "kurir": Kurir Healthila (Malang + sekitarnya), zona tarif via CRM
   * - "instan": Instan via ojol (Biteship quote, QRIS langsung kalau quote ada)
   * - "jatim": Flat Rp 20.000 untuk Jatim non-Malang, max 10kg, admin book kurir
   */
  ship: "kurir" | "instan" | "jatim";
  app: InstantApp | null;
  /** Snapshot pilihan dari Biteship rates (null kalau fallback ke chip picker). */
  instantRate: InstantRateOption | null;
  /** Instant only, after 17.00 WIB: buyer asks for delivery tonight (admin confirms on WhatsApp, no QRIS). */
  tonight: boolean;
};

const JATIM_FLAT_FEE = 20000;
const JATIM_MAX_WEIGHT_G = 10000;
const JATIM_PROVINCE_KEYWORDS = /jawa timur|east java/i;
const MALANG_CITY_KEYWORDS = /^(kota\s+)?malang(\s+city)?$|^malang\s+kabupaten$|^kabupaten\s+malang$/i;
type Done = { tonight: string | null; code: string; customerStatus: "new" | "existing" | null; wa: string; freeShippingMax: number | null; freeShippingImlek: boolean; waitlisted: string[]; referral: { ok: boolean; message: string } | null };
type Profile = NonNullable<Awaited<ReturnType<typeof getCheckoutProfile>>>;
export type BundleRule = {
  max_qty_per_customer: number | null;
  min_companion_subtotal_idr: number | null;
  min_companion_qty: number | null;
};

const BUYER_KEY = "healthila_buyer";

export function CartView({ slots, holidays = [], bundleRules = {}, recs = [] }: { slots: DeliverySlot[]; holidays?: Holidays; bundleRules?: Record<string, BundleRule>; recs?: Product[] }) {
  const items = useCart();
  const [form, setForm] = useState<Form>({
    name: "", phone: "", address: "", date: "", notes: "", slot: null,
    ship: "kurir", app: null, instantRate: null, tonight: false,
    giftMode: false, recipientName: "", recipientPhone: "",
    giftCardTo: "", giftCardFrom: "", giftCardMessage: "",
  });
  const [dateError, setDateError] = useState<string | null>(null);
  // Show the delivery date instead of leaving it blank (blank used to mean
  // "tomorrow" even when today's kloter was still open). Browser-only: the page is cached.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- needs the browser clock
    setForm((f) => (f.date && !isClosedDay(f.date, holidays) ? f : { ...f, date: earliestDeliveryDate(slots, jakartaNow(), holidays) }));
  }, [slots, holidays]);
  // Browser clock (page is cached), ticking so a form left open past 17.00 moves on.
  const [now, setNow] = useState<ReturnType<typeof jakartaNow> | null>(null);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- clock is browser-only (page is cached)
    setNow(jakartaNow());
    const id = setInterval(() => setNow(jakartaNow()), 30_000);
    return () => clearInterval(id);
  }, []);
  // From 17.00 nothing more goes out today: today's date moves to the next delivery
  // day, unless the buyer asked for instant delivery tonight (owner, Dec 2026).
  const closedToday = now != null && sameDayClosed(now, holidays);
  useEffect(() => {
    if (!now) return;
    const asksTonight = form.ship === "instan" && form.tonight && isLateSameDay(now.date, now, holidays);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reacts to the browser clock
    if (form.tonight && !asksTonight) setForm((f) => ({ ...f, tonight: false }));
    if (sameDayClosed(now, holidays) && form.date === now.date && !asksTonight) setForm((f) => ({ ...f, date: nextDeliveryDate(now.date, holidays) }));
  }, [now, form.ship, form.tonight, form.date, holidays]);
  const [error, setError] = useState<string | null>(null);
  // Lokasi GPS pembeli (opsional) supaya kurir tidak menebak dari alamat teks.
  const [buyerGps, setBuyerGpsState] = useState<BuyerGps | null>(null);
  // Ref ikut diperbarui supaya submit ulang otomatis langsung membaca nilai terbaru.
  const buyerGpsRef = useRef<BuyerGps | null>(null);
  const setBuyerGps = (v: BuyerGps | null) => { buyerGpsRef.current = v; setBuyerGpsState(v); };
  // Konfirmasi alamat rancu / kurang lengkap sebelum pesanan dibuat.
  const [addrCheck, setAddrCheck] = useState<CheckoutAddressCheck | null>(null);
  const addrOkRef = useRef<string | null>(null);
  const addrWarnRef = useRef<string[]>([]);
  const formRef = useRef<HTMLFormElement>(null);
  const resubmit = () => setTimeout(() => formRef.current?.requestSubmit(), 0);
  const [done, setDone] = useState<Done | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [pending, startTransition] = useTransition();
  // One idempotency key per checkout attempt, reused on retry so a double tap never makes two orders.
  const orderKey = useRef<string | null>(null);
  const total = cartTotal(items);
  const ongkir = useOngkir(form.address);
  // Biteship live quote untuk pilihan "Instan via ojol". Hanya dipakai saat
  // ship === "instan"; hook tetap jalan di background supaya switch cepat.
  const instantRates = useInstantRates(
    form.address,
    items.filter((i) => !i.bundleId).map((i) => ({ qty: i.qty, price: i.price, variant: i.variant, basePerUnit: i.basePerUnit })),
  );
  const router = useRouter();
  const [payChoice, setPayChoice] = useState<"qris" | "wa">("qris");
  const [voucher, setVoucher] = useState<{ code: string; discount: number; subtotal: number } | null>(null);
  // Kode referral teman (opsional). Bisa terisi otomatis dari link ?ref=KODE.
  const [referral, setReferral] = useState<string | null>(null);
  // A voucher priced on another cart total is re-checked by the server anyway; drop it here.
  const appliedVoucher = voucher && voucher.subtotal === total ? voucher : null;
  // Semangka/melon in the cart: weight per fruit varies, admin confirms first.
  const [confirmOnly, setConfirmOnly] = useState<string[]>([]);
  const [natal, setNatal] = useState(false);
  // Gift box / parcel Imlek in the cart: free ongkir Imlek s.d. 10rb until 31 Jan (crm 0233).
  const [imlekInCart, setImlekInCart] = useState(false);
  const imlek = imlekInCart && imlekFreeOngkirOpen();
  // Cart berisi parcel/hampers? → ekspos panel pengirim/penerima + kartu ucapan
  // (section=='parcel' di CRM; selain Natal — menangkap semua hampers/parcel).
  const [cartHasParcel, setCartHasParcel] = useState(false);
  const productIds = items.filter((i) => !i.bundleId).map((i) => i.productId).sort().join(",");
  useEffect(() => {
    let live = true;
    const ids = productIds ? productIds.split(",") : [];
    void confirmOnlyNames(ids).then((n) => live && setConfirmOnly(n)).catch(() => {});
    void hasNatalParcel(ids).then((n) => live && setNatal(n)).catch(() => {});
    void hasImlekProduct(ids).then((n) => live && setImlekInCart(n)).catch(() => {});
    void hasParcelInCart(ids).then((n) => live && setCartHasParcel(n)).catch(() => {});
    return () => {
      live = false;
    };
  }, [productIds]);
  // Begitu cart jadi parcel, auto-aktifkan mode gift supaya form langsung
  // minta data penerima (parity dengan konsultasi parcel). User bisa matikan
  // manual kalau parcel dibeli untuk diri sendiri.
  useEffect(() => {
    if (cartHasParcel) setForm((f) => (f.giftMode ? f : { ...f, giftMode: true }));
  }, [cartHasParcel]);
  // Kuota PO (healthila-crm 0199/0200): produk yang kuotanya penuh untuk tanggal
  // kirim ini → pesanan masuk waiting list. Pembeli diberi tahu sebelum memesan
  // dan tidak bayar dulu (tanpa QRIS) sampai admin konfirmasi ada slot.
  const quotaKey = items
    .filter((i) => !i.isRedeem)
    .map((i) => `${i.bundleId ?? i.productId}:${i.basePerUnit ? Math.round(i.qty * i.basePerUnit * 1000) / 1000 : i.qty}:${i.bundleId ? "b" : "p"}`)
    .sort()
    .join(",");
  const [quotaHits, setQuotaHits] = useState<PreorderQuotaHit[]>([]);
  const [waitlistAck, setWaitlistAck] = useState(false);
  useEffect(() => {
    let live = true;
    const lines = quotaKey
      ? quotaKey.split(",").map((k) => {
          const [id, qty, kind] = k.split(":");
          return { productId: id, quantity: Number(qty), bundleId: kind === "b" ? id : null };
        })
      : [];
    const date = form.date || earliestDeliveryDate(slots, jakartaNow(), holidays);
    void checkPreorderQuota(date, lines)
      .then((r) => live && setQuotaHits(r))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [quotaKey, form.date, slots]);
  const waitlisted = quotaHits.filter((h) => h.full);
  const waitlistNames = Array.from(new Set(waitlisted.map((h) => h.productName)));
  // QRIS needs a known ongkir; otherwise admin confirms the total on WhatsApp.
  const instant = form.ship === "instan";
  const jatim = form.ship === "jatim";
  // Instant tonight after 17.00: only a request — admin confirms on WhatsApp, paid after.
  const lateTonight = instant && form.tonight && now != null && isLateSameDay(form.date, now, holidays);
  // Jatim non-Malang eligibility — province match AND city NOT Malang AND weight ≤ 10kg.
  const dest = instantRates.info.destination;
  const weightGrams = instantRates.info.weightGrams;
  const jatimEligible =
    !!dest?.province &&
    JATIM_PROVINCE_KEYWORDS.test(dest.province) &&
    !!dest?.city &&
    !MALANG_CITY_KEYWORDS.test(dest.city) &&
    (weightGrams ?? 0) <= JATIM_MAX_WEIGHT_G;
  // Jatim flat: RPC strict QRIS only — treat payChoice sebagai "qris" meski
  // user masih punya stale "wa" dari ship mode sebelumnya (opsi WA di-hide).
  const effectivePayChoice = jatim ? "qris" : payChoice;
  const payQris =
    effectivePayChoice === "qris" &&
    !lateTonight &&
    confirmOnly.length === 0 &&
    waitlisted.length === 0 &&
    ((!instant && !jatim && ongkir.fee != null && !ongkir.loading) ||
      (instant && form.instantRate != null) ||
      jatim);

  // Returning buyers: prefill name, phone and address saved on this device.
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(BUYER_KEY) ?? "null") as Partial<Form> | null;
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time hydration from localStorage
      if (saved) setForm((f) => ({ ...f, name: saved.name ?? "", phone: saved.phone ?? "", address: saved.address ?? "" }));
    } catch {
      // storage unavailable — start with an empty form
    }
    // Signed-in buyers: verified phone + saved addresses from the CRM.
    if (!document.cookie.split("; ").includes("hl_auth=1")) return;
    void getCheckoutProfile().then((p) => {
      if (!p) return;
      setProfile(p);
      setForm((f) => ({
        ...f,
        phone: p.phone,
        name: f.name || p.name || p.addresses[0]?.recipient || "",
        address: f.address || p.addresses[0]?.address || "",
      }));
    });
  }, []);

  if (done) return <OrderPlaced done={done} />;

  if (items.length === 0) {
    return (
      <>
        <h1 className="text-2xl font-extrabold tracking-tight text-leaf-900 sm:text-3xl">Keranjang Belanja</h1>
        <div className="mt-8 rounded-3xl bg-white p-10 text-center ring-1 ring-leaf-100">
          <Hila pose="siap-membantu" className="mx-auto mb-3 w-40" />
          <p className="text-lg font-semibold text-ink">Keranjang masih kosong</p>
          <p className="mt-1 text-muted">Yuk pilih buah segar favorit Anda.</p>
          <Link href="/katalog" className="mt-6 inline-block rounded-full bg-leaf-700 px-6 py-3 font-bold text-white hover:bg-leaf-900">
            Lihat Katalog
          </Link>
        </div>
      </>
    );
  }

  // Products, not summed quantities: weighed items (0,728 kg) made this "3,7279999999999998".
  const totalItemCount = items.length;
  function askClear() {
    if (typeof window !== "undefined" && window.confirm("Kosongkan keranjang? Semua produk akan dihapus.")) clearCart();
  }

  function checkout(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name.trim() || !form.phone.trim() || !form.address.trim()) {
      setError("Mohon isi nama, nomor WhatsApp, dan alamat pengiriman.");
      return;
    }
    if (form.giftMode) {
      if (!form.recipientName.trim()) {
        setError("Isi nama penerima parcel.");
        return;
      }
      if (!form.recipientPhone.trim()) {
        setError("Isi nomor WhatsApp penerima parcel (supaya kurir bisa hubungi).");
        return;
      }
    }
    if (instant && !form.app && !form.instantRate) {
      setError("Pilih kurir ojol di atas sebelum lanjut checkout.");
      return;
    }
    if (jatim && !jatimEligible) {
      setError("Opsi flat Jatim tidak berlaku untuk alamat ini (harus di luar Malang, maks 10 kg).");
      return;
    }
    if (waitlisted.length > 0 && jatim) {
      setError("Kuota PO untuk tanggal ini sudah penuh, jadi pesanan masuk waiting list tanpa bayar dulu. Pilih Kurir Healthila, atau hubungi admin via WhatsApp.");
      return;
    }
    if (waitlisted.length > 0 && !waitlistAck) {
      setError("Centang dulu bahwa Kakak mengerti pesanan ini masuk waiting list.");
      return;
    }
    // Alamat rancu / kurang lengkap / nama tempat di beberapa lokasi → konfirmasi
    // dulu (kecuali pembeli sudah membagikan / memilih lokasi). Flat Jatim di luar Malang dilewati.
    const addrKey = form.address.trim();
    if (!jatim && !buyerGpsRef.current && addrOkRef.current !== addrKey) {
      setError(null);
      startTransition(async () => {
        const r = await checkCheckoutAddress(addrKey).catch(() => null);
        if (r?.needsConfirm) {
          addrWarnRef.current = r.reasons;
          setAddrCheck(r);
          return;
        }
        addrOkRef.current = addrKey;
        addrWarnRef.current = [];
        resubmit();
      });
      return;
    }
    // Clock checked again at submit: the form may have been open since before 17.00.
    const submitNow = jakartaNow();
    const shipDate = form.date || (instant || jatim ? firstShipDate(submitNow, holidays) : earliestDeliveryDate(slots, submitNow, holidays));
    const tonight = instant && form.tonight && isLateSameDay(shipDate, submitNow, holidays);
    if (isLateSameDay(shipDate, submitNow, holidays) && !tonight) {
      const next = nextDeliveryDate(submitNow.date, holidays);
      setForm((f) => ({ ...f, date: next }));
      setError(
        `Sudah lewat jam ${SAME_DAY_CLOSE_LABEL}, pengiriman hari ini sudah tutup. Tanggal kirim kami pindah ke ${dayLabel(next)}. Cek lagi lalu tekan Buat Pesanan.`,
      );
      return;
    }
    setError(null);
    const firstAttempt = orderKey.current == null;
    orderKey.current ??= crypto.randomUUID();
    const snapshot = items;
    if (firstAttempt) {
      trackEvent("begin_checkout", {
        currency: "IDR",
        value: Math.round(cartTotal(snapshot)),
        items: snapshot.map((i) => ({ item_id: i.productId, item_name: i.name, price: i.price, quantity: i.qty })),
      });
    }
    startTransition(async () => {
      const deliveryMode: "reguler" | "instant" | "jatim_flat" = instant ? "instant" : jatim ? "jatim_flat" : "reguler";
      const res = await placeOrder({
        name: form.name,
        phone: form.phone,
        address: form.address,
        // Pengirim/penerima: mode gift aktif → kirim recipient terpisah.
        // Admin/CRM (migration 0193) override orders.recipient_name/phone +
        // stamp gift_card_to/from/message.
        recipientName: form.giftMode ? form.recipientName.trim() || null : null,
        recipientPhone: form.giftMode ? form.recipientPhone.trim() || null : null,
        giftCardTo: form.giftMode ? form.giftCardTo.trim() || form.recipientName.trim() || null : null,
        giftCardFrom: form.giftMode ? form.giftCardFrom.trim() || form.name.trim() || null : null,
        giftCardMessage: form.giftMode ? form.giftCardMessage.trim() || null : null,
        // Empty date = as soon as possible: today while a run is open, else the next delivery day (never Sunday).
        date: shipDate,
        slot: instant || jatim ? null : form.slot,
        instant: instant ? form.instantRate?.label ?? form.app : null,
        tonight,
        payment: payQris && !tonight ? "qris" : null,
        voucher: appliedVoucher?.code ?? null,
        referralCode: referral,
        notes: orderNotes(
          snapshot, form.notes, instant ? form.instantRate : null, jatim, waitlistNames,
          [
            gpsNote(buyerGpsRef.current),
            !buyerGpsRef.current && addrWarnRef.current.length
              ? `⚠️ CEK ALAMAT (pembeli bilang sudah benar): ${addrWarnRef.current.join("; ")}`
              : null,
          ].filter(Boolean).join("\n") || null,
        ),
        key: orderKey.current!,
        deliveryMode,
        instantShippingFee: instant ? form.instantRate?.price ?? null : null,
        shippingCity: dest?.city ?? null,
        shippingProvince: dest?.province ?? null,
        // Lokasi GPS pembeli lebih akurat daripada tebakan alamat teks.
        shippingLat: buyerGpsRef.current?.lat ?? dest?.lat ?? null,
        shippingLng: buyerGpsRef.current?.lng ?? dest?.lng ?? null,
        // Tebus Murah lines (isRedeem) skip placeOrder: price di DB bukan
        // tebus price. Mereka di-append terpisah pakai web_redeem_add_to_order
        // setelah order terbuat (lihat applyRedeemBatch di bawah).
        lines: snapshot.filter((i) => !i.isRedeem).map((i) => ({
          productId: i.productId,
          packagingId: i.packagingId,
          // Web-only packs are stored in the CRM's base unit (kg).
          quantity: i.basePerUnit ? Math.round(i.qty * i.basePerUnit * 1000) / 1000 : i.qty,
          bundleId: i.bundleId ?? null,
          // Per-fruit packs say how much; a Natal base package says so in the order.
          label: i.basePerUnit ? qtyLabel(i.qty, i.unitLabel) : !i.packagingId && i.variant ? i.variant : null,
        })),
      });
      if (!res.ok && res.fallback) {
        window.location.href = waLink(buildMessage(snapshot, cartTotal(snapshot), form, null));
        return;
      }
      if (!res.ok) {
        setError(res.error);
        return;
      }
      try {
        localStorage.setItem(BUYER_KEY, JSON.stringify({ name: form.name, phone: form.phone, address: form.address }));
      } catch {
        // not critical
      }
      const key = orderKey.current;
      orderKey.current = null;
      trackEvent("purchase", {
        transaction_id: res.code,
        currency: "IDR",
        value: Math.round(cartTotal(snapshot)),
        items: snapshot.map((i) => ({ item_id: i.productId, item_name: i.name, price: i.price, quantity: i.qty })),
      });
      // Append tebus murah lines ke order (price = tebus_price, is_redeem=true,
      // recalc web_pay_amount). Serial supaya re-init QRIS consistent.
      const redeemItems = snapshot.filter((i) => i.isRedeem && i.redeemOfferId);
      if (redeemItems.length > 0) {
        for (const r of redeemItems) {
          if (r.redeemOfferId) await applyRedeemToWebOrder(res.code, r.redeemOfferId);
        }
      }
      if (res.qris && key && !tonight) {
        clearCart();
        router.push(`/bayar/${res.code}?k=${encodeURIComponent(key)}`);
        return;
      }
      if (res.referral?.ok) clearStoredReferral();
      setDone({
        tonight: tonight ? nextDeliveryDate(submitNow.date, holidays) : null,
        referral: res.referral,
        code: res.code,
        customerStatus: res.customerStatus,
        freeShippingMax: res.freeShippingMax,
        freeShippingImlek: res.freeShippingImlek,
        waitlisted: waitlistNames,
        wa: waLink(buildMessage(snapshot, cartTotal(snapshot), { ...form, tonight }, res.code, res.freeShippingMax, res.freeShippingImlek)),
      });
      clearCart();
    });
  }

  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));
  // Healthila is closed on Sunday and on CRM holidays: such a date is refused.
  const setDate = (e: React.ChangeEvent<HTMLInputElement>) => {
    const v = e.target.value;
    const closed = v ? closedDayReason(v, holidays) : null;
    if (closed) {
      setDateError(closed);
      setForm((f) => ({ ...f, date: "" }));
      return;
    }
    const n = jakartaNow();
    if (v && isLateSameDay(v, n, holidays) && !(form.ship === "instan" && form.tonight)) {
      setDateError(
        form.ship === "instan"
          ? `Lewat jam ${SAME_DAY_CLOSE_LABEL}, pengiriman hari ini sudah tutup. Pilih besok, atau centang “kirim malam ini” di atas.`
          : `Lewat jam ${SAME_DAY_CLOSE_LABEL}, pengiriman hari ini sudah tutup. Pilih besok atau tanggal lain.`,
      );
      setForm((f) => ({ ...f, date: nextDeliveryDate(n.date, holidays) }));
      return;
    }
    setDateError(null);
    setForm((f) => ({ ...f, date: v }));
  };

  return (
    // data-hide-fab: on phones & tablets the floating WhatsApp / Hila buttons covered "Buat pesanan" (globals.css).
    <form ref={formRef} onSubmit={checkout} data-hide-fab>
      {addrCheck && (
        <AddressConfirm
          address={form.address.trim()}
          check={addrCheck}
          onPick={(c) => {
            setBuyerGps({ lat: c.lat, lng: c.lng, accuracy: 0, label: c.label });
            setAddrCheck(null);
            resubmit();
          }}
          onShareLocation={() => {
            requestBuyerGps()
              .then((g) => { setBuyerGps(g); setAddrCheck(null); resubmit(); })
              .catch((e: unknown) => { setAddrCheck(null); setError(e instanceof Error ? e.message : "Lokasi belum terbaca."); });
          }}
          onEdit={() => setAddrCheck(null)}
          onProceed={() => {
            addrOkRef.current = form.address.trim();
            setAddrCheck(null);
            resubmit();
          }}
        />
      )}
      {/* Cart header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-leaf-900 sm:text-3xl">Keranjang Belanja</h1>
          <p className="mt-1 text-sm text-muted">
            {totalItemCount} produk pilihan — tinggal selangkah lagi menuju buah segar di meja Kakak.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/katalog"
            className="inline-flex h-10 items-center rounded-full border border-leaf-200 bg-white px-4 text-sm font-semibold text-leaf-700 hover:border-leaf-500"
          >
            + Lanjut belanja
          </Link>
          <button
            type="button"
            onClick={askClear}
            className="inline-flex h-10 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-plum-700 hover:bg-plum-50"
          >
            <Trash2 className="h-4 w-4" />
            Kosongkan
          </button>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-7 xl:gap-8">
        {/* ─────────── LEFT: products + delivery + trust ─────────── */}
        <div className="min-w-0 space-y-6">
          <ul className="h-fit divide-y divide-leaf-100 rounded-3xl bg-white ring-1 ring-leaf-100">
            {items.map((i) => {
          // Server-side rules override stale localStorage snapshot (admin bisa
          // edit max/min kapan saja; cart lama tetap enforce angka terbaru).
          const rule = i.bundleId ? bundleRules[i.bundleId] : undefined;
          const effMax = rule?.max_qty_per_customer ?? i.maxQty ?? null;
          const effMinSub = rule?.min_companion_subtotal_idr ?? i.minCompanionSubtotal ?? null;
          const effMinQty = rule?.min_companion_qty ?? i.minCompanionQty ?? null;
          const companionSubtotal = items.filter((o) => !o.bundleId).reduce((s, o) => s + o.price * o.qty, 0);
          const companionQty = items.filter((o) => !o.bundleId).reduce((s, o) => s + o.qty, 0);
          const needSub = i.bundleId && effMinSub != null && companionSubtotal < effMinSub
            ? effMinSub - companionSubtotal : 0;
          const needQty = i.bundleId && effMinQty != null && companionQty < effMinQty
            ? effMinQty - companionQty : 0;
          return (
          <li key={i.key} className="flex flex-col gap-2 p-4">
          <div className="flex gap-3 sm:gap-4">
            <Link href={i.bundleId ? `/bundling/${i.slug}` : `/produk/${i.slug}`} className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-leaf-50">
              {i.photo && <Image src={i.photo} alt={i.name} fill sizes="80px" className="object-cover" />}
            </Link>
            <div className="min-w-0 flex-1">
              <Link href={i.bundleId ? `/bundling/${i.slug}` : `/produk/${i.slug}`} className="line-clamp-2 font-semibold text-ink hover:text-leaf-700">
                {i.name}
              </Link>
              {i.variant && <p className="text-sm text-muted">{i.variant}</p>}
              {i.note && <p className="mt-0.5 text-xs break-words text-plum-700 italic">Catatan: {i.note}</p>}
              <p className="mt-1 text-sm text-muted">
                {rupiah(i.price)}
                {i.unitLabel ? ` / ${i.unitLabel}` : ""}
                <span className="font-bold text-ink sm:hidden"> · {rupiah(i.price * i.qty)}</span>
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2">
                <div className="flex h-9 items-center rounded-full ring-1 ring-leaf-200">
                  <button type="button" aria-label="Kurangi" onClick={() => setQty(i.key, i.qty - 1)} className="h-9 w-9 text-leaf-700">
                    −
                  </button>
                  <span className="min-w-12 text-center text-sm font-semibold">{qtyLabel(i.qty, i.unitLabel)}</span>
                  <button
                    type="button"
                    aria-label="Tambah"
                    onClick={() => setQty(i.key, i.qty + 1)}
                    disabled={effMax != null && i.qty >= effMax}
                    className="h-9 w-9 text-leaf-700 disabled:text-leaf-200 disabled:cursor-not-allowed"
                  >
                    +
                  </button>
                </div>
                <button type="button" onClick={() => setQty(i.key, 0)} className="text-sm text-plum-700 hover:underline">
                  Hapus
                </button>
                {effMax != null && i.qty >= effMax && (
                  <span className="text-[11px] font-semibold text-plum-700">
                    {i.bundleId ? `Maks ${effMax} paket per pelanggan` : `Stok maksimum (${effMax} ${i.unitLabel ?? ""})`}
                  </span>
                )}
              </div>
            </div>
            <p className="hidden shrink-0 font-bold text-ink sm:block">{rupiah(i.price * i.qty)}</p>
          </div>
          {(needSub > 0 || needQty > 0) && (
            <div className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-900 ring-1 ring-amber-200">
              <span className="font-semibold">Ayo tambah belanja lain supaya bisa checkout paket ini:</span>
              {needSub > 0 && <> perlu <span className="font-bold">{rupiah(needSub)}</span> lagi produk lain</>}
              {needSub > 0 && needQty > 0 && <> &amp;</>}
              {needQty > 0 && <> perlu <span className="font-bold">{needQty}</span> item lain lagi</>}
              <>.</>
              <Link href="/katalog" className="ml-1 font-semibold text-leaf-700 underline">Belanja produk lain →</Link>
            </div>
          )}
          </li>
          );
        })}
      </ul>

          <Recommendations recs={recs} cart={items} />

          {/* Delivery & contact */}
          <section className="h-fit min-w-0 rounded-3xl bg-white p-5 ring-1 ring-leaf-100 sm:p-6">
            <h2 className="text-lg font-bold text-ink">Pengiriman &amp; kontak</h2>
            <p className="mt-0.5 text-sm text-muted">Isi data penerima supaya buah sampai tepat waktu.</p>
            <div className="mt-2 grid grid-cols-1 gap-x-5 md:grid-cols-2">
              {profile ? (
                <Field label="No. WhatsApp pemesan" hint="Terverifikasi — pesanan tersimpan di akun Anda.">
                  <input value={profile.phone} readOnly className={`${input} bg-leaf-50 text-muted`} />
                </Field>
              ) : (
                <Field label="No. WhatsApp pemesan *" hint="Untuk konfirmasi pesanan & riwayat belanja Anda.">
                  <input value={form.phone} onChange={set("phone")} inputMode="tel" autoComplete="tel" placeholder="0812 3456 7890" className={input} />
                  <span className="mt-1 block text-xs font-normal text-muted">
                    Sudah pernah pesan?{" "}
                    <Link href="/masuk?next=/keranjang" className="font-semibold text-leaf-700 hover:underline">
                      Masuk
                    </Link>{" "}
                    untuk memakai alamat tersimpan.
                  </span>
                </Field>
              )}
              <Field label={form.giftMode ? "Nama pemesan *" : "Nama penerima *"} hint={form.giftMode ? "Kami catat sebagai pemesan parcel." : undefined}>
                <input value={form.name} onChange={set("name")} autoComplete="name" className={input} />
              </Field>
            </div>
            {/* Toggle "kirim ke orang lain (parcel/hampers)". Auto-aktif kalau
                cart berisi parcel, tetap bisa di-matikan kalau parcel-nya
                dibeli untuk diri sendiri. */}
            <label className="mt-4 inline-flex cursor-pointer items-start gap-2 text-sm text-ink">
              <input
                type="checkbox"
                checked={form.giftMode}
                onChange={(e) => setForm((f) => ({ ...f, giftMode: e.target.checked }))}
                className="mt-0.5 h-4 w-4 rounded border-leaf-300 text-leaf-700 focus:ring-leaf-500"
              />
              <span>
                <span className="font-medium">Parcel/hampers untuk orang lain</span>
                <span className="mt-0.5 block text-xs text-muted">Pisahkan data pemesan & penerima + tulis kartu ucapan.</span>
              </span>
            </label>
            {form.giftMode && (
              <div className="mt-3 rounded-2xl bg-cream/60 p-4 ring-1 ring-leaf-100">
                <p className="text-sm font-semibold text-ink">Data penerima parcel</p>
                <p className="mt-0.5 text-xs text-muted">Kurir akan menghubungi nomor penerima saat tiba di lokasi.</p>
                <div className="grid grid-cols-1 gap-x-5 md:grid-cols-2">
                  <Field label="Nama penerima *">
                    <input
                      value={form.recipientName}
                      onChange={(e) => setForm((f) => ({ ...f, recipientName: e.target.value }))}
                      autoComplete="off"
                      placeholder="Ibu Sari / Ce Ellen & Family"
                      className={input}
                    />
                  </Field>
                  <Field label="No. WhatsApp penerima *" hint="Kurir hubungi langsung saat sampai.">
                    <input
                      value={form.recipientPhone}
                      onChange={(e) => setForm((f) => ({ ...f, recipientPhone: e.target.value }))}
                      inputMode="tel"
                      autoComplete="off"
                      placeholder="0812 3456 7890"
                      className={input}
                    />
                  </Field>
                </div>
                <div className="mt-2 rounded-xl bg-white p-3 ring-1 ring-leaf-100">
                  <p className="text-sm font-semibold text-ink">Kartu ucapan</p>
                  <p className="mt-0.5 text-xs text-muted">Opsional — tim admin print & selipkan di parcel.</p>
                  <div className="grid grid-cols-1 gap-x-5 md:grid-cols-2">
                    <Field label="Untuk">
                      <input
                        value={form.giftCardTo}
                        onChange={(e) => setForm((f) => ({ ...f, giftCardTo: e.target.value }))}
                        placeholder={form.recipientName || "Ce Ellen & Family"}
                        className={input}
                      />
                    </Field>
                    <Field label="Dari">
                      <input
                        value={form.giftCardFrom}
                        onChange={(e) => setForm((f) => ({ ...f, giftCardFrom: e.target.value }))}
                        placeholder={form.name || "Ivang & Steven"}
                        className={input}
                      />
                    </Field>
                  </div>
                  <Field label="Pesan">
                    <textarea
                      value={form.giftCardMessage}
                      onChange={(e) => setForm((f) => ({ ...f, giftCardMessage: e.target.value.slice(0, 500) }))}
                      rows={3}
                      placeholder="Selamat Natal & Tahun Baru, sehat selalu 🙏"
                      className={input}
                    />
                    <span className="mt-1 block text-xs text-muted">{form.giftCardMessage.length}/500</span>
                  </Field>
                </div>
              </div>
            )}
            {profile && profile.addresses.length > 1 && (
              <div className="mt-4">
                <p className="text-sm font-medium text-ink">Alamat tersimpan</p>
                <div className="mt-1 grid gap-1 sm:grid-cols-2">
                  {profile.addresses.slice(0, 5).map((a) => (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => setForm((f) => ({ ...f, address: a.address, name: a.recipient ?? f.name }))}
                      className={`block w-full rounded-xl px-3 py-2 text-left text-xs ring-1 ${
                        form.address === a.address ? "bg-leaf-50 ring-leaf-500" : "ring-leaf-100 hover:ring-leaf-200"
                      }`}
                    >
                      <span className="font-semibold text-ink">{a.recipient ?? "Alamat"}</span>
                      <span className="mt-0.5 line-clamp-2 block text-muted">{a.address}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
            <Field label="Alamat pengiriman *" hint="Tulis lengkap: jalan atau perumahan, nomor atau blok, kelurahan dan kecamatan.">
              <textarea value={form.address} onChange={set("address")} rows={3} autoComplete="street-address" className={input} />
            </Field>
            <ShareLocation value={buyerGps} onChange={setBuyerGps} guess={dest ? { lat: dest.lat, lng: dest.lng } : null} />
            <ShipPicker holidays={holidays} form={form} onChange={(patch) => setForm((f) => ({ ...f, ...patch }))} instantRates={instantRates} jatimEligible={jatimEligible} now={now} />
            <div className="grid grid-cols-1 gap-x-5 md:grid-cols-2">
              <Field
                label="Tanggal kirim"
                hint={
                  lateTonight
                    ? "Hari ini, malam. Admin cek dulu via WhatsApp apakah bisa dikirim."
                    : (closedToday && now && !isClosedDay(now.date, holidays)
                      ? `Lewat jam ${SAME_DAY_CLOSE_LABEL}, pesanan dikirim mulai besok. Minggu libur.`
                      : form.date
                    ? "Minggu libur, tidak ada pengiriman."
                    : instant
                      ? "Kosong = secepatnya; waktu kirim dikonfirmasi admin. Minggu libur."
                      : jatim
                        ? `Pesan sebelum ${SAME_DAY_CLOSE_LABEL} → kirim hari ini, tiba malam / pagi besok. Minggu libur.`
                        : "Kosong = dikirim secepatnya (hari ini kalau kloter masih buka). Minggu libur.") + holidayHint(holidays)
                }
              >
                <input
                  type="date"
                  value={form.date}
                  onChange={setDate}
                  min={now && !lateTonight ? firstShipDate(now, holidays) : today()}
                  disabled={lateTonight}
                  className={input}
                />
                {dateError && (
                  <span role="alert" className="mt-1 flex items-center gap-1 text-xs font-semibold text-plum-700">
                    <CalendarX className="h-3.5 w-3.5" />
                    {dateError}
                  </span>
                )}
              </Field>
              <Field label="Catatan">
                <textarea value={form.notes} onChange={set("notes")} rows={2} placeholder="Mis. pilih yang matang, kartu ucapan…" className={input} />
              </Field>
            </div>
            {!instant && !jatim && (
              <SlotPicker slots={slots} holidays={holidays} date={form.date} value={form.slot} onChange={(slot) => setForm((f) => ({ ...f, slot }))} />
            )}
          </section>

          <TrustStrip />
        </div>

        {/* ─────────── RIGHT: sticky summary sidebar ─────────── */}
        <aside className="h-fit space-y-4 lg:sticky lg:top-24">
          {/* Tebus Murah card — pindah ke sidebar supaya terlihat tanpa scroll. */}
          <CartRedeemBanner cart={items} />

          <section className="rounded-3xl bg-white p-5 ring-1 ring-leaf-100 sm:p-6">
            <h2 className="text-lg font-bold text-ink">Ringkasan Pesanan</h2>
            <div className="mt-3 space-y-1.5 border-t border-leaf-100 pt-4 text-sm">
              <div className="flex justify-between">
                <span className="text-muted">Subtotal ({totalItemCount} produk)</span>
                <span className="font-semibold text-ink">{rupiah(total)}</span>
              </div>
              {appliedVoucher && (
                <div className="flex justify-between text-leaf-700">
                  <span>Voucher {appliedVoucher.code}</span>
                  <span className="font-semibold">−{rupiah(appliedVoucher.discount)}</span>
                </div>
              )}
              <OngkirLines
                mode={instant ? "instant" : jatim ? "jatim" : "reguler"}
                instantApp={instant ? (form.instantRate?.label ?? form.app ?? "ojol") : null}
                instantRate={instant ? form.instantRate : null}
                ongkir={ongkir}
                subtotal={total - (appliedVoucher?.discount ?? 0)}
                freeLeft={profile?.freeShippingLeft}
                natalDiscount={natal && !instant && !jatim ? natalShippingDiscount(form.date || nextDeliveryDate(), ongkir.loading ? null : ongkir.fee) : 0}
                imlekDiscount={imlek && !instant && !jatim ? imlekShippingDiscount(ongkir.loading ? null : ongkir.fee) : 0}
              />
            </div>
            <VoucherField
              subtotal={total}
              applied={appliedVoucher}
              onApply={(v) => setVoucher(v ? { ...v, subtotal: total } : null)}
            />
            <ReferralField applied={referral} onApply={setReferral} />
            {(() => {
              // QRIS available kalau fee pasti. Kalau belum pasti → fallback info box.
              if (waitlisted.length > 0) {
                return (
                  <div className="mt-4 rounded-xl bg-sun-300/25 px-3 py-2.5 text-sm text-ink ring-1 ring-sun-400/50" role="status">
                    <p className="font-semibold">Kuota PO sudah penuh, pesanan masuk waiting list</p>
                    <p className="mt-0.5 text-xs text-muted">
                      Kuota {waitlistNames.join(", ")} untuk tanggal kirim ini sudah habis dipesan. Kalau Kakak tetap memesan, pesanan
                      masuk waiting list dan <b>belum perlu dibayar</b>. Admin akan menghubungi via WhatsApp kalau ada slot (misalnya ada
                      yang batal atau stok ditambah). Kalau tidak ada slot, pesanan tidak diproses.
                    </p>
                    <label className="mt-2 flex items-start gap-2 text-xs font-medium text-ink">
                      <input
                        type="checkbox"
                        checked={waitlistAck}
                        onChange={(e) => setWaitlistAck(e.target.checked)}
                        className="mt-0.5 h-4 w-4 accent-leaf-700"
                      />
                      Saya mengerti pesanan ini masuk waiting list dan belum tentu kebagian.
                    </label>
                  </div>
                );
              }
              if (lateTonight) {
                return (
                  <div className="mt-4 rounded-xl bg-sun-300/25 px-3 py-2.5 text-sm text-ink ring-1 ring-sun-400/50" role="status">
                    <p className="font-semibold">Kirim malam ini: konfirmasi admin dulu</p>
                    <p className="mt-0.5 text-xs text-muted">
                      Pesanan setelah jam {SAME_DAY_CLOSE_LABEL} biasanya dikirim besok. Admin cek dulu via WhatsApp apakah bisa dikirim malam
                      ini. <b>Belum perlu bayar</b> — pembayaran setelah admin konfirmasi, tidak bisa QRIS langsung.
                    </p>
                  </div>
                );
              }
              const canPayNow =
                confirmOnly.length === 0 &&
                ((instant && form.instantRate != null) ||
                  jatim ||
                  (!instant && !jatim && ongkir.fee != null && !ongkir.loading));
              if (confirmOnly.length > 0) {
                return (
                  <div className="mt-4 rounded-xl bg-sun-300/25 px-3 py-2.5 text-sm text-ink ring-1 ring-sun-400/50">
                    <p className="font-semibold">Pembayaran setelah konfirmasi admin</p>
                    <p className="mt-0.5 text-xs text-muted">
                      {confirmOnly.join(", ")} dijual per buah utuh atau potong, jadi berat &amp; total final dikonfirmasi admin dulu via WhatsApp.
                      Setelah itu baru pembayaran — tidak bisa QRIS langsung.
                    </p>
                  </div>
                );
              }
              if (instant && !form.instantRate) {
                return (
                  <p className="mt-3 text-xs text-muted">
                    Pilih kurir ojol di atas supaya kami bisa hitung total dan tampilkan opsi pembayaran.
                  </p>
                );
              }
              if (!canPayNow) {
                return <p className="mt-1 text-xs text-muted">Ongkir final &amp; pembayaran dikonfirmasi admin via WhatsApp.</p>;
              }
              return (
                <div className="mt-5">
                  <p className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-ink">
                    <Wallet className="h-4 w-4 text-leaf-700" />
                    Metode Pembayaran
                  </p>
                  <div className="space-y-2">
                    <PayOption
                      selected={effectivePayChoice === "qris"}
                      onClick={() => setPayChoice("qris")}
                      title="QRIS"
                      subtitle="Semua bank & e-wallet, verifikasi otomatis"
                      badge="Direkomendasikan"
                      logo={<Image src="/icons/qris.svg" alt="QRIS" width={56} height={22} className="h-6 w-auto" unoptimized />}
                    />
                    {/* Jatim flat: fee pasti Rp20k, RPC validasi strict QRIS only — hide opsi WA
                        supaya user tidak klik lalu kena error "ongkir flat Jatim harus via QRIS". */}
                    {!jatim && (
                      <PayOption
                        selected={payChoice === "wa"}
                        onClick={() => setPayChoice("wa")}
                        title="Konfirmasi via WhatsApp"
                        subtitle="Admin konfirmasi total & cara bayar lewat chat"
                        logo={
                          <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-leaf-50">
                            <Image src="/icons/whatsapp.svg" alt="WhatsApp" width={20} height={20} className="h-5 w-5" unoptimized />
                          </span>
                        }
                      />
                    )}
                  </div>
                </div>
              );
            })()}
            {instant || jatim ? null : imlek ? <ImlekOngkirNote /> : natal ? <NatalDeliveryNote /> : <FreeShippingNote left={profile?.freeShippingLeft} />}
            <TotebagHint subtotal={total} />

            {error && (
              <p className="mt-4 rounded-xl bg-plum-50 px-3 py-2 text-sm font-medium text-plum-700" role="alert">
                {error}
              </p>
            )}
            <button
              type="submit"
              disabled={pending}
              className="mt-5 hidden h-13 w-full items-center justify-center gap-2 rounded-full bg-leaf-700 py-3.5 text-base font-bold text-white hover:bg-leaf-900 disabled:opacity-60 lg:flex"
            >
              <Lock className="h-4 w-4" strokeWidth={2.5} />
              {pending ? "Menyimpan pesanan…" : payQris ? "Buat Pesanan & Bayar QRIS" : "Buat Pesanan"}
            </button>
            <p className="mt-3 hidden items-center justify-center gap-1.5 text-center text-xs text-muted lg:flex">
              <ShieldCheck className="h-3.5 w-3.5 text-leaf-700" />
              Pesananmu aman, data tersimpan di akun Healthila.
            </p>
          </section>
        </aside>
      </div>

      {/* Mobile sticky checkout bar */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-leaf-100 bg-white/95 px-4 py-3 shadow-[0_-6px_20px_rgba(6,75,53,0.08)] backdrop-blur lg:hidden">
        <div className="mx-auto flex max-w-[1400px] items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-medium text-muted">Total belanja</p>
            <p className="truncate text-lg font-extrabold text-leaf-900">{rupiah(total - (appliedVoucher?.discount ?? 0))}</p>
          </div>
          <button
            type="submit"
            disabled={pending}
            className="h-12 shrink-0 rounded-full bg-leaf-700 px-6 font-bold text-white hover:bg-leaf-900 disabled:opacity-60"
          >
            {pending ? "Menyimpan…" : payQris ? "Bayar QRIS" : "Buat Pesanan"}
          </button>
        </div>
      </div>
    </form>
  );
}

function PayOption({
  selected,
  onClick,
  title,
  subtitle,
  badge,
  logo,
}: {
  selected: boolean;
  onClick: () => void;
  title: string;
  subtitle: string;
  badge?: string;
  logo: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={`flex w-full items-center gap-3 rounded-2xl px-3.5 py-3 text-left ring-1 transition ${
        selected ? "bg-leaf-50 ring-2 ring-leaf-700" : "bg-white ring-leaf-100 hover:ring-leaf-300"
      }`}
    >
      <span
        aria-hidden
        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${
          selected ? "border-leaf-700" : "border-leaf-200"
        }`}
      >
        {selected && <span className="h-2.5 w-2.5 rounded-full bg-leaf-700" />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="text-sm font-semibold text-ink">{title}</span>
          {badge && (
            <span className="rounded-full bg-leaf-700 px-2 py-0.5 text-[10px] font-bold tracking-wide text-white uppercase">
              {badge}
            </span>
          )}
        </span>
        <span className="mt-0.5 block text-xs text-muted">{subtitle}</span>
      </span>
      <span className="shrink-0">{logo}</span>
    </button>
  );
}

function Recommendations({ recs, cart }: { recs: Product[]; cart: CartItem[] }) {
  // Hide produk yg sudah ada di cart (match by productId; abaikan bundle lines).
  const inCart = new Set(cart.filter((c) => !c.bundleId && !c.isRedeem).map((c) => c.productId));
  const visible = recs.filter((p) => !inCart.has(p.id)).slice(0, 4);
  if (visible.length === 0) return null;
  return (
    <section className="rounded-3xl bg-white p-5 ring-1 ring-leaf-100 sm:p-6">
      <div className="mb-4 flex items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-ink">Mungkin Kamu Juga Suka</h2>
          <p className="mt-0.5 text-sm text-muted">Pilihan segar yang sering dibeli bareng.</p>
        </div>
        <Link href="/katalog" className="shrink-0 text-sm font-semibold text-leaf-700 hover:underline">
          Lihat semua →
        </Link>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {visible.map((p) => {
          const { price, was } = displayPrice(p);
          return (
            <div key={p.id} className="flex flex-col overflow-hidden rounded-2xl ring-1 ring-leaf-100 transition hover:ring-leaf-300">
              <Link href={`/produk/${p.slug}`} className="relative block aspect-square bg-leaf-50">
                {p.photo_url && (
                  <Image src={p.photo_url} alt={p.name} fill sizes="(min-width: 640px) 20vw, 50vw" className="object-cover" unoptimized />
                )}
              </Link>
              <div className="flex flex-1 flex-col gap-1 p-3">
                <Link href={`/produk/${p.slug}`} className="line-clamp-2 text-sm font-semibold text-ink hover:text-leaf-700">
                  {p.name}
                </Link>
                <p className="text-sm">
                  {was != null && <span className="mr-1 text-xs text-muted line-through">{rupiah(was)}</span>}
                  <span className="font-bold text-leaf-900">{price != null ? rupiah(price) : "—"}</span>
                  {p.packagings.length > 1 && <span className="ml-1 text-[11px] font-medium text-muted">mulai</span>}
                </p>
                <div className="mt-auto pt-2">
                  <QuickAdd product={p} />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function TrustStrip() {
  const items: Array<{ icon: React.ComponentType<{ className?: string }>; title: string; text: string }> = [
    { icon: Truck, title: "Pengiriman cepat", text: "Pagi, siang, sore atau instan via ojol." },
    { icon: ShieldCheck, title: "Kualitas terjamin", text: "Buah tidak segar? Dapat ganti rugi." },
    { icon: Leaf, title: "Selalu segar", text: "Dipilih langsung tiap pagi dari supplier mitra." },
    { icon: Headphones, title: "CS responsif", text: "Admin stand-by di WhatsApp setiap hari." },
  ];
  return (
    <section className="rounded-3xl bg-leaf-50/60 p-5 ring-1 ring-leaf-100">
      <div className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4">
        {items.map((i) => (
          <div key={i.title} className="flex items-start gap-2.5">
            <span className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-leaf-700 ring-1 ring-leaf-200">
              <i.icon className="h-4 w-4" />
            </span>
            <div>
              <p className="text-sm font-semibold text-ink">{i.title}</p>
              <p className="text-[11px] leading-snug text-muted">{i.text}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function VoucherField({
  subtotal,
  applied,
  onApply,
}: {
  subtotal: number;
  applied: { code: string; discount: number } | null;
  onApply: (v: { code: string; discount: number } | null) => void;
}) {
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  if (applied)
    return (
      <p className="mt-3 flex items-center justify-between rounded-xl bg-lime-100 px-3 py-2 text-xs font-medium text-leaf-900">
        <span>
          <Ticket className="mr-1 inline h-4 w-4 align-[-3px]" />
          Voucher {applied.code} terpakai
        </span>
        <button type="button" onClick={() => onApply(null)} className="text-plum-700 underline">
          hapus
        </button>
      </p>
    );
  return (
    <div className="mt-3">
      <div className="flex gap-2">
        <input
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          placeholder="Kode voucher"
          className="h-10 min-w-0 flex-1 rounded-xl border border-leaf-100 bg-white px-3 text-sm uppercase outline-none focus:border-leaf-500"
        />
        <button
          type="button"
          disabled={!code.trim() || pending}
          onClick={() =>
            start(async () => {
              setError(null);
              const r = await checkVoucher(code, subtotal);
              if (r.ok) {
                onApply({ code: r.code, discount: r.discount });
                setCode("");
              } else setError(r.error);
            })
          }
          className="h-10 rounded-xl border border-leaf-700 px-4 text-sm font-semibold text-leaf-700 hover:bg-leaf-50 disabled:opacity-50"
        >
          {pending ? "…" : "Pakai"}
        </button>
      </div>
      {error && <p className="mt-1 text-xs text-plum-700">{error}</p>}
    </div>
  );
}


/** Kode referral teman: dicek ke CRM, dicatat setelah pesanan dibuat. Kode salah tidak menghalangi checkout. */
function ReferralField({
  applied,
  onApply,
}: {
  applied: string | null;
  onApply: (code: string | null) => void;
}) {
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const tried = useRef(false);
  const run = (c: string) =>
    start(async () => {
      setError(null);
      const r = await checkReferral(c);
      if (r.ok) {
        onApply(r.code);
        storeReferral(r.code);
        setCode("");
      } else {
        setCode(c);
        setError(r.error);
      }
    });
  // Kode dari link ?ref= (disimpan di browser) langsung dicek sekali.
  useEffect(() => {
    const stored = readStoredReferral();
    if (stored && !applied && !tried.current) {
      tried.current = true;
      run(stored);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (applied)
    return (
      <p className="mt-2 flex items-center justify-between rounded-xl bg-lime-100 px-3 py-2 text-xs font-medium text-leaf-900">
        <span>
          <Gift className="mr-1 inline h-4 w-4 align-[-3px]" />
          Kode referral {applied} dipakai
        </span>
        <button type="button" onClick={() => { onApply(null); clearStoredReferral(); }} className="text-plum-700 underline">
          hapus
        </button>
      </p>
    );
  return (
    <div className="mt-2">
      <div className="flex gap-2">
        <input
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 20))}
          placeholder="Kode referral teman (opsional)"
          className="h-10 min-w-0 flex-1 rounded-xl border border-leaf-100 bg-white px-3 text-sm uppercase outline-none focus:border-leaf-500"
        />
        <button
          type="button"
          disabled={!code.trim() || pending}
          onClick={() => run(code)}
          className="h-10 rounded-xl border border-leaf-700 px-4 text-sm font-semibold text-leaf-700 hover:bg-leaf-50 disabled:opacity-50"
        >
          {pending ? "…" : "Pakai"}
        </button>
      </div>
      {error && <p className="mt-1 text-xs text-plum-700">{error}</p>}
    </div>
  );
}

function OngkirLines({
  mode = "reguler",
  instantApp,
  instantRate,
  ongkir,
  subtotal,
  freeLeft,
  natalDiscount = 0,
  imlekDiscount = 0,
}: {
  mode?: "reguler" | "instant" | "jatim";
  /** Instant via an ojol app: ongkir is the app's tariff, confirmed by admin. */
  instantApp?: string | null;
  /** Biteship live quote snapshot (if buyer picked one); overrides "sesuai tarif aplikasi". */
  instantRate?: InstantRateOption | null;
  ongkir: OngkirState;
  subtotal: number;
  freeLeft: number | null | undefined;
  /** Free delivery Natal; same 10rb cap as FREEONGKIR, never both. */
  natalDiscount?: number;
  /** Free ongkir Imlek; same 10rb cap, never stacked. */
  imlekDiscount?: number;
}) {
  if (mode === "jatim")
    return (
      <>
        <div className="flex justify-between">
          <span className="text-muted">Ongkir Jatim · flat</span>
          <span className="font-semibold text-ink">{rupiah(JATIM_FLAT_FEE)}</span>
        </div>
        <div className="flex justify-between border-t border-dashed border-leaf-100 pt-1.5">
          <span className="font-semibold text-ink">Total</span>
          <span className="text-xl font-extrabold text-leaf-900">{rupiah(subtotal + JATIM_FLAT_FEE)}</span>
        </div>
      </>
    );
  if (instantApp)
    return (
      <>
        <div className="flex justify-between">
          <span className="text-muted">Ongkir instan · {instantRate?.label ?? instantApp}</span>
          {instantRate ? (
            <span className="font-semibold text-ink">{rupiah(instantRate.price)}</span>
          ) : (
            <span className="text-muted">sesuai tarif aplikasi</span>
          )}
        </div>
        <div className="flex justify-between border-t border-dashed border-leaf-100 pt-1.5">
          <span className="font-semibold text-ink">{instantRate ? "Total" : "Total belanja"}</span>
          <span className="text-xl font-extrabold text-leaf-900">
            {rupiah(subtotal + (instantRate?.price ?? 0))}
          </span>
        </div>
      </>
    );
  if (ongkir.loading)
    return (
      <div className="flex justify-between text-muted">
        <span>Ongkir</span>
        <span>menghitung…</span>
      </div>
    );
  if (ongkir.fee == null)
    return (
      <div className="flex justify-between text-muted">
        <span>Ongkir</span>
        <span>{ongkir.pending ? "dikonfirmasi admin" : "isi alamat dulu"}</span>
      </div>
    );
  // Known FREEONGKIR eligibility only for signed-in buyers.
  const freeOngkir = freeLeft && freeLeft > 0 ? Math.min(ongkir.fee, FREE_SHIPPING.max) : 0;
  const discount = Math.max(freeOngkir, natalDiscount, imlekDiscount);
  const discountLabel =
    imlekDiscount > 0 && imlekDiscount >= Math.max(freeOngkir, natalDiscount)
      ? "Free ongkir Imlek"
      : natalDiscount >= freeOngkir
        ? "Free delivery Natal"
        : "FREEONGKIR";
  return (
    <>
      <div className="flex justify-between">
        <span className="text-muted">Estimasi ongkir{ongkir.label ? ` · ${ongkir.label}` : ""}</span>
        <span className="font-semibold text-ink">{rupiah(ongkir.fee)}</span>
      </div>
      {discount > 0 && (
        <div className="flex justify-between text-leaf-700">
          <span>{discountLabel}</span>
          <span className="font-semibold">−{rupiah(discount)}</span>
        </div>
      )}
      <div className="flex justify-between border-t border-dashed border-leaf-100 pt-1.5">
        <span className="font-semibold text-ink">Estimasi total</span>
        <span className="text-xl font-extrabold text-leaf-900">{rupiah(subtotal + ongkir.fee - discount)}</span>
      </div>
    </>
  );
}

/** Free ongkir Imlek hint, shown instead of FREEONGKIR when the cart has an Imlek product. */
function ImlekOngkirNote() {
  return (
    <p className="mt-3 rounded-xl bg-[#fbf0e6] px-3 py-2 text-xs font-medium text-[#8e1620]">
      <Truck className="mr-1 inline h-4 w-4 align-[-3px]" />
      <b>FREE ONGKIR IMLEK s.d. {rupiah(IMLEK_FREE_ONGKIR.max)}</b> tanpa minimum belanja, untuk pesanan gift box &amp; hampers Imlek sampai {IMLEK_FREE_ONGKIR.lastDayLabel} (Kurir Healthila).
    </p>
  );
}

/** Free delivery Natal hint, shown instead of FREEONGKIR when the cart has a Natal parcel. */
function NatalDeliveryNote() {
  const d = NATAL_FREE_DELIVERY;
  return (
    <p className="mt-3 rounded-xl bg-[#e9f6ef] px-3 py-2 text-xs font-medium text-[#0a3b2c]">
      <Truck className="mr-1 inline h-4 w-4 align-[-3px]" />
      <b>FREE DELIVERY NATAL s.d. {rupiah(d.max)}</b> untuk parcel Natal yang dikirim 20 November – 25 Desember ke alamat di Kota Malang.
    </p>
  );
}

/** FREEONGKIR hint; personalised for signed-in buyers (left = remaining promo orders). */
function FreeShippingNote({ left }: { left: number | null | undefined }) {
  if (left === 0) return null;
  return (
    <p className="mt-3 rounded-xl bg-lime-100 px-3 py-2 text-xs font-medium text-leaf-900">
      <Truck className="mr-1 inline h-4 w-4 align-[-3px]" />
      {left != null ? (
        <>
          Pesanan ini dapat <b>FREE ONGKIR s.d. {rupiah(FREE_SHIPPING.max)}</b> — sisa {left}× lagi bulan ini untuk nomor Kakak.
        </>
      ) : (
        <>
          <b>FREE ONGKIR s.d. {rupiah(FREE_SHIPPING.max)}</b> untuk {FREE_SHIPPING.orders}× pesanan pertama tiap bulan via website (per nomor WhatsApp).
        </>
      )}
    </p>
  );
}

/** Totebag hint — order >=250rb di web dapat totebag gratis, 1x/bulan/customer. */
function TotebagHint({ subtotal }: { subtotal: number }) {
  const target = 250_000;
  if (subtotal >= target) {
    return (
      <p className="mt-2 rounded-xl bg-plum-50 px-3 py-2 text-xs font-medium text-plum-700">
        🎁 <b>Totebag Healthila GRATIS</b> — pesanan Kakak sudah ≥ Rp250.000.
        <span className="block text-[11px] font-normal text-plum-700/70">Max 1 totebag per nomor WhatsApp per bulan.</span>
      </p>
    );
  }
  const left = target - subtotal;
  if (left > 100_000) return null; // kalau masih jauh, jangan ganggu
  return (
    <p className="mt-2 rounded-xl bg-sun-100 px-3 py-2 text-xs font-medium text-leaf-900">
      🎁 Tinggal <b>{rupiah(left)}</b> lagi, Kakak dapat <b>totebag Healthila GRATIS</b>! (web only, 1×/bulan)
    </p>
  );
}

function OrderPlaced({ done }: { done: Done }) {
  return (
    <div className="mx-auto mt-10 max-w-lg rounded-3xl bg-white p-8 text-center ring-1 ring-leaf-100">
      <Hila pose="berhasil" priority className="mx-auto -mt-2 mb-2 w-44" />
      <p className="text-sm font-semibold tracking-wide text-leaf-500 uppercase">Pesanan tersimpan</p>
      <p className="mt-2 text-3xl font-extrabold text-leaf-900">{done.code}</p>
      <p className="mt-3 text-muted">
        {done.customerStatus === "existing" ? "Terima kasih sudah belanja lagi! " : "Terima kasih! "}
        Satu langkah lagi: kirim pesanan ini ke WhatsApp admin supaya ongkir & pembayaran bisa dikonfirmasi.
      </p>
      {done.tonight ? (
        <p className="mt-4 rounded-2xl bg-sun-300/25 px-4 py-2.5 text-left text-sm text-ink ring-1 ring-sun-400/50">
          <b>Minta kirim malam ini.</b> Kirim pesanan ini ke WhatsApp admin dulu ya. Admin cek apakah bisa dikirim malam ini; kalau tidak
          bisa, pesanan dikirim {dayLabel(done.tonight)}. Kakak belum perlu bayar sampai admin konfirmasi.
        </p>
      ) : null}
      {done.waitlisted.length > 0 ? (
        <p className="mt-4 rounded-2xl bg-sun-300/25 px-4 py-2.5 text-left text-sm text-ink ring-1 ring-sun-400/50">
          <b>Pesanan ini masuk waiting list.</b> Kuota {done.waitlisted.join(", ")} untuk tanggal kirim ini sudah penuh. Kakak belum
          perlu bayar. Admin akan mengabari via WhatsApp kalau ada slot.
        </p>
      ) : null}
      {done.referral ? (
        <p className={`mt-4 rounded-2xl px-4 py-2.5 text-left text-sm ring-1 ${done.referral.ok ? "bg-lime-100 text-leaf-900 ring-lime-200" : "bg-sun-300/25 text-ink ring-sun-400/50"}`}>
          {done.referral.message}
        </p>
      ) : null}
      {done.freeShippingMax ? (
        <p className="mt-4 rounded-2xl bg-lime-100 px-4 py-2.5 text-sm font-semibold text-leaf-900">
          <Truck className="mr-1.5 inline h-4 w-4 align-[-3px]" />
          Pesanan ini dapat FREE ONGKIR{done.freeShippingImlek ? " IMLEK" : ""} s.d. {rupiah(done.freeShippingMax)}
        </p>
      ) : null}
      <a
        href={done.wa}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-6 inline-flex h-12 items-center rounded-full bg-leaf-700 px-8 font-bold text-white hover:bg-leaf-900"
      >
        Kirim ke WhatsApp
      </a>
      <div className="mt-6 rounded-2xl bg-leaf-50 p-4 text-left text-sm">
        <p className="font-semibold text-ink"><Cake className="mr-1.5 inline h-4 w-4 align-[-3px]" />
          Biar tidak lupa momen berikutnya
        </p>
        <p className="mt-1 text-muted">Simpan tanggal ulang tahun atau anniversary — kami ingatkan via WhatsApp 3 hari sebelumnya.</p>
        <Link href="/akun#pengingat" className="mt-2 inline-block font-semibold text-leaf-700 underline">
          Atur pengingat
        </Link>
        <span className="mx-2 text-muted">·</span>
        <Link href="/langganan" className="font-semibold text-leaf-700 underline">
          Langganan buah mingguan
        </Link>
      </div>
      <p className="mt-6 flex justify-center gap-4 text-sm">
        <Link href="/akun" className="font-semibold text-leaf-700 hover:underline">
          Lacak pesanan
        </Link>
        <Link href="/katalog" className="text-leaf-700 hover:underline">
          Kembali belanja
        </Link>
      </p>
    </div>
  );
}

const input =
  "mt-1 w-full rounded-xl border border-leaf-200 bg-cream/50 px-3 py-2 text-sm outline-none focus:border-leaf-700 focus:bg-white";

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="mt-4 block text-sm font-medium text-ink">
      {label}
      {children}
      {hint && <span className="mt-1 block text-xs font-normal text-muted">{hint}</span>}
    </label>
  );
}

function today() {
  return jakartaNow().date;
}


/** Healthila courier (scheduled runs) or instant via an ojol app. */
function ShipPicker({
  form,
  onChange,
  instantRates,
  jatimEligible,
  now,
  holidays = [],
}: {
  holidays?: Holidays;
  form: Form;
  onChange: (patch: Partial<Form>) => void;
  instantRates: ReturnType<typeof useInstantRates>;
  jatimEligible: boolean;
  now: ReturnType<typeof jakartaNow> | null;
}) {
  // After 17.00 (not Sunday): instant can still be asked for tonight, as a request to admin.
  const lateInstant = form.ship === "instan" && now != null && sameDayClosed(now, holidays) && !isClosedDay(now.date, holidays);
  const opt = (on: boolean) =>
    `flex w-full items-start gap-2.5 rounded-xl px-3 py-2.5 text-left ring-1 ${on ? "bg-leaf-50 ring-leaf-500" : "ring-leaf-100 hover:ring-leaf-200"}`;
  return (
    <div className="mt-4">
      <p className="text-sm font-medium text-ink">Pengiriman</p>
      <div className="mt-1.5 grid gap-2">
        <button type="button" onClick={() => onChange({ ship: "kurir" })} className={opt(form.ship === "kurir")}>
          <Truck className="mt-0.5 h-4 w-4 shrink-0 text-leaf-700" />
          <span>
            <span className="block text-sm font-semibold text-ink">Kurir Healthila</span>
            <span className="block text-xs text-muted">Kota Malang &amp; sekitarnya. Jadwal pagi / siang / sore, ongkir sesuai zona, bisa bayar QRIS.</span>
          </span>
        </button>
        <button type="button" onClick={() => onChange({ ship: "instan" })} className={opt(form.ship === "instan")}>
          <Bike className="mt-0.5 h-4 w-4 shrink-0 text-leaf-700" />
          <span>
            <span className="block text-sm font-semibold text-ink">Instan via ojol — lebih cepat</span>
            <span className="block text-xs text-muted">Live quote GoSend, GrabExpress, Paxel, Borzo dkk via Biteship. Bayar QRIS langsung setelah pilih kurir. Pesan sebelum {SAME_DAY_CLOSE_LABEL} untuk dikirim hari ini.</span>
          </span>
        </button>
        {jatimEligible && (
          <button type="button" onClick={() => onChange({ ship: "jatim", instantRate: null, app: null })} className={opt(form.ship === "jatim")}>
            <Truck className="mt-0.5 h-4 w-4 shrink-0 text-leaf-700" />
            <span>
              <span className="block text-sm font-semibold text-ink">Luar Kota Malang (Jawa Timur) · {rupiah(JATIM_FLAT_FEE)}</span>
              <span className="block text-xs text-muted">Flat rate untuk alamat Jatim di luar Malang. Maks {JATIM_MAX_WEIGHT_G / 1000} kg per order. Estimasi tiba malam / pagi hari. Bisa bayar QRIS.</span>
            </span>
          </button>
        )}
      </div>
      {form.ship === "instan" && <InstantRatesPicker form={form} onChange={onChange} state={instantRates} />}
      {lateInstant && now && (
        <div className="mt-3 rounded-xl bg-sun-300/25 px-3 py-2.5 text-sm text-ink ring-1 ring-sun-400/50">
          <p className="font-semibold">
            Sudah lewat jam {SAME_DAY_CLOSE_LABEL}, pesanan dikirim {dayLabel(nextDeliveryDate(now.date, holidays))}.
          </p>
          <label className="mt-2 flex items-start gap-2 text-xs font-medium text-ink">
            <input
              type="checkbox"
              checked={form.tonight}
              onChange={(e) =>
                onChange({ tonight: e.target.checked, date: e.target.checked ? now.date : nextDeliveryDate(now.date, holidays) })
              }
              className="mt-0.5 h-4 w-4 accent-leaf-700"
            />
            <span>
              Saya butuh dikirim malam ini. Admin cek dulu via WhatsApp apakah bisa; bayar setelah admin konfirmasi (tidak bisa QRIS
              langsung).
            </span>
          </label>
        </div>
      )}
    </div>
  );
}

function InstantRatesPicker({
  form,
  onChange,
  state,
}: {
  form: Form;
  onChange: (patch: Partial<Form>) => void;
  state: ReturnType<typeof useInstantRates>;
}) {
  const needsAddress = form.address.trim().length < 15;
  if (needsAddress) {
    return <p className="mt-2 text-xs text-muted">Isi alamat lengkap dulu supaya kami bisa cek tarif GoSend, GrabExpress, dan lain-lain.</p>;
  }
  if (state.loading) {
    return <p className="mt-2 text-xs text-muted">Mengecek tarif ojol…</p>;
  }
  if (state.info.rates.length === 0 && state.resolved) {
    // Biteship tidak dapat quote (alamat luar area, atau semua courier sibuk) — fallback ke picker lama supaya buyer tetap bisa pilih app.
    return (
      <div className="mt-2 space-y-2">
        <p className="text-xs text-muted">Biteship belum dapat quote untuk alamat ini — pilih app ojol di bawah, tarif final dikonfirmasi admin.</p>
        <div className="flex flex-wrap gap-2">
          {INSTANT_APPS.map((a) => (
            <button
              key={a}
              type="button"
              aria-pressed={form.app === a}
              onClick={() => onChange({ app: a, instantRate: null })}
              className={`rounded-full px-3.5 py-1.5 text-sm ring-1 ${
                form.app === a ? "bg-leaf-700 font-semibold text-white ring-leaf-700" : "bg-white text-ink ring-leaf-200 hover:ring-leaf-500"
              }`}
            >
              {a}
            </button>
          ))}
        </div>
      </div>
    );
  }
  return (
    <div className="mt-2 space-y-1.5">
      {state.info.rates.map((r) => {
        const on = form.instantRate?.courierCode === r.courierCode && form.instantRate?.serviceCode === r.serviceCode;
        return (
          <button
            key={`${r.courierCode}:${r.serviceCode}`}
            type="button"
            aria-pressed={on}
            onClick={() => onChange({ instantRate: r, app: titleCase(r.courierCode) as InstantApp })}
            className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left ring-1 ${
              on ? "bg-leaf-50 ring-leaf-500" : "ring-leaf-100 hover:ring-leaf-200"
            }`}
          >
            <span
              aria-hidden
              className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${
                on ? "border-leaf-700" : "border-leaf-200"
              }`}
            >
              {on && <span className="h-2 w-2 rounded-full bg-leaf-700" />}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold text-ink">{r.label}</span>
              {r.duration && <span className="mt-0.5 block text-xs text-muted">{r.duration}</span>}
            </span>
            <span className="shrink-0 text-sm font-bold text-leaf-900">{rupiah(r.price)}</span>
          </button>
        );
      })}
    </div>
  );
}

function titleCase(s: string): string {
  return s.length ? s[0].toUpperCase() + s.slice(1).toLowerCase() : s;
}

/** Courier run choice; runs already closed for the chosen day are disabled. */
function SlotPicker({
  slots,
  holidays = [],
  date,
  value,
  onChange,
}: {
  slots: DeliverySlot[];
  holidays?: Holidays;
  date: string;
  value: number | null;
  onChange: (slot: number | null) => void;
}) {
  const [now, setNow] = useState<ReturnType<typeof jakartaNow> | null>(null);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- clock is browser-only (page is cached)
    setNow(jakartaNow());
    const id = setInterval(() => setNow(jakartaNow()), 60_000);
    return () => clearInterval(id);
  }, []);
  // A run that closed while the buyer was filling the form is dropped.
  useEffect(() => {
    const chosen = slots.find((s) => s.n === value);
    if (now && chosen && !slotOpen(chosen, date, now)) onChange(null);
  }, [now, date, value, slots, onChange]);

  const enabled = slots.filter((s) => s.enabled);
  if (!enabled.length) return null;
  // Sunday: closed, nothing goes out today.
  const cutoff = now && !isClosedDay(now.date, holidays) ? sameDayCutoff(enabled, now) : null;
  return (
    <div className="mt-4">
      <p className="text-sm font-medium text-ink">Jam antar</p>
      <div className="mt-1.5 grid grid-cols-3 gap-2">
        {enabled.map((s) => {
          const open = now ? slotOpen(s, date, now) : true;
          const on = value === s.n;
          return (
            <button
              key={s.n}
              type="button"
              disabled={!open}
              onClick={() => onChange(on ? null : s.n)}
              className={`rounded-xl px-2 py-2 text-center text-xs ring-1 transition disabled:cursor-not-allowed disabled:opacity-40 ${
                on ? "bg-leaf-700 font-semibold text-white ring-leaf-700" : "text-ink ring-leaf-100 hover:ring-leaf-300"
              }`}
            >
              <span className="block text-sm font-bold">{s.label}</span>
              berangkat ±{slotTime(s.at)}
            </button>
          );
        })}
      </div>
      <p className="mt-1.5 text-xs text-muted">
        {cutoff ? (
          <>
            <AlarmClock className="mr-1 inline h-3.5 w-3.5 align-[-2px]" />
            Pesan sebelum <b className="text-ink">{cutoff}</b> WIB bisa diantar hari ini.
          </>
        ) : now && isSunday(now.date) ? (
          `Hari Minggu libur, tidak ada pengiriman — pesanan dikirim ${dayLabel(nextDeliveryDate(now.date, holidays))} atau di tanggal pilihan Kakak.`
        ) : now && isClosedDay(now.date, holidays) ? (
          `Hari ini Healthila libur, tidak ada pengiriman — pesanan dikirim ${dayLabel(nextDeliveryDate(now.date, holidays))} atau di tanggal pilihan Kakak.`
        ) : now ? (
          `Pengantaran hari ini sudah tutup — pesanan dikirim ${dayLabel(nextDeliveryDate(now.date, holidays))} atau di tanggal pilihan Kakak.`
        ) : null}{" "}
        Jam antar dikonfirmasi admin.
      </p>
    </div>
  );
}

function buildMessage(items: CartItem[], total: number, f: Form, code: string | null, freeShippingMax: number | null = null, freeShippingImlek = false) {
  const lines = items.map(
    (i) =>
      `• ${i.name}${i.variant ? ` (${i.variant})` : ""} — ${qtyLabel(i.qty, i.unitLabel)}${
        i.basePerUnit ? ` (= ${qtyLabel(Math.round(i.qty * i.basePerUnit * 1000) / 1000, i.baseUnit ?? "kg")})` : ""
      } × ${rupiah(i.price)} = ${rupiah(i.price * i.qty)}${i.note ? `\n   Catatan: ${i.note}` : ""}`,
  );
  return [
    code ? `Halo Healthila, saya sudah pesan lewat website. Kode pesanan: *${code}*` : "Halo Healthila, saya mau pesan:",
    "",
    ...lines,
    "",
    `Subtotal: ${rupiah(total)}`,
    freeShippingMax
      ? freeShippingImlek
        ? `🧧 FREE ONGKIR IMLEK s.d. ${rupiah(freeShippingMax)}`
        : `🚚 Promo FREE ONGKIR s.d. ${rupiah(freeShippingMax)} (2× per bulan via website)`
      : null,
    "",
    `Nama: ${f.name.trim()}`,
    code ? null : `No. WhatsApp: ${f.phone.trim()}`,
    `Alamat: ${f.address.trim()}`,
    f.ship === "instan"
      ? f.instantRate
        ? `Pengiriman: INSTAN · ${f.instantRate.label} · ${rupiah(f.instantRate.price)}${f.instantRate.duration ? ` (${f.instantRate.duration})` : ""} — quote Biteship`
        : `Pengiriman: INSTAN via ${f.app ?? "ojol"} (ongkir sesuai tarif aplikasi)`
      : f.ship === "jatim"
        ? `Pengiriman: JATIM FLAT ${rupiah(JATIM_FLAT_FEE)} (ETA malam/pagi, admin book kurir)`
        : null,
    f.date
      ? `Tanggal kirim: ${new Date(f.date + "T00:00").toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}`
      : null,
    f.ship === "instan" && f.tonight ? "⚠️ Minta dikirim MALAM INI (pesan setelah jam 17.00) — mohon dicek apakah bisa." : null,
    f.ship === "kurir" && f.slot ? `Jam antar: ${f.slot === 1 ? "Pagi" : f.slot === 2 ? "Siang" : "Sore"}` : null,
    f.notes.trim() ? `Catatan: ${f.notes.trim()}` : null,
    "",
    "Mohon info ongkir & cara pembayarannya. Terima kasih!",
  ]
    .filter((l): l is string => l !== null)
    .join("\n");
}

/** Order-level note for the CRM: buyer note plus per-item requests plus instant quote snapshot plus jatim flat marker. */
function orderNotes(items: CartItem[], buyerNote: string, instantRate?: InstantRateOption | null, jatim = false, waitlist: string[] = [], gpsLine: string | null = null) {
  const parts = [
    gpsLine,
    waitlist.length ? `WAITING LIST (kuota PO penuh): ${waitlist.join(", ")}. Pembeli sudah diberi tahu, belum bayar.` : null,
    buyerNote.trim(),
    instantRate
      ? `INSTAN (Biteship quote): ${instantRate.label} · ${rupiah(instantRate.price)}${instantRate.duration ? ` (${instantRate.duration})` : ""}`
      : null,
    jatim ? `JATIM FLAT · ${rupiah(JATIM_FLAT_FEE)} · ETA malam/pagi (admin book kurir)` : null,
    ...items.filter((i) => i.note).map((i) => `${i.name}: ${i.note}`),
  ].filter(Boolean);
  return parts.length ? parts.join("\n").slice(0, 500) : null;
}

/** " Libur juga Jumat, 1 Januari." — upcoming CRM holidays for the date hint. */
function holidayHint(holidays: Holidays) {
  if (!holidays.length) return "";
  const fmt = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
  return ` Libur juga ${holidays.slice(0, 3).map(fmt).join(", ")}.`;
}
