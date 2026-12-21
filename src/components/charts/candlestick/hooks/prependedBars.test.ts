import { describe, expect, it } from "vitest";
import { prependedBars } from "./useZoomAndScales";

const bars = (times: number[]) => times.map((t) => ({ date: new Date(t) }));

describe("prependedBars", () => {
  it("compte les bougies ajoutées avant l'ancienne première", () => {
    expect(prependedBars(bars([1, 2, 3, 10, 11]), 10)).toBe(3);
  });
  it("vaut 0 sans historique ajouté devant", () => {
    expect(prependedBars(bars([10, 11, 12]), 10)).toBe(0);
    expect(prependedBars(bars([10, 11]), NaN)).toBe(0);
  });
});
