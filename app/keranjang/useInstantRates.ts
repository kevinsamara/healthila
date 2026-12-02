"use client";

import { useEffect, useState } from "react";
import { fetchInstantRates, type InstantRateItem, type InstantRateOption } from "./actions";

export type InstantRatesState = {
  loading: boolean;
  rates: InstantRateOption[];
  /** True once an address + items combo has been fetched (even if result empty). */
  resolved: boolean;
};

/**
 * Debounced quote dari Biteship untuk ongkir instan. Re-fetch tiap address
 * atau snapshot items berubah. Kalau alamat kurang lengkap atau Biteship
 * tidak return apa pun, rates tetap kosong — UI di CartView fallback ke
 * chip picker lama ("tarif dikonfirmasi admin").
 */
export function useInstantRates(address: string, items: InstantRateItem[]): InstantRatesState {
  const [state, setState] = useState<InstantRatesState>({ loading: false, rates: [], resolved: false });
  // Snapshot items ke string supaya useEffect tidak retrigger tiap re-render.
  const itemsKey = items.map((i) => `${i.qty}:${i.variant ?? ""}:${i.basePerUnit ?? ""}`).join("|");
  useEffect(() => {
    const a = address.trim();
    if (a.length < 15 || items.length === 0) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- reset when address/items invalid
      setState({ loading: false, rates: [], resolved: false });
      return;
    }
    let live = true;
    setState((s) => ({ ...s, loading: true }));
    const id = setTimeout(async () => {
      const rates = await fetchInstantRates(a, items).catch(() => [] as InstantRateOption[]);
      if (!live) return;
      setState({ loading: false, rates, resolved: true });
    }, 900);
    return () => {
      live = false;
      clearTimeout(id);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- itemsKey is the stable snapshot
  }, [address, itemsKey]);
  return state;
}
