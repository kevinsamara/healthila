import { describe, expect, it } from "vitest";
import { payLines } from "@/lib/pay-lines";

const sum = (ls: ReturnType<typeof payLines>) => ls.reduce((s, l) => s + (l.sign === "−" ? -l.amount : l.amount), 0);

describe("rincian /bayar", () => {
  it("Sanjaya setelah timbang: rincian menjumlah ke Rp258.843", () => {
    const ls = payLines({
      subtotal: 283922, shipping: 10000, shippingSubsidy: 10000, discount: 25079, uniqueCode: 79,
      codeInDiscount: true,
      vouchers: [{ code: "WELCOME10", discount: 20000 }, { code: "FIRSTLOGIN", discount: 5000 }],
    });
    expect(ls.map((l) => l.label)).toEqual(["Subtotal", "Ongkir", "Subsidi ongkir", "Voucher WELCOME10", "Voucher FIRSTLOGIN", "Kode unik"]);
    expect(ls.find((l) => l.label === "Kode unik")?.sign).toBe("−");
    expect(sum(ls)).toBe(258843);
  });

  it("tanpa penanda dari CRM: kode unik dikenali dari sisa diskon", () => {
    const ls = payLines({ subtotal: 274000, shipping: 0, discount: 25079, uniqueCode: 79, vouchers: [{ code: "WELCOME10", discount: 20000 }, { code: "FIRSTLOGIN", discount: 5000 }] });
    expect(sum(ls)).toBe(248921);
  });

  it("tagihan CRM: kode unik ditambah", () => {
    const ls = payLines({ subtotal: 100000, shipping: 0, discount: 0, uniqueCode: 150, codeInDiscount: false, vouchers: [] });
    expect(sum(ls)).toBe(100150);
  });
});
