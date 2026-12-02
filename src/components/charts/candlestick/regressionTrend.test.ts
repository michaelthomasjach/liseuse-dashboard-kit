import { describe, expect, it } from "vitest";
import { linearRegression, regressionChannel, resolveRegressionDrawings, sourceValue } from "./regressionTrend";
import { channelEdges } from "./channelMargin";
import type { Candle } from "./interfaces/Candle.interface";
import type { TrendLineDrawing } from "./interfaces/TrendLineDrawing.interface";

const day = (i: number) => new Date(Date.UTC(2026, 10, 2 + i));
const candles = (closes: number[]): Candle[] => closes.map((c, i) => ({ date: day(i), open: c - 1, high: c + 2, low: c - 2, close: c }));

describe("régression linéaire", () => {
  it("droite parfaite : pente, ordonnée, écart type nul, R = 1", () => {
    const r = linearRegression([10, 12, 14, 16, 18])!;
    expect(r.slope).toBeCloseTo(2);
    expect(r.intercept).toBeCloseTo(10);
    expect(r.stdev).toBeCloseTo(0);
    expect(r.pearsonR).toBeCloseTo(1);
  });

  it("valeurs dispersées : écart type des résidus et R de Pearson", () => {
    const r = linearRegression([1, 3, 2, 5, 4])!;
    // x moyen 2, y moyen 3 ; Sxy = 8, Sxx = 10, Syy = 10.
    expect(r.slope).toBeCloseTo(0.8);
    expect(r.intercept).toBeCloseTo(1.4);
    expect(r.pearsonR).toBeCloseTo(0.8);
    // Résidus : -0.4, 0.8, -1, 1.2, -0.6 → SSE = 3.6 → σ = √(3.6 / 5).
    expect(r.stdev).toBeCloseTo(Math.sqrt(0.72));
  });

  it("tendance baissière : R négatif ; moins de deux valeurs : null", () => {
    expect(linearRegression([5, 4, 3])!.pearsonR).toBeCloseTo(-1);
    expect(linearRegression([5])).toBeNull();
  });

  it("source de prix", () => {
    const c = { date: day(0), open: 1, high: 4, low: 0, close: 3 };
    expect(sourceValue(c, "hl2")).toBe(2);
    expect(sourceValue(c, "hlc3")).toBeCloseTo(7 / 3);
    expect(sourceValue(c, "ohlc4")).toBe(2);
  });

  it("canal entre deux dates, dans n'importe quel sens, et dessin posé sur sa droite de base", () => {
    const data = candles([100, 101, 102, 110, 104, 105, 106, 107]);
    const dr = { id: "r", lineType: "regressionTrend", x1: day(6), y1: 0, x2: day(1), y2: 0 } as TrendLineDrawing;
    const reg = regressionChannel(dr, data)!;
    expect(reg.from).toBe(1);
    expect(reg.to).toBe(6);
    expect(reg.upperDev).toBe(2);
    expect(reg.lowerDev).toBe(-2);
    const [resolved] = resolveRegressionDrawings([dr], data);
    expect(resolved.y1).toBeCloseTo(reg.baseAt(6));
    expect(resolved.y2).toBeCloseTo(reg.baseAt(1));
  });
});

describe("canal flat top / bottom", () => {
  it("le second bord est horizontal, au prix du troisième point, sur la même durée que le premier", () => {
    const dr = { id: "f", lineType: "flatTopBottom", x1: day(0), y1: 100, x2: day(5), y2: 120, extraPoints: [{ x: day(3), y: 95 }] } as TrendLineDrawing;
    const [, flat] = channelEdges(dr);
    expect(flat[0]).toEqual({ x: day(0), y: 95 });
    expect(flat[1]).toEqual({ x: day(5), y: 95 });
  });
});
