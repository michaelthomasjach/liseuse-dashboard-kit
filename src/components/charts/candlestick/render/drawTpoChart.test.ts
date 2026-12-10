import { describe, expect, it } from "vitest";
import { computeTPOSessionProfiles, tpoPeriodKey } from "../chartModes";
import { niceTpoRowSize, tpoCellKind, tpoRowLetters } from "./drawTpoChart";

const candle = (iso: string, low: number, high: number) => ({ date: new Date(iso), open: low, high, low, close: high, volume: 0 });

describe("TPO chart type", () => {
  it("rounds the row size to a stable price step", () => {
    expect(niceTpoRowSize(0.37)).toBe(0.5);
    expect(niceTpoRowSize(3.2)).toBe(5);
    expect(niceTpoRowSize(18)).toBe(20);
  });

  it("aligns every profile on one price grid and labels blocks A–Z then a–z", () => {
    const candles = Array.from({ length: 30 }, (_, i) => candle(`2026-12-08T${String(8 + Math.floor(i / 2)).padStart(2, "0")}:${i % 2 ? "30" : "00"}:00`, 100 + i, 101 + i));
    const [p] = computeTPOSessionProfiles(candles, 1, 30, "letters52", 0.7, { rowSize: 1 });
    expect(p.rows[0].priceLow).toBe(100);
    expect(p.rows[1].priceLow - p.rows[0].priceLow).toBe(1);
    expect(p.blocks[0].label).toBe("A");
    expect(p.blocks[26].label).toBe("a");
  });

  it("classifies POC, value area and outside cells", () => {
    const profile = { pocRow: 5, vahRow: 7, valRow: 3 };
    expect(tpoCellKind(profile, 5)).toBe("poc");
    expect(tpoCellKind(profile, 3)).toBe("value");
    expect(tpoCellKind(profile, 8)).toBe("outside");
  });

  it("lays each row out left to right in time order", () => {
    const candles = [candle("2026-12-08T09:00:00", 10, 12), candle("2026-12-08T09:30:00", 11, 12), candle("2026-12-08T10:00:00", 11, 11.5)];
    const [p] = computeTPOSessionProfiles(candles, 1, 30, "letters52", 0.7, { rowSize: 1 });
    const letters = tpoRowLetters(p);
    expect(letters[1]).toEqual(["A", "B", "C"]);
    expect(letters[0]).toEqual(["A"]);
  });

  it("groups a week into one profile", () => {
    expect(tpoPeriodKey(new Date(2026, 11, 7), "week")).toBe(tpoPeriodKey(new Date(2026, 11, 11), "week"));
    expect(tpoPeriodKey(new Date(2026, 11, 7), "session")).not.toBe(tpoPeriodKey(new Date(2026, 11, 8), "session"));
  });
});
