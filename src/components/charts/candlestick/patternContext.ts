import type { Candle } from "./interfaces/Candle.interface";
import type { TrendLineDrawing } from "./interfaces/TrendLineDrawing.interface";
import { bottomPatternLevels } from "./patternTargets";

type P = { x: Date; y: number };

/** Figures qui affichent leur mouvement initial et leurs probabilités de sortie. */
export const PATTERN_CONTEXT_TYPES = new Set(["headShoulders", "doubleBottom", "tripleBottom", "cupHandle"]);

/** La tendance qui précède le point 1 d'une figure : de son dernier pivot significatif jusqu'au point 1. */
export interface InitialMove {
  /** Le pivot (plus haut ou plus bas) où commence la phase. */
  start: P;
  /** Le point 1 de la figure. */
  end: P;
  direction: "up" | "down";
}

/** Nombre de bougies examinées au plus avant le point 1. */
const MAX_LOOKBACK = 300;
/** Au moins autant de bougies avant le point 1, sinon pas de mouvement initial. */
const MIN_BARS = 3;
/** Amplitude d'un pivot significatif, en part de la hauteur de la figure. */
const PIVOT_THRESHOLD_RATIO = 0.5;

const pointsOf = (dr: TrendLineDrawing): P[] => [{ x: dr.x1, y: dr.y1 }, { x: dr.x2, y: dr.y2 }, ...(dr.extraPoints ?? [])];

/** Nombre de points d'une figure chartiste. */
export function patternPointCount(lineType: TrendLineDrawing["lineType"]): number {
  return lineType === "doubleBottom" || lineType === "cupHandle" ? 5 : 7;
}

/**
 * Le mouvement initial d'une figure : un zigzag sur les bougies qui précèdent le point 1 (au plus `MAX_LOOKBACK`), dont
 * le seuil de retournement vaut la moitié de la hauteur de la figure, le point 1 servant de dernière bougie. La phase
 * part du dernier pivot confirmé et va jusqu'au point 1 ; son sens est celui du zigzag à ce moment-là. `null` quand les
 * bougies manquent (moins de `MIN_BARS` avant le point 1) ou qu'aucun mouvement n'atteint le seuil.
 * `indexOf` rend la position d'une date dans `data`.
 */
export function detectInitialMove(data: readonly Candle[], points: readonly P[], indexOf: (d: Date) => number): InitialMove | null {
  if (points.length < 2 || data.length === 0) return null;
  const p1 = points[0]!;
  const i1 = Math.min(data.length, Math.round(indexOf(p1.x)));
  const s = Math.max(0, i1 - MAX_LOOKBACK);
  if (i1 - s < MIN_BARS) return null;
  const ys = points.map((p) => p.y);
  const threshold = (Math.max(...ys) - Math.min(...ys)) * PIVOT_THRESHOLD_RATIO;
  if (!(threshold > 0)) return null;

  const bars: { high: number; low: number; date: Date }[] = data.slice(s, i1).map((c) => ({ high: c.high, low: c.low, date: c.date }));
  bars.push({ high: p1.y, low: p1.y, date: p1.x });

  let dir: 0 | 1 | -1 = 0;
  let hi = { y: bars[0]!.high, x: bars[0]!.date };
  let lo = { y: bars[0]!.low, x: bars[0]!.date };
  let pivot: P | null = null;
  for (const b of bars) {
    if (dir >= 0 && b.high > hi.y) hi = { y: b.high, x: b.date };
    if (dir <= 0 && b.low < lo.y) lo = { y: b.low, x: b.date };
    if (dir !== -1 && hi.y - b.low >= threshold) {
      // Repli d'au moins le seuil depuis le plus haut : le plus haut devient un pivot, la phase baissière commence.
      pivot = hi;
      dir = -1;
      lo = { y: b.low, x: b.date };
    } else if (dir !== 1 && b.high - lo.y >= threshold) {
      // Rebond d'au moins le seuil depuis le plus bas : le plus bas devient un pivot, la phase haussière commence.
      pivot = lo;
      dir = 1;
      hi = { y: b.high, x: b.date };
    }
  }
  if (!pivot || dir === 0) return null;
  return { start: pivot, end: p1, direction: dir === 1 ? "up" : "down" };
}

/** Index de poignée (`handleEndpointPointerDown`) du point de départ du mouvement initial, hors des points du dessin. */
export const INITIAL_MOVE_HANDLE_INDEX = -1;

/**
 * Ramène un point de départ choisi à la main avant le point 1 : s'il tombe sur la bougie du point 1 ou après, il est
 * posé sur la bougie juste avant (`dateForIndex(i1 - 1)`). `indexOf` rend la position d'une date dans les bougies.
 */
export function clampInitialMoveAnchor(
  anchor: { time: Date; price: number },
  p1: P,
  indexOf: (d: Date) => number,
  dateForIndex: (i: number) => Date
): { time: Date; price: number } {
  const time = new Date(anchor.time);
  const i1 = Math.round(indexOf(p1.x));
  if (Math.round(indexOf(time)) < i1) return { time, price: anchor.price };
  return { time: dateForIndex(i1 - 1), price: anchor.price };
}

/**
 * Le mouvement initial affiché d'une figure : depuis le point de départ choisi à la main (`initialMoveAnchor`) s'il y
 * en a un, sinon la détection automatique (`detectInitialMove`). Le sens d'un point choisi se déduit de sa position :
 * hausse s'il est plus bas que le point 1, baisse sinon. Un point qui ne serait plus avant le point 1 (le point 1 a été
 * déplacé depuis) est ramené sur la bougie juste avant ; sans bougie avant, pas de mouvement initial.
 */
export function resolveInitialMove(dr: TrendLineDrawing, data: readonly Candle[], indexOf: (d: Date) => number): InitialMove | null {
  const points = pointsOf(dr).slice(0, patternPointCount(dr.lineType));
  const anchor = dr.initialMoveAnchor;
  if (!anchor) return detectInitialMove(data, points, indexOf);
  const p1 = points[0]!;
  let x = new Date(anchor.time);
  if (Number.isNaN(x.getTime())) return detectInitialMove(data, points, indexOf);
  const i1 = Math.round(indexOf(p1.x));
  if (Math.round(indexOf(x)) >= i1) {
    const before = data[Math.min(data.length, i1) - 1];
    if (!before) return null;
    x = before.date;
  }
  return { start: { x, y: anchor.price }, end: p1, direction: anchor.price < p1.y ? "up" : "down" };
}

/** Sens de cassure attendu d'une figure, d'après son orientation : un sommet (ETE, double / triple top) casse vers le
 *  bas, un creux (ETE inversée, double / triple bottom) vers le haut. */
export function patternBreakoutDirection(dr: TrendLineDrawing): "up" | "down" {
  const pts = pointsOf(dr);
  if (dr.lineType === "headShoulders") {
    const [, , t1, head, t2] = pts;
    return head!.y > (t1!.y + t2!.y) / 2 ? "down" : "up";
  }
  // Tasse avec anse : le fond (B) sous le bord (A / C) casse vers le haut ; tracée à l'envers (tasse inversée), vers le bas.
  if (dr.lineType === "cupHandle") {
    const [a, b, c] = pts;
    return b!.y < Math.max(a!.y, c!.y) ? "up" : "down";
  }
  return bottomPatternLevels(pts, patternPointCount(dr.lineType)).bottom ? "up" : "down";
}

/**
 * Probabilité (en %) que le prix sorte de la figure dans son sens de cassure attendu (vers le bas pour un sommet, vers
 * le haut pour un creux). Le reste est la sortie de l'autre côté. Chiffres de Thomas N. Bulkowski ; aucune ventilation
 * selon la tendance qui précède la figure n'a été trouvée : le même chiffre global vaut quel que soit le mouvement
 * initial, qui décide seulement s'il s'agit d'un retournement ou d'une continuation.
 *
 * Note : thepatternsite.com refuse les lecteurs automatiques (HTTP 403) ; les chiffres des pages du site ont été
 * relevés via les pages qui les citent (indiquées) et sont à recouper avec l'ouvrage.
 */
export const EXIT_ODDS = {
  // ETE (sommet) : 19 % d'échec « break-even » (moins de 5 % de baisse après la cassure de la ligne de cou), plus de
  // 2 800 cas. Bulkowski, https://thepatternsite.com/hst.html (statistiques du 26/08/2020), cité par
  // https://www.snappchart.app/blog/pattern-library/head-and-shoulders-pattern → 100 − 19 = 81.
  headShouldersTop: 81,
  // ETE inversée (creux) : 11 % d'échec, 3 197 cas. Bulkowski, https://thepatternsite.com/hsb.html, cité par
  // https://www.snappchart.app/blog/pattern-library/head-and-shoulders-pattern → 100 − 11 = 89.
  headShouldersBottom: 89,
  // Double creux : « unconfirmed double bottoms fail 44% of the time ». Bulkowski, Chart Patterns: After the Buy
  // (Wiley, 2016, marchés haussiers), cité par Brenda Jubin, investing.com, 10/07/2016,
  // https://www.investing.com/analysis/bulkowski,-chart-patterns:-after-the-buy-200140936 → 100 − 44 = 56.
  doubleBottom: 56,
  // Double sommet : « unconfirmed double tops fail 53% of the time ». Même source → 100 − 53 = 47.
  doubleTop: 47,
  // Triple creux : 13 % d'échec « break-even », plus de 2 500 cas. Bulkowski, https://thepatternsite.com/tb.html
  // (statistiques du 27/08/2020), cité par https://chartscout.io/triple-bottom-pattern-crypto → 100 − 13 = 87.
  tripleBottom: 87,
  // Triple sommet : 25 % d'échec « break-even », 1 964 cas, cassures baissières. Bulkowski,
  // https://thepatternsite.com/tt.html (statistiques du 27/08/2020), cité par
  // https://chartscout.io/triple-top-pattern-crypto → 100 − 25 = 75.
  tripleTop: 75,
  // Tasse avec anse (cassures haussières, marché haussier) : 5 % d'échec « break-even » (moins de 5 % de hausse après
  // la cassure), 913 cas. Bulkowski, https://thepatternsite.com/cup.html (mise à jour du 25/07/2025), cité par
  // https://www.luxalgo.com/blog/cup-and-handle-pattern-success-rates-explained/ → 100 − 5 = 95. Même mesure que les
  // triples creux et sommets. Rien de publié et vérifiable n'a été trouvé pour la tasse inversée : pas de chiffre pour
  // elle (voir `breakoutOdds`).
  cupHandle: 95,
} as const;

/** La probabilité de sortie dans le sens attendu pour ce dessin (voir `EXIT_ODDS`) ; `null` sans statistique publiée
 *  (tasse avec anse inversée). */
export function breakoutOdds(dr: TrendLineDrawing): number | null {
  const down = patternBreakoutDirection(dr) === "down";
  if (dr.lineType === "cupHandle") return down ? null : EXIT_ODDS.cupHandle;
  if (dr.lineType === "headShoulders") return down ? EXIT_ODDS.headShouldersTop : EXIT_ODDS.headShouldersBottom;
  if (dr.lineType === "doubleBottom") return down ? EXIT_ODDS.doubleTop : EXIT_ODDS.doubleBottom;
  return down ? EXIT_ODDS.tripleTop : EXIT_ODDS.tripleBottom;
}

export interface ExitOdds {
  /** Probabilité d'une sortie qui retourne le mouvement initial (null sans mouvement initial). */
  reversal: number | null;
  continuation: number | null;
  /** Texte du tag. */
  text: string;
}

/**
 * Probabilités de sortie de chaque côté. Avec un mouvement initial : la cassure attendue est un retournement si elle
 * va contre lui, une continuation si elle va dans son sens (une ETE dans un mouvement baissier signale ainsi plutôt une
 * continuation baissière). Sans mouvement initial : les deux sens de sortie.
 */
export function exitOdds(dr: TrendLineDrawing, trend: "up" | "down" | null): ExitOdds | null {
  const p = breakoutOdds(dr);
  if (p === null) return null;
  const breakout = patternBreakoutDirection(dr);
  if (!trend) {
    const [down, up] = breakout === "down" ? [p, 100 - p] : [100 - p, p];
    return { reversal: null, continuation: null, text: `Sortie baissière ${down} % · haussière ${up} %` };
  }
  const reversal = trend !== breakout ? p : 100 - p;
  return { reversal, continuation: 100 - reversal, text: `Retournement ${reversal} % · Continuation ${100 - reversal} %` };
}
