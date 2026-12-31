import { describe, expect, it } from "vitest";
import { closedDayReason, earliestDeliveryDate, firstShipDate, isClosedDay, isLateSameDay, nextDeliveryDate, sameDayClosed, type DeliverySlot } from "@/lib/delivery";

// Tuesday 22 Dec 2026; Saturday 26 Dec; Sunday 27 Dec.
const at = (date: string, hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return { date, minutes: h * 60 + m };
};
const SLOTS: DeliverySlot[] = [
  { n: 1, label: "Pagi", at: "09:50:00", enabled: true },
  { n: 2, label: "Siang", at: "13:50:00", enabled: true },
  { n: 3, label: "Sore", at: "16:50:00", enabled: true },
];

describe("batas kirim hari ini jam 17.00", () => {
  it("masih buka sebelum 17.00", () => {
    expect(sameDayClosed(at("2026-12-22", "16:59"))).toBe(false);
    expect(firstShipDate(at("2026-12-22", "16:59"))).toBe("2026-12-22");
  });
  it("tutup mulai 17.00, pesanan dikirim besok", () => {
    expect(sameDayClosed(at("2026-12-22", "17:00"))).toBe(true);
    expect(firstShipDate(at("2026-12-22", "17:30"))).toBe("2026-12-23");
  });
  it("Sabtu sore lompat ke Senin", () => {
    expect(firstShipDate(at("2026-12-26", "17:30"))).toBe("2026-12-28");
  });
  it("Minggu selalu tutup", () => {
    expect(firstShipDate(at("2026-12-27", "08:00"))).toBe("2026-12-28");
  });
  it("kirim hari ini setelah 17.00 ditandai", () => {
    expect(isLateSameDay("2026-12-22", at("2026-12-22", "17:28"))).toBe(true);
    expect(isLateSameDay("2026-12-23", at("2026-12-22", "17:28"))).toBe(false);
    expect(isLateSameDay("2026-12-22", at("2026-12-22", "16:00"))).toBe(false);
    expect(isLateSameDay(null, at("2026-12-22", "18:00"))).toBe(false);
  });
  it("kurir Healthila tetap ikut kloter", () => {
    expect(earliestDeliveryDate(SLOTS, at("2026-12-22", "15:00"))).toBe("2026-12-22");
    expect(earliestDeliveryDate(SLOTS, at("2026-12-22", "16:00"))).toBe("2026-12-23");
  });
});

describe("tanggal libur dari CRM", () => {
  const OFF = ["2027-01-01"];
  const at2 = (date: string, hm: string) => ({ date, minutes: Number(hm.slice(0, 2)) * 60 + Number(hm.slice(3)) });
  it("lewat 17.00 tanggal 31 Des → kirim 2 Jan, bukan 1 Jan", () => {
    expect(firstShipDate(at2("2026-12-31", "17:30"), OFF)).toBe("2027-01-02");
    expect(earliestDeliveryDate([], at2("2026-12-31", "17:30"), OFF)).toBe("2027-01-02");
  });
  it("pada hari libur tidak ada kiriman hari itu", () => {
    expect(sameDayClosed(at2("2027-01-01", "08:00"), OFF)).toBe(true);
    expect(firstShipDate(at2("2027-01-01", "08:00"), OFF)).toBe("2027-01-02");
  });
  it("libur di Sabtu melompat ke Senin", () => {
    expect(nextDeliveryDate("2027-01-01", ["2027-01-02"])).toBe("2027-01-04");
  });
  it("pesan alasan untuk pembeli", () => {
    expect(closedDayReason("2027-01-01", OFF)).toMatch(/libur/);
    expect(closedDayReason("2027-01-02", OFF)).toBeNull();
    expect(isClosedDay("2027-01-03", OFF)).toBe(true);
  });
  it("tanpa daftar libur perilaku lama tetap", () => {
    expect(firstShipDate(at2("2026-12-31", "17:30"))).toBe("2027-01-01");
  });
});
