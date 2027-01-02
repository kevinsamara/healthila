/**
 * Tahun Baru 2027 on the home carousel. The three New Year slides show
 * automatically between `from` and `to` (WIB), ahead of the slides picked in
 * Healthila OS › Carousel Beranda, and replace the Natal slide. Outside the
 * window the carousel is exactly as the CRM sets it. The countdown slide turns
 * into a New Year greeting at `at`.
 */
export const NEW_YEAR = {
  from: "2026-12-26T00:00:00+07:00",
  at: "2027-01-01T00:00:00+07:00",
  // Kevin, 2 Jan 2027: hide all Tahun Baru slides (was 8 Jan).
  to: "2027-01-02T00:00:00+07:00",
} as const;

export const newYearSeason = (now = Date.now()) => now >= Date.parse(NEW_YEAR.from) && now < Date.parse(NEW_YEAR.to);

export const newYearArrived = (now = Date.now()) => now >= Date.parse(NEW_YEAR.at);

/** Days, hours, minutes, seconds left until `to` (all zero once passed). */
export function timeLeft(to: number, now: number) {
  const s = Math.max(0, Math.floor((to - now) / 1000));
  return { days: Math.floor(s / 86400), hours: Math.floor((s % 86400) / 3600), minutes: Math.floor((s % 3600) / 60), seconds: s % 60 };
}
