import type { RenderCandlestickChartParams } from "../interfaces/RenderCandlestickChartParams.interface";
import type { ChartCanvasStyle } from "../interfaces/ChartCanvasStyle.interface";
import type { TrendLineDrawing } from "../interfaces/TrendLineDrawing.interface";
import { regressionChannel } from "../regressionTrend";
import { FILL_ALPHA } from "../drawingFills";
import { lineDashArray } from "../drawingRender";
import { textPx } from "./canvasTextScale";

/** « Régression linéaire » : droite des moindres carrés sur les bougies entre les deux dates du dessin, canal haut et
 *  canal bas à N écarts types, chacun rempli de sa teinte, prolongés à droite si demandé (`extend`), et le R de Pearson
 *  près du début. Recalculé à chaque dessin : il suit les bougies et l'unité de temps affichées. */
export function drawRegressionTrend(ctx: CanvasRenderingContext2D, dr: TrendLineDrawing, params: RenderCandlestickChartParams, style: ChartCanvasStyle) {
  const { data, dims, zoomedXScale, zoomedPriceScale, hoveredDrawingId } = params;
  const reg = regressionChannel(dr, data);
  if (!reg) return;
  const baseColor = dr.color ?? style.colorAccent;
  const upColor = dr.regressionUpColor ?? baseColor;
  const downColor = dr.regressionDownColor ?? baseColor;
  const width = (dr.strokeWidth ?? 1.5) + (hoveredDrawingId === dr.id ? 1 : 0);
  // De la première bougie couverte à la dernière, ou jusqu'au bord droit (« Prolonger les lignes »).
  const iStart = reg.from;
  const extendRight = dr.extend === "right" || dr.extend === "both";
  const iEnd = extendRight ? Math.max(reg.to, zoomedXScale.invert(dims.boundedWidth) - 0.5) : reg.to;
  const xAt = (i: number) => zoomedXScale(i + 0.5);
  const yAt = (i: number, dev: number) => zoomedPriceScale(reg.baseAt(i) + dev * reg.stdev);
  const x1 = xAt(iStart);
  const x2 = xAt(iEnd);
  const useUpper = dr.regressionUseUpper !== false;
  const useLower = dr.regressionUseLower !== false;

  const band = (dev: number, color: string) => {
    ctx.save();
    ctx.globalAlpha = FILL_ALPHA;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x1, yAt(iStart, 0));
    ctx.lineTo(x2, yAt(iEnd, 0));
    ctx.lineTo(x2, yAt(iEnd, dev));
    ctx.lineTo(x1, yAt(iStart, dev));
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(1, width - 0.5);
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(x1, yAt(iStart, dev));
    ctx.lineTo(x2, yAt(iEnd, dev));
    ctx.stroke();
    ctx.restore();
  };
  if (useUpper) band(reg.upperDev, upColor);
  if (useLower) band(reg.lowerDev, downColor);

  // Droite de base, par-dessus les deux bandes ; tiretée par défaut, comme la médiane d'un canal.
  ctx.save();
  ctx.strokeStyle = baseColor;
  ctx.lineWidth = width;
  ctx.setLineDash(dr.lineStyle || dr.dashed ? lineDashArray(dr) : [6, 4]);
  ctx.beginPath();
  ctx.moveTo(x1, yAt(iStart, 0));
  ctx.lineTo(x2, yAt(iEnd, 0));
  ctx.stroke();
  ctx.restore();

  if (dr.regressionPearson !== false) {
    const lowestDev = useLower ? Math.min(0, reg.lowerDev) : 0;
    const ly = yAt(iStart, lowestDev) + 14;
    ctx.save();
    ctx.font = `600 ${textPx(10)}px ${style.fontFamily}`;
    ctx.fillStyle = baseColor;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(`R de Pearson : ${reg.pearsonR.toFixed(2).replace(".", ",")}`, x1, Math.min(ly, dims.height));
    ctx.restore();
  }
}
