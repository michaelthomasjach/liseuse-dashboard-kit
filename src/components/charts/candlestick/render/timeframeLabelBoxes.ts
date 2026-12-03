import type { RenderCandlestickChartParams } from "../interfaces/RenderCandlestickChartParams.interface";
import type { TrendLineDrawing } from "../interfaces/TrendLineDrawing.interface";
import { allPointsOf } from "../drawingGeometry";
import { showsTimeframeLabel } from "../drawingTimeframeLabel";
import { textPx } from "./canvasTextScale";

export interface TimeframeLabelBox {
  dr: TrendLineDrawing;
  text: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Marge horizontale du tag d'unité de temps : garde le texte hors des arrondis (rayon = moitié de la hauteur). */
export const TIMEFRAME_LABEL_PADDING_X = 7;
const TIMEFRAME_LABEL_HEIGHT = 14;

/**
 * Où se posent les étiquettes d'unité de temps des dessins affichés (« 30 minutes ») : au-dessus et à gauche du point
 * le plus à gauche de chaque dessin (bord gauche pour une horizontale, haut du panneau pour une verticale), gardées
 * dans le panneau. Partagé par leur rendu (drawPriceDrawings) et par les tags des figures chartistes, qui les évitent.
 */
export function timeframeLabelBoxes(ctx: CanvasRenderingContext2D, params: RenderCandlestickChartParams, fontFamily: string): TimeframeLabelBox[] {
  const { visibleDrawings, zoomedXScale, zoomedPriceScale, indexForDate, dims, priceHeight, drawingTimeframeLabel } = params;
  const labelled = visibleDrawings.filter((dr) => showsTimeframeLabel(dr, params.chartTimeframe) && (!dr.valueAxis || dr.valueAxis === "price"));
  // Rien à mesurer : surtout ne pas régler la police. Affecter `ctx.font` relance la résolution de la police à chaque
  // image, et c'était, sans aucune étiquette, l'une des plus grosses dépenses d'un repeint.
  if (labelled.length === 0) return [];
  const selected = params.selectedDrawingIds ?? [];
  const boxes: TimeframeLabelBox[] = [];
  ctx.save();
  ctx.font = `600 ${textPx(10)}px ${fontFamily}`;
  for (const dr of labelled) {
    if (!dr.timeframe) continue;
    let x: number;
    let y: number;
    if (dr.lineType === "horizontal") {
      x = 4;
      y = zoomedPriceScale(dr.y1);
    } else if (dr.lineType === "vertical") {
      x = zoomedXScale(indexForDate(dr.x1) + 0.5) + 4;
      y = 10;
    } else {
      const pts = allPointsOf(dr).map((p) => ({ x: zoomedXScale(indexForDate(p.x) + 0.5), y: zoomedPriceScale(p.y) }));
      const left = pts.reduce((a, b) => (b.x < a.x ? b : a));
      x = left.x;
      y = left.y;
    }
    // Point d'ancrage hors de l'écran (dessin sorti du cadre par le haut, le bas ou les côtés) : pas d'étiquette, plutôt
    // qu'une étiquette collée au bord du panneau, loin de son dessin. Sauf pour un dessin sélectionné : son étiquette
    // reste affichée, ramenée au bord du panneau, pour qu'on sache toujours à quelle unité de temps il appartient.
    const inView = x >= 0 && x <= dims.boundedWidth && y >= 0 && y <= priceHeight;
    if (!inView && !selected.includes(dr.id)) continue;
    const text = drawingTimeframeLabel(dr.timeframe);
    const w = ctx.measureText(text).width + TIMEFRAME_LABEL_PADDING_X * 2;
    const h = textPx(TIMEFRAME_LABEL_HEIGHT);
    // Au-dessus et à gauche du point d'ancrage, le bas de l'étiquette posé sur la ligne (moitié de son épaisseur
    // au-dessus du centre du trait), gardé dans le panneau.
    const bx = Math.max(0, Math.min(dims.boundedWidth - w, x - w - 4));
    const by = Math.max(0, Math.min(priceHeight - h, y - h - (dr.strokeWidth ?? 1.5) / 2));
    if (!Number.isFinite(bx) || !Number.isFinite(by)) continue;
    boxes.push({ dr, text, x: bx, y: by, w, h });
  }
  ctx.restore();
  return boxes;
}
