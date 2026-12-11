import { describe, expect, it } from "vitest";
import type { Candle } from "./interfaces/Candle.interface";
import { computeHMAValues, computeMaRibbonValues, maRibbonAlignment, maRibbonLengths } from "./maRibbon";
import { computeEMAValues } from "./indicators";

const candles = (closes: number[]): Candle[] =>
  closes.map((c, i) => ({ date: new Date(Date.UTC(2024, 0, 1 + i)), open: c, high: c + 1, low: c - 1, close: c, volume: 0 }) as Candle);

describe("maRibbon", () => {
  it("complète et borne les longueurs", () => {
    expect(maRibbonLengths(undefined)).toEqual([8, 13, 21, 34, 55, 89]);
    expect(maRibbonLengths([5, 0, 2000])).toEqual([5, 13, 1000, 34, 55, 89]);
  });

  it("classe l'alignement", () => {
    expect(maRibbonAlignment([6, 5, 4, 3, 2, 1])).toBe("up");
    expect(maRibbonAlignment([1, 2, 3, 4, 5, 6])).toBe("down");
    expect(maRibbonAlignment([1, 3, 2, 4, 5, 6])).toBe("mixed");
    expect(maRibbonAlignment([6, 5, 4, 3, 2, null])).toBe("mixed");
  });

  it("calcule six EMA et signale l'alignement haussier puis baissier une seule fois", () => {
    const up = Array.from({ length: 150 }, (_, i) => 100 + i);
    const down = Array.from({ length: 150 }, (_, i) => 250 - i * 2);
    const data = candles([...up, ...down]);
    const lengths = [2, 3, 4, 5, 6, 7];
    const values = computeMaRibbonValues(data, { lengths, maType: "ema" });
    const ema3 = computeEMAValues(data, 3);
    expect(values[100]!.ribbon[1]).toBeCloseTo(ema3[100]!);
    expect(values[100]!.alignment).toBe("up");
    expect(values[290]!.alignment).toBe("down");
    const signals = values.filter((v) => v?.signal).map((v) => v!.signal);
    expect(signals).toEqual(["up", "down"]);
    expect(values[0]).toBeNull();
  });

  it("Hull suit une droite avec un retard réduit (2/3 de bougie pour 16)", () => {
    const data = candles(Array.from({ length: 60 }, (_, i) => 10 + i));
    const hma = computeHMAValues(data, 16);
    expect(hma[59]).toBeCloseTo(69 - 2 / 3, 6);
    expect(hma[10]).toBeNull();
  });
});
