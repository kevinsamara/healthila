import { describe, expect, it } from "vitest";
import { NEW_YEAR, newYearArrived, newYearSeason, timeLeft } from "../lib/new-year";

describe("Tahun Baru 2027 carousel", () => {
  const at = Date.parse(NEW_YEAR.at);
  it("counts down to 1 Jan 2027 00:00 WIB", () => {
    expect(new Date(at).toISOString()).toBe("2026-12-31T17:00:00.000Z");
    expect(timeLeft(at, at - (1 * 86400 + 2 * 3600 + 3 * 60 + 4) * 1000)).toEqual({ days: 1, hours: 2, minutes: 3, seconds: 4 });
    expect(timeLeft(at, at + 5000)).toEqual({ days: 0, hours: 0, minutes: 0, seconds: 0 });
  });
  it("shows only between 26 Dec and 7 Jan WIB, greeting from midnight", () => {
    expect(newYearSeason(Date.parse("2026-12-25T23:59:00+07:00"))).toBe(false);
    expect(newYearSeason(Date.parse("2026-12-30T14:40:00+07:00"))).toBe(true);
    expect(newYearSeason(Date.parse("2027-01-07T23:59:00+07:00"))).toBe(true);
    expect(newYearSeason(Date.parse("2027-01-08T00:00:00+07:00"))).toBe(false);
    expect(newYearArrived(at - 1)).toBe(false);
    expect(newYearArrived(at)).toBe(true);
  });
});
