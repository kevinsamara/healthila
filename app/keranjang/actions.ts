"use server";

import { parsePhoneNumberFromString } from "libphonenumber-js";
import { z } from "zod";
import type { PlacedOrder } from "@/lib/notify";
import { fetchOngkir, type OngkirEstimate } from "@/lib/ongkir";
import { rupiah } from "@/lib/format";
import { getProducts } from "@/lib/catalog";
import { isConfirmOnly } from "@/lib/confirm-only";
import { isNatalCategory } from "@/lib/natal";
import { isImlekProduct } from "@/lib/imlek";
import { INSTANT_APPS, SAME_DAY_CLOSE_LABEL, closedDayReason, isLateSameDay, isSunday, jakartaNow, nextDeliveryDate } from "@/lib/delivery";
import { getHolidaysFresh } from "@/lib/holidays";
import { getAccount, sessionToken } from "@/lib/session";
import { webRpc, WebRpcError, webSecret } from "@/lib/web-rpc";

/**
 * Saves the cart as an order in the CRM via web_place_order (healthila-crm
 * migrations 0094/0095). Prices are re-derived in the database; the browser
 * only says which product, packaging and how much. When the buyer is signed
 * in, the OTP-verified phone from the session wins over the form.
 */

const Line = z.object({
  productId: z.string().uuid(),
  packagingId: z.string().uuid().nullable(),
  quantity: z.number().positive().max(1000),
  label: z.string().max(80).nullable(),
  /** Bundling line: expanded and priced by web_place_order. */
  bundleId: z.string().uuid().nullable().optional(),
});

const Input = z.object({
  name: z.string().trim().min(1, "Nama wajib diisi").max(120),
  phone: z.string().trim().min(1, "Nomor WhatsApp wajib diisi"),
  address: z.string().trim().min(5, "Alamat wajib diisi").max(500),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .refine((d) => !isSunday(d), "Hari Minggu libur, tidak ada pengiriman. Pilih Senin–Sabtu.")
    .nullable(),
  /** Instant delivery via an ojol app (admin books it). Dengan Biteship quote, QRIS bisa langsung. */
  instant: z.string().max(40).nullable().optional(),
  /** Instant delivery tonight, asked after 17.00 WIB: admin confirms on WhatsApp first, no QRIS. */
  tonight: z.boolean().optional(),
  notes: z.string().max(500).nullable(),
  slot: z.number().int().min(1).max(3).nullable(),
  payment: z.enum(["qris"]).nullable(),
  voucher: z.string().trim().max(40).nullable(),
  /** Kode referral teman (healthila-crm 0209). Dicatat setelah order dibuat; kode salah tidak menggagalkan order. */
  referralCode: z.string().trim().max(20).nullable().optional(),
  lines: z.array(Line).min(1).max(50),
  key: z.string().uuid(),
  /**
   * Delivery mode (healthila-crm 0185):
   * - "reguler" (default): Kurir Healthila, ongkir via CRM zona
   * - "instant": Instan via ojol (Biteship quote), ongkir dari buyer-selected rate
   * - "jatim_flat": Flat Rp 20.000 Jatim non-Malang, max 10kg
   */
  deliveryMode: z.enum(["reguler", "instant", "jatim_flat"]).default("reguler"),
  /** Biteship quote fee (gram) saat deliveryMode=instant + payment=qris. */
  instantShippingFee: z.number().int().min(0).nullable().optional(),
  /** Geocoded destination (optional, membantu admin routing). */
  shippingCity: z.string().max(120).nullable().optional(),
  shippingProvince: z.string().max(120).nullable().optional(),
  shippingLat: z.number().nullable().optional(),
  shippingLng: z.number().nullable().optional(),
  // Parcel/hampers: pengirim (p_name/p_phone) berbeda dengan penerima.
  // Field opsional, dilempar ke RPC web_place_order (healthila-crm 0193).
  recipientName: z.string().trim().max(120).nullable().optional(),
  recipientPhone: z.string().trim().max(32).nullable().optional(),
  giftCardTo: z.string().trim().max(120).nullable().optional(),
  giftCardFrom: z.string().trim().max(120).nullable().optional(),
  giftCardMessage: z.string().trim().max(500).nullable().optional(),
});

export type PlaceOrderInput = z.infer<typeof Input>;
export type PlaceOrderResult =
  | {
      ok: true;
      code: string;
      customerStatus: "new" | "existing" | null;
      freeShippingMax: number | null;
      /** Free ongkir Imlek applied (crm 0233). */
      freeShippingImlek: boolean;
      webOrderNumber: number | null;
      /** Pay now with QRIS at /bayar/<code>?k=<key>. */
      qris: boolean;
      /** Hasil kode referral, kalau pembeli mengisi. */
      referral: { ok: boolean; message: string } | null;
    }
  | { ok: false; error: string; fallback?: boolean };

export async function placeOrder(raw: PlaceOrderInput): Promise<PlaceOrderResult> {
  const parsed = Input.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Data pesanan tidak valid" };
  const input = parsed.data;

  // From 17.00 WIB nothing more goes out today. Delivery tonight is only a request
  // to admin (instant via ojol, confirmed on WhatsApp, paid after) — never QRIS.
  const now = jakartaNow();
  // CRM holidays (Settings › Tanggal Libur): no delivery that day. The database
  // refuses it too (healthila-crm 0230); this gives the buyer a clear message.
  const holidays = await getHolidaysFresh();
  const closed = input.date ? closedDayReason(input.date, holidays) : null;
  if (closed) return { ok: false, error: closed };
  const lateTonight = isLateSameDay(input.date, now, holidays);
  if (lateTonight && !(input.deliveryMode === "instant" && input.tonight))
    return {
      ok: false,
      error: `Sudah lewat jam ${SAME_DAY_CLOSE_LABEL}, pengiriman hari ini sudah tutup. Pilih tanggal kirim besok, atau pilih Instan via ojol lalu centang “kirim malam ini” supaya admin konfirmasi dulu via WhatsApp.`,
    };
  if (lateTonight && input.payment === "qris")
    return { ok: false, error: "Kirim malam ini perlu dikonfirmasi admin via WhatsApp dulu, jadi belum bisa bayar QRIS." };
  const hhmm = `${String(Math.floor(now.minutes / 60)).padStart(2, "0")}.${String(now.minutes % 60).padStart(2, "0")}`;
  const tonightLine = lateTonight
    ? `🌙 MINTA KIRIM MALAM INI (pesan ${hhmm} WIB, lewat jam ${SAME_DAY_CLOSE_LABEL}) — konfirmasi admin via WA dulu, BELUM BAYAR`
    : null;

  const phone = parsePhoneNumberFromString(input.phone, "ID");
  if (!phone || !phone.isValid()) return { ok: false, error: "Nomor WhatsApp tidak valid. Contoh: 0812 3456 7890" };

  if (!webSecret()) {
    console.error("[order] WEB_ORDER_SECRET is not set");
    // Not configured on this deployment: let the client fall back to a plain WhatsApp order.
    return { ok: false, error: "Sistem pesanan belum siap.", fallback: true };
  }

  // Re-estimated here (never trusted from the browser) and recorded for admin.
  const ongkir = await fetchOngkir(input.address);
  const ongkirLine = ongkir.state === "calculated" ? `🚚 Estimasi ongkir web: ${rupiah(ongkir.fee)}${ongkir.label ? ` (${ongkir.label})` : ""}` : null;
  const instantLine = input.instant
    ? input.instantShippingFee != null
      ? `🛵 PENGIRIMAN INSTAN · ${input.instant} · ${rupiah(input.instantShippingFee)} (quote Biteship, admin book kurir)`
      : `🛵 PENGIRIMAN INSTAN via ${input.instant} — tarif dikonfirmasi admin via WhatsApp`
    : null;
  const jatimLine = input.deliveryMode === "jatim_flat"
    ? `📦 JATIM FLAT · ${rupiah(20000)} · ${input.shippingCity ?? "luar Malang"} — ETA malam/pagi, admin book kurir`
    : null;
  const referralCode = cleanReferralCode(input.referralCode);
  const referralLine = referralCode ? `🎁 Kode referral dari pembeli: ${referralCode}` : null;
  const notes = [tonightLine, jatimLine ?? instantLine ?? ongkirLine, referralLine, input.notes].filter(Boolean).join("\n").slice(0, 500) || null;
  if (input.payment === "qris" && (await confirmOnlyNames(input.lines.map((l) => l.productId))).length > 0)
    return { ok: false, error: "Semangka & melon perlu dikonfirmasi admin dulu (berat per buah). Pilih “Konfirmasi via WhatsApp”." };
  // Hitung shipping cost per mode. QRIS hanya boleh kalau fee pasti.
  const shippingCost =
    input.deliveryMode === "jatim_flat"
      ? 20000
      : input.deliveryMode === "instant"
        ? input.instantShippingFee ?? null
        : ongkir.state === "calculated"
          ? ongkir.fee
          : null;
  if (input.payment === "qris" && shippingCost == null)
    return { ok: false, error: "Ongkir untuk pesanan ini belum bisa dihitung. Pilih “Konfirmasi via WhatsApp”." };

  try {
    const res = await webRpc<Partial<PlacedOrder> & { code: string; created: boolean }>("web_place_order", {
      p_phone_e164: phone.number,
      p_name: input.name,
      p_address: input.address,
      // No Sunday deliveries: an empty date means the next delivery day.
      p_delivery_date: input.date ?? nextDeliveryDate(now.date, holidays),
      p_notes: notes,
      p_lines: input.lines.map((l) =>
        l.bundleId
          ? { bundle_id: l.bundleId, quantity: l.quantity }
          : { product_id: l.productId, packaging_id: l.packagingId, quantity: l.quantity, label: l.label },
      ),
      p_key: input.key,
      p_session_token: await sessionToken(),
      p_slot: input.instant ? null : input.slot,
      p_payment: input.payment,
      p_shipping_cost: input.payment === "qris" ? shippingCost : null,
      p_voucher: input.voucher || null,
      // healthila-crm 0185: delivery mode + destination info.
      p_delivery_mode: input.deliveryMode,
      p_shipping_city: input.shippingCity ?? null,
      p_shipping_province: input.shippingProvince ?? null,
      p_shipping_lat: input.shippingLat ?? null,
      p_shipping_lng: input.shippingLng ?? null,
      // healthila-crm 0193: pengirim vs penerima + kartu ucapan untuk parcel.
      // Penerima phone di-normalisasi ke E.164 di sini (RPC tolak format lain).
      p_recipient_name: input.recipientName?.trim() || null,
      p_recipient_phone: (() => {
        const raw = input.recipientPhone?.trim();
        if (!raw) return null;
        const p = parsePhoneNumberFromString(raw, "ID");
        return p && p.isValid() ? p.number : raw;
      })(),
      p_gift_card_to: input.giftCardTo?.trim() || null,
      p_gift_card_from: input.giftCardFrom?.trim() || null,
      p_gift_card_message: input.giftCardMessage?.trim() || null,
    });
    // Referral dicatat setelah order ada. Gagal di sini tidak menggagalkan order:
    // kodenya tetap tertulis di catatan order untuk admin.
    let referral: { ok: boolean; message: string } | null = null;
    if (referralCode) {
      try {
        const r = await webRpc<{ ok: boolean; error?: string }>("web_apply_referral", { p_key: input.key, p_code: referralCode });
        referral = r.ok
          ? { ok: true, message: `Kode referral ${referralCode} tercatat. Bonus poin masuk setelah invoice pertama terbit.` }
          : { ok: false, message: `Kode referral ${referralCode} tidak dipakai: ${r.error ?? "tidak valid"}` };
      } catch {
        referral = { ok: false, message: `Kode referral ${referralCode} belum bisa dicatat otomatis. Admin akan mengeceknya dari catatan pesanan.` };
      }
    }
    // The staff-group "PESANAN WEBSITE BARU" message is sent by the CRM only
    // (pg_cron web-notify-sweep, stamps orders.web_notified_at). Sending it here
    // too made every order arrive twice (owner, Dec 2026).
    return {
      ok: true,
      code: res.code,
      customerStatus: res.customer_status ?? null,
      freeShippingMax: res.free_shipping_max ?? null,
      freeShippingImlek: res.free_shipping_imlek === true,
      webOrderNumber: res.web_order_number ?? null,
      qris: input.payment === "qris",
      referral,
    };
  } catch (e) {
    return {
      ok: false,
      error: e instanceof WebRpcError && e.friendly ? e.message : "Pesanan gagal disimpan. Silakan coba lagi.",
    };
  }
}

/** Tebus Murah: list eligible offer berdasarkan subtotal cart (pre-order).
 *  Dipanggil dari /keranjang tiap cart total berubah (debounced). */
export type CartRedeemOffer = {
  id: string;
  productId: string;
  productName: string;
  productSlug: string | null;
  productPhoto: string | null;
  packagingId: string | null;
  packagingName: string | null;
  tebusPrice: number;
  normalPrice: number;
  savings: number;
  label: string | null;
  maxPerOrder: number;
  minSubtotal: number;
};
export async function getCartRedeemOffers(subtotal: number): Promise<CartRedeemOffer[]> {
  if (!(subtotal > 0)) return [];
  try {
    const d = await webRpc<CartRedeemOffer[] | null>(
      "web_redeem_eligible_by_subtotal",
      { p_subtotal: subtotal }
    );
    return (d ?? []).map((o) => ({
      ...o,
      tebusPrice: Number(o.tebusPrice ?? 0),
      normalPrice: Number(o.normalPrice ?? 0),
      savings: Number(o.savings ?? 0),
      minSubtotal: Number(o.minSubtotal ?? 0),
      maxPerOrder: Number(o.maxPerOrder ?? 1),
    }));
  } catch { return []; }
}

/** Append 1 tebus murah line ke order yg baru terbuat (price = tebus_price,
 *  is_redeem=true). Dipanggil per-offer setelah placeOrder sukses, karena
 *  web_place_order tidak support price override. Idempotent via anti-dup
 *  RPC (1 produk hanya 1 line redeem). */
export async function applyRedeemToWebOrder(
  code: string, offerId: string
): Promise<{ ok: true; newAmount: number } | { ok: false; error: string }> {
  try {
    const r = await webRpc<{ ok: true; new_amount: number; product_name: string; tebus_price: number }>(
      "web_redeem_add_to_order",
      { p_code: code, p_key: null, p_offer_id: offerId }
    );
    return { ok: true, newAmount: r.new_amount };
  } catch (e) {
    return {
      ok: false,
      error: e instanceof WebRpcError && e.friendly ? e.message : "Gagal menambah tebus murah.",
    };
  }
}

/** Voucher preview for the cart; web_place_order re-checks on submit (healthila-crm 0112). */
export async function checkVoucher(
  code: string,
  subtotal: number,
): Promise<{ ok: true; code: string; discount: number } | { ok: false; error: string }> {
  const c = String(code ?? "").trim().slice(0, 40);
  if (!c) return { ok: false, error: "Masukkan kode voucher." };
  try {
    const r = await webRpc<{ ok: boolean; code?: string; discount?: number; error?: string }>("web_voucher_check", {
      p_code: c,
      p_subtotal: Math.max(0, Math.round(Number(subtotal) || 0)),
      p_session_token: await sessionToken(),
    });
    if (!r.ok) return { ok: false, error: (r.error ?? "Kode voucher tidak valid").replace(/^./, (x) => x.toUpperCase()) };
    return { ok: true, code: r.code!, discount: Number(r.discount) };
  } catch {
    return { ok: false, error: "Voucher belum bisa dicek, coba lagi." };
  }
}

function cleanReferralCode(raw: unknown): string {
  return String(raw ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 20);
}

/** Cek kode referral di keranjang (healthila-crm 0209). web_apply_referral mengecek ulang setelah order dibuat. */
export async function checkReferral(code: string): Promise<{ ok: true; code: string } | { ok: false; error: string }> {
  const c = cleanReferralCode(code);
  if (!c) return { ok: false, error: "Masukkan kode referral." };
  try {
    const r = await webRpc<{ ok: boolean; code?: string; error?: string }>("web_referral_check", {
      p_code: c,
      p_session_token: await sessionToken(),
    });
    if (!r.ok) return { ok: false, error: r.error ?? "Kode referral tidak valid." };
    return { ok: true, code: r.code ?? c };
  } catch {
    return { ok: false, error: "Kode referral belum bisa dicek, coba lagi." };
  }
}

/** Ongkir estimate for the cart (admin confirms the final amount). */
export type InstantRateItem = { qty: number; price: number; variant?: string | null; basePerUnit?: number | null };
export type InstantRateOption = {
  courierCode: string;
  serviceCode: string;
  label: string;
  price: number;
  duration: string | null;
};
export type ShippingInfo = {
  rates: InstantRateOption[];
  /** Geocoded destination — null kalau alamat tidak bisa di-resolve. */
  destination: { lat: number; lng: number; city: string | null; province: string | null } | null;
  /** Berat kumulatif cart yang dipakai untuk quote (gram). Null kalau tidak dihitung. */
  weightGrams: number | null;
};

/**
 * Live quote ojol instan via Biteship + destination info dari geocoding.
 * Satu server action untuk dua kebutuhan: rates list + alamat tujuan
 * (kota/provinsi) supaya web bisa deteksi Jatim non-Malang untuk flat
 * shipping option. Return rates: [] kalau Biteship fail/not available;
 * destination: null kalau geocode gagal.
 */
export async function fetchInstantRates(address: string, items: InstantRateItem[]): Promise<ShippingInfo> {
  const { fetchInstantRates: fetchRates, geocodeAddress, estimateCartWeightGrams } = await import("@/lib/biteship");
  if (address.trim().length < 15 || items.length === 0) {
    return { rates: [], destination: null, weightGrams: null };
  }
  const dest = await geocodeAddress(address);
  if (!dest) return { rates: [], destination: null, weightGrams: null };
  const weightGrams = estimateCartWeightGrams(items);
  const valueIdr = items.reduce((n, i) => n + i.qty * i.price, 0);
  const rates = await fetchRates(dest, { weightGrams, valueIdr });
  return {
    rates,
    destination: { lat: dest.lat, lng: dest.lng, city: dest.city, province: dest.province },
    weightGrams,
  };
}

export async function estimateShipping(address: string): Promise<OngkirEstimate> {
  return fetchOngkir(String(address ?? "").slice(0, 500));
}

/** Signed-in buyer's phone, name and saved addresses for prefilling checkout. */
export async function getCheckoutProfile() {
  const account = await getAccount();
  if (!account) return null;
  // FREEONGKIR orders left for this phone; null when unknown.
  const freeShippingLeft = await webRpc<number | null>("web_free_shipping_left", { p_session_token: await sessionToken() }).catch(() => null);
  return {
    freeShippingLeft,
    phone: account.phone,
    name: account.name,
    addresses: account.addresses.map((a) => ({ id: a.id, recipient: a.recipient, address: a.address })),
  };
}

/** Names of cart products that must be confirmed by admin first (no QRIS): semangka, melon. */
export async function confirmOnlyNames(productIds: string[]): Promise<string[]> {
  const ids = new Set(productIds);
  if (ids.size === 0) return [];
  return (await getProducts()).filter((p) => ids.has(p.id) && isConfirmOnly(p.category)).map((p) => p.name);
}

/** Whether the cart has a "Parcel Natal" product (free delivery Natal, crm 0149). */
export async function hasNatalParcel(productIds: string[]): Promise<boolean> {
  const ids = new Set(productIds);
  return ids.size > 0 && (await getProducts()).some((p) => ids.has(p.id) && isNatalCategory(p.category));
}

/** Whether the cart has an Imlek product (free ongkir Imlek, crm 0233). */
export async function hasImlekProduct(productIds: string[]): Promise<boolean> {
  const ids = new Set(productIds);
  return ids.size > 0 && (await getProducts()).some((p) => ids.has(p.id) && isImlekProduct(p));
}

/** Whether the cart has ANY parcel/hampers product (section = 'parcel' di CRM).
 *  Dipakai untuk mendeteksi perlu-nya form pengirim/penerima + kartu ucapan. */
export async function hasParcelInCart(productIds: string[]): Promise<boolean> {
  const ids = new Set(productIds);
  // Imlek gift boxes are fruit rows (section buah) but are nearly always sent to someone else.
  return ids.size > 0 && (await getProducts()).some((p) => ids.has(p.id) && (p.section === "parcel" || isImlekProduct(p)));
}

/** Produk di keranjang yang kuota PO-nya penuh untuk tanggal kirim ini
 *  (healthila-crm 0200). Pesanan untuk produk itu masuk waiting list di CRM,
 *  jadi pembeli diberi tahu sebelum memesan. Gagal / RPC belum ada → [] (checkout
 *  berjalan seperti biasa). */
export type PreorderQuotaHit = { productId: string; productName: string; remaining: number; requested: number; full: boolean };
export async function checkPreorderQuota(
  date: string,
  lines: { productId: string; quantity: number; bundleId: string | null }[],
): Promise<PreorderQuotaHit[]> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || lines.length === 0) return [];
  try {
    const rows = await webRpc<
      { product_id: string; product_name: string; remaining: number; requested: number; full: boolean }[]
    >("web_preorder_check", {
      p_delivery_date: date,
      p_lines: lines.slice(0, 100).map((l) =>
        l.bundleId ? { bundle_id: l.bundleId, quantity: l.quantity } : { product_id: l.productId, quantity: l.quantity },
      ),
    });
    return (rows ?? []).map((r) => ({
      productId: r.product_id,
      productName: r.product_name,
      remaining: Number(r.remaining),
      requested: Number(r.requested),
      full: !!r.full,
    }));
  } catch {
    return [];
  }
}

export type CheckoutAddressCheck = {
  needsConfirm: boolean;
  reasons: string[];
  candidates: { name: string; address: string; lat: number; lng: number }[];
};

/**
 * Cek alamat sebelum pesanan dibuat: rancu, kurang lengkap, tidak dikenal
 * Google, atau nama tempatnya ada di beberapa lokasi. Gagal → null (checkout
 * tetap jalan).
 */
export async function checkCheckoutAddress(address: string): Promise<CheckoutAddressCheck | null> {
  const a = String(address ?? "").trim().slice(0, 300);
  if (a.length < 5) return null;
  try {
    const { checkAddress } = await import("@/lib/address-check");
    const r = await checkAddress(a);
    return { needsConfirm: r.needsConfirm, reasons: r.reasons, candidates: r.candidates };
  } catch {
    return null;
  }
}
