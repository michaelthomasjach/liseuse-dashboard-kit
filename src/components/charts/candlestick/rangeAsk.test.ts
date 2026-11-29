import { describe, expect, it } from "vitest";
import type { Candle } from "./interfaces/Candle.interface";
import { buildRangeAskRequest, clampRangeToCandles, lastClosedCandleIndex, MAX_RANGE_PROMPT_CHARS, notableMoves, RANGE_LENGTH_RULES, RANGE_METHOD, RANGE_NO_SCRIPT, rangeAskLength } from "./rangeAsk";

const HALF_HOUR = 30 * 60_000;
const start = Date.UTC(2026, 10, 20, 8);
const data: Candle[] = Array.from({ length: 300 }, (_, i) => {
  const o = 7950 + Math.sin(i / 5) * 30;
  return { date: new Date(start + i * HALF_HOUR), open: o, high: o + 12.345, low: o - 11.2, close: o + 3.21, volume: 12_345 + i };
});
const lastDate = data[299]!.date.getTime();
/** Bien après la clôture de la dernière bougie : toutes closes. */
const later = lastDate + 10 * HALF_HOUR;

describe("zone de l'IA bornée aux bougies existantes", () => {
  it("la dernière bougie compte comme close une fois son heure de clôture passée, en formation avant", () => {
    expect(lastClosedCandleIndex(data, false, later)).toBe(299);
    expect(lastClosedCandleIndex(data, false, lastDate + HALF_HOUR / 2)).toBe(298);
    expect(lastClosedCandleIndex(data, true, later)).toBe(298);
    expect(lastClosedCandleIndex([], false, later)).toBe(-1);
  });

  it("ne dépasse ni la dernière bougie close (futur, bougie en formation) ni la première bougie", () => {
    const future = new Date(lastDate + 40 * HALF_HOUR);
    const before = new Date(start - 40 * HALF_HOUR);
    expect(clampRangeToCandles({ from: data[250]!.date, to: future }, data, false, later)).toEqual({ from: data[250]!.date, to: data[299]!.date });
    expect(clampRangeToCandles({ from: data[250]!.date, to: future }, data, true, later)).toEqual({ from: data[250]!.date, to: data[298]!.date });
    expect(clampRangeToCandles({ from: future, to: before }, data, false, later)).toEqual({ from: data[0]!.date, to: data[299]!.date });
    // Zone entière dans le futur : ramenée sur la dernière bougie close.
    expect(clampRangeToCandles({ from: future, to: new Date(future.getTime() + HALF_HOUR) }, data, false, later)).toEqual({ from: data[299]!.date, to: data[299]!.date });
  });

  it("la demande envoyée porte les dates et le nombre de bougies bornés", () => {
    const req = buildRangeAskRequest({ kind: "events", range: { from: data[240]!.date, to: new Date(lastDate + 20 * HALF_HOUR) }, data, formatDate: (d) => d.toISOString(), lastCandleOpen: true, now: later });
    expect(req.to).toEqual(data[298]!.date);
    expect(req.candles).toHaveLength(59);
    expect(req.summary).toContain("59 bougies");
  });
});

describe("taille de la demande d'une zone", () => {
  it("reste sous la limite avec beaucoup d'indicateurs affichés (refusée avant : « Invalid request parameters »)", () => {
    for (const n of [0, 3, 6, 12, 30]) {
      const indicators = Array.from({ length: n }, (_, k) => ({ label: `Indicateur ${k} (20, 2)`, values: data.map((c) => (k % 2 ? { upper: c.high * 1.0012, middle: c.close * 1.00034, lower: c.low * 0.99877 } : c.close * 1.000123)) }));
      const req = buildRangeAskRequest({ kind: "events", range: { from: data[150]!.date, to: data[210]!.date }, data, symbol: "CAC 40", timeframe: "30m", formatDate: (d) => d.toISOString(), indicators, now: later });
      expect(req.candles).toHaveLength(61);
      expect(req.prompt.length).toBeLessThanOrEqual(MAX_RANGE_PROMPT_CHARS);
      if (n > 0) expect(req.prompt).toContain("Indicateur 0 (20, 2) :");
    }
  });
});

describe("analyse des causes d'une zone : démarche de corrélation, jamais de script", () => {
  const range = { from: data[150]!.date, to: data[210]!.date };
  const ask = (kind: "explain" | "events" | "technicals" | "custom", question?: string) =>
    buildRangeAskRequest({ kind, question, range, data, symbol: "Bitcoin", timeframe: "1D", formatDate: (d) => d.toISOString(), now: later });

  it("« Trouver les évènements » suit la démarche (mouvements marquants, séances, publications, autres marchés) sans script", () => {
    const { prompt } = ask("events");
    expect(prompt.startsWith("[ANALYSE_DE_ZONE type=events")).toBe(true);
    expect(prompt).toContain("symbole=Bitcoin ut=1D longueur=normale]");
    expect(prompt).toContain(RANGE_METHOD);
    expect(prompt).toContain(RANGE_NO_SCRIPT);
    expect(prompt).toContain("Mouvements marquants à expliquer");
    expect(prompt).toMatch(/Causes — classées par poids/);
    expect(prompt).toMatch(/preuve chiffrée/);
    expect(prompt).toMatch(/degré de confiance/);
    expect(prompt).not.toMatch(/Chronologie — mouvements marquants/);
  });

  it("porte la longueur choisie : repère, consigne et résumé ; « normale » par défaut", () => {
    const normal = ask("events");
    expect(normal.length).toBe("normale");
    expect(normal.prompt).toContain("ut=1D longueur=normale]");
    expect(normal.prompt).toContain(RANGE_LENGTH_RULES.normale);
    const short = buildRangeAskRequest({ kind: "explain", range, data, formatDate: (d) => d.toISOString(), now: later, length: "courte" });
    expect(short.prompt).toContain("longueur=courte]");
    expect(short.prompt).toContain("environ 120 mots");
    expect(short.summary).toContain("réponse courte");
    expect(rangeAskLength("bavarde")).toBe("normale");
  });

  it("la technique n'a pas la démarche des causes, mais pas de script non plus ; une question libre qui demande un script le peut", () => {
    expect(ask("technicals").prompt).not.toContain(RANGE_METHOD);
    expect(ask("technicals").prompt).toContain(RANGE_NO_SCRIPT);
    expect(ask("custom", "Pourquoi cette chute ?").prompt).toContain(RANGE_METHOD);
    expect(ask("custom", "Écris un script qui colore ces bougies").prompt).not.toContain(RANGE_NO_SCRIPT);
  });
});

describe("mouvements marquants d'une zone", () => {
  const day = 86_400_000;
  const flat = (i: number, o: number, c: number): Candle => ({ date: new Date(Date.UTC(2026, 5, 1) + i * day), open: o, high: Math.max(o, c) + 1, low: Math.min(o, c) - 1, close: c });
  const series: Candle[] = Array.from({ length: 60 }, (_, i) => flat(i, 100, 100.5));
  series[40] = flat(40, 100, 112); // +12 %, rupture haussière
  series[50] = flat(50, 110, 95); // −13,6 %, rupture baissière

  it("retient les plus fortes bougies et les ruptures, dans l'ordre chronologique", () => {
    const moves = notableMoves(series, series.slice(30), 3);
    expect(moves).toHaveLength(3);
    expect(moves.map((m) => m.candle)).toContain(series[40]);
    expect(moves.map((m) => m.candle)).toContain(series[50]);
    expect(moves.find((m) => m.candle === series[40])?.breakout).toBe("haussière");
    expect(moves.find((m) => m.candle === series[50])?.breakout).toBe("baissière");
    expect(moves[0]!.candle.date.getTime()).toBeLessThan(moves[2]!.candle.date.getTime());
  });
});
