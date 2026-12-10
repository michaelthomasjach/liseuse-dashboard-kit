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

describe("bougies de l'échelle choisie fournies (sourceCandles)", () => {
  const bar = (t: number, o: number, h: number, l: number, c: number): Candle => ({ date: new Date(t), open: o, high: h, low: l, close: c, volume: 0 });
  // 40 bougies horaires de range 10 (ATR 9 = 10 après 9 bougies), à partir du 1er décembre 2026 00:00 UTC.
  const start = Date.UTC(2026, 11, 1);
  const hourly = Array.from({ length: 40 }, (_, i) => bar(start + i * 60 * MIN, 100, 105, 95, 100));

  it("ATR 1 h sur un graphique journalier (échelle plus fine) : chaque bougie du graphique lit l'ATR horaire clôturé avant son début", () => {
    const daily = [bar(start, 100, 120, 80, 100), bar(start + DAY, 100, 130, 70, 100)];
    const out = computeExpectedVolatilityValues(daily, { ...settings, timeframe: "1h", sourceCandles: hourly });
    // 1er jour : aucune bougie horaire clôturée avant 00:00 → pas de niveau.
    expect(out[0]).toBeNull();
    // 2e jour : 24 bougies horaires clôturées, ATR 10 (et non l'ATR des bougies journalières).
    expect(out[1]?.atr).toBeCloseTo(10);
    expect(out[1]?.open).toBe(100);
    expect(out[1]?.scaleLabel).toBe("1 heure");
  });

  it("ATR 1 h sur un graphique 5 min (échelle plus large) : la période est l'heure, ATR de l'heure précédente", () => {
    const five = Array.from({ length: 24 }, (_, i) => bar(start + 30 * 60 * MIN + i * 5 * MIN, 100 + i, 101 + i, 99 + i, 100 + i));
    const out = computeExpectedVolatilityValues(five, { ...settings, timeframe: "1h", sourceCandles: hourly });
    // Graphique à partir du 2 déc. 06:00 UTC : la période est l'heure en cours, ATR de la dernière heure clôturée.
    const p = out[0]!;
    expect(p).not.toBeNull();
    expect(p.atr).toBeCloseTo(10);
    expect(out[11]?.periodStart).toBe(0);
    expect(out[12]?.periodStart).toBe(12);
  });

  it("sans bougies source : comportement précédent (bougies du graphique regroupées)", () => {
    const daily = [bar(start, 100, 120, 80, 100), bar(start + DAY, 100, 130, 70, 100)];
    const out = computeExpectedVolatilityValues(daily, { ...settings, timeframe: "1h" });
    expect(out[1]?.scaleLabel).not.toBe("1 heure");
  });
});
