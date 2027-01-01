import type { Product } from "./catalog";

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

const IMLEK_WORDS = /imlek|cny|lunar|gong\s*xi|gift\s*-?\s*box/i;

/**
 * Imlek products come straight from Healthila OS, so the page follows the
 * catalog as it is updated: a category with "Imlek" in it (e.g. "Gift Box
 * Imlek", "Parcel Imlek"), the Imlek occasion tag, or a name with Imlek / CNY /
 * gift box in it.
 */
export const isImlekProduct = (p: Product) =>
  p.occasions.includes("imlek") || /imlek/i.test(p.category ?? "") || IMLEK_WORDS.test(p.name);

/** Hampers and parcels for Imlek (section parcel). */
export const isImlekParcel = (p: Product) => p.section === "parcel" && isImlekProduct(p);

/** Fruit that carries a wish for the new year, from the live catalog categories. */
export const LUCKY_FRUIT: { category: string; meaning: string }[] = [
  { category: "Jeruk", meaning: "Rezeki & kelancaran" },
  { category: "Apel", meaning: "Damai & keselamatan" },
  { category: "Pir", meaning: "Manis & segar, favorit gift box" },
];
