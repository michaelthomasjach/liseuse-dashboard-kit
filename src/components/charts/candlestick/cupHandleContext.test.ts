import { describe, expect, it } from "vitest";
import type { Candle } from "./interfaces/Candle.interface";
import type { TrendLineDrawing } from "./interfaces/TrendLineDrawing.interface";
import { EXIT_ODDS, exitOdds, patternBreakoutDirection, PATTERN_CONTEXT_TYPES, patternPointCount, resolveInitialMove } from "./patternContext";
import { patternTarget, targetProjectionOn } from "./patternTargets";

const DAY = 86_400_000;
const t0 = Date.UTC(2026, 0, 1);
const day = (i: number) => new Date(t0 + i * DAY);
const indexOf = (d: Date) => Math.round((d.getTime() - t0) / DAY);

/** Tasse avec anse posée à la bougie `at` : bord 120, fond 100, anse 114, sortie 121. */
const cup = (at: number, flip = false): TrendLineDrawing => {
  const y = (v: number) => (flip ? 240 - v : v);
  return {
    id: "cup",
    lineType: "cupHandle",
    x1: day(at),
    y1: y(120),
    x2: day(at + 10),
    y2: y(100),
    extraPoints: [
      { x: day(at + 20), y: y(120) },
      { x: day(at + 24), y: y(114) },
      { x: day(at + 28), y: y(121) },
    ],
  } as TrendLineDrawing;
};

describe("tasse avec anse : contexte et objectif", () => {
  it("a son mouvement initial et ses probabilités, sur ses 5 points", () => {
    expect(PATTERN_CONTEXT_TYPES.has("cupHandle")).toBe(true);
    expect(patternPointCount("cupHandle")).toBe(5);
  });

  it("casse vers le haut ; tracée à l'envers, vers le bas", () => {
    expect(patternBreakoutDirection(cup(0))).toBe("up");
    expect(patternBreakoutDirection(cup(0, true))).toBe("down");
  });

  it("probabilités de Bulkowski (5 % d'échec) selon le sens du mouvement initial ; aucune pour la tasse inversée", () => {
    expect(EXIT_ODDS.cupHandle).toBe(95);
    expect(exitOdds(cup(0), "up")!.text).toBe("Retournement 5 % · Continuation 95 %");
    expect(exitOdds(cup(0), "down")!.text).toBe("Retournement 95 % · Continuation 5 %");
    expect(exitOdds(cup(0), null)!.text).toBe("Sortie baissière 5 % · haussière 95 %");
    expect(exitOdds(cup(0, true), "up")).toBeNull();
  });

  it("objectif théorique : profondeur de la tasse reportée au-dessus du bord, affiché par défaut", () => {
    const dr = cup(0);
    expect(targetProjectionOn(dr)).toBe(true);
    expect(targetProjectionOn({ ...dr, targetProjection: false })).toBe(false);
    const target = patternTarget(dr, indexOf)!;
    expect(target.base).toBe(120);
    expect(target.levels[0]!.price).toBe(140);
  });

  it("mouvement initial : détecté avant A, ou depuis le point placé à la main", () => {
    // Montée de 80 à 120 sur 40 bougies, puis la tasse à partir de la bougie 40.
    const data: Candle[] = Array.from({ length: 70 }, (_, i) => {
      const c = i <= 40 ? 80 + i : 110;
      return { date: day(i), open: c, high: c + 0.5, low: c - 0.5, close: c, volume: 0 };
    });
    const auto = resolveInitialMove(cup(40), data, indexOf)!;
    expect(auto.direction).toBe("up");
    expect(auto.end).toEqual({ x: day(40), y: 120 });
    const manual = resolveInitialMove({ ...cup(40), initialMoveAnchor: { time: day(20), price: 130 } }, data, indexOf)!;
    expect(manual).toMatchObject({ start: { x: day(20), y: 130 }, direction: "down" });
  });
});
