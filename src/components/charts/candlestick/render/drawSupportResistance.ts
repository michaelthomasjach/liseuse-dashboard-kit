import type { RenderCandlestickChartParams } from "../interfaces/RenderCandlestickChartParams.interface";
import type { ChartCanvasStyle } from "../interfaces/ChartCanvasStyle.interface";
import type { TrendLineDrawing } from "../interfaces/TrendLineDrawing.interface";
import { lineDashArray, drawDrawingText } from "../drawingRender";
import { FILL_ALPHA } from "../drawingFills";
import { srBand, srSegments } from "../supportResistance";

/** Canal, ligne horizontale ou demi-droite en mode « Support / résistance automatique » : chaque morceau du tracé prend
 *  la couleur de hausse là où les bougies clôturent au-dessus (support), celle de baisse là où elles clôturent en
 *  dessous (résistance), et garde sa couleur tant qu'aucune bougie n'est sortie de la zone. Au-delà de la dernière
 *  bougie, le dernier état continue. */
export function drawSupportResistance(
  ctx: CanvasRenderingContext2D,
  dr: TrendLineDrawing,
  params: RenderCandlestickChartParams,
  style: ChartCanvasStyle,
): void {
  const { dims, zoomedPriceScale, zoomedXScale, data, indexForDate, hoveredDrawingId, upColorOverride, downColorOverride } = params;
  const own = dr.color ?? style.colorAccent;
  const up = upColorOverride ?? style.colorUp;
  const down = downColorOverride ?? style.colorDown;
  const isChannel = dr.lineType === "channel";

  let xa: number, xb: number;
  if (dr.lineType === "horizontal") {
    xa = 0;
    xb = dims.boundedWidth;
  } else if (dr.lineType === "ray") {
    xa = zoomedXScale(indexForDate(dr.x1) + 0.5);
    xb = dims.boundedWidth;
  } else {
    const a = zoomedXScale(indexForDate(dr.x1) + 0.5);
    const b = zoomedXScale(indexForDate(dr.x2) + 0.5);
    xa = Math.min(a, b);
    xb = Math.max(a, b);
  }
  const yA = zoomedPriceScale(dr.y1);
  const yB = isChannel ? zoomedPriceScale(dr.y1 + (dr.channelOffset ?? 0)) : yA;

  const { lo, hi } = srBand(dr);
  const closes = data.map((d) => d.close);
  const segments = srSegments(closes, lo, hi, 0, closes.length - 1);
  const colorOf = (s: (typeof segments)[number]["state"]) => (s === "support" ? up : s === "resistance" ? down : own);

  ctx.save();
  ctx.lineWidth = (dr.strokeWidth ?? 1.5) + (hoveredDrawingId === dr.id ? 1 : 0);
  segments.forEach((seg, k) => {
    const left = k === 0 ? -Infinity : zoomedXScale(seg.from);
    const right = k === segments.length - 1 ? Infinity : zoomedXScale(seg.to + 1);
    const from = Math.max(xa, left);
    const to = Math.min(xb, right);
    if (to <= from) return;
    const color = colorOf(seg.state);
    if (isChannel) {
      ctx.save();
      ctx.globalAlpha = FILL_ALPHA;
      ctx.fillStyle = color;
      ctx.fillRect(from, Math.min(yA, yB), to - from, Math.abs(yB - yA));
      ctx.restore();
    }
    ctx.strokeStyle = color;
    ctx.setLineDash(lineDashArray(dr));
    ctx.beginPath();
    ctx.moveTo(from, yA);
    ctx.lineTo(to, yA);
    if (isChannel) {
      ctx.moveTo(from, yB);
      ctx.lineTo(to, yB);
    }
    ctx.stroke();
    if (isChannel && dr.channelMedian !== false) {
      ctx.save();
      ctx.setLineDash([6, 4]);
      ctx.globalAlpha *= 0.8;
      ctx.beginPath();
      ctx.moveTo(from, (yA + yB) / 2);
      ctx.lineTo(to, (yA + yB) / 2);
      ctx.stroke();
      ctx.restore();
    }
  });
  ctx.restore();

  const lastColor = colorOf(segments.length ? segments[segments.length - 1].state : null);
  if (dr.text) drawDrawingText(ctx, dr, xa, yA, xb, yA, lastColor, style.fontFamily, isChannel ? [xa, yB, xb, yB] : undefined);
}
