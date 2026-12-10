import type { RenderCandlestickChartParams } from "../interfaces/RenderCandlestickChartParams.interface";
import type { ChartCanvasStyle } from "../interfaces/ChartCanvasStyle.interface";
import type { TrendLineDrawing } from "../interfaces/TrendLineDrawing.interface";
import { lineDashArray, drawDrawingText } from "../drawingRender";
import { FILL_ALPHA } from "../drawingFills";
import { srBand, srColorsOf, srSegments } from "../supportResistance";
import { deviationDashArray, deviationLineWidthOf, deviationOf } from "../lineDeviation";
import { effectiveExtendOf } from "../drawingGeometry";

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
  const { support: up, resistance: down } = srColorsOf(dr, upColorOverride ?? style.colorUp, downColorOverride ?? style.colorDown);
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
    // Ligne de tendance tracée à l'horizontale : prolongée à gauche / à droite comme dans le rendu normal.
    if (!isChannel) {
      const extend = effectiveExtendOf(dr);
      if (extend === "left" || extend === "both") xa = 0;
      if (extend === "right" || extend === "both") xb = dims.boundedWidth;
    }
  }
  // Ligne seule avec « Déviation » : une zone entre ± l'écart, la ligne centrale tracée pleine au milieu.
  const dev = isChannel ? 0 : deviationOf(dr);
  const yA = zoomedPriceScale(isChannel ? dr.y1 : dr.y1 + dev);
  const yB = isChannel ? zoomedPriceScale(dr.y1 + (dr.channelOffset ?? 0)) : zoomedPriceScale(dr.y1 - dev);
  const isBand = isChannel || dev > 0;
  const yCentre = zoomedPriceScale(dr.y1);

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
    if (isBand) {
      ctx.save();
      ctx.globalAlpha = FILL_ALPHA;
      ctx.fillStyle = color;
      ctx.fillRect(from, Math.min(yA, yB), to - from, Math.abs(yB - yA));
      ctx.restore();
    }
    ctx.strokeStyle = color;
    ctx.setLineDash(lineDashArray(dr));
    ctx.beginPath();
    // Ligne centrale (avec déviation) ou bords du canal / ligne seule, au style du dessin.
    if (dev > 0) {
      ctx.moveTo(from, yCentre);
      ctx.lineTo(to, yCentre);
    } else {
      ctx.moveTo(from, yA);
      ctx.lineTo(to, yA);
      if (isBand) {
        ctx.moveTo(from, yB);
        ctx.lineTo(to, yB);
      }
    }
    ctx.stroke();
    if (dev > 0) {
      // Les deux lignes de déviation, à leur propre style et épaisseur.
      ctx.save();
      ctx.setLineDash(deviationDashArray(dr));
      ctx.lineWidth = deviationLineWidthOf(dr, ctx.lineWidth);
      ctx.beginPath();
      ctx.moveTo(from, yA);
      ctx.lineTo(to, yA);
      ctx.moveTo(from, yB);
      ctx.lineTo(to, yB);
      ctx.stroke();
      ctx.restore();
    }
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
  if (dr.text) drawDrawingText(ctx, dr, xa, dev > 0 ? yCentre : yA, xb, dev > 0 ? yCentre : yA, lastColor, style.fontFamily, isChannel ? [xa, yB, xb, yB] : undefined);
}
