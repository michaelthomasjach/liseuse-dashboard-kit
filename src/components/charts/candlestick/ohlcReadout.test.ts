import { describe, expect, it } from "vitest";
import { computeOhlcReadout, resolveDayOpen } from "./formatting";

const bar = (iso: string, close: number) => ({ date: new Date(iso), open: close, high: close, low: close, close });

describe("computeOhlcReadout : variation depuis la clôture de la veille", () => {
  const intraday = [bar("2026-11-30T16:58:00", 100), bar("2026-11-30T16:59:00", 101), bar("2026-12-01T09:00:00", 99), bar("2026-12-01T09:01:00", 103)];

  it("en 1 min, compare la bougie en cours à la dernière clôture de la veille", () => {
    const r = computeOhlcReadout(intraday, null);
    expect(r.candle?.close).toBe(103);
    expect(r.delta).toBeCloseTo(2);
    expect(r.deltaPct).toBeCloseTo((2 / 101) * 100);
    expect(r.sign).toBe("+");
  });

  it("la clôture de la veille fournie par l'hôte passe avant pour la bougie en cours", () => {
    const r = computeOhlcReadout(intraday, null, 110);
    expect(r.delta).toBeCloseTo(-7);
    expect(r.sign).toBe("");
  });

  it("une bougie survolée se compare à la veille de son propre jour", () => {
    const r = computeOhlcReadout(intraday, 2, 110);
    expect(r.delta).toBeCloseTo(-2);
  });

  it("sans bougie d'un jour antérieur, prend la bougie précédente", () => {
    const r = computeOhlcReadout(intraday.slice(2), null);
    expect(r.delta).toBeCloseTo(4);
  });
});

describe("resolveDayOpen : ouverture de la bougie journalière", () => {
  const bars = [
    { date: new Date("2026-12-10T23:45:00"), open: 25900, high: 25950, low: 25890, close: 25930 },
    { date: new Date("2026-12-11T00:00:00"), open: 25922.5, high: 25940, low: 25910, close: 25935 },
  ];
  it("prend l'ouverture fournie par l'hôte en priorité", () => {
    expect(resolveDayOpen(bars, 25800)).toBe(25800);
  });
  it("revient à la première bougie du jour civil sans valeur fournie", () => {
    expect(resolveDayOpen(bars, null)).toBe(25922.5);
    expect(resolveDayOpen(bars, Number.NaN)).toBe(25922.5);
    expect(resolveDayOpen(bars)).toBe(25922.5);
  });
});
