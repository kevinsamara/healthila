import { describe, expect, it } from "vitest";
import { imlekFreeOngkirOpen, imlekShippingDiscount } from "@/lib/imlek";

const at = (iso: string) => Date.parse(iso);

describe("free ongkir Imlek", () => {
  it("menanggung ongkir sampai Rp10.000, tanpa minimum", () => {
    expect(imlekShippingDiscount(15_000, at("2027-01-10T09:00:00+07:00"))).toBe(10_000);
    expect(imlekShippingDiscount(8_000, at("2027-01-10T09:00:00+07:00"))).toBe(8_000);
  });
  it("berlaku sampai 31 Januari 23.59 WIB", () => {
    expect(imlekFreeOngkirOpen(at("2027-01-31T23:59:00+07:00"))).toBe(true);
    expect(imlekFreeOngkirOpen(at("2027-02-01T00:00:00+07:00"))).toBe(false);
    expect(imlekShippingDiscount(15_000, at("2027-02-01T08:00:00+07:00"))).toBe(0);
  });
  it("tanpa ongkir yang terhitung tidak ada potongan", () => {
    expect(imlekShippingDiscount(null, at("2027-01-10T09:00:00+07:00"))).toBe(0);
  });
});
