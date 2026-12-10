import type { TrendLineDrawing } from "./interfaces/TrendLineDrawing.interface";
import { deviationOf } from "./lineDeviation";

/** Tracés qui acceptent le mode « Support / résistance automatique » (« » : ligne de tendance). */
export const SR_AUTO_LINE_TYPES = new Set(["channel", "horizontal", "ray", "", "extended"]);

/** Le tracé est-il horizontal ? Une ligne horizontale ou une demi-droite l'est toujours ; un canal seulement si ses
 *  deux points sont au même prix (à un millionième près). */
export function isHorizontalDrawing(dr: Pick<TrendLineDrawing, "lineType" | "y1" | "y2">): boolean {
  if (dr.lineType === "horizontal" || dr.lineType === "ray") return true;
  if (!["channel", "extended", undefined, ""].includes(dr.lineType)) return false;
  const scale = Math.max(Math.abs(dr.y1), Math.abs(dr.y2), 1e-9);
  return Math.abs(dr.y1 - dr.y2) <= scale * 1e-6;
}

/** Le mode est-il actif sur ce tracé (option cochée et tracé horizontal) ? */
export function srAutoActive(dr: TrendLineDrawing): boolean {
  return !!dr.srAuto && SR_AUTO_LINE_TYPES.has(dr.lineType ?? "") && isHorizontalDrawing(dr) && (!dr.valueAxis || dr.valueAxis === "price");
}

/** Bas et haut de la zone, en prix. */
export function srBand(dr: TrendLineDrawing): { lo: number; hi: number } {
  const dev = dr.lineType === "channel" ? 0 : deviationOf(dr);
  if (dev > 0) return { lo: dr.y1 - dev, hi: dr.y1 + dev };
  const other = dr.lineType === "channel" ? dr.y1 + (dr.channelOffset ?? 0) : dr.y1;
  return { lo: Math.min(dr.y1, other), hi: Math.max(dr.y1, other) };
}

export type SrState = "support" | "resistance" | null;

export interface SrSegment {
  /** Indice de bougie (inclus) où commence le segment. */
  from: number;
  /** Indice de bougie (inclus) où il se termine. */
  to: number;
  state: SrState;
}

/** Découpe les bougies `start..end` en segments de même état : clôture au-dessus de la zone → support, en dessous →
 *  résistance, dans la zone → l'état précédent est gardé. L'état de départ se lit sur les bougies d'avant `start`. */
export function srSegments(closes: ArrayLike<number | null | undefined>, lo: number, hi: number, start: number, end: number): SrSegment[] {
  const out: SrSegment[] = [];
  let state: SrState = null;
  const last = Math.min(end, closes.length - 1);
  for (let i = 0; i <= last; i++) {
    const c = closes[i];
    if (typeof c === "number" && Number.isFinite(c)) {
      if (c > hi) state = "support";
      else if (c < lo) state = "resistance";
    }
    if (i < start) continue;
    const prev = out[out.length - 1];
    if (prev && prev.state === state) prev.to = i;
    else out.push({ from: i, to: i, state });
  }
  return out;
}

/** Couleurs du support et de la résistance : celles choisies sur le dessin, sinon celles de hausse / baisse du thème. */
export function srColorsOf(
  dr: Pick<TrendLineDrawing, "srSupportColor" | "srResistanceColor">,
  up: string,
  down: string,
): { support: string; resistance: string } {
  return { support: dr.srSupportColor || up, resistance: dr.srResistanceColor || down };
}
