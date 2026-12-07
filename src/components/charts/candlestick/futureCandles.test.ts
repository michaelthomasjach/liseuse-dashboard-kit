import { describe, expect, it } from "vitest";
import type { Candle } from "./interfaces/Candle.interface";
import {
  DEFAULT_FUTURE_CANDLES_SETTINGS,
  aggregateCandles,
  buildProjection,
  candleClock,
  futureCandlesEdgeScroll,
  futureCandlesRoomShift,
  futureLogSteps,
  generateFutureCandlePath,
  nextCandleTimes,
  nextFutureCandlesSeed,
  normalizeFutureCandlesSettings,
  sanitizeProjectedCandles,
  splitCandle,
  toFutureCandleTuple,
  type FutureCandlesSegment,
  type FutureCandlesSettings,
} from "./futureCandles";

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

const settings = (patch: Partial<FutureCandlesSettings> = {}): FutureCandlesSettings => normalizeFutureCandlesSettings({ ...DEFAULT_FUTURE_CANDLES_SETTINGS, ...patch });

/** Séances de 9 h 30 à 16 h (UTC), du lundi au vendredi, une bougie toutes les `step` ms, à partir du lundi 5 janvier 2026. */
function sessionCandles(step: number, days: number, price = 100): Candle[] {
  const out: Candle[] = [];
  const monday = Date.UTC(2026, 0, 5);
  let tradingDays = 0;
  for (let d = 0; tradingDays < days; d++) {
    const day = monday + d * DAY;
    const wd = new Date(day).getUTCDay();
    if (wd === 0 || wd === 6) continue;
    tradingDays++;
    for (let t = day + 9.5 * HOUR; t < day + 16 * HOUR; t += step) {
      out.push({ date: new Date(t), open: price, high: price * 1.001, low: price * 0.999, close: price, volume: 1000 });
    }
  }
  return out;
}

describe("normalizeFutureCandlesSettings", () => {
  it("borne chaque réglage et remplace l'illisible par la valeur par défaut", () => {
    const s = normalizeFutureCandlesSettings({ randomness: 250, minChangePct: -80, maxChangePct: 0, wickPct: -3, volumeVariationPct: Number.NaN, seed: 0 });
    expect(s).toEqual({ randomness: 100, minChangePct: -50, maxChangePct: 0.01, wickPct: 0, volumeVariationPct: 30, seed: 1 });
    expect(normalizeFutureCandlesSettings({ minChangePct: 3 }).minChangePct).toBe(-0.01);
    expect(normalizeFutureCandlesSettings(undefined)).toEqual(DEFAULT_FUTURE_CANDLES_SETTINGS);
  });

  it("tire toujours une autre graine", () => {
    expect(nextFutureCandlesSeed(5, 0.5)).not.toBe(5);
    const seed = nextFutureCandlesSeed(1, 0);
    expect(nextFutureCandlesSeed(seed, 0)).not.toBe(seed);
  });
});

describe("generateFutureCandlePath", () => {
  it("sans aléa : la même variation composée à chaque bougie, la cible exactement atteinte", () => {
    const path = generateFutureCandlePath({ lastClose: 100, target: 90, count: 5, settings: settings({ wickPct: 0 }) });
    expect(path.reached).toBe(true);
    expect(path.candles).toHaveLength(5);
    expect(path.finalClose).toBe(90);
    const step = Math.pow(0.9, 1 / 5);
    let prev = 100;
    for (const c of path.candles) {
      expect(c.open).toBeCloseTo(prev, 10);
      expect(c.close / c.open).toBeCloseTo(step, 10);
      expect(c.close).toBeLessThan(c.open);
      prev = c.close;
    }
    expect(path.stepPct).toBeCloseTo(-2.085, 3);
    expect(path.totalPct).toBeCloseTo(-10, 10);
  });

  it("une seule bougie au-dessus du dernier prix : verte, clôture sur la cible", () => {
    const path = generateFutureCandlePath({ lastClose: 100, target: 103, count: 1, settings: settings({ randomness: 100 }) });
    expect(path.candles).toHaveLength(1);
    expect(path.candles[0].close).toBe(103);
    expect(path.candles[0].close).toBeGreaterThanOrEqual(path.candles[0].open);
  });

  it("avec aléa : des pas différents, toujours dans les bornes, et la cible exactement atteinte", () => {
    const s = settings({ randomness: 100, minChangePct: -5, maxChangePct: 5, seed: 42 });
    const path = generateFutureCandlePath({ lastClose: 100, target: 90, count: 5, settings: s });
    expect(path.reached).toBe(true);
    expect(path.finalClose).toBe(90);
    const changes = path.candles.map((c) => c.close / c.open - 1);
    for (const ch of changes) {
      expect(ch).toBeGreaterThanOrEqual(-0.05 - 1e-12);
      expect(ch).toBeLessThanOrEqual(0.05 + 1e-12);
    }
    // Pas tous identiques : l'aléa est bien là.
    expect(Math.max(...changes) - Math.min(...changes)).toBeGreaterThan(0.005);
    const product = changes.reduce((p, ch) => p * (1 + ch), 1);
    expect(product).toBeCloseTo(0.9, 10);
  });

  it("à 100 % d'aléa, des écarts du même ordre que les bougies réelles", () => {
    const s = settings({ randomness: 100, seed: 9 });
    const calm = generateFutureCandlePath({ lastClose: 100, target: 100.5, count: 30, typicalRange: 0.002, settings: s });
    const changes = calm.candles.map((c) => Math.abs(c.close / c.open - 1));
    // Pente de 0,017 % par bougie, amplitude réelle de 0,2 % : jamais plus de ~0,3 % + la pente, bien loin des ±5 %.
    expect(Math.max(...changes)).toBeLessThan(0.0045);
    expect(Math.max(...changes)).toBeGreaterThan(0.0005);
    expect(calm.finalClose).toBe(100.5);
  });

  it("respecte les bornes sur de nombreux tirages", () => {
    for (let seed = 1; seed < 60; seed++) {
      const s = settings({ randomness: 100, minChangePct: -2, maxChangePct: 3, seed });
      const { steps, reached } = futureLogSteps(Math.log(1.2), 12, s);
      expect(reached).toBe(true);
      expect(steps.reduce((a, b) => a + b, 0)).toBeCloseTo(Math.log(1.2), 10);
      for (const st of steps) {
        expect(st).toBeGreaterThanOrEqual(Math.log(0.98) - 1e-12);
        expect(st).toBeLessThanOrEqual(Math.log(1.03) + 1e-12);
      }
    }
  });

  it("cible inatteignable avec les bornes : chaque bougie au maximum, signalé", () => {
    const path = generateFutureCandlePath({ lastClose: 100, target: 70, count: 3, settings: settings({ randomness: 60, minChangePct: -5, maxChangePct: 5 }) });
    expect(path.reached).toBe(false);
    for (const c of path.candles) expect(c.close / c.open).toBeCloseTo(0.95, 10);
    expect(path.finalClose).toBeCloseTo(100 * 0.95 ** 3, 8);
    expect(path.finalClose).toBeGreaterThan(70);
  });

  it("déterministe pour une graine, différent pour une autre", () => {
    const input = { lastClose: 50, target: 60, count: 8, typicalRange: 0.02, baseVolume: 1000 };
    const a = generateFutureCandlePath({ ...input, settings: settings({ randomness: 70, seed: 7 }) });
    const b = generateFutureCandlePath({ ...input, settings: settings({ randomness: 70, seed: 7 }) });
    const c = generateFutureCandlePath({ ...input, settings: settings({ randomness: 70, seed: 8 }) });
    expect(a).toEqual(b);
    expect(a.candles.map((x) => x.close)).not.toEqual(c.candles.map((x) => x.close));
  });

  it("mèches et volume dans leurs bornes, bougies cohérentes", () => {
    const path = generateFutureCandlePath({
      lastClose: 100,
      target: 110,
      count: 20,
      typicalRange: 0.02,
      baseVolume: 1000,
      settings: settings({ randomness: 80, wickPct: 100, volumeVariationPct: 30, seed: 3 }),
    });
    for (const c of path.candles) {
      expect(c.high).toBeGreaterThanOrEqual(Math.max(c.open, c.close));
      expect(c.low).toBeLessThanOrEqual(Math.min(c.open, c.close));
      // Mèches : au plus wickPct % du corps de la bougie, avec un plancher d'un tiers de l'amplitude moyenne.
      const bound = Math.max(Math.abs(Math.log(c.close / c.open)), 0.02 / 3);
      expect(c.high / Math.max(c.open, c.close) - 1).toBeLessThanOrEqual(bound + 1e-12);
      expect(1 - c.low / Math.min(c.open, c.close)).toBeLessThanOrEqual(bound + 1e-12);
      expect(c.volume!).toBeGreaterThanOrEqual(700 - 1e-9);
      expect(c.volume!).toBeLessThanOrEqual(1300 + 1e-9);
    }
  });

  it("bougie presque plate : la mèche reste petite (pas d'aiguille)", () => {
    const path = generateFutureCandlePath({ lastClose: 100, target: 100.1, count: 50, typicalRange: 0.03, settings: settings({ wickPct: 50, seed: 2 }) });
    for (const c of path.candles) expect(c.high / Math.max(c.open, c.close) - 1).toBeLessThanOrEqual(0.5 * (0.03 / 3) + 1e-12);
  });
});

describe("candleClock", () => {
  it("suit les séances : la nuit et le week-end sont sautés, la phase de 9 h 30 gardée", () => {
    const data = sessionCandles(5 * MIN, 10);
    const clock = candleClock(data)!;
    expect(clock.unit).toBe(5 * MIN);
    const friday = Date.UTC(2026, 0, 9);
    expect(clock.next(friday + 15 * HOUR + 55 * MIN)).toBe(Date.UTC(2026, 0, 12) + 9.5 * HOUR);
    expect(clock.next(friday + 10 * HOUR)).toBe(friday + 10 * HOUR + 5 * MIN);
    const times = nextCandleTimes(clock, friday + 15 * HOUR + 50 * MIN, 3);
    expect(times).toEqual([friday + 15 * HOUR + 55 * MIN, Date.UTC(2026, 0, 12) + 9.5 * HOUR, Date.UTC(2026, 0, 12) + 9.5 * HOUR + 5 * MIN]);
  });

  it("journalier : les jours ouvrés seulement", () => {
    const data: Candle[] = [];
    for (let d = 0; d < 30; d++) {
      const t = Date.UTC(2026, 0, 5) + d * DAY;
      const wd = new Date(t).getUTCDay();
      if (wd === 0 || wd === 6) continue;
      data.push({ date: new Date(t), open: 1, high: 1, low: 1, close: 1 });
    }
    const clock = candleClock(data)!;
    expect(clock.next(Date.UTC(2026, 0, 9))).toBe(Date.UTC(2026, 0, 12));
    expect(clock.next(Date.UTC(2026, 0, 12))).toBe(Date.UTC(2026, 0, 13));
  });

  it("mensuel : le mois suivant", () => {
    const data: Candle[] = Array.from({ length: 12 }, (_, i) => ({ date: new Date(Date.UTC(2025, i, 1)), open: 1, high: 1, low: 1, close: 1 }));
    expect(candleClock(data)!.next(Date.UTC(2025, 11, 1))).toBe(Date.UTC(2026, 0, 1));
  });
});

describe("splitCandle / aggregateCandles", () => {
  it("la découpe redonne la bougie d'origine une fois agrégée", () => {
    for (const c of [
      { open: 100, high: 112, low: 95, close: 108, volume: 900 },
      { open: 100, high: 101, low: 80, close: 85, volume: 30 },
    ]) {
      for (const parts of [1, 2, 3, 4, 7, 12, 60]) {
        const pieces = splitCandle(c, parts);
        expect(pieces).toHaveLength(parts);
        const agg = aggregateCandles(pieces);
        expect(agg.open).toBe(c.open);
        expect(agg.close).toBe(c.close);
        expect(agg.high).toBeCloseTo(c.high, 10);
        expect(agg.low).toBeCloseTo(c.low, 10);
        expect(agg.volume).toBeCloseTo(c.volume, 8);
        for (let i = 1; i < pieces.length; i++) expect(pieces[i].open).toBeCloseTo(pieces[i - 1].close, 10);
        for (const p of pieces) {
          expect(p.high).toBeGreaterThanOrEqual(Math.max(p.open, p.close) - 1e-12);
          expect(p.low).toBeLessThanOrEqual(Math.min(p.open, p.close) + 1e-12);
        }
      }
    }
  });
});

describe("buildProjection", () => {
  /** Un segment de bougies dessiné en `step` après la dernière bougie de `data`. */
  function drawSegment(data: Candle[], count: number, target: number, patch: Partial<FutureCandlesSettings> = {}): FutureCandlesSegment {
    const clock = candleClock(data)!;
    const last = data[data.length - 1];
    const path = generateFutureCandlePath({ lastClose: last.close, target, count, settings: settings({ wickPct: 0, ...patch }), baseVolume: 1000 });
    const times = nextCandleTimes(clock, last.date.getTime(), count);
    return { unit: clock.unit, tf: "5m", c: path.candles.map((c, i) => toFutureCandleTuple(times[i], c)) };
  }

  it("même unité : les bougies s'ajoutent telles quelles après les réelles", () => {
    const m5 = sessionCandles(5 * MIN, 3);
    const seg = drawSegment(m5, 6, 110);
    const p = buildProjection(m5, [seg], candleClock(m5));
    expect(p.added).toBe(6);
    expect(p.merged).toBe(false);
    expect(p.from).toBe(m5.length);
    expect(p.data.slice(m5.length).map((c) => c.date.getTime())).toEqual(seg.c.map((c) => c[0]));
    expect(p.data[p.data.length - 1].close).toBeCloseTo(110, 6);
  });

  it("5 min → 15 min : trois bougies de 5 min font une bougie de 15 min, la période en cours est fusionnée", () => {
    // Dernière bougie réelle à 15 h 05 en 5 min : la bougie de 15 min de 15 h 00 est en cours.
    const m5 = sessionCandles(5 * MIN, 3).filter((c) => !(c.date.getUTCDate() === 7 && c.date.getUTCHours() * 60 + c.date.getUTCMinutes() > 15 * 60 + 5));
    const lastDay = m5[m5.length - 1].date;
    expect(lastDay.getUTCHours() * 60 + lastDay.getUTCMinutes()).toBe(15 * 60 + 5);
    const m15 = aggregateReal(m5, 15 * MIN);
    const seg = drawSegment(m5, 7, 95);
    const p = buildProjection(m15, [seg], candleClock(m15));
    // 15 h 10 → période 15 h 00 (fusion), 15 h 15-25 → une bougie, 15 h 30-40 → une bougie.
    expect(p.merged).toBe(true);
    expect(p.from).toBe(m15.length - 1);
    expect(p.added).toBe(2);
    const fused = p.data[m15.length - 1];
    expect(fused.open).toBe(m15[m15.length - 1].open);
    expect(fused.close).toBeCloseTo(seg.c[0][4], 8);
    const first = p.data[m15.length];
    expect(first.date.getTime()).toBe(seg.c[1][0]);
    expect(first.open).toBeCloseTo(seg.c[1][1], 8);
    expect(first.close).toBeCloseTo(seg.c[3][4], 8);
    expect(first.high).toBeCloseTo(Math.max(...seg.c.slice(1, 4).map((c) => c[2])), 8);
    expect(first.low).toBeCloseTo(Math.min(...seg.c.slice(1, 4).map((c) => c[3])), 8);
    expect(first.volume).toBeCloseTo(seg.c.slice(1, 4).reduce((s, c) => s + (c[5] ?? 0), 0), 6);
    expect(p.data[p.data.length - 1].close).toBeCloseTo(95, 6);
  });

  it("5 min → 1 heure → 1 minute : la clôture finale ne change pas, la découpe suit les séances", () => {
    const m5 = sessionCandles(5 * MIN, 3);
    const seg = drawSegment(m5, 30, 120);
    const h1 = aggregateReal(m5, HOUR);
    const ph = buildProjection(h1, [seg], candleClock(h1));
    expect(ph.data[ph.data.length - 1].close).toBeCloseTo(120, 6);
    const m1 = sessionCandles(MIN, 3);
    const pm = buildProjection(m1, [seg], candleClock(m1));
    expect(pm.added).toBe(150);
    expect(pm.data[pm.data.length - 1].close).toBeCloseTo(120, 6);
    // Chaque bougie de 5 min découpée en cinq bougies de 1 min qui se raccordent.
    for (let i = m1.length + 1; i < pm.data.length; i++) expect(pm.data[i].open).toBeCloseTo(pm.data[i - 1].close, 8);
    // Le week-end n'a pas de bougie : toutes les dates projetées tombent en semaine, en séance.
    for (const c of pm.data.slice(m1.length)) {
      const wd = c.date.getUTCDay();
      expect(wd).not.toBe(0);
      expect(wd).not.toBe(6);
    }
  });

  it("segments d'unités mixtes : 5 min puis 15 min, affichés en 5 min", () => {
    const m5 = sessionCandles(5 * MIN, 3);
    const seg5 = drawSegment(m5, 3, 102);
    const after5 = buildProjection(m5, [seg5], candleClock(m5));
    const m15 = aggregateReal(m5, 15 * MIN);
    const view15 = buildProjection(m15, [seg5], candleClock(m15));
    // Un segment de 15 min dessiné à la suite, depuis la dernière bougie affichée en 15 min.
    const clock15 = candleClock(m15)!;
    const lastShown = view15.data[view15.data.length - 1];
    const path = generateFutureCandlePath({ lastClose: lastShown.close, target: 104, count: 2, settings: settings({ wickPct: 0 }) });
    const times = nextCandleTimes(clock15, lastShown.date.getTime(), 2);
    const seg15: FutureCandlesSegment = { unit: clock15.unit, c: path.candles.map((c, i) => toFutureCandleTuple(times[i], c)) };
    const back = buildProjection(m5, [seg5, seg15], candleClock(m5));
    expect(back.added).toBe(after5.added + 6);
    expect(back.data[back.data.length - 1].close).toBeCloseTo(104, 6);
    const dates = back.data.map((c) => c.date.getTime());
    for (let i = 1; i < dates.length; i++) expect(dates[i]).toBeGreaterThan(dates[i - 1]);
  });

  it("ignore une projection dépassée par les vraies bougies et celle d'un autre symbole", () => {
    const m5 = sessionCandles(5 * MIN, 3);
    const seg = drawSegment(m5.slice(0, -20), 5, 101);
    expect(buildProjection(m5, [seg], candleClock(m5)).added).toBe(0);
    const other = m5.map((c) => ({ ...c, open: c.open * 3, high: c.high * 3, low: c.low * 3, close: c.close * 3 }));
    const fresh = drawSegment(m5, 5, 101);
    expect(buildProjection(other, [fresh], candleClock(other)).from).toBeNull();
  });
});

describe("place à droite pour viser", () => {
  it("ramène la dernière bougie vers 62 % de la largeur quand il reste moins de 35 % libres", () => {
    // Collée à l'axe (bord droit à 1000 px sur 1000) : décalage de 380 px.
    expect(futureCandlesRoomShift(1000, 1000)).toBeCloseTo(380, 10);
    // Au-delà du bord droit : décalage plus grand, même cible.
    expect(futureCandlesRoomShift(1200, 1000)).toBeCloseTo(580, 10);
    // 30 % libres (< 35 %) : on décale encore.
    expect(futureCandlesRoomShift(700, 1000)).toBeCloseTo(80, 10);
    // 40 % libres, ou dernière bougie hors de l'écran à gauche : rien.
    expect(futureCandlesRoomShift(600, 1000)).toBe(0);
    expect(futureCandlesRoomShift(-50, 1000)).toBe(0);
    expect(futureCandlesRoomShift(900, 0)).toBe(0);
  });

  it("défilement au bord droit : nul loin du bord, croissant jusqu'au bord", () => {
    expect(futureCandlesEdgeScroll(900, 1000)).toBe(0);
    expect(futureCandlesEdgeScroll(960, 1000)).toBe(0);
    expect(futureCandlesEdgeScroll(961, 1000)).toBe(1);
    const near = futureCandlesEdgeScroll(980, 1000);
    const edge = futureCandlesEdgeScroll(1000, 1000);
    expect(near).toBeGreaterThan(1);
    expect(edge).toBe(12);
    expect(edge).toBeGreaterThan(near);
    expect(futureCandlesEdgeScroll(1010, 1000)).toBe(12);
  });
});

describe("sérialisation", () => {
  it("passe par JSON sans perte et écarte l'illisible", () => {
    const state = {
      AAPL: [{ unit: 300_000, tf: "5m", c: [toFutureCandleTuple(1_700_000_000_000, { open: 100, high: 101.123456789123, low: 99, close: 100.5, volume: 1234.6 })] }],
    };
    const back = sanitizeProjectedCandles(JSON.parse(JSON.stringify(state)));
    expect(back).toEqual(state);
    expect(back.AAPL[0].c[0]).toEqual([1_700_000_000_000, 100, 101.1234568, 99, 100.5, 1235]);
    const dirty = sanitizeProjectedCandles({ X: [{ unit: -1, c: [] }, { unit: 60_000, c: [[1, 10, 9, 11, 10.5], ["a"], [2, -1, 1, 1, 1]] }], Y: "nope", Z: [] });
    expect(dirty).toEqual({ X: [{ unit: 60_000, c: [[1, 10, 10.5, 10, 10.5, null]] }] });
    expect(sanitizeProjectedCandles(null)).toEqual({});
  });
});

/** Agrège des bougies réelles en périodes de `step` alignées sur 9 h 30 (bougies d'une unité supérieure). */
function aggregateReal(data: Candle[], step: number): Candle[] {
  const out: Candle[] = [];
  for (const c of data) {
    const t = c.date.getTime();
    const day = Math.floor(t / DAY) * DAY;
    const sessionStart = day + 9.5 * HOUR;
    const start = sessionStart + Math.floor((t - sessionStart) / step) * step;
    const prev = out[out.length - 1];
    if (prev && prev.date.getTime() === start) {
      prev.high = Math.max(prev.high, c.high);
      prev.low = Math.min(prev.low, c.low);
      prev.close = c.close;
      prev.volume = (prev.volume ?? 0) + (c.volume ?? 0);
    } else out.push({ ...c, date: new Date(start) });
  }
  return out;
}
