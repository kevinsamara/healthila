import "server-only";
import { createClient } from "@supabase/supabase-js";
import { unstable_cache } from "next/cache";

/**
 * Upcoming holidays set in the CRM (Settings › Tanggal Libur), read from
 * web_delivery_holidays (healthila-crm 0230). Empty when the view is missing,
 * so the storefront keeps working on the weekly rule alone.
 */
async function fetchHolidays(): Promise<string[]> {
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false },
  });
  const { data, error } = await db.from("web_delivery_holidays").select("date").order("date");
  if (error) {
    console.error("[holidays]", error.message);
    return [];
  }
  return ((data ?? []) as { date: string }[]).map((r) => r.date);
}

/** For pages: cached 2 min. */
export const getHolidays = unstable_cache(fetchHolidays, ["web-delivery-holidays"], { revalidate: 120 });

/** For placing an order: always fresh. */
export const getHolidaysFresh = fetchHolidays;
