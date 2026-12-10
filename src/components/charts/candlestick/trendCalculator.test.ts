import { describe, expect, it } from "vitest";
import type { Candle } from "./interfaces/Candle.interface";
import {
  TREND_CALC_DEFAULTS, blinkIntensity, computeTrendCalculator, computeUtData, counterTrend, countdownTxt, ema, emptyUtData, falling,
  lbMain, lbStats, median, rising, rma, rsi, scoreTxt, sigSeq, dirSeq, sma, supertrend, utScore, wma, type TrendCalcSettings,
} from "./trendCalculator";

const cfg: TrendCalcSettings = { ...TREND_CALC_DEFAULTS };
const t0 = Date.UTC(2026, 0, 5);
function candles(closes: number[], stepMs = 60_000): Candle[] {
  return closes.map((c, i) => {
    const o = i === 0 ? c : closes[i - 1];
    return { date: new Date(t0 + i * stepMs), open: o, high: Math.max(o, c) + 0.5, low: Math.min(o, c) - 0.5, close: c, volume: 100 };
  });
}
const wave = (n: number, slope = 0) => Array.from({ length: n }, (_, i) => 100 + slope * i + 5 * Math.sin(i / 6));

describe("séries ta.*", () => {
  it("sma, ema (amorcée par la sma), rma et wma comme Pine", () => {
    const s = [1, 2, 3, 4, 5];
    expect(sma(s, 3).slice(2)).toEqual([2, 3, 4]);
    expect(Number.isNaN(sma(s, 3)[1])).toBe(true);
    const e = ema(s, 3);
    expect(e[2]).toBe(2);
    expect(e[3]).toBeCloseTo(0.5 * 4 + 0.5 * 2);
    expect(rma(s, 2)[2]).toBeCloseTo(0.5 * 3 + 0.5 * 1.5);
    expect(wma(s, 3)[4]).toBeCloseTo((3 * 1 + 4 * 2 + 5 * 3) / 6);
  });
  it("rsi : 100 en hausse continue, 0 en baisse continue", () => {
    expect(rsi([1, 2, 3, 4, 5, 6], 3)[5]).toBe(100);
    expect(rsi([6, 5, 4, 3, 2, 1], 3)[5]).toBe(0);
    expect(Number.isNaN(rsi([1, 2, 3], 3)[2])).toBe(true);
  });
  it("rising / falling sur N barres", () => {
    const s = [1, 2, 3, 2, 1];
    expect(rising(s, 2, 2)).toBe(true);
    expect(rising(s, 3, 1)).toBe(false);
    expect(falling(s, 4, 2)).toBe(true);
  });
  it("médiane", () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 2, 3])).toBe(2.5);
    expect(Number.isNaN(median([]))).toBe(true);
  });
  it("supertrend : haussier (−1) sur une hausse franche, baissier (+1) sur une baisse", () => {
    const up = supertrend(candles(Array.from({ length: 60 }, (_, i) => 100 + i)), 3, 10);
    expect(up.dir[59]).toBe(-1);
    expect(up.line[59]).toBeLessThan(159);
    const dn = supertrend(candles(Array.from({ length: 60 }, (_, i) => 200 - i)), 3, 10);
    expect(dn.dir[59]).toBe(1);
  });
});

describe("computeUtData", () => {
  it("3 Line Break : lignes consécutives en hausse et niveau de retournement", () => {
    const u = computeUtData(candles([100, 101, 102, 103, 104, 105]), cfg, false, 60_000);
    expect(u.ld).toBe(1);
    expect(u.lc).toBe(6);
    // plus bas des 3 dernières lignes (102→103, 103→104, 104→105) = 102
    expect(u.lr).toBe(102);
    expect(u.bn).toBe(6);
  });
  it("3 Line Break : retournement baissier quand la clôture passe sous les 3 dernières lignes", () => {
    const u = computeUtData(candles([100, 101, 102, 103, 104, 100.5]), cfg, false, 60_000);
    expect(u.ld).toBe(-1);
    expect(u.lc).toBe(1);
  });
  it("RSI acheteur sur une hausse avec respirations, historique des états", () => {
    const u = computeUtData(candles(wave(300, 0.4)), cfg, false, 60_000);
    expect(u.ok).toBe(true);
    expect(u.r).toBeGreaterThan(0);
    expect([1, 0, -1]).toContain(u.st);
    expect(Number.isNaN(u.mv5)).toBe(false);
    expect(u.tc).toBe(t0 + 299 * 60_000 + 60_000);
  });
  it("anti-repaint : la valeur de l'avant-dernière bougie, le décompte de la bougie en cours", () => {
    const c = candles(wave(120, 0.2));
    const last = computeUtData(c, cfg, false, 60_000);
    const prev = computeUtData(c.slice(0, -1), cfg, false, 60_000);
    const shifted = computeUtData(c, cfg, true, 60_000);
    expect(shifted.r).toBeCloseTo(prev.r);
    expect(shifted.cl).toBe(prev.cl);
    expect(shifted.tc).toBe(last.tc);
  });
  it("statistiques Supertrend : tendances terminées comptées après la 1re", () => {
    const u = computeUtData(candles(Array.from({ length: 400 }, (_, i) => 100 + 10 * Math.sin(i / 15))), cfg, false, 60_000);
    expect(Number.isNaN(u.sav)).toBe(false);
    expect(u.sp).toBeGreaterThan(0);
    expect(u.sp).toBeLessThanOrEqual(100);
  });
});

describe("score et contre-tendance", () => {
  const base = { ...emptyUtData(), ok: true, cl: 110, a: 1, sl: 100, lr: 100, r: 50, s: 50, m: 0, ms: 0, la: NaN, pav: NaN };
  it("tout haussier, sans pondération dynamique : 100 % haussier", () => {
    const c = { ...cfg, dynWeight: false, dynRsi: false, dynMacd: false, dynLbAvg: false, dynLbPts: false };
    const s = utScore({ ...base, d: 1, st: 1, dm: 1, stm: 1, sd: 1, ld: 1 }, c);
    expect(s.up).toBeCloseTo(100);
    expect(s.dn).toBe(0);
  });
  it("bloc masqué exclu du total ; facteur Supertrend réduit près de son niveau", () => {
    const c = { ...cfg, dynRsi: false, dynMacd: false, dynLbAvg: false, dynLbPts: false, showMacd: false };
    const s = utScore({ ...base, cl: 100, d: 0, st: 0, dm: 1, stm: 1, sd: 1, ld: 0 }, c);
    // prix au contact du Supertrend : multiplicateur 0
    expect(s.up).toBeCloseTo(0);
    const far = utScore({ ...base, cl: 101, d: 0, st: 0, dm: 0, stm: 0, sd: 1, ld: 0 }, c);
    expect(far.up).toBeCloseTo(((2 * (1 - Math.exp(-1))) / 7) * 100);
  });
  it("contre-tendance : UT haussière, UT supérieures baissières → indice élevé, sens vendeur", () => {
    const u = { ...base, ld: 1, lp: 10, cl: 100, lr: 99, a: 1 };
    const ct = counterTrend(0, [60, 300], [50, -80], u, cfg);
    expect(ct.dir).toBe(-1);
    const hN = (0.8 + 1) / 2;
    const expected = ((0.6 * hN + 0.25 * 0.9 + 0.15 * Math.exp(-1)) / 1) * 100;
    expect(ct.pct).toBeCloseTo(expected);
    expect(counterTrend(0, [60, 300], [5, -80], u, cfg).dir).toBe(0);
  });
  it("computeTrendCalculator : 12 rangées, UT absentes vides, consensus", () => {
    const res = computeTrendCalculator({ "1m": candles(wave(300, 0.3)), "1d": candles(wave(300, 0.3), 86_400_000) }, cfg, 60);
    expect(res.rows).toHaveLength(12);
    expect(res.rows.find((r) => r.tf === "5m")!.u.ok).toBe(false);
    expect(res.rows.find((r) => r.tf === "1m")!.u.ok).toBe(true);
    expect(res.short.st).toBe(0);
    expect(Number.isNaN(res.all.up)).toBe(false);
  });
});

describe("textes", () => {
  it("séquences, 3LB, score, décompte", () => {
    expect(sigSeq(-1, 0, 1)).toBe("▼►▲");
    expect(sigSeq(NaN, NaN, 0)).toBe("►");
    expect(dirSeq(-1, NaN, 1)).toBe("↘↗");
    expect(lbMain(-1, 13, 4.5, true)).toBe("▼13 ⚠");
    expect(lbStats(1, 6.44, 4.5, NaN, true, true)).toBe("(6.4/4.5)");
    expect(lbStats(1, 4.2, 3, 45, false, true)).toBe("(AVG 4.2) (MED 3 [45%])");
    expect(scoreTxt(30.4, 19.6, false)).toBe("▲30% ►50% ▼20%");
    expect(countdownTxt(10_000 + 45_500, 10_000)).toBe(" (45s)");
    expect(countdownTxt(0 + 3 * 3_600_000 + 5, 0)).toBe(" (3h)");
    expect(countdownTxt(5, 10)).toBe("");
  });
  it("clignotement : rien sous le seuil, plein au-delà du maximum", () => {
    expect(blinkIntensity(0.2, cfg).alpha).toBe(0);
    expect(blinkIntensity(-20, cfg)).toEqual({ dir: -1, alpha: 1 });
  });
});
