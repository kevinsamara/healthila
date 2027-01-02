import type { Product } from "./catalog";
import { displayPrice } from "./price";

/**
 * Imlek 2027 (Sabtu 6 Feb 2027, tahun Kambing Api). The Imlek slides lead the
 * home carousel from the campaign launch (`from`, 6 Jan) until a few days after
 * Imlek (`to`), and the Natal slide steps aside. On `at` the countdown slide
 * turns into a Gong Xi Fa Cai greeting. Outside the window the carousel is
 * exactly as Healthila OS › Carousel Beranda sets it.
 *
 * Vercel preview deployments always show the Imlek slides so they can be
 * checked before 6 Jan; production follows the dates.
 */
export const IMLEK = {
  from: "2027-01-06T00:00:00+07:00",
  at: "2027-02-06T00:00:00+07:00",
  to: "2027-02-09T00:00:00+07:00",
} as const;

const previewBuild = () => process.env.VERCEL_ENV === "preview";

export const imlekSeason = (now = Date.now()) =>
  previewBuild() || (now >= Date.parse(IMLEK.from) && now < Date.parse(IMLEK.to));

export const imlekArrived = (now = Date.now()) => now >= Date.parse(IMLEK.at);

/**
 * Imlek products: ticked "Imlek" in Healthila OS › Produk › detail
 * (products.web_occasions), or with "Imlek" in the product name, which counts
 * as ticked automatically (Kevin, 2 Jan 2027). Any section: gift boxes, fruit,
 * parcels. Categories are not looked at.
 */
export const isImlekProduct = (p: Product) => p.occasions.includes("imlek") || /\bimlek\b/i.test(p.name);

/**
 * An Imlek product without any price yet shows as "Coming soon" (card, product
 * page, carousel) and can only be asked about on WhatsApp.
 */
export const isComingSoon = (p: Product) =>
  isImlekProduct(p) && displayPrice(p).price == null && !p.price_note && !p.from_price && !p.start_price;

/** Hampers and parcels for Imlek (section parcel). */
export const isImlekParcel = (p: Product) => p.section === "parcel" && isImlekProduct(p);

/**
 * Free ongkir Imlek (katalog CNY 2027, healthila-crm 0233): an order with any
 * Imlek product (isImlekProduct), placed before 1 Feb 2027 WIB, gets ongkir
 * covered up to Rp 10.000 with no minimum purchase, for delivery by Kurir
 * Healthila (not instant via ojol or Jatim flat). Same cap as FREEONGKIR, never
 * stacked. web_place_order applies it; this mirrors it for the cart preview.
 */
export const IMLEK_FREE_ONGKIR = { until: "2027-02-01T00:00:00+07:00", lastDayLabel: "31 Januari", max: 10_000 } as const;

export const imlekFreeOngkirOpen = (now = Date.now()) => now < Date.parse(IMLEK_FREE_ONGKIR.until);

/** Ongkir covered for a cart with an Imlek product, given the Kurir Healthila ongkir estimate. */
export function imlekShippingDiscount(fee: number | null, now = Date.now()): number {
  if (fee == null || fee <= 0 || !imlekFreeOngkirOpen(now)) return 0;
  return Math.min(fee, IMLEK_FREE_ONGKIR.max);
}
