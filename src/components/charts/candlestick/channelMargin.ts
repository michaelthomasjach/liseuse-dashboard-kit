import type { TrendLineDrawing } from "./interfaces/TrendLineDrawing.interface";

/** Dessins qui ont une marge d'erreur (bande de tolérance de part et d'autre de chacun de leurs deux bords). */
export const CHANNEL_MARGIN_TYPES: ReadonlySet<string> = new Set(["channel", "disjointChannel", "flatTopBottom"]);

/** Marge par défaut, en % du prix de la ligne. */
export const DEFAULT_CHANNEL_MARGIN_PCT = 0.5;
export const MIN_CHANNEL_MARGIN_PCT = 0.1;
export const MAX_CHANNEL_MARGIN_PCT = 10;

/** Marge bornée à [0,1 ; 10] %, arrondie au dixième. Absente ou invalide : la valeur par défaut. */
export function clampChannelMarginPct(pct: number | undefined): number {
  if (pct === undefined || !Number.isFinite(pct)) return DEFAULT_CHANNEL_MARGIN_PCT;
  return Math.round(Math.min(MAX_CHANNEL_MARGIN_PCT, Math.max(MIN_CHANNEL_MARGIN_PCT, pct)) * 10) / 10;
}

/** La marge du dessin, en %, ou null quand elle est éteinte ou que le dessin n'est pas un canal. */
export function channelMarginPctOf(dr: TrendLineDrawing): number | null {
  if (!CHANNEL_MARGIN_TYPES.has(dr.lineType ?? "") || dr.channelMargin !== true) return null;
  return clampChannelMarginPct(dr.channelMarginPct);
}

type Pt = { x: Date; y: number };

/** Les deux bords du canal, en date / prix, chacun de son extrémité gauche (côté x1) à sa droite (côté x2). */
export function channelEdges(dr: TrendLineDrawing): [Pt, Pt][] {
  const first: [Pt, Pt] = [
    { x: dr.x1, y: dr.y1 },
    { x: dr.x2, y: dr.y2 },
  ];
  if (dr.lineType === "channel") {
    const off = dr.channelOffset ?? 0;
    return [
      first,
      [
        { x: dr.x1, y: dr.y1 + off },
        { x: dr.x2, y: dr.y2 + off },
      ],
    ];
  }
  if (dr.lineType === "flatTopBottom" && dr.extraPoints?.length) {
    // Bord plat : horizontal au prix du 3e point, sur la même durée que le bord en pente.
    const level = dr.extraPoints[0].y;
    return [first, [{ x: dr.x1, y: level }, { x: dr.x2, y: level }]];
  }
  if (dr.lineType === "disjointChannel" && dr.extraPoints?.length === 2) {
    // extraPoints[1] fait face à x1/y1, extraPoints[0] à x2/y2 (voir TrendLineDrawing.lineType).
    const [p3, p4] = dr.extraPoints;
    return [first, [{ x: p4.x, y: p4.y }, { x: p3.x, y: p3.y }]];
  }
  return [first];
}

/** Bande de tolérance d'un bord : ses limites haute et basse à chaque extrémité, à ± `pct` % du prix du bord. */
export function marginBand(edge: [Pt, Pt], pct: number): { upper: [Pt, Pt]; lower: [Pt, Pt] } {
  const k = pct / 100;
  const at = (p: Pt, sign: 1 | -1): Pt => ({ x: p.x, y: p.y + sign * Math.abs(p.y) * k });
  return { upper: [at(edge[0], 1), at(edge[1], 1)], lower: [at(edge[0], -1), at(edge[1], -1)] };
}
