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

describe("computeColorRunStats avec les prix (amplitude en points)", () => {
  // Briques de 10 points qui s'enchaînent : chaque brique s'ouvre à la clôture de la précédente.
  const bricks = (s: string, start = 100) => {
    let price = start;
    return [...s].map((c) => {
      const open = price;
      price += c === "+" ? 10 : -10;
      return { open, close: price };
    });
  };

  it("amplitude des séries terminées de chaque sens et chemin de la série en cours", () => {
    // ++++ (40) / -- (20) / +++ (30) / --- (30) / ++ (20, en cours)
    const s = "++++--+++---++";
    const r = computeColorRunStats(seq(s), bricks(s));
    expect(r.up).toEqual({ count: 2, mean: 3.5, median: 3.5, max: 4, points: { mean: 35, median: 35, max: 40 } });
    expect(r.down).toEqual({ count: 2, mean: 2.5, median: 2.5, max: 3, points: { mean: 25, median: 25, max: 30 } });
    expect(r.current).toEqual({ direction: 1, length: 2, points: 20 });
  });

  it("amplitude de l'ouverture de la première brique à la clôture de la dernière, briques de tailles inégales", () => {
    // Three Line Break : lignes de hauteurs différentes, retournement qui s'ouvre sous la clôture précédente.
    const dirs: RunDirection[] = [1, 1, -1, -1, 1];
    const ranges = [
      { open: 100, close: 103 },
      { open: 103, close: 110 },
      { open: 103, close: 98 },
      { open: 98, close: 90.5 },
      { open: 98, close: 101 },
    ];
    const r = computeColorRunStats(dirs, ranges);
    expect(r.up.points).toEqual({ mean: 10, median: 10, max: 10 });
    expect(r.down.points).toEqual({ mean: 12.5, median: 12.5, max: 12.5 });
    expect(r.current).toEqual({ direction: 1, length: 1, points: 3 });
  });

  it("sans prix (ou longueurs différentes) : pas de champ points", () => {
    const r = computeColorRunStats(seq("+-+"), bricks("+-"));
    expect(r.up.points).toBeUndefined();
    expect(r.current).toEqual({ direction: 1, length: 1 });
  });

  it("aucune série terminée : amplitudes à 0, série en cours mesurée", () => {
    const s = "---";
    const r = computeColorRunStats(seq(s), bricks(s));
    expect(r.down).toEqual({ count: 0, mean: 0, median: 0, max: 0, points: { mean: 0, median: 0, max: 0 } });
    expect(r.current).toEqual({ direction: -1, length: 3, points: 30 });
  });
});

describe("heikinAshiDirection", () => {
  it("haussière quand la clôture n'est pas sous l'ouverture", () => {
    expect(heikinAshiDirection({ open: 1, close: 2 })).toBe(1);
    expect(heikinAshiDirection({ open: 2, close: 2 })).toBe(1);
    expect(heikinAshiDirection({ open: 2, close: 1 })).toBe(-1);
  });
});
