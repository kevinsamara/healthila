"use client";

import { useEffect } from "react";
import { storeReferral } from "@/lib/referral";

/** Simpan ?ref=KODE dari link berbagi supaya terisi otomatis di keranjang. */
export function ReferralCapture() {
  useEffect(() => {
    try {
      const ref = new URLSearchParams(window.location.search).get("ref");
      if (ref) storeReferral(ref);
    } catch {
      // not critical
    }
  }, []);
  return null;
}
