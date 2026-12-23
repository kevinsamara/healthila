/**
 * Rincian tagihan di /bayar yang menjumlah ke "Total bayar".
 *
 * discount_idr di CRM sudah berisi semua voucher, dan untuk checkout QRIS
 * website juga kode unik (kode unik diberikan sebagai potongan Rp1–99).
 * Jadi voucher & kode unik ditampilkan sebagai bagian dari diskon, bukan
 * ditambah lagi di atasnya.
 */
export type PayLine = { label: string; amount: number; sign: "+" | "−" };

export function payLines(o: {
  subtotal: number;
  shipping: number;
  shippingSubsidy?: number | null;
  discount: number;
  uniqueCode: number;
  codeInDiscount?: boolean | null;
  vouchers: Array<{ code: string; discount: number }>;
}): PayLine[] {
  const lines: PayLine[] = [{ label: "Subtotal", amount: o.subtotal, sign: "+" }];
  if (o.shipping > 0) lines.push({ label: "Ongkir", amount: o.shipping, sign: "+" });
  const subsidy = Number(o.shippingSubsidy ?? 0);
  if (subsidy > 0) lines.push({ label: "Subsidi ongkir", amount: subsidy, sign: "−" });

  const voucherSum = o.vouchers.reduce((s, v) => s + Number(v.discount ?? 0), 0);
  const code = Number(o.uniqueCode ?? 0);
  // Sebelum CRM mengirim penanda: kodenya ada di diskon kalau sisa diskon = kode.
  const inDisc = o.codeInDiscount ?? (code > 0 && Math.round(o.discount - voucherSum) === code);
  const other = Math.round(o.discount - voucherSum - (inDisc ? code : 0));

  for (const v of o.vouchers) if (v.discount > 0) lines.push({ label: `Voucher ${v.code}`, amount: v.discount, sign: "−" });
  if (other > 0) lines.push({ label: "Diskon", amount: other, sign: "−" });
  if (code > 0) lines.push({ label: "Kode unik", amount: code, sign: inDisc ? "−" : "+" });
  return lines;
}
