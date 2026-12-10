import { describe, expect, it } from "vitest";
import type { Candle } from "./interfaces/Candle.interface";
import { trendCalcTone, trendScoreTone } from "./trendCalcTone";

const series = (n: number, step: number): Candle[] =>
  Array.from({ length: n }, (_, i) => {
    const base = 100 + i * step + Math.sin(i / 3);
    return { date: new Date(Date.UTC(2026, 0, 1) + i * 3_600_000), open: base - step / 2, high: base + 1, low: base - 1, close: base };
  });

describe("trendScoreTone", () => {
  it("maps the bullish − bearish share to a tone", () => {
    expect(trendScoreTone(60, 20)).toBe("up");
    expect(trendScoreTone(10, 70)).toBe("down");
    expect(trendScoreTone(40, 40)).toBe("neutral");
    expect(trendScoreTone(NaN, 10)).toBe("neutral");
  });
});

describe("trendCalcTone", () => {
  it("is up on a steady rise and down on a steady fall", () => {
    expect(trendCalcTone(series(400, 0.8), 3600)).toBe("up");
    expect(trendCalcTone(series(400, -0.8), 3600)).toBe("down");
  });
  it("is neutral without enough candles", () => {
    expect(trendCalcTone(series(2, 1), 3600)).toBe("neutral");
  });
});
