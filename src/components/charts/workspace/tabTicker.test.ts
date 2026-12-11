import { describe, expect, it } from "vitest";
import { tabTickerPhase } from "./tabTicker";

describe("tabTickerPhase", () => {
  it("montre le nom 4 s puis chaque cours 3 s, en boucle", () => {
    expect(tabTickerPhase(0, 99_999)).toBe(-1);
    expect(tabTickerPhase(2, 0)).toBe(-1);
    expect(tabTickerPhase(2, 3_999)).toBe(-1);
    expect(tabTickerPhase(2, 4_000)).toBe(0);
    expect(tabTickerPhase(2, 7_000)).toBe(1);
    expect(tabTickerPhase(2, 10_000)).toBe(-1);
  });
});
