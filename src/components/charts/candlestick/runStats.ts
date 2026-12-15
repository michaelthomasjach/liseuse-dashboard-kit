/**
 * Statistiques des séries de bougies de même couleur (Line Break, Renko, Heikin Ashi) : combien de briques ou de
 * bougies transformées se suivent dans le même sens avant un retournement. Calculées sur la suite transformée, jamais
 * sur les bougies d'origine. La dernière série, pas encore terminée, est donnée à part et n'entre ni dans la moyenne,
 * ni dans la médiane, ni dans le maximum, ni dans le nombre de séries.
 */

/** Sens d'une brique ou d'une bougie transformée : 1 haussière (verte), -1 baissière (rouge). */
export type RunDirection = 1 | -1;

/** Amplitude en points des séries terminées d'un sens : écart de prix, en valeur absolue, entre l'ouverture de la
 *  première brique (ou bougie) de la série et la clôture de la dernière. */
export interface RunPointsStats {
  mean: number;
  median: number;
  max: number;
}

/** Séries terminées d'un sens. `count` à 0 : aucune série terminée, les autres valeurs valent alors 0. `points` n'est
 *  donné que si les prix des briques ont été fournis à `computeColorRunStats`. */
export interface RunSideStats {
  count: number;
  mean: number;
  median: number;
  max: number;
  points?: RunPointsStats;
}

export interface ColorRunStats {
  up: RunSideStats;
  down: RunSideStats;
  /** Série en cours (la dernière), `null` sur une suite vide. `points` : chemin parcouru depuis son début (valeur
   *  absolue), seulement si les prix ont été fournis. */
  current: { direction: RunDirection; length: number; points?: number } | null;
}

/** Ouverture et clôture d'une brique ou d'une bougie transformée. */
export interface RunPriceRange {
  open: number;
  close: number;
}

function summary(values: number[]): { mean: number; median: number; max: number } {
  if (values.length === 0) return { mean: 0, median: 0, max: 0 };
  const sorted = [...values].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  const median = sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  const sum = sorted.reduce((s, n) => s + n, 0);
  return { mean: sum / sorted.length, median, max: sorted[sorted.length - 1] };
}

function sideStats(lengths: number[], points: number[] | null): RunSideStats {
  const side: RunSideStats = { count: lengths.length, ...summary(lengths) };
  if (points) side.points = summary(points);
  return side;
}

/**
 * Séries d'une suite de sens (dans l'ordre du temps). `ranges` (facultatif, même longueur que `directions`) :
 * l'ouverture et la clôture de chaque brique, pour l'amplitude en points des séries (`points`).
 */
export function computeColorRunStats(directions: readonly RunDirection[], ranges?: readonly RunPriceRange[]): ColorRunStats {
  const withPoints = ranges !== undefined && ranges.length === directions.length;
  const up: number[] = [];
  const down: number[] = [];
  const upPts: number[] = [];
  const downPts: number[] = [];
  let dir: RunDirection | null = null;
  let length = 0;
  let startOpen = 0;
  let lastClose = 0;
  for (let i = 0; i < directions.length; i++) {
    const d = directions[i];
    if (d === dir) {
      length++;
      if (withPoints) lastClose = ranges[i].close;
      continue;
    }
    if (dir !== null) {
      (dir === 1 ? up : down).push(length);
      if (withPoints) (dir === 1 ? upPts : downPts).push(Math.abs(lastClose - startOpen));
    }
    dir = d;
    length = 1;
    if (withPoints) {
      startOpen = ranges[i].open;
      lastClose = ranges[i].close;
    }
  }
  const current: ColorRunStats["current"] =
    dir === null ? null : withPoints ? { direction: dir, length, points: Math.abs(lastClose - startOpen) } : { direction: dir, length };
  return {
    up: sideStats(up, withPoints ? upPts : null),
    down: sideStats(down, withPoints ? downPts : null),
    current,
  };
}

/** Sens d'une bougie Heikin Ashi : haussière quand la clôture n'est pas sous l'ouverture (comme son dessin). */
export function heikinAshiDirection(c: { open: number; close: number }): RunDirection {
  return c.close >= c.open ? 1 : -1;
}
