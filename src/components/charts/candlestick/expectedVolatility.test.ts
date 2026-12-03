import { describe, expect, it } from "vitest";
import { computeExpectedVolatilityValues, computeWilderATR } from "./expectedVolatility";
import type { Candle } from "./interfaces/Candle.interface";

const MIN = 60_000;
const DAY = 1440 * MIN;

/** Jours ouvrés (lundi → vendredi) avant le 2026-11-30 (lundi) inclus, du plus ancien au plus récent. */
function weekdays(count: number): number[] {
  const out: number[] = [];
  for (let t = Date.UTC(2026, 10, 30); out.length < count; t -= DAY) {
    const wd = new Date(t).getUTCDay();
    if (wd !== 0 && wd !== 6) out.unshift(t);
  }
  return out;
}

/** Une séance de 09:00 à 17:30 (heure de Paris, UTC+1 en hiver) en bougies de `step` minutes, autour de `base`. */
function session(dayUtc: number, step: number, base: number, range: number): Candle[] {
  const out: Candle[] = [];
  const start = dayUtc + 8 * 60 * MIN;
  const count = (8.5 * 60) / step;
  for (let i = 0; i < count; i++) {
    const p = base + range * Math.sin(i / 7);
    out.push({ date: new Date(start + i * step * MIN), open: p, high: p + range / 4, low: p - range / 4, close: p + 1 });
  }
  return out;
}

const settings = { atrPeriod: 9, smaPeriod: 14, timeframe: "1d" as const, timeZone: "Europe/Paris", sessions: 5 };

describe("computeExpectedVolatilityValues — échelle 1 jour sur un graphique intraday", () => {
  const days = weekdays(30);
  const daily: Candle[] = days.map((t, i) => {
    const base = 8000 + i * 10;
    return { date: new Date(t), open: base, high: base + 60 + (i % 5) * 10, low: base - 60, close: base + 5 };
  });
  // 5 minutes : cinq séances seulement, comme l'historique chargé par l'application dans cette unité.
  const intraday = days.slice(-5).flatMap((t, i) => session(t, 5, 8250 + i * 10, 40));

  it("sans bougies journalières, cinq jours ne suffisent pas à un ATR 9 : aucun niveau", () => {
    const values = computeExpectedVolatilityValues(intraday, settings);
    expect(values.every((v) => v === null)).toBe(true);
  });

  it("avec les bougies journalières, chaque jour du graphique a son ATR 9 et sa SMA 14", () => {
    const values = computeExpectedVolatilityValues(intraday, { ...settings, dailyHistory: daily });
    const last = values[values.length - 1];
    expect(last).not.toBeNull();
    expect(last!.latest).toBe(true);
    expect(last!.dayMode).toBe(true);
    expect(last!.sma).not.toBeNull();
    // Le premier jour du graphique lit l'ATR des 25 jours précédents, tous tirés des bougies journalières.
    const first = values[0]!;
    expect(first).not.toBeNull();
    expect(first.atr).toBeCloseTo(computeWilderATR(daily.slice(0, 25), 9)[24]!, 6);
    // Les cinq séances sont tracées (réglage « sessions » = 5).
    const drawn = new Set(values.filter((v) => v?.drawn).map((v) => v!.periodStart));
    expect(drawn.size).toBe(5);
  });

  it("les bougies journalières des jours déjà dans le graphique ne sont pas comptées deux fois", () => {
    const onlyBefore = daily.slice(0, 25);
    const a = computeExpectedVolatilityValues(intraday, { ...settings, dailyHistory: daily });
    const b = computeExpectedVolatilityValues(intraday, { ...settings, dailyHistory: onlyBefore });
    expect(a.map((v) => v?.atr ?? null)).toEqual(b.map((v) => v?.atr ?? null));
  });

  it("échelle courante : les bougies journalières sont ignorées", () => {
    const a = computeExpectedVolatilityValues(intraday, { ...settings, timeframe: "chart" });
    const b = computeExpectedVolatilityValues(intraday, { ...settings, timeframe: "chart", dailyHistory: daily });
    expect(b).toEqual(a);
  });
});
