import { describe, expect, it } from "vitest";
import { decodePolyline } from "@/lib/tracking/polyline";

describe("decodePolyline", () => {
  it("contoh resmi Google", () => {
    const pts = decodePolyline("_p~iF~ps|U_ulLnnqC_mqNvxq`@");
    expect(pts).toEqual([[-120.2, 38.5], [-120.95, 40.7], [-126.453, 43.252]]);
  });
});
