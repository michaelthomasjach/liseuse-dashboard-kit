import type { RenderCandlestickChartParams } from "../interfaces/RenderCandlestickChartParams.interface";
import type { ChartCanvasStyle } from "../interfaces/ChartCanvasStyle.interface";
import type { Candle } from "../interfaces/Candle.interface";

/** Index de la dernière bougie à `date` ou avant ; -1 si toutes sont après. */
export function lastCandleAtOrBefore(data: Candle[], date: Date): number {
  const t = date.getTime();
  let lo = 0;
  let hi = data.length - 1;
  let found = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (data[mid].date.getTime() <= t) {
      found = mid;
      lo = mid + 1;
    } else hi = mid - 1;
  }
  return found;
}

/** `CandlestickChartProps.timeMarker` : ligne verticale au bord droit de la dernière bougie à la date marquée, et fond
 *  teinté de la ligne jusqu'au bord droit du tracé (l'axe des prix), sur toute la hauteur (prix, volume, panneaux).
 *  Peint en premier, sous la grille et les bougies : les séances qui suivent se lisent par-dessus. */
export function drawTimeMarker(ctx: CanvasRenderingContext2D, params: RenderCandlestickChartParams, style: ChartCanvasStyle) {
  const { timeMarker, data, zoomedXScale, dims, plotBoundedHeight } = params;
  if (!timeMarker || data.length === 0) return;
  const index = lastCandleAtOrBefore(data, timeMarker.date);
  if (index < 0) return;
  const x = Math.round(zoomedXScale(index + 1)) + 0.5;
  if (x >= dims.boundedWidth) return;
  const color = timeMarker.color || style.colorAccent;
  const left = Math.max(0, x);
  ctx.save();
  ctx.fillStyle = color;
  ctx.globalAlpha = 0.12;
  ctx.fillRect(left, 0, dims.boundedWidth - left, plotBoundedHeight);
  if (x >= 0) {
    ctx.globalAlpha = 0.9;
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, plotBoundedHeight);
    ctx.stroke();
  }
  ctx.restore();
}
