"use client";

import { useEffect, useState } from "react";
import { fetchInstantRates, type InstantRateItem, type ShippingInfo } from "./actions";

export type InstantRatesState = {
  loading: boolean;
  info: ShippingInfo;
  /** True once an address + items combo has been fetched (even if empty). */
  resolved: boolean;
};

const EMPTY: ShippingInfo = { rates: [], destination: null, weightGrams: null };

/**
 * Debounced quote dari Biteship + destination info. Re-fetch tiap address
 * atau snapshot items berubah. destination digunakan untuk deteksi Jatim
 * non-Malang (flat shipping) + display courier chip di admin CRM.
 */
export function useInstantRates(address: string, items: InstantRateItem[]): InstantRatesState {
  const [state, setState] = useState<InstantRatesState>({ loading: false, info: EMPTY, resolved: false });
  const itemsKey = items.map((i) => `${i.qty}:${i.price}:${i.variant ?? ""}:${i.basePerUnit ?? ""}`).join("|");
  useEffect(() => {
    const a = address.trim();
    if (a.length < 15 || items.length === 0) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- reset when address/items invalid
      setState({ loading: false, info: EMPTY, resolved: false });
      return;
    }
    let live = true;
    setState((s) => ({ ...s, loading: true }));
    const id = setTimeout(async () => {
      const info = await fetchInstantRates(a, items).catch(() => EMPTY);
      if (!live) return;
      setState({ loading: false, info, resolved: true });
    }, 900);
    return () => {
      live = false;
      clearTimeout(id);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- itemsKey is the stable snapshot
  }, [address, itemsKey]);
  return state;
}
