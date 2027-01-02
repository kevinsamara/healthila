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
