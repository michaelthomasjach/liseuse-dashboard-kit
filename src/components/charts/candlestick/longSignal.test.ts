import { describe, expect, it } from "vitest";
import type { Candle } from "./interfaces/Candle.interface";
import { computeLongSignal, computeLongSignalValues, LONG_SIGNAL_DEFAULTS, longSignalOptionsOf, type LongSignalOptions } from "./longSignal";
import { ema, LineBreak, rsi, sma } from "./trendCalculator";

const candle = (i: number, o: number, c: number): Candle =>
  ({ date: new Date(Date.UTC(2026, 0, 1, i)), open: o, high: Math.max(o, c) + 0.2, low: Math.min(o, c) - 0.2, close: c, volume: 0 }) as Candle;

/** Marche aléatoire déterministe (générateur congruentiel), avec des phases de tendance : toutes les combinaisons de
 *  critères y apparaissent. */
function walk(n: number): Candle[] {
  let seed = 12345;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  const out: Candle[] = [];
  let p = 100;
  for (let i = 0; i < n; i++) {
    const drift = Math.sin(i / 40) * 0.25;
    const c = p + drift + (rnd() - 0.5) * 1.6;
    out.push(candle(i, p, c));
    p = c;
  }
  return out;
}

/** Une baisse puis une hausse régulière : à la fin de la hausse, les six critères sont réunis. */
function downThenUp(): Candle[] {
  const out: Candle[] = [];
  let p = 100;
  for (let i = 0; i < 80; i++) { const c = p - 0.5 + (i % 3 === 0 ? 0.3 : 0); out.push(candle(out.length, p, c)); p = c; }
  for (let i = 0; i < 60; i++) { const c = p + 0.8 * (1 + i / 60) - (i % 4 === 0 ? 0.3 : 0); out.push(candle(out.length, p, c)); p = c; }
  return out;
}

const O: LongSignalOptions = longSignalOptionsOf({});

/** Les six critères recalculés indépendamment, à partir des séries du Calculateur tendance MTF. */
function reference(data: Candle[], o: LongSignalOptions) {
  const close = data.map((c) => c.close);
  const r = rsi(close, o.rsiPeriod);
  const sf = sma(r, o.smaFast);
  const ss = sma(r, o.smaSlow);
  const m = ema(close, o.macdFast).map((v, i) => v - ema(close, o.macdSlow)[i]);
  const s = ema(m, o.macdSignal);
  const lb = new LineBreak(o.lines);
  const lbUp: boolean[] = [];
  let bullBricks = 0;
  data.forEach((c, i) => {
    const step = lb.next(c.open, c.close);
    if (!step.first && step.dir === 1) bullBricks++;
    lb.apply(step);
    lbUp[i] = lb.dir === 1 && bullBricks > 0;
  });
  return (i: number) => [lbUp[i], sf[i] > ss[i], sf[i] > sf[i - 1], r[i] > o.level, r[i] > r[i - o.lookback], m[i] > s[i]];
}

describe("computeLongSignal", () => {
  it("garde les réglages par défaut 14 / 14 / 50 / 12-26-9 / 3 lignes / 50 / N-3", () => {
    expect(O).toEqual({ rsiPeriod: 14, smaFast: 14, smaSlow: 50, macdFast: 12, macdSlow: 26, macdSignal: 9, lines: 3, level: 50, lookback: 3 });
    expect(LONG_SIGNAL_DEFAULTS.everyBar).toBe(false);
  });

  it("LONG quand les six critères sont réunis", () => {
    const data = downThenUp();
    const bars = computeLongSignal(data, O);
    const last = bars[bars.length - 1];
    expect(last.checks).toEqual([true, true, true, true, true, true]);
    expect(last.long).toBe(true);
    // Pendant la baisse, aucune bougie n'est LONG.
    expect(bars.slice(0, 80).some((b) => b.long)).toBe(false);
  });

  it("chaque critère se calcule comme sa définition, sur toutes les bougies", () => {
    const data = walk(1500);
    const bars = computeLongSignal(data, O);
    const ref = reference(data, O);
    for (let i = O.smaSlow + O.rsiPeriod; i < data.length; i++) expect(bars[i].checks).toEqual(ref(i));
  });

  for (let k = 0; k < 6; k++) {
    it(`pas LONG quand seul le critère ${k + 1} manque`, () => {
      const data = walk(3000);
      const bars = computeLongSignal(data, O);
      const hits = bars.filter((b) => !b.checks[k] && b.checks.every((c, j) => j === k || c));
      expect(hits.length).toBeGreaterThan(0);
      for (const b of hits) expect(b.long).toBe(false);
    });
  }

  it("critère 1 faux tant que le Line Break n'a posé aucune brique haussière", () => {
    // Bougies haussières mais clôtures toujours plus basses : seule la brique de départ est haussière.
    const data = Array.from({ length: 30 }, (_, i) => candle(i, 100 - i - 0.5, 100 - i - 0.2));
    data[0] = candle(0, 99, 100);
    const bars = computeLongSignal(data, O);
    expect(bars[0].checks[0]).toBe(false);
    expect(bars.every((b) => !b.checks[0])).toBe(true);
  });

  it("pastille seulement sur la première bougie valide d'une série, sur toutes avec l'option", () => {
    const data = downThenUp();
    const bars = computeLongSignal(data, O);
    const first = bars.findIndex((b) => b.long);
    expect(first).toBeGreaterThan(0);
    expect(bars[first - 1].long).toBe(false);
    expect(bars[first + 1].long).toBe(true);
    const values = computeLongSignalValues(data, O);
    const marked = values.map((v, i) => (v ? i : -1)).filter((i) => i >= 0);
    // Une pastille par série LONG, sur sa première bougie.
    const starts = bars.map((b, i) => (b.long && (i === 0 || !bars[i - 1].long) ? i : -1)).filter((i) => i >= 0);
    expect(marked).toEqual(starts);
    expect(marked).toContain(first);
    expect(values[first + 1]).toBeNull();
    expect(values[first]?.first).toBe(true);
    const every = computeLongSignalValues(data, O, true);
    expect(every.filter(Boolean).length).toBe(bars.filter((b) => b.long).length);
    expect(every[first + 1]?.first).toBe(false);
  });
});
