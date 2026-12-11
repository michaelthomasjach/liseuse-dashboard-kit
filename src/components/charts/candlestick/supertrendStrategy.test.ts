import { describe, expect, it } from "vitest";
import type { Candle } from "./interfaces/Candle.interface";
import { computeSupertrendValues } from "./indicators";
import { computeSupertrendStrategy, computeSupertrendStrategyValues, supertrendStrategySummary, supertrendTradeFillRange } from "./supertrendStrategy";

const candle = (i: number, o: number, h: number, l: number, c: number): Candle =>
  ({ date: new Date(Date.UTC(2026, 0, 1 + i)), open: o, high: h, low: l, close: c, volume: 0 }) as Candle;

/** Une baisse régulière puis une forte hausse puis une forte baisse : au moins deux retournements. */
function series(): Candle[] {
  const out: Candle[] = [];
  let p = 100;
  for (let i = 0; i < 20; i++) { out.push(candle(out.length, p, p + 0.5, p - 1.5, p - 1)); p -= 1; }
  for (let i = 0; i < 20; i++) { out.push(candle(out.length, p, p + 3.5, p - 0.5, p + 3)); p += 3; }
  for (let i = 0; i < 20; i++) { out.push(candle(out.length, p, p + 0.5, p - 4.5, p - 4)); p -= 4; }
  return out;
}

const opts = { atrPeriod: 5, multiplier: 2, targets: [1, 1.5, 2] as [number, number, number] };

describe("computeSupertrendStrategy", () => {
  it("entre à chaque retournement, à la clôture, stop sur la ligne et TP en multiples de D", () => {
    const data = series();
    const line = computeSupertrendValues(data, 5, 2);
    const { trades } = computeSupertrendStrategy(data, opts);
    expect(trades.length).toBeGreaterThanOrEqual(2);
    for (const t of trades) {
      const st = line[t.entryIndex]!;
      const prev = line[t.entryIndex - 1]!;
      expect(prev.trend).not.toBe(st.trend);
      expect(t.side).toBe(st.trend === "up" ? "long" : "short");
      expect(t.entryPrice).toBe(data[t.entryIndex].close);
      expect(t.stop).toBe(st.value);
      expect(t.distance).toBeCloseTo(Math.abs(t.entryPrice - st.value));
      const sign = t.side === "long" ? 1 : -1;
      expect(t.targets[0]).toBeCloseTo(t.entryPrice + sign * t.distance);
      expect(t.targets[1]).toBeCloseTo(t.entryPrice + sign * 1.5 * t.distance);
      expect(t.targets[2]).toBeCloseTo(t.entryPrice + sign * 2 * t.distance);
    }
    expect(trades.some((t) => t.side === "long")).toBe(true);
    expect(trades.some((t) => t.side === "short")).toBe(true);
  });

  it("marque les TP touchés dans l'ordre et sort au TP3", () => {
    // Retournement haussier forcé, puis une montée régulière qui touche TP1, TP2 puis TP3.
    const data: Candle[] = [];
    let p = 100;
    for (let i = 0; i < 12; i++) { data.push(candle(data.length, p, p + 0.3, p - 1.3, p - 1)); p -= 1; }
    for (let i = 0; i < 40; i++) { data.push(candle(data.length, p, p + 1.2, p - 0.2, p + 1)); p += 1; }
    const { trades } = computeSupertrendStrategy(data, opts);
    const long = trades.find((t) => t.side === "long")!;
    expect(long).toBeDefined();
    const [h1, h2, h3] = long.targetHitIndex;
    expect(h1).not.toBeNull();
    expect(h2!).toBeGreaterThanOrEqual(h1!);
    expect(h3!).toBeGreaterThanOrEqual(h2!);
    expect(long.exitReason).toBe("tp3");
    expect(long.exitIndex).toBe(h3);
    expect(long.resultR).toBe(2);
    expect(long.stopHitIndex).toBeNull();
  });

  it("sort au stop (−1 R), stop compté avant un objectif sur la même bougie", () => {
    const data: Candle[] = [];
    let p = 100;
    for (let i = 0; i < 12; i++) { data.push(candle(data.length, p, p + 0.3, p - 1.3, p - 1)); p -= 1; }
    for (let i = 0; i < 6; i++) { data.push(candle(data.length, p, p + 1.2, p - 0.2, p + 1)); p += 1; }
    const { trades: before } = computeSupertrendStrategy(data, opts);
    const long = before.find((t) => t.side === "long")!;
    // Une bougie géante juste après l'entrée : elle touche le stop et TP3 à la fois.
    const giant = data.slice(0, long.entryIndex + 1);
    const c = giant[giant.length - 1].close;
    giant.push(candle(giant.length, c, long.targets[2] + 1, long.stop - 1, c));
    const t = computeSupertrendStrategy(giant, opts).trades.find((x) => x.entryIndex === long.entryIndex)!;
    expect(t.exitReason).toBe("stop");
    expect(t.stopHitIndex).toBe(giant.length - 1);
    expect(t.targetHitIndex).toEqual([null, null, null]);
    expect(t.resultR).toBe(-1);
  });

  it("au signal inverse, ferme le trade à la clôture et ouvre le trade opposé ; dernier trade ouvert", () => {
    const data = series();
    const { trades, stats } = computeSupertrendStrategy(data, { ...opts, targets: [10, 15, 20] });
    const reversed = trades.filter((t) => t.exitReason === "reverse");
    expect(reversed.length).toBeGreaterThan(0);
    for (const t of reversed) {
      expect(trades.some((n) => n.entryIndex === t.exitIndex)).toBe(true);
      expect(t.exitPrice).toBe(data[t.exitIndex!].close);
    }
    const last = trades[trades.length - 1];
    expect(last.exitIndex).toBeNull();
    expect(stats.trades).toBe(trades.length);
    expect(stats.closed).toBe(trades.length - 1);
  });

  it("valeurs par bougie : forme Supertrend + trade ouvert + statistiques, et résumé", () => {
    const data = series();
    const values = computeSupertrendStrategyValues(data, opts);
    const line = computeSupertrendValues(data, 5, 2);
    values.forEach((v, i) => {
      if (!line[i]) return expect(v).toBeNull();
      expect(v!.value).toBe(line[i]!.value);
      expect(v!.strategy).toBe(true);
    });
    const withTrade = values.filter((v) => v?.trade);
    expect(withTrade.length).toBeGreaterThan(0);
    const summary = supertrendStrategySummary(values[values.length - 1]!.stats);
    expect(summary).toMatch(/trades? · TP1 .* · SL .* · moy\./);
  });
});

describe("supertrendTradeFillRange", () => {
  const base = { side: "long" as const, entryIndex: 10, entryPrice: 1, stop: 0, distance: 1, targets: [2, 3, 4] as [number, number, number], targetHitIndex: [null, null, null] as [null, null, null], stopHitIndex: null, exitPrice: null, resultR: null };
  it("du début du trade à la bougie de sortie (stop, TP3), comprise", () => {
    expect(supertrendTradeFillRange({ ...base, exitIndex: 15, exitReason: "stop" }, 50)).toEqual([10, 15]);
    expect(supertrendTradeFillRange({ ...base, exitIndex: 18, exitReason: "tp3" }, 50)).toEqual([10, 18]);
  });
  it("signal inverse : s'arrête la bougie d'avant ; trade en cours : jusqu'à la dernière bougie", () => {
    expect(supertrendTradeFillRange({ ...base, exitIndex: 20, exitReason: "reverse" }, 50)).toEqual([10, 19]);
    expect(supertrendTradeFillRange({ ...base, exitIndex: null, exitReason: null }, 50)).toEqual([10, 50]);
    expect(supertrendTradeFillRange({ ...base, exitIndex: 11, exitReason: "reverse" }, 50)).toBeNull();
  });
  it("sur une vraie série, chaque trade commence à son entrée et ne déborde pas sur le suivant", () => {
    const data = series();
    const { trades } = computeSupertrendStrategy(data, opts);
    for (let k = 0; k < trades.length; k++) {
      const r = supertrendTradeFillRange(trades[k], data.length - 1);
      if (!r) continue;
      expect(r[0]).toBe(trades[k].entryIndex);
      if (trades[k + 1]) expect(r[1]).toBeLessThan(trades[k + 1].entryIndex);
    }
  });
});
