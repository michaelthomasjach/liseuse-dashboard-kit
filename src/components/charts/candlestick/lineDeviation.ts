import type { TrendLineDrawing } from "./interfaces/TrendLineDrawing.interface";
import { lineDashArray } from "./drawingRender";

/** Tracés qui acceptent une « Déviation » : ligne de tendance, ligne étendue, ligne horizontale, demi-droite. */
export const DEVIATION_LINE_TYPES = new Set(["", "extended", "horizontal", "ray"]);

export function supportsDeviation(dr: Pick<TrendLineDrawing, "lineType" | "valueAxis">): boolean {
  return DEVIATION_LINE_TYPES.has(dr.lineType ?? "") && (!dr.valueAxis || dr.valueAxis === "price");
}

/** Déviation par défaut quand on l'active : 0,5 % du prix de la ligne. */
export function defaultDeviation(dr: Pick<TrendLineDrawing, "y1" | "y2">): number {
  const price = Math.abs((dr.y1 + dr.y2) / 2);
  return Math.round((price * 0.005 || 0.01) * 10000) / 10000;
}

/** Écart de prix appliqué de part et d'autre de la ligne, ou 0 si l'option est éteinte. */
export function deviationOf(dr: TrendLineDrawing): number {
  if (!dr.deviationOn || !supportsDeviation(dr)) return 0;
  const d = dr.deviation ?? defaultDeviation(dr);
  return Number.isFinite(d) && d > 0 ? d : 0;
}

/** Nouvelle déviation après le glisser d'une poignée : distance de prix entre le pointeur et la ligne centrale. */
export function deviationFromDrag(centrePrice: number, pointerPrice: number): number {
  return Math.round(Math.max(Math.abs(pointerPrice - centrePrice), 1e-4) * 10000) / 10000;
}

/** Tirets des deux lignes de déviation : leur propre style s'il est choisi, sinon celui de la ligne centrale. */
export function deviationDashArray(dr: TrendLineDrawing): number[] {
  return dr.deviationLineStyle ? lineDashArray({ ...dr, lineStyle: dr.deviationLineStyle, dashed: undefined }) : lineDashArray(dr);
}

/** Épaisseur des deux lignes de déviation : la leur si elle est choisie, sinon celle de la ligne centrale. */
export function deviationLineWidthOf(dr: TrendLineDrawing, centreWidth: number): number {
  return dr.deviationLineWidth && dr.deviationLineWidth > 0 ? dr.deviationLineWidth : centreWidth;
}
