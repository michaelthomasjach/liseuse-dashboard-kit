import { describe, expect, it } from "vitest";
import type { Candle } from "./interfaces/Candle.interface";
import type { TrendLineDrawing } from "./interfaces/TrendLineDrawing.interface";
import {
  breakoutOdds,
  clampInitialMoveAnchor,
  detectInitialMove,
  EXIT_ODDS,
  exitOdds,
  patternBreakoutDirection,
  resolveInitialMove,
} from "./patternContext";

const DAY = 86_400_000;
const t0 = Date.UTC(2026, 0, 1);
const day = (i: number) => new Date(t0 + i * DAY);
const indexOf = (d: Date) => Math.round((d.getTime() - t0) / DAY);
/** Bougies dont le cours suit `path` (un prix par bougie), mèches de ±0,5. */
const candles = (path: number[]): Candle[] => path.map((c, i) => ({ date: day(i), open: c, high: c + 0.5, low: c - 0.5, close: c, volume: 0 }));
const ramp = (from: number, to: number, n: number) => Array.from({ length: n }, (_, i) => from + ((to - from) * i) / (n - 1));

/** Double creux posé à partir de la bougie `at`, figure de 20 de haut (départ 120, creux 100, sommet 115). */
const doubleBottomAt = (at: number): TrendLineDrawing =>
  ({
    id: "db",
    lineType: "doubleBottom",
    x1: day(at),
    y1: 120,
    x2: day(at + 3),
    y2: 100,
    extraPoints: [
      { x: day(at + 6), y: 115 },
      { x: day(at + 9), y: 101 },
      { x: day(at + 12), y: 120 },
    ],
  }) as TrendLineDrawing;
const pts = (dr: TrendLineDrawing) => [{ x: dr.x1, y: dr.y1 }, { x: dr.x2, y: dr.y2 }, ...dr.extraPoints!];

describe("mouvement initial (tendance avant le point 1)", () => {
  it("cas baissier : part du dernier plus haut significatif et descend jusqu'au point 1", () => {
    // Montée 150 → 200, puis baisse 199 → 121 : le pivot est le plus haut, 200,5.
    const data = candles([...ramp(150, 200, 20), ...ramp(199, 121, 30)]);
    const dr = doubleBottomAt(50);
    const move = detectInitialMove(data, pts(dr), indexOf);
    expect(move).not.toBeNull();
    expect(move!.direction).toBe("down");
    expect(move!.start.y).toBe(200.5);
    expect(indexOf(move!.start.x)).toBe(19);
    expect(move!.end).toEqual({ x: dr.x1, y: 120 });
  });

  it("cas haussier : part du dernier plus bas significatif et monte jusqu'au point 1", () => {
    // Baisse 120 → 60, puis hausse 61 → 119 : le pivot est le plus bas, 59,5.
    const data = candles([...ramp(120, 60, 20), ...ramp(61, 119, 30)]);
    const move = detectInitialMove(data, pts(doubleBottomAt(50)), indexOf);
    expect(move!.direction).toBe("up");
    expect(move!.start.y).toBe(59.5);
    expect(indexOf(move!.start.x)).toBe(19);
  });

  it("données insuffisantes : rien avant le point 1, trop peu de bougies, ou aucun mouvement significatif", () => {
    const data = candles(ramp(100, 130, 60));
    expect(detectInitialMove(data, pts(doubleBottomAt(0)), indexOf)).toBeNull();
    expect(detectInitialMove(data, pts(doubleBottomAt(2)), indexOf)).toBeNull();
    expect(detectInitialMove([], pts(doubleBottomAt(20)), indexOf)).toBeNull();
    // Range plat de ±1 autour du point 1 : sous le seuil (la moitié des 20 de hauteur de la figure).
    const flat = candles(Array.from({ length: 40 }, (_, i) => 120 + (i % 2 ? 1 : -1)));
    expect(detectInitialMove(flat, pts(doubleBottomAt(40)), indexOf)).toBeNull();
  });
});

const flip = (dr: TrendLineDrawing): TrendLineDrawing => ({
  ...dr,
  y1: 200 - dr.y1,
  y2: 200 - dr.y2,
  extraPoints: dr.extraPoints!.map((p) => ({ ...p, y: 200 - p.y })),
});
const headShoulders = {
  id: "hs",
  lineType: "headShoulders",
  x1: day(0),
  y1: 100,
  x2: day(2),
  y2: 120,
  extraPoints: [
    { x: day(4), y: 105 },
    { x: day(6), y: 130 },
    { x: day(8), y: 104 },
    { x: day(10), y: 119 },
    { x: day(12), y: 95 },
  ],
} as TrendLineDrawing;
const tripleBottom = {
  id: "tb",
  lineType: "tripleBottom",
  x1: day(0),
  y1: 130,
  x2: day(2),
  y2: 100,
  extraPoints: [
    { x: day(4), y: 115 },
    { x: day(6), y: 101 },
    { x: day(8), y: 116 },
    { x: day(10), y: 99 },
    { x: day(12), y: 125 },
  ],
} as TrendLineDrawing;

describe("probabilités de sortie", () => {
  it("le sens de cassure suit l'orientation de la figure", () => {
    expect(patternBreakoutDirection(headShoulders)).toBe("down");
    expect(patternBreakoutDirection(flip(headShoulders))).toBe("up");
    expect(patternBreakoutDirection(doubleBottomAt(0))).toBe("up");
    expect(patternBreakoutDirection(flip(doubleBottomAt(0)))).toBe("down");
  });

  it("chaque figure et orientation prend son chiffre publié", () => {
    expect(breakoutOdds(headShoulders)).toBe(EXIT_ODDS.headShouldersTop);
    expect(breakoutOdds(flip(headShoulders))).toBe(EXIT_ODDS.headShouldersBottom);
    expect(breakoutOdds(doubleBottomAt(0))).toBe(EXIT_ODDS.doubleBottom);
    expect(breakoutOdds(flip(doubleBottomAt(0)))).toBe(EXIT_ODDS.doubleTop);
    expect(breakoutOdds(tripleBottom)).toBe(EXIT_ODDS.tripleBottom);
    expect(breakoutOdds(flip(tripleBottom))).toBe(EXIT_ODDS.tripleTop);
  });

  it("ETE après une hausse : la cassure baissière est un retournement", () => {
    expect(exitOdds(headShoulders, "up")).toEqual({ reversal: 81, continuation: 19, text: "Retournement 81 % · Continuation 19 %" });
  });

  it("ETE dans un mouvement baissier : la cassure baissière est une continuation", () => {
    expect(exitOdds(headShoulders, "down")).toEqual({ reversal: 19, continuation: 81, text: "Retournement 19 % · Continuation 81 %" });
  });

  it("double creux après une baisse ou après une hausse, double sommet après une hausse", () => {
    expect(exitOdds(doubleBottomAt(0), "down")!.text).toBe("Retournement 56 % · Continuation 44 %");
    expect(exitOdds(doubleBottomAt(0), "up")!.text).toBe("Retournement 44 % · Continuation 56 %");
    expect(exitOdds(flip(doubleBottomAt(0)), "up")!.text).toBe("Retournement 47 % · Continuation 53 %");
  });

  it("sans mouvement initial : les deux sens de sortie", () => {
    expect(exitOdds(flip(tripleBottom), null)).toEqual({ reversal: null, continuation: null, text: "Sortie baissière 75 % · haussière 25 %" });
    expect(exitOdds(tripleBottom, null)!.text).toBe("Sortie baissière 13 % · haussière 87 %");
  });
});

describe("point de départ du mouvement initial choisi à la main", () => {
  // Montée puis baisse jusqu'au point 1 (bougie 50) : la détection automatique voit un mouvement baissier.
  const data = candles([...ramp(150, 200, 20), ...ramp(199, 121, 30), ...ramp(120, 120, 20)]);
  const auto = doubleBottomAt(50);

  it("ancien dessin sans `initialMoveAnchor` : la détection automatique", () => {
    expect(resolveInitialMove(auto, data, indexOf)).toEqual(detectInitialMove(data, pts(auto), indexOf));
    expect(resolveInitialMove(auto, data, indexOf)!.direction).toBe("down");
  });

  it("le sens se recalcule d'après le point choisi, et les probabilités avec lui", () => {
    // Point de départ plus bas que le point 1 (120) : hausse, le double creux devient une continuation.
    const low = { ...auto, initialMoveAnchor: { time: day(30), price: 90 } };
    const up = resolveInitialMove(low, data, indexOf)!;
    expect(up).toEqual({ start: { x: day(30), y: 90 }, end: { x: day(50), y: 120 }, direction: "up" });
    expect(exitOdds(low, up.direction)!.text).toBe("Retournement 44 % · Continuation 56 %");
    // Plus haut : baisse, retournement.
    const high = { ...auto, initialMoveAnchor: { time: day(30), price: 160 } };
    expect(resolveInitialMove(high, data, indexOf)!.direction).toBe("down");
    expect(exitOdds(high, "down")!.text).toBe("Retournement 56 % · Continuation 44 %");
    // Au même prix que le point 1 : baisse.
    expect(resolveInitialMove({ ...auto, initialMoveAnchor: { time: day(30), price: 120 } }, data, indexOf)!.direction).toBe("down");
  });

  it("une date revenue du stockage en texte est relue", () => {
    const stored = { ...auto, initialMoveAnchor: { time: day(30).toISOString() as unknown as Date, price: 90 } };
    expect(resolveInitialMove(stored, data, indexOf)!.start.x).toEqual(day(30));
  });

  it("retour à l'automatique : sans le champ, la détection reprend", () => {
    const manual = { ...auto, initialMoveAnchor: { time: day(30), price: 90 } };
    const { initialMoveAnchor: _removed, ...back } = manual;
    expect(resolveInitialMove(back, data, indexOf)!.direction).toBe("down");
    expect(resolveInitialMove(back, data, indexOf)!.start.y).toBe(200.5);
  });

  it("toujours avant le point 1 : ramené sur la bougie juste avant", () => {
    const dateForIndex = (i: number) => day(i);
    const p1 = { x: day(50), y: 120 };
    expect(clampInitialMoveAnchor({ time: day(40), price: 90 }, p1, indexOf, dateForIndex)).toEqual({ time: day(40), price: 90 });
    expect(clampInitialMoveAnchor({ time: day(50), price: 90 }, p1, indexOf, dateForIndex)).toEqual({ time: day(49), price: 90 });
    expect(clampInitialMoveAnchor({ time: day(60), price: 90 }, p1, indexOf, dateForIndex)).toEqual({ time: day(49), price: 90 });
    // Point 1 déplacé avant le point choisi : le tracé part de la bougie juste avant le point 1.
    const after = { ...auto, initialMoveAnchor: { time: day(55), price: 90 } };
    expect(resolveInitialMove(after, data, indexOf)!.start).toEqual({ x: day(49), y: 90 });
  });
});
