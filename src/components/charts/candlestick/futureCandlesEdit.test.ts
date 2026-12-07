import { describe, expect, it } from "vitest";
import type { Candle } from "./interfaces/Candle.interface";
import {
  DEFAULT_FUTURE_CANDLES_SETTINGS,
  normalizeFutureCandlesSettings,
  regenerateFutureSegment,
  removeFutureSegment,
  buildProjection,
  candleClock,
  sanitizeFutureSegments,
  segmentDisplayRange,
  segmentIndexAt,
  type FutureCandleTuple,
  type FutureCandlesSegment,
} from "./futureCandles";

const H = 3_600_000;
const T0 = Date.UTC(2026, 0, 5, 0);
const settings = normalizeFutureCandlesSettings({ ...DEFAULT_FUTURE_CANDLES_SETTINGS, randomness: 0, wickPct: 0, volumeVariationPct: 0 });

/** Un segment de `n` bougies horaires à partir de `t`, de `from` à `to` en pente régulière. */
function seg(t: number, n: number, from: number, to: number): FutureCandlesSegment {
  const c: FutureCandleTuple[] = [];
  let open = from;
  for (let k = 0; k < n; k++) {
    const close = from + ((to - from) * (k + 1)) / n;
    c.push([t + k * H, open, Math.max(open, close), Math.min(open, close), close, null]);
    open = close;
  }
  return { unit: H, c };
}

describe("sélection d'un segment", () => {
  const segments = [seg(T0 + H, 3, 100, 103), seg(T0 + 4 * H, 2, 103, 101)];
  it("trouve le segment d'une bougie affichée, le plus récent quand plusieurs y tombent", () => {
    expect(segmentIndexAt(segments, T0 + H, T0 + 2 * H)).toBe(0);
    expect(segmentIndexAt(segments, T0 + 5 * H, T0 + 6 * H)).toBe(1);
    expect(segmentIndexAt(segments, T0, T0 + 6 * H)).toBe(1);
    expect(segmentIndexAt(segments, T0 + 10 * H, T0 + 11 * H)).toBe(-1);
  });
  it("donne les bougies affichées du segment", () => {
    const data: Candle[] = Array.from({ length: 7 }, (_, i) => ({ date: new Date(T0 + i * H), open: 1, high: 1, low: 1, close: 1 }));
    expect(segmentDisplayRange(data, 1, segments, 0, H)).toEqual({ start: 1, end: 3 });
    expect(segmentDisplayRange(data, 1, segments, 1, H)).toEqual({ start: 4, end: 5 });
  });
});

describe("modification d'un segment", () => {
  const segments = [seg(T0 + H, 3, 100, 103), seg(T0 + 4 * H, 2, 103, 101)];
  it("supprimer : le suivant reprend la date et l'ouverture du segment retiré, sa forme gardée", () => {
    const out = removeFutureSegment(segments, 0, null);
    expect(out).toHaveLength(1);
    expect(out[0].c[0][0]).toBe(T0 + H);
    expect(out[0].c[0][1]).toBeCloseTo(100, 8);
    // 103 → 101 devient 100 → 100 × 101 / 103
    expect(out[0].c[1][4]).toBeCloseTo((100 * 101) / 103, 6);
    expect(out[0].c[1][0]).toBe(T0 + 2 * H);
  });
  it("supprimer le dernier ne touche pas aux autres", () => {
    const out = removeFutureSegment(segments, 1, null);
    expect(out).toEqual([segments[0]]);
  });
  it("recalculer : même départ, nouvelle arrivée et nouveau nombre, les suivants raccordés", () => {
    const r = regenerateFutureSegment({ segments, index: 0, count: 5, target: 110, settings, clock: null });
    expect(r).not.toBeNull();
    const [a, b] = r!.segments;
    expect(r!.path.reached).toBe(true);
    expect(a.c).toHaveLength(5);
    expect(a.c[0][0]).toBe(T0 + H);
    expect(a.c[0][1]).toBeCloseTo(100, 8);
    expect(a.c[4][4]).toBeCloseTo(110, 6);
    expect(a.c[4][0]).toBe(T0 + 5 * H);
    // Le segment suivant part de 110, juste après.
    expect(b.c[0][0]).toBe(T0 + 6 * H);
    expect(b.c[0][1]).toBeCloseTo(110, 6);
    expect(b.c[1][4]).toBeCloseTo((110 * 101) / 103, 5);
  });
  it("nouveau tirage sans changement de nombre : dates gardées, arrivée gardée", () => {
    const r = regenerateFutureSegment({ segments, index: 1, settings: { ...settings, randomness: 80, seed: 42 }, clock: null, typicalRange: 0.01 });
    expect(r!.segments[1].c.map((c) => c[0])).toEqual(segments[1].c.map((c) => c[0]));
    expect(r!.segments[1].c[1][4]).toBeCloseTo(101, 6);
    expect(r!.segments[0]).toBe(segments[0]);
  });
  it("sans volume au départ, pas de volume inventé", () => {
    const r = regenerateFutureSegment({ segments, index: 0, settings, clock: null, baseVolume: 1000 });
    expect(r!.segments[0].c.every((c) => c[5] === null)).toBe(true);
  });
});

describe("réglages propres à un segment", () => {
  it("le segment recalculé garde ses réglages, relus tels quels depuis le JSON", () => {
    const segments = [seg(T0 + H, 4, 100, 104)];
    const own = { ...settings, randomness: 40, wickPct: 120, seed: 7 };
    const r = regenerateFutureSegment({ segments, index: 0, settings: own, clock: null, typicalRange: 0.01 });
    expect(r!.segments[0].s).toEqual(own);
    const back = sanitizeFutureSegments(JSON.parse(JSON.stringify(r!.segments)));
    expect(back[0].s).toEqual(own);
    expect(back[0].c[3][4]).toBeCloseTo(104, 6);
  });
  it("un segment sans réglages reste sans réglages à la relecture", () => {
    expect(sanitizeFutureSegments([seg(T0, 2, 100, 101)])[0].s).toBeUndefined();
  });
});

describe("une bougie future ne modifie jamais une vraie bougie de la même unité", () => {
  it("la vraie bougie arrivée sur la période d'une bougie projetée reste telle quelle", () => {
    const real: Candle[] = Array.from({ length: 30 }, (_, i) => ({ date: new Date(T0 + i * H), open: 100, high: 101, low: 99, close: 100 }));
    const lastT = T0 + 29 * H;
    // Bougie projetée posée sur la période de la dernière vraie bougie (dessinée avant qu'elle n'existe).
    const segs: FutureCandlesSegment[] = [{ unit: H, c: [[lastT, 100, 103, 95, 102, null], [lastT + H, 102, 104, 101, 103, null]] }];
    const p = buildProjection(real, segs, candleClock(real));
    expect(p.data[29]).toEqual(real[29]);
    expect(p.merged).toBe(false);
    expect(p.data).toHaveLength(31);
  });
});
