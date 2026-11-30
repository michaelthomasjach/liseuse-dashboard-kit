import type { RenderCandlestickChartParams } from "../interfaces/RenderCandlestickChartParams.interface";
import type { ChartCanvasStyle } from "../interfaces/ChartCanvasStyle.interface";
import type { DataPoint } from "../interfaces/DataPoint.interface";
import type { TrendLineDrawing } from "../interfaces/TrendLineDrawing.interface";
import { allPointsOf } from "../drawingGeometry";
import { lineDashArray, drawDrawingText } from "../drawingRender";
import { FILL_ALPHA } from "../drawingFills";
import { FILLED_SHAPE_TYPES, HIGHLIGHTER_ALPHA, HIGHLIGHTER_WIDTH, SHAPE_LINE_TYPES, circleRadius, ellipseParams, shapeOutline, thicknessOf, type Pt } from "../shapeGeometry";

/** Trace le contour d'une forme dans le chemin courant (cercle et ellipse en arcs natifs, le reste en ligne brisée). */
function tracePath(ctx: CanvasRenderingContext2D, lineType: string, pts: Pt[]): boolean {
  const [a, b, c] = pts;
  if (!a || !b) return false;
  ctx.beginPath();
  if (lineType === "circle") {
    ctx.arc(a.x, a.y, circleRadius(a, b), 0, Math.PI * 2);
    return true;
  }
  if (lineType === "ellipse") {
    const e = ellipseParams(a, b, c ? thicknessOf(a, b, c) : 0);
    ctx.ellipse(e.cx, e.cy, Math.max(0.5, e.rx), Math.max(0.5, e.ry), e.rotation, 0, Math.PI * 2);
    return true;
  }
  const outline = shapeOutline(lineType, pts);
  if (!outline || outline.points.length < 2) return false;
  outline.points.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  if (outline.closed) ctx.closePath();
  return true;
}

/** Peint une forme : remplissage léger (formes pleines), puis le trait ; le surligneur en trait épais translucide. */
function paintShape(
  ctx: CanvasRenderingContext2D,
  lineType: string,
  pts: Pt[],
  o: { color: string; fill?: string; width: number; dash: number[]; hovered: boolean; preview?: boolean }
) {
  ctx.save();
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  if (lineType === "highlighter") {
    if (pts.length < 2) {
      ctx.restore();
      return;
    }
    ctx.globalAlpha = HIGHLIGHTER_ALPHA + (o.hovered ? 0.1 : 0);
    ctx.strokeStyle = o.color;
    ctx.lineWidth = o.width;
    ctx.beginPath();
    pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.stroke();
    ctx.restore();
    return;
  }
  if (!tracePath(ctx, lineType, pts)) {
    ctx.restore();
    return;
  }
  if (FILLED_SHAPE_TYPES.has(lineType) && !(lineType === "triangle" && pts.length < 3)) {
    ctx.globalAlpha = o.preview ? FILL_ALPHA * 0.7 : FILL_ALPHA;
    ctx.fillStyle = o.fill ?? o.color;
    ctx.fill();
  }
  ctx.globalAlpha = o.preview ? 0.8 : 1;
  ctx.strokeStyle = o.color;
  ctx.lineWidth = o.width + (o.hovered ? 1 : 0);
  ctx.setLineDash(o.dash);
  ctx.stroke();
  ctx.restore();
}

/** Les formes de l'onglet « Formes » (voir shapeGeometry.ts), puis la forme en cours de pose : la vraie forme suit le
 *  pointeur dès le deuxième point (cercle, ellipse, rectangle orientable, arc, courbes, triangle). */
export function drawShapeDrawings(ctx: CanvasRenderingContext2D, params: RenderCandlestickChartParams, style: ChartCanvasStyle) {
  const { visibleDrawings, zoomedXScale, zoomedPriceScale, indexForDate, hoveredDrawingId } = params;
  const toScreen = (p: DataPoint): Pt => ({ x: zoomedXScale(indexForDate(p.x) + 0.5), y: zoomedPriceScale(p.y) });
  for (const dr of visibleDrawings) {
    if (!SHAPE_LINE_TYPES.has(dr.lineType ?? "")) continue;
    const pts = shapePoints(dr).map(toScreen);
    const color = dr.color ?? style.colorAccent;
    const width = dr.lineType === "highlighter" ? (dr.strokeWidth ?? HIGHLIGHTER_WIDTH) : (dr.strokeWidth ?? 1.5);
    paintShape(ctx, dr.lineType!, pts, { color, fill: dr.fillColor, width, dash: lineDashArray(dr), hovered: hoveredDrawingId === dr.id });
    if (dr.text && pts.length >= 2) {
      const outline = shapeOutline(dr.lineType!, pts);
      const xs = (outline?.points ?? pts).map((p) => p.x);
      const ys = (outline?.points ?? pts).map((p) => p.y);
      const left = Math.min(...xs);
      const right = Math.max(...xs);
      const top = Math.min(...ys);
      const bottom = Math.max(...ys);
      drawDrawingText(ctx, dr, left, top, right, top, color, style.fontFamily, [left, bottom, right, bottom]);
    }
  }
}

/** Points d'une forme dans l'ordre du tracé : le surligneur, tracé à main levée comme le pinceau, va de x1/y1 à x2/y2
 *  par ses échantillons (voir allPointsOf) ; les autres x1/y1, x2/y2 puis extraPoints. */
export function shapePoints(dr: TrendLineDrawing): DataPoint[] {
  return allPointsOf(dr);
}

/** Aperçu de la forme en cours de pose : les points déjà placés et le pointeur comme point suivant. Rend false si
 *  l'outil n'est pas une forme (l'appelant garde alors son aperçu générique). */
export function drawShapePreview(
  ctx: CanvasRenderingContext2D,
  params: RenderCandlestickChartParams,
  style: ChartCanvasStyle,
  placed: DataPoint[],
  cursor: DataPoint
): boolean {
  const tool = params.activeTool ?? "";
  if (!SHAPE_LINE_TYPES.has(tool) || tool === "highlighter") return false;
  const { zoomedXScale, zoomedPriceScale, indexForDate } = params;
  const toScreen = (p: DataPoint): Pt => ({ x: zoomedXScale(indexForDate(p.x) + 0.5), y: zoomedPriceScale(p.y) });
  const pts = [...placed, cursor].map(toScreen);
  const color = params.pendingToolStyle?.color ?? style.colorAccent;
  // Deux points posés sur une forme qui en attend trois : l'axe (ellipse, rectangle orientable) ou la corde (arc,
  // courbe, triangle) seule, en pointillés, jusqu'au pointeur.
  if (pts.length === 2 && tool !== "circle") {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.75;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    ctx.lineTo(pts[1].x, pts[1].y);
    ctx.stroke();
    ctx.restore();
    return true;
  }
  // Double courbe à 3 points sur 4 : la courbe passe déjà par le premier contrôle.
  paintShape(ctx, tool, pts, { color, width: 1.5, dash: [], hovered: false, preview: true });
  if (tool === "circle") {
    // Le rayon, en pointillés, du centre au pointeur.
    ctx.save();
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.6;
    ctx.setLineDash([3, 4]);
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    ctx.lineTo(pts[1].x, pts[1].y);
    ctx.stroke();
    ctx.restore();
  }
  return true;
}

/** Trait en cours du surligneur (geste de glisser, comme le pinceau). */
export function drawHighlighterPreview(ctx: CanvasRenderingContext2D, params: RenderCandlestickChartParams, style: ChartCanvasStyle, points: DataPoint[]) {
  const { zoomedXScale, zoomedPriceScale, indexForDate } = params;
  const pts = points.map((p) => ({ x: zoomedXScale(indexForDate(p.x) + 0.5), y: zoomedPriceScale(p.y) }));
  const color = params.pendingToolStyle?.color ?? style.colorAccent;
  paintShape(ctx, "highlighter", pts, { color, width: HIGHLIGHTER_WIDTH, dash: [], hovered: false });
}
