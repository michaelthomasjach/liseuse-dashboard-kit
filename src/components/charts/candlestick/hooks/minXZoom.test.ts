import { describe, expect, it } from "vitest";
import { MIN_ZOOMED_OUT_BARS, minXZoomFor } from "./useZoomAndScales";

describe("minXZoomFor", () => {
  it("laisse le zoom minimal à 1 pour un long historique", () => {
    expect(minXZoomFor(MIN_ZOOMED_OUT_BARS)).toBe(1);
    expect(minXZoomFor(5000)).toBe(1);
  });
  it("permet de dézoomer jusqu'à MIN_ZOOMED_OUT_BARS emplacements sur un court historique", () => {
    expect(minXZoomFor(20)).toBeCloseTo(20 / MIN_ZOOMED_OUT_BARS);
    expect(minXZoomFor(1)).toBeGreaterThan(0);
  });
  it("reste fini sans bougie", () => {
    expect(minXZoomFor(0)).toBe(1);
    expect(minXZoomFor(NaN)).toBe(1);
  });
});
