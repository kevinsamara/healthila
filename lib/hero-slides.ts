import "server-only";
import { createClient } from "@supabase/supabase-js";
import { unstable_cache } from "next/cache";

/**
 * One visible home carousel slide as set in Healthila OS › Carousel Beranda
 * (healthila-crm 0137, content columns 0202). Empty content fields mean "use the
 * built-in copy"; `theme` is set on slides made in the CRM and names the
 * built-in slide whose colours they borrow.
 */
export type HeroSlideRow = {
  key: string;
  theme?: string | null;
  badge?: string | null;
  heading?: string | null;
  body?: string | null;
  cta_label?: string | null;
  cta_href?: string | null;
  secondary_label?: string | null;
  secondary_href?: string | null;
  wa_text?: string | null;
  image_urls?: string[] | null;
};

const FALLBACK: HeroSlideRow[] = [{ key: "parcel" }, { key: "buah" }, { key: "jus" }];

export const getHeroSlides = unstable_cache(
  async (): Promise<HeroSlideRow[]> => {
    const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
    // "*" keeps working before and after the content columns exist.
    const { data, error } = await db.from("web_hero_slides_public").select("*").order("sort_order");
    if (error) {
      console.error("[hero-slides]", error.message);
      return FALLBACK;
    }
    return data?.length ? (data as HeroSlideRow[]) : FALLBACK;
  },
  ["web-hero-slides-v2"],
  { revalidate: 300, tags: ["catalog"] },
);
