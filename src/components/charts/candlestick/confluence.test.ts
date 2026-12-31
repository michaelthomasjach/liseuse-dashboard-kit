import { describe, expect, it } from "vitest";
import type { Candle } from "./interfaces/Candle.interface";
import {
  autoRoundStep,
  clusterConfluenceLevels,
  computeConfluence,
  confluenceNeededTimeframes,
  confluenceTfWeight,
  confluenceZoneLabel,
  defaultConfluenceSource,
  fiboLevels,
  fiboSwing,
  resolveConfluenceSettings,
  selectConfluenceZones,
  type ConfluenceLevel,
} from "./confluence";
import { computeIndicatorValues } from "./indicators";

const lvl = (sourceId: string, price: number, weight = 1, label = sourceId): ConfluenceLevel => ({ sourceId, type: "ma", label, price, weight });

const HOUR = 3_600_000;
/** Bougies horaires régulières autour de `base`, oscillantes, avec du volume. */
function candles(n: number, base = 100, start = Date.UTC(2026, 0, 5, 0)): Candle[] {
  return Array.from({ length: n }, (_, i) => {
    const c = base + Math.sin(i / 6) * 2;
    return { date: new Date(start + i * HOUR), open: c - 0.2, high: c + 0.5, low: c - 0.5, close: c, volume: 100 };
  });
}

describe("Confluence des niveaux : regroupement et score", () => {
  it("regroupe les niveaux à moins d'une tolérance du premier de la zone", () => {
    const zones = clusterConfluenceLevels([lvl("a", 100), lvl("b", 100.4), lvl("c", 100.9), lvl("d", 105)], 0.5, 102);
    expect(zones.map((z) => [z.lo, z.hi, z.count])).toEqual([
      [100, 100.4, 2],
      [100.9, 100.9, 1],
      [105, 105, 1],
    ]);
  });

  it("une zone n'est jamais plus large que la tolérance (pas d'enchaînement de proche en proche)", () => {
    const zones = clusterConfluenceLevels([lvl("a", 100), lvl("b", 100.4), lvl("c", 100.8), lvl("d", 101.2)], 0.5, 90);
    for (const z of zones) expect(z.hi - z.lo).toBeLessThanOrEqual(0.5);
    expect(zones).toHaveLength(2);
  });

  it("score = somme des poids des sources distinctes ; deux niveaux d'une même source comptent une fois (le plus fort)", () => {
    const [z] = clusterConfluenceLevels([lvl("fibo", 100, 1), lvl("fibo", 100.1, 1.5), lvl("ma", 100.2, 2)], 1, 90);
    expect(z.count).toBe(2);
    expect(z.score).toBe(3.5);
    expect(z.levels).toHaveLength(3);
  });

  it("côté : résistance au-dessus du cours, support en dessous, « at » quand le cours est dans la zone", () => {
    const zones = clusterConfluenceLevels([lvl("a", 95), lvl("b", 99.8), lvl("c", 100.3), lvl("d", 104)], 0.6, 100);
    expect(zones.map((z) => z.side)).toEqual(["support", "at", "resistance"]);
  });

  it("filtre par sources et score minimum, puis garde les N plus proches de chaque côté", () => {
    const levels = [
      ...[90, 94, 98].flatMap((p) => [lvl(`a${p}`, p), lvl(`b${p}`, p + 0.1)]),
      ...[102, 106, 110].flatMap((p) => [lvl(`a${p}`, p), lvl(`b${p}`, p + 0.1)]),
      lvl("seul", 101),
    ];
    const zones = clusterConfluenceLevels(levels, 0.5, 100);
    const kept = selectConfluenceZones(zones, { minSources: 2, minScore: 2, maxAbove: 2, maxBelow: 1 });
    expect(kept.map((z) => z.lo)).toEqual([106, 102, 98]);
    expect(selectConfluenceZones(zones, { minSources: 2, minScore: 2.5, maxAbove: 5, maxBelow: 5 })).toEqual([]);
  });

  it("poids des unités de temps : les grandes pèsent plus", () => {
    expect(confluenceTfWeight(15 * 60_000)).toBe(0.75);
    expect(confluenceTfWeight(HOUR)).toBe(1);
    expect(confluenceTfWeight(4 * HOUR)).toBe(1.25);
    expect(confluenceTfWeight(24 * HOUR)).toBe(1.5);
    expect(confluenceTfWeight(7 * 24 * HOUR)).toBe(2);
    expect(confluenceTfWeight(30 * 24 * HOUR)).toBe(2.5);
  });
});

describe("Confluence des niveaux : niveaux des sources", () => {
  it("Fibonacci : swing haussier mesuré depuis le sommet, baissier depuis le creux, extensions au-delà", () => {
    const up = fiboLevels({ high: 200, low: 100, up: true }, true);
    expect(up.find((l) => l.ratio === 0.618)!.price).toBeCloseTo(138.2);
    expect(up.find((l) => l.ratio === 1.618)!.price).toBeCloseTo(261.8);
    const down = fiboLevels({ high: 200, low: 100, up: false }, false);
    expect(down.find((l) => l.ratio === 0.382)!.price).toBeCloseTo(138.2);
    expect(down.some((l) => l.ext)).toBe(false);
  });

  it("le swing est haussier quand le creux de la fenêtre précède son sommet", () => {
    const c = candles(50);
    c[10] = { ...c[10], low: 80 };
    c[40] = { ...c[40], high: 120 };
    expect(fiboSwing(c, 50)).toEqual({ high: 120, low: 80, up: true });
  });

  it("pas automatique des chiffres ronds", () => {
    expect(autoRoundStep(8215)).toBe(50);
    expect(autoRoundStep(21000)).toBe(500);
    expect(autoRoundStep(1.08)).toBeCloseTo(0.05);
  });

  it("étiquette d'une zone", () => {
    const [z] = clusterConfluenceLevels([lvl("a", 8215.2), lvl("b", 8218), lvl("c", 8221.7), lvl("d", 8222.1)], 10, 8000);
    expect(confluenceZoneLabel(z, 5, "fr")).toBe("Confluence ×4 · 8 215–8 222");
    expect(confluenceZoneLabel(z, 5, "en")).toBe("Confluence ×4 · 8\u00a0215–8\u00a0222");
  });
});

describe("Confluence des niveaux : calcul complet", () => {
  it("deux moyennes mobiles qui se rejoignent forment une zone, avec leurs prix exacts", () => {
    const data = candles(300);
    // SMA 20 et EMA 20 d'une série oscillante quasi plate : très proches l'une de l'autre.
    const cfg = resolveConfluenceSettings({
      sources: [
        { ...defaultConfluenceSource("ma", "sma"), period: 20 },
        { ...defaultConfluenceSource("ma", "ema"), maType: "ema", period: 20 },
      ],
      toleranceMode: "percent",
      tolerancePct: 1,
      tfWeighting: false,
    });
    const p = computeConfluence({ data }, cfg, "fr")!;
    expect(p.levels.map((l) => l.label).sort()).toEqual(["EMA 20 (graph.)", "SMA 20 (graph.)"]);
    expect(p.zones).toHaveLength(1);
    expect(p.zones[0].count).toBe(2);
    expect(p.zones[0].score).toBe(2);
    expect(p.tolerance).toBeCloseTo(p.close / 100);
  });

  it("retirer une source fait disparaître la zone", () => {
    const data = candles(300);
    const sources = [
      { ...defaultConfluenceSource("ma", "sma"), period: 20 },
      { ...defaultConfluenceSource("ma", "ema"), maType: "ema" as const, period: 20 },
    ];
    const base = { toleranceMode: "percent" as const, tolerancePct: 1 };
    expect(computeConfluence({ data }, resolveConfluenceSettings({ ...base, sources }))!.zones).toHaveLength(1);
    expect(computeConfluence({ data }, resolveConfluenceSettings({ ...base, sources: sources.slice(0, 1) }))!.zones).toHaveLength(0);
    expect(computeConfluence({ data }, resolveConfluenceSettings({ ...base, sources: [sources[0], { ...sources[1], enabled: false }] }))!.zones).toHaveLength(0);
  });

  it("une unité non chargée est signalée et ignorée ; chargée, elle compte avec son poids d'unité", () => {
    const data = candles(300);
    const sources = [{ ...defaultConfluenceSource("ma", "d"), period: 5, tf: "1d" as const }];
    const cfg = resolveConfluenceSettings({ sources });
    const missing = computeConfluence({ data }, cfg)!;
    expect(missing.levels).toHaveLength(0);
    expect(missing.missing[0].sourceId).toBe("d");
    const daily = Array.from({ length: 20 }, (_, i) => ({ date: new Date(Date.UTC(2025, 11, 1 + i)), open: 100, high: 101, low: 99, close: 100, volume: 1 }));
    const ok = computeConfluence({ data, dailyCandles: daily }, cfg)!;
    expect(ok.levels).toHaveLength(1);
    expect(ok.levels[0].label).toBe("SMA 5 (1J)");
    expect(ok.levels[0].weight).toBe(1.5);
  });

  it("pivots, plus haut / bas de la veille, VWAP et profil sur des bougies horaires", () => {
    const data = candles(24 * 5);
    const cfg = resolveConfluenceSettings({
      sources: [defaultConfluenceSource("pivots", "p"), defaultConfluenceSource("prevHL", "h"), defaultConfluenceSource("vwap", "v"), defaultConfluenceSource("profile", "t")],
    });
    const p = computeConfluence({ data }, cfg)!;
    const ids = new Set(p.levels.map((l) => l.sourceId));
    expect([...ids].sort()).toEqual(["h", "p", "t", "v"]);
    expect(p.levels.filter((l) => l.sourceId === "p")).toHaveLength(7);
    expect(p.levels.filter((l) => l.sourceId === "h").map((l) => l.label).sort()).toEqual(["Clôture veille", "Plus bas veille", "Plus haut veille"]);
    expect(p.missing).toEqual([]);
  });

  it("chiffres ronds seulement sur l'étendue des autres niveaux", () => {
    const data = candles(300, 8249);
    const cfg = resolveConfluenceSettings({ sources: [defaultConfluenceSource("round", "r"), { ...defaultConfluenceSource("ma", "m"), period: 20 }] });
    const p = computeConfluence({ data }, cfg)!;
    const rounds = p.levels.filter((l) => l.sourceId === "r");
    expect(rounds.length).toBeGreaterThan(0);
    expect(rounds.length).toBeLessThanOrEqual(61);
    for (const r of rounds) expect(r.price % 50).toBe(0);
    expect(rounds[0].weight).toBe(0.5);
  });

  it("unités à charger : celles des sources actives (et 1 h pour VWAP / profil)", () => {
    const cfg = resolveConfluenceSettings(undefined);
    expect(confluenceNeededTimeframes(cfg).sort()).toEqual(["1d", "1h"]);
    expect(confluenceNeededTimeframes(resolveConfluenceSettings({ sources: [{ ...defaultConfluenceSource("ma"), tf: "4h", enabled: false }] }))).toEqual([]);
  });

  it("branché dans computeIndicatorValues : le même résultat sur chaque bougie", () => {
    const data = candles(200);
    const values = computeIndicatorValues(data, { id: "c", kind: "confluence", period: 14, confluence: { sources: [{ ...defaultConfluenceSource("ma", "a"), period: 10 }] } } as never, undefined);
    expect(values).toHaveLength(200);
    expect(values[0]).toBe(values[199]);
    expect((values[199] as { confluence: boolean }).confluence).toBe(true);
  });
});
