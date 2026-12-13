/**
 * Statistiques des séries de bougies de même couleur (Line Break, Renko, Heikin Ashi) : combien de briques ou de
 * bougies transformées se suivent dans le même sens avant un retournement. Calculées sur la suite transformée, jamais
 * sur les bougies d'origine. La dernière série, pas encore terminée, est donnée à part et n'entre ni dans la moyenne,
 * ni dans la médiane, ni dans le maximum, ni dans le nombre de séries.
 */

/** Sens d'une brique ou d'une bougie transformée : 1 haussière (verte), -1 baissière (rouge). */
export type RunDirection = 1 | -1;

/** Séries terminées d'un sens. `count` à 0 : aucune série terminée, les autres valeurs valent alors 0. */
export interface RunSideStats {
  count: number;
  mean: number;
  median: number;
  max: number;
}

export interface ColorRunStats {
  up: RunSideStats;
  down: RunSideStats;
  /** Série en cours (la dernière), `null` sur une suite vide. */
  current: { direction: RunDirection; length: number } | null;
}

function sideStats(lengths: number[]): RunSideStats {
  if (lengths.length === 0) return { count: 0, mean: 0, median: 0, max: 0 };
  const sorted = [...lengths].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  const median = sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  const sum = sorted.reduce((s, n) => s + n, 0);
  return { count: sorted.length, mean: sum / sorted.length, median, max: sorted[sorted.length - 1] };
}

/** Séries d'une suite de sens (dans l'ordre du temps). */
export function computeColorRunStats(directions: readonly RunDirection[]): ColorRunStats {
  const up: number[] = [];
  const down: number[] = [];
  let dir: RunDirection | null = null;
  let length = 0;
  for (const d of directions) {
    if (d === dir) {
      length++;
      continue;
    }
    if (dir !== null) (dir === 1 ? up : down).push(length);
    dir = d;
    length = 1;
  }
  return { up: sideStats(up), down: sideStats(down), current: dir === null ? null : { direction: dir, length } };
}

/** Sens d'une bougie Heikin Ashi : haussière quand la clôture n'est pas sous l'ouverture (comme son dessin). */
export function heikinAshiDirection(c: { open: number; close: number }): RunDirection {
  return c.close >= c.open ? 1 : -1;
}
