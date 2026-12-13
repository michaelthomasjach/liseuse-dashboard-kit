import { describe, expect, it } from "vitest";
import { computeColorRunStats, heikinAshiDirection, type RunDirection } from "./runStats";

const seq = (s: string): RunDirection[] => [...s].map((c) => (c === "+" ? 1 : -1));

describe("computeColorRunStats", () => {
  it("liste vide : aucune série, pas de série en cours", () => {
    expect(computeColorRunStats([])).toEqual({
      up: { count: 0, mean: 0, median: 0, max: 0 },
      down: { count: 0, mean: 0, median: 0, max: 0 },
      current: null,
    });
  });

  it("une seule série : elle est en cours, rien n'est encore terminé", () => {
    const r = computeColorRunStats(seq("+++"));
    expect(r.up.count).toBe(0);
    expect(r.down.count).toBe(0);
    expect(r.current).toEqual({ direction: 1, length: 3 });
  });

  it("compte les séries terminées de chaque sens et met la dernière à part", () => {
    // ++ / --- / + / - / ++++ / -- (en cours)
    const r = computeColorRunStats(seq("++---+-++++--"));
    expect(r.up).toEqual({ count: 3, mean: 7 / 3, median: 2, max: 4 });
    expect(r.down).toEqual({ count: 2, mean: 2, median: 2, max: 3 });
    expect(r.current).toEqual({ direction: -1, length: 2 });
  });

  it("la série en cours n'entre pas dans la moyenne, la médiane ni le maximum", () => {
    // + / - / +++ / -------- (en cours, plus longue que toutes les autres)
    const r = computeColorRunStats(seq("+-+++--------"));
    expect(r.down).toEqual({ count: 1, mean: 1, median: 1, max: 1 });
    expect(r.up).toEqual({ count: 2, mean: 2, median: 2, max: 3 });
    expect(r.current).toEqual({ direction: -1, length: 8 });
  });

  it("médiane d'un nombre pair de séries : moyenne des deux du milieu", () => {
    // + / - / ++ / - / +++ / - / ++++ / - (en cours)
    const r = computeColorRunStats(seq("+-++-+++-++++-"));
    expect(r.up).toEqual({ count: 4, mean: 2.5, median: 2.5, max: 4 });
    expect(r.down).toEqual({ count: 3, mean: 1, median: 1, max: 1 });
    expect(r.current).toEqual({ direction: -1, length: 1 });
  });
});

describe("heikinAshiDirection", () => {
  it("haussière quand la clôture n'est pas sous l'ouverture", () => {
    expect(heikinAshiDirection({ open: 1, close: 2 })).toBe(1);
    expect(heikinAshiDirection({ open: 2, close: 2 })).toBe(1);
    expect(heikinAshiDirection({ open: 2, close: 1 })).toBe(-1);
  });
});
