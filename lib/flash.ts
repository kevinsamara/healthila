import type { FlashNext, Product } from "./catalog";

/** A promo's end time is still ahead (the cached catalog can outlive a window by up to 5 min). */
export const promoRunning = (endsAt: string | null): endsAt is string => !!endsAt && Date.parse(endsAt) > Date.now();

/** A product shows "flash sale soon" when its next window is ahead and no flash sale of it is running now. */
export function flashSoon(p: Product): FlashNext | null {
  const f = p.flash_next;
  if (!f || Date.parse(f.starts_at) <= Date.now()) return null;
  const running = p.promo_price != null && p.price != null && p.promo_price < p.price && promoRunning(p.promo_ends_at);
  return running ? null : f;
}
