import { describe, expect, it } from "vitest";
import type { Candle } from "./interfaces/Candle.interface";
import {
  alignToChart,
  applyMtfInertiaPlot,
  mtfInertiaLineWidth,
  mtfInertiaLineWidths,
  mtfNestScale,
  monotoneInterpolate,
  emaSmooth,
  type MtfInertiaUtValue,
  computeMtfInertiaValues,
  aggregateCandles,
  mtfInertiaLoadTimeframes,
  mtfTfLabel,
  MTF_INERTIA_TIMEFRAMES,
  MTF_INERTIA_DEFAULT_WEIGHTS,
  computeUtInertia,
  inferBarMs,
  inertiaFromNormalized,
  MTF_INERTIA_DEFAULTS,
  regressionSlope,
  resolveMtfInertiaSettings,
  synthesizeMtfInertia,
  type MtfInertiaTimeframe,
  type MtfInertiaUtValue,
  mtfPhaseTone,
  mtfPointPhaseLabel,
} from "./mtfInertia";
import { phaseSteps } from "./mtfInertiaSteps";
import { computeIndicatorValues } from "./indicators";
import { mtfInertiaTips } from "./mtfInertiaTips";
import { trendTipText } from "./components/TrendCalculatorPane";
import { INDICATOR_CATALOG } from "./indicatorCatalog";

const T0 = Date.UTC(2026, 0, 5, 0, 0);
const MIN = 60_000;

/** Bougies régulières : clôtures données, plus haut / plus bas à ± `range` / 2 autour de la clôture. */
function candlesFrom(closes: number[], stepMs: number, range = 1, t0 = T0): Candle[] {
  return closes.map((c, i) => ({
    date: new Date(t0 + i * stepMs),
    open: i ? closes[i - 1] : c,
    high: Math.max(c, i ? closes[i - 1] : c) + range / 2,
    low: Math.min(c, i ? closes[i - 1] : c) - range / 2,
    close: c,
    volume: 1,
  }));
}
const trend = (n: number, start: number, step: number, wiggle = 0) => Array.from({ length: n }, (_, i) => start + i * step + (i % 2 ? wiggle : -wiggle));

const cfg = resolveMtfInertiaSettings(undefined);
const ut = (tf: MtfInertiaTimeframe, value: number | null, accel: number | null = 0, weight = 1): MtfInertiaUtValue => ({ tf, value, accel, weight });

describe("Inertie multi-UT : calcul par unité de temps", () => {
  it("pente de régression exacte sur une droite", () => {
    expect(regressionSlope([1, 3, 5, 7, 9], 4, 5)).toBeCloseTo(2, 10);
    expect(regressionSlope([10, 9, 8, 7], 3, 4)).toBeCloseTo(-1, 10);
    expect(Number.isNaN(regressionSlope([1, 2], 1, 5))).toBe(true);
  });

  it("normalisation par l'ATR : même score pour un symbole 100 fois plus cher et 100 fois plus volatil", () => {
    const a = computeUtInertia(candlesFrom(trend(60, 100, 0.5, 0.2), MIN, 1), cfg);
    const b = computeUtInertia(candlesFrom(trend(60, 10_000, 50, 20), MIN, 100), cfg);
    const last = a.inertia.length - 1;
    expect(a.inertia[last]).toBeGreaterThan(0);
    expect(b.inertia[last]).toBeCloseTo(a.inertia[last], 6);
    // Bornée à ±100, et sans unité : la pente normalisée est en « ATR par bougie ».
    expect(Math.abs(a.inertia[last])).toBeLessThanOrEqual(100);
  });

  it("sensibilité : 0,3 ATR par bougie donne 76", () => {
    // Pente 0,3 par bougie, ATR constant 1 (hauts / bas à ± 0,5 de clôtures qui montent de 0,3 → TR = 0,3 + 1 = 1,3).
    const c = candlesFrom(trend(80, 100, 0.3), MIN, 1);
    const s = computeUtInertia(c, cfg);
    const k = c.length - 1;
    expect(s.normalized[k]).toBeCloseTo(0.3 / 1.3, 3);
    expect(s.inertia[k]).toBeCloseTo(100 * Math.tanh(s.normalized[k] / 0.3), 8);
    expect(inertiaFromNormalized(0.3, 0.3)).toBeCloseTo(76.159, 3);
  });

  it("accélération = inertie − inertie K bougies plus tôt", () => {
    const s = computeUtInertia(candlesFrom([...trend(40, 100, 0.05), ...trend(20, 102, 0.6)], MIN), cfg);
    const k = s.inertia.length - 1;
    expect(s.accel[k]).toBeCloseTo(s.inertia[k] - s.inertia[k - cfg.accelLength], 10);
  });
});

describe("Inertie multi-UT : synthèse et phase", () => {
  it("alignement haussier fort et qui accélère → continuation, synchronisation 100 %", () => {
    const p = synthesizeMtfInertia([ut("5m", 70, 8), ut("15m", 65, 5), ut("1h", 60, 4), ut("4h", 55, 2), ut("1d", 50, 1)], cfg)!;
    expect(p.phase).toBe("continuation");
    expect(p.sync).toBe(100);
    expect(p.score).toBeCloseTo(60, 6);
    expect(p.dir).toBe(1);
    expect(mtfPointPhaseLabel(p, "fr")).toBe("Continuation haussière ▲");
    expect(mtfPhaseTone(p.phase, p.dir)).toBe("up");
  });

  it("alignement baissier → continuation baissière ▼, en rouge", () => {
    const p = synthesizeMtfInertia([ut("5m", -70, -8), ut("15m", -65, -5), ut("1h", -60, -4), ut("4h", -55, -2), ut("1d", -50, -1)], cfg)!;
    expect(p.phase).toBe("continuation");
    expect(p.dir).toBe(-1);
    expect(mtfPointPhaseLabel(p, "fr")).toBe("Continuation baissière ▼");
    expect(mtfPointPhaseLabel(p, "en")).toBe("Bearish continuation ▼");
    expect(mtfPhaseTone(p.phase, p.dir)).toBe("down");
  });

  it("faiblesse → stagnation", () => {
    const p = synthesizeMtfInertia([ut("5m", 8, 1), ut("15m", -5, 0), ut("1h", 10, 0), ut("4h", -6, 0), ut("1d", 4, 0)], cfg)!;
    expect(p.phase).toBe("stagnation");
    expect(p.sync).toBe(0);
    expect(p.dir).toBe(0);
    expect(mtfPointPhaseLabel(p, "fr")).toBe("Stagnation");
    expect(mtfPhaseTone(p.phase, p.dir)).toBe("flat");
  });

  it("stagnation avec biais : score ≥ moitié du seuil de stagnation, teinte neutre", () => {
    const p = synthesizeMtfInertia([ut("5m", 12, 1), ut("15m", 8, 0), ut("1h", 10, 0), ut("4h", 9, 0), ut("1d", 10, 0)], cfg)!;
    expect(p.phase).toBe("stagnation");
    expect(p.dir).toBe(1);
    expect(mtfPointPhaseLabel(p, "fr")).toBe("Stagnation (biais haussier)");
    expect(mtfPhaseTone(p.phase, p.dir)).toBe("flat");
  });

  it("petites UT opposées aux grandes → retournement possible", () => {
    const p = synthesizeMtfInertia([ut("5m", -60, -10), ut("15m", -45, -6), ut("1h", 20), ut("4h", 70), ut("1d", 75)], cfg)!;
    expect(p.phase).toBe("reversal");
    expect(p.reason).toBe("opposition");
    expect(p.small!).toBeLessThan(0);
    expect(p.large!).toBeGreaterThan(0);
    // Sens attendu du retournement : celui des petites UT (à la baisse), même si le score est positif.
    expect(p.score).toBeGreaterThan(0);
    expect(p.dir).toBe(-1);
    expect(mtfPointPhaseLabel(p, "fr")).toBe("Retournement possible à la baisse ▼");
    expect(mtfPhaseTone(p.phase, p.dir)).toBe("down");
    expect(trendTipText(mtfInertiaTips(cfg, p, "fr").phase)).toContain("à la baisse ▼");
  });

  it("accélération fortement opposée → retournement possible ; faiblement → essoufflement", () => {
    const strongBrake = synthesizeMtfInertia([ut("5m", 50, -30), ut("15m", 55, -25), ut("1h", 60, -25), ut("4h", 60, -20), ut("1d", 55, -20)], cfg)!;
    expect(strongBrake.phase).toBe("reversal");
    expect(strongBrake.reason).toBe("accel");
    expect(strongBrake.dir).toBe(-1);
    expect(mtfPointPhaseLabel(strongBrake, "fr")).toBe("Retournement possible à la baisse ▼");
    const upturn = synthesizeMtfInertia([ut("5m", -50, 30), ut("15m", -55, 25), ut("1h", -60, 25), ut("4h", -60, 20), ut("1d", -55, 20)], cfg)!;
    expect(upturn.phase).toBe("reversal");
    expect(mtfPointPhaseLabel(upturn, "fr")).toBe("Retournement possible à la hausse ▲");
    expect(mtfPhaseTone(upturn.phase, upturn.dir)).toBe("up");
    const fading = synthesizeMtfInertia([ut("5m", 50, -5), ut("15m", 55, -4), ut("1h", 60, -3), ut("4h", 60, -2), ut("1d", 55, -2)], cfg)!;
    expect(fading.phase).toBe("exhaustion");
    expect(mtfPointPhaseLabel(fading, "fr")).toBe("Essoufflement haussier ▲");
    expect(phaseSteps(fading, cfg, "fr").join("\n")).toContain("**Essoufflement haussier ▲**");
  });

  it("UT manquantes : retirées, poids renormalisés ; aucune → null", () => {
    const p = synthesizeMtfInertia([ut("5m", null), ut("15m", 40, 0, 1), ut("1h", 80, 0, 3)], cfg)!;
    expect(p.score).toBeCloseTo(70, 6);
    expect(synthesizeMtfInertia([ut("5m", null), ut("1h", null)], cfg)).toBeNull();
  });
});

describe("Inertie multi-UT : report sur le graphique", () => {
  it("anti-repaint : la bougie 1 h n'est prise qu'une fois clôturée", () => {
    const chart = candlesFrom(trend(8, 100, 1), 15 * MIN); // 2 h de bougies 15 min
    const hours = candlesFrom(trend(2, 100, 4), 60 * MIN);
    const closed = alignToChart(chart, 15 * MIN, hours, 60 * MIN, true);
    expect(closed).toEqual([-1, -1, -1, 0, 0, 0, 0, 1]);
    const live = alignToChart(chart, 15 * MIN, hours, 60 * MIN, false);
    expect(live).toEqual([0, 0, 0, 0, 1, 1, 1, 1]);
  });

  it("durée d'une bougie du graphique déduite des dates", () => {
    expect(inferBarMs(candlesFrom(trend(30, 1, 1), 15 * MIN))).toBe(15 * MIN);
  });

  it("fonctionne quelle que soit l'UT affichée : mêmes valeurs 4 h sur un graphique 15 min et 1 h", () => {
    const n15 = 4 * 24 * 20;
    const c15 = candlesFrom(trend(n15, 100, 0.05, 0.03), 15 * MIN);
    const agg = (k: number) => {
      const out: Candle[] = [];
      for (let i = 0; i + k <= c15.length; i += k) {
        const s = c15.slice(i, i + k);
        out.push({ date: s[0].date, open: s[0].open, high: Math.max(...s.map((x) => x.high)), low: Math.min(...s.map((x) => x.low)), close: s[k - 1].close, volume: k });
      }
      return out;
    };
    const tfc = { "15m": c15, "1h": agg(4), "4h": agg(16) } as const;
    const settings = resolveMtfInertiaSettings({ timeframes: ["15m", "1h", "4h"] });
    const on15 = computeMtfInertiaValues(c15, settings, tfc);
    const on1h = computeMtfInertiaValues(tfc["1h"], settings, tfc);
    const last15 = on15[on15.length - 1]!;
    const last1h = on1h[on1h.length - 1]!;
    expect(last15.uts.find((u) => u.tf === "4h")!.value).toBeCloseTo(last1h.uts.find((u) => u.tf === "4h")!.value!, 10);
    expect(last15.phase).toBe("continuation");
  });

  it("branché dans computeIndicatorValues, avec les bougies de chaque UT", () => {
    const c15 = candlesFrom(trend(200, 100, 0.1), 15 * MIN);
    const values = computeIndicatorValues(c15, { id: "x", kind: "mtfInertia", period: 14, mtfInertia: { timeframes: ["15m"] } }, undefined, undefined, { "15m": c15 });
    expect(values.length).toBe(200);
    expect(values[199]).toMatchObject({ mtfInertia: true, phase: "continuation" });
  });
});

describe("Inertie multi-UT : catalogue et bulles", () => {
  it("au catalogue, en Momentum, dans son panneau", () => {
    const entry = INDICATOR_CATALOG.find((e) => e.kind === "mtfInertia");
    expect(entry).toMatchObject({ label: "Inertie multi-UT", category: "Momentum", pane: "own" });
  });

  it("les bulles reprennent les réglages en cours", () => {
    const s = resolveMtfInertiaSettings({ length: 21, strength: 30 });
    const tips = mtfInertiaTips(s, null, "fr");
    expect(trendTipText(tips.ut("1h"))).toContain("21");
    expect(trendTipText(tips.sync)).toContain("30");
    expect(trendTipText(tips.phase)).toContain("Retournement possible");
    expect(MTF_INERTIA_DEFAULTS.timeframes).toEqual(["5m", "15m", "1h", "4h", "1d"]);
  });
});

describe("Inertie multi-UT : épaisseur selon l'UT", () => {
  it("répartit de 1 à 3,5 px de la plus courte à la plus longue, quel que soit l'ordre donné", () => {
    expect(mtfInertiaLineWidths(["1d", "5m", "1h", "15m", "4h"])).toEqual({ "5m": 1, "15m": 1.625, "1h": 2.25, "4h": 2.875, "1d": 3.5 });
  });
  it("une UT prend le milieu, deux prennent le minimum et le maximum", () => {
    expect(mtfInertiaLineWidths(["4h"])).toEqual({ "4h": 2.25 });
    expect(mtfInertiaLineWidths(["1d", "1h"])).toEqual({ "1h": 1, "1d": 3.5 });
  });
  it("se recalcule quand on retire une UT, et garde l'épaisseur manuelle hors mode automatique", () => {
    const cfg = resolveMtfInertiaSettings({ timeframes: ["1h", "4h", "1d"] });
    expect(mtfInertiaLineWidth(cfg, "4h")).toBe(2.25);
    expect(mtfInertiaLineWidth(resolveMtfInertiaSettings({ timeframes: ["4h", "1d"] }), "4h")).toBe(1);
    expect(mtfInertiaLineWidth(resolveMtfInertiaSettings({ timeframes: ["1h", "4h", "1d"], autoWidth: false, utLineWidth: 2 }), "1d")).toBe(2);
  });
});

describe("Inertie multi-UT : affichage imbriqué", () => {
  const ut = (tf: MtfInertiaUtValue["tf"], value: number | null, smooth?: number): MtfInertiaUtValue => ({ tf, value, accel: null, weight: 1, ...(smooth !== undefined ? { smooth } : {}) });
  it("facteur décroissant sous la référence", () => {
    expect(mtfNestScale(0)).toBe(1);
    expect(mtfNestScale(1)).toBe(0.3);
    expect(mtfNestScale(2)).toBeCloseTo(0.21);
    expect(mtfNestScale(3)).toBeCloseTo(0.147);
    expect(mtfNestScale(1, 0.5)).toBe(0.5);
  });
  it("chaque UT oscille autour de la courbe supérieure selon son écart (exemple de l'aide)", () => {
    const uts = [ut("1h", 60), ut("4h", -20), ut("1d", 40)];
    applyMtfInertiaPlot(uts, "nested");
    expect(uts[2]).toMatchObject({ plot: 40, plotBase: 0, parent: null });
    expect(uts[1].plot).toBeCloseTo(22);
    expect(uts[1]).toMatchObject({ plotBase: 40, parent: "1d", parentValue: 40 });
    expect(uts[0].plot).toBeCloseTo(38.8);
    expect(uts[0].parent).toBe("4h");
    expect(uts[0].plotBase).toBeCloseTo(22);
    // L'inertie brute n'est pas touchée.
    expect(uts.map((u) => u.value)).toEqual([60, -20, 40]);
  });
  it("une UT d'inertie égale à sa supérieure est tracée sur sa courbe (elle la croise)", () => {
    const uts = [ut("1h", 10), ut("4h", 10), ut("1d", -30)];
    applyMtfInertiaPlot(uts, "nested");
    expect(uts[0].plot).toBeCloseTo(uts[1].plot!);
  });
  it("utilise l'inertie lissée pour le tracé, l'amplitude réglée, et saute une UT sans valeur", () => {
    const uts = [ut("15m", 20), ut("1h", -40, -30), ut("1d", null)];
    applyMtfInertiaPlot(uts, "nested", 0.5);
    expect(uts[2].plot).toBeNull();
    expect(uts[1]).toMatchObject({ plot: -30, parent: null });
    expect(uts[0]).toMatchObject({ plot: -5, plotBase: -30, parent: "1h" });
  });
  it("absolu : toutes autour de 0, sans lissage", () => {
    const uts = [ut("1h", 60, 55), ut("4h", -20), ut("1d", 40)];
    applyMtfInertiaPlot(uts, "absolute");
    expect(uts.map((u) => u.plot)).toEqual([60, -20, 40]);
    expect(uts.every((u) => u.parent === null && u.plotBase === 0)).toBe(true);
  });
  it("le score et la synchronisation restent calculés sur les inerties brutes", () => {
    const cfg = resolveMtfInertiaSettings({ timeframes: ["1h", "4h", "1d"], weights: { "1h": 1, "4h": 1, "1d": 1 } });
    const pt = synthesizeMtfInertia([ut("1h", 60, 0), ut("4h", -20, 0), ut("1d", 40, 0)], cfg)!;
    applyMtfInertiaPlot(pt.uts, cfg.display, cfg.nestAmplitude);
    expect(pt.score).toBeCloseTo(80 / 3);
  });
});

describe("Inertie multi-UT : courbes continues", () => {
  it("passe par chaque point, reste entre deux points voisins, NaN avant, tient la dernière valeur après", () => {
    const xs = [10, 20, 30, 40];
    const ys = [0, 10, 10, -20];
    const at = [5, 10, 15, 20, 25, 30, 35, 40, 50];
    const out = monotoneInterpolate(xs, ys, at);
    expect(Number.isNaN(out[0])).toBe(true);
    expect(out[1]).toBe(0);
    expect(out[3]).toBe(10);
    expect(out[5]).toBe(10);
    expect(out[7]).toBe(-20);
    expect(out[8]).toBe(-20);
    expect(out[2]).toBeGreaterThan(0);
    expect(out[2]).toBeLessThan(10);
    // Palier entre deux valeurs égales : pas de bosse (monotone).
    expect(out[4]).toBeCloseTo(10);
    expect(out[6]).toBeLessThan(10);
    expect(out[6]).toBeGreaterThan(-20);
  });
  it("lissage exponentiel des UT plus fines que le graphique", () => {
    const out = emaSmooth([0, 10, 10, NaN, 4], 3);
    expect(out[0]).toBe(0);
    expect(out[1]).toBe(5);
    expect(out[2]).toBe(7.5);
    expect(Number.isNaN(out[3])).toBe(true);
    expect(out[4]).toBe(4);
  });
  it("sur le graphique, l'UT plus longue n'est plus en escalier", () => {
    const H = 3_600_000;
    const t0 = Date.UTC(2026, 0, 5);
    const mk = (n: number, ms: number, f: (i: number) => number): Candle[] =>
      Array.from({ length: n }, (_, i) => { const c = f(i); return { date: new Date(t0 + i * ms), open: c, high: c + 1, low: c - 1, close: c, volume: 0 }; });
    const chart = mk(400, H, (i) => 100 + 10 * Math.sin(i / 15) + i * 0.05);
    const four = mk(100, 4 * H, (i) => 100 + 10 * Math.sin((i * 4) / 15) + i * 0.2);
    const cfg = resolveMtfInertiaSettings({ timeframes: ["1h", "4h"] });
    const pts = computeMtfInertiaValues(chart, cfg, { "4h": four });
    const sm = pts.map((p) => p?.uts[1].smooth ?? null).filter((v): v is number => v !== null);
    const raw = pts.map((p) => p?.uts[1].value ?? null).filter((v): v is number => v !== null);
    const changes = (a: number[]) => a.slice(1).filter((v, k) => Math.abs(v - a[k]) > 1e-9).length;
    expect(changes(sm)).toBeGreaterThan(changes(raw) * 2);
  });
});

describe("Inertie multi-UT : anciens réglages", () => {
  it("des champs retirés (canal d'excès, étiquette de phase) dans un réglage enregistré n'empêchent pas le calcul", () => {
    const old = { timeframes: ["1h", "4h"], showChannel: true, channelPeriod: 50, channelMult: 2, markExcess: true, showPhaseLabel: true } as unknown as Parameters<typeof resolveMtfInertiaSettings>[0];
    const cfg = resolveMtfInertiaSettings(old);
    expect(cfg.timeframes).toEqual(["1h", "4h"]);
    expect(cfg.display).toBe("nested");
  });
});

describe("Inertie multi-UT : 2H et 3H", () => {
  const H = 3_600_000;
  const t0 = Date.UTC(2026, 0, 5);
  const mk = (n: number, ms: number, f: (i: number) => number, start = t0): Candle[] =>
    Array.from({ length: n }, (_, i) => { const c = f(i); return { date: new Date(start + i * ms), open: c, high: c + 1, low: c - 1, close: c + 0.5, volume: 1 }; });
  it("2H et 3H se placent entre 1H et 4H, avec poids et libellés", () => {
    const i1 = MTF_INERTIA_TIMEFRAMES.indexOf("1h");
    expect(MTF_INERTIA_TIMEFRAMES.slice(i1, i1 + 4)).toEqual(["1h", "2h", "3h", "4h"]);
    expect(MTF_INERTIA_DEFAULT_WEIGHTS["2h"]).toBe(1.6);
    expect(MTF_INERTIA_DEFAULT_WEIGHTS["3h"]).toBe(1.75);
    expect(mtfTfLabel("2h", "fr")).toBe("2H");
    expect(mtfTfLabel("3h", "fr")).toBe("3H");
    const cfg = resolveMtfInertiaSettings({ timeframes: ["4h", "3h", "1h", "2h"] });
    expect(cfg.timeframes).toEqual(["1h", "2h", "3h", "4h"]);
    const w = mtfInertiaLineWidths(cfg.timeframes);
    expect(w["1h"]).toBeLessThan(w["2h"]);
    expect(w["2h"]).toBeLessThan(w["3h"]);
    expect(w["3h"]).toBeLessThan(w["4h"]);
  });
  it("le chargement demande les bougies 2H / 3H elles-mêmes", () => {
    const cfg = resolveMtfInertiaSettings({ timeframes: ["2h", "3h", "4h"] });
    expect(mtfInertiaLoadTimeframes(cfg)).toEqual(["2h", "3h", "4h"]);
  });
  it("agrège les bougies 1H en tranches UTC, comme le 4H", () => {
    const h1 = mk(7, H, (i) => 10 + i, t0 + H); // 01:00 .. 07:00
    const h3 = aggregateCandles(h1, 3 * H);
    expect(h3.map((c) => c.date.getUTCHours())).toEqual([0, 3, 6]);
    expect(h3[0]).toMatchObject({ open: 10, close: 11.5, high: 12, low: 9, volume: 2 });
    expect(h3[1]).toMatchObject({ open: 12, close: 14.5, high: 15, low: 11, volume: 3 });
    const h4 = aggregateCandles(h1, 4 * H);
    expect(h4.map((c) => c.date.getUTCHours())).toEqual([0, 4]);
  });
  it("calcule 2H / 3H depuis les bougies 1H fournies", () => {
    const h1 = mk(600, H, (i) => 100 + 10 * Math.sin(i / 20) + i * 0.05);
    const cfg = resolveMtfInertiaSettings({ timeframes: ["1h", "2h", "3h"] });
    const pts = computeMtfInertiaValues(h1, cfg, { "1h": h1 });
    const last = pts[pts.length - 1];
    expect(last?.uts.map((u) => u.tf)).toEqual(["1h", "2h", "3h"]);
    expect(last?.uts.every((u) => Number.isFinite(u.value))).toBe(true);
  });
});
