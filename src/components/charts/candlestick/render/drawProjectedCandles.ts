import type { RenderCandlestickChartParams } from "../interfaces/RenderCandlestickChartParams.interface";
import type { ChartCanvasStyle } from "../interfaces/ChartCanvasStyle.interface";
import type { Candle } from "../interfaces/Candle.interface";
import { textPx } from "./canvasTextScale";

/** Les bougies projetées (outil « Bougies futures ») sont-elles dessinées ici plutôt que par le passage normal des
 *  bougies ? Oui pour les bougies, les barres et le Heikin Ashi ; la ligne de clôture, le Renko et le Line Break les
 *  gardent dans leur tracé habituel (seule la séparation « Projection » les signale). */
export function projectedCandlesDrawnApart(params: RenderCandlestickChartParams): number | null {
  const from = params.projection?.from;
  if (from === null || from === undefined) return null;
  const mode = params.chartDisplayMode;
  return mode === "candle" || mode === "heikinAshi" || mode === "bar" ? from : null;
}

/**
 * Bougies futures : corps à demi transparents bordés de tirets, mèches atténuées, aux couleurs haussière et baissière
 * du thème — visiblement différentes des vraies bougies sans changer de code couleur. Une bougie verte si la clôture
 * est au-dessus de l'ouverture, rouge sinon, comme les autres.
 */
export function drawProjectedCandles(ctx: CanvasRenderingContext2D, params: RenderCandlestickChartParams, style: ChartCanvasStyle) {
  const from = projectedCandlesDrawnApart(params);
  if (from === null) return;
  const { visible, zoomedXScale, zoomedPriceScale, candleWidth, chartDisplayMode, heikinAshiCandles } = params;
  const { colorCandleUp, colorCandleDown, colorText, colorBg, isEink } = style;
  const ha = chartDisplayMode === "heikinAshi" ? heikinAshiCandles : null;
  const valueAt = (i: number, d: Candle): Candle => (ha ? (ha[i] ?? d) : d);
  const width = Math.max(1, candleWidth);
  ctx.save();
  // Segment sélectionné : fond teinté de la couleur d'accent sur ses colonnes, sur la hauteur des prix (pas de contour).
  const sel = params.projection?.selected;
  if (sel) {
    const x0 = zoomedXScale(sel.start);
    const x1 = zoomedXScale(sel.end + 1);
    ctx.globalAlpha = isEink ? 0.12 : 0.1;
    ctx.fillStyle = isEink ? colorText : style.colorAccent;
    ctx.fillRect(Math.min(x0, x1), 0, Math.abs(x1 - x0), params.priceHeight);
    ctx.globalAlpha = 1;
  }
  for (const { d: raw, i } of visible) {
    if (i < from) continue;
    const d = valueAt(i, raw);
    const up = d.close >= d.open;
    const color = isEink ? colorText : up ? colorCandleUp : colorCandleDown;
    const cx = zoomedXScale(i + 0.5);
    ctx.setLineDash([]);
    ctx.lineWidth = 1;
    ctx.strokeStyle = color;
    if (chartDisplayMode === "bar") {
      const tick = Math.max(1, width / 2);
      ctx.globalAlpha = 0.6;
      ctx.beginPath();
      ctx.moveTo(cx, zoomedPriceScale(d.high));
      ctx.lineTo(cx, zoomedPriceScale(d.low));
      ctx.moveTo(cx - tick, zoomedPriceScale(d.open));
      ctx.lineTo(cx, zoomedPriceScale(d.open));
      ctx.moveTo(cx, zoomedPriceScale(d.close));
      ctx.lineTo(cx + tick, zoomedPriceScale(d.close));
      ctx.stroke();
      continue;
    }
    // Mèche
    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    ctx.moveTo(cx, zoomedPriceScale(d.high));
    ctx.lineTo(cx, zoomedPriceScale(d.low));
    ctx.stroke();
    // Corps
    const top = zoomedPriceScale(Math.max(d.open, d.close));
    const bottom = zoomedPriceScale(Math.min(d.open, d.close));
    const h = Math.max(1, bottom - top);
    const x = cx - width / 2;
    ctx.globalAlpha = isEink ? 1 : 0.3;
    ctx.fillStyle = isEink ? (up ? colorBg : colorText) : color;
    ctx.fillRect(x, top, width, h);
    if (width >= 3) {
      ctx.globalAlpha = 0.95;
      ctx.setLineDash(width >= 6 ? [3, 2] : [2, 1]);
      ctx.strokeRect(x + 0.5, top + 0.5, Math.max(0, width - 1), Math.max(0, h - 1));
    }
  }
  ctx.restore();
}

/** Début de la projection : un trait vertical fin en tirets sur la hauteur des prix, et le mot « Projection » en bas,
 *  discret. Dessiné quel que soit le mode d'affichage. */
export function drawProjectionStart(ctx: CanvasRenderingContext2D, params: RenderCandlestickChartParams, style: ChartCanvasStyle) {
  const projection = params.projection;
  if (!projection || projection.from === null) return;
  const { zoomedXScale, priceHeight, dims } = params;
  const x = Math.round(zoomedXScale(projection.from)) + 0.5;
  if (x < 0 || x > dims.boundedWidth) return;
  ctx.save();
  ctx.strokeStyle = style.colorMuted;
  ctx.globalAlpha = 0.7;
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(x, 0);
  ctx.lineTo(x, priceHeight);
  ctx.stroke();
  ctx.setLineDash([]);
  const size = textPx(10);
  ctx.font = `${size}px ${style.fontFamily}`;
  ctx.fillStyle = style.colorMuted;
  ctx.globalAlpha = 0.95;
  ctx.textBaseline = "bottom";
  const label = projection.label;
  const w = ctx.measureText(label).width;
  // En bas du panneau des prix (le haut porte la légende du symbole et des indicateurs), à droite du trait, sauf s'il
  // n'y a pas la place (projection au bord droit) : à gauche alors.
  const left = x + 4 + w <= dims.boundedWidth ? x + 4 : x - 4 - w;
  ctx.fillText(label, left, priceHeight - 4);
  ctx.restore();
}

/** Le trait « Projection » dans les panneaux sous les prix (volume, indicateurs) : `bands` en px du tracé. */
export function drawProjectionStartInBands(ctx: CanvasRenderingContext2D, params: RenderCandlestickChartParams, style: ChartCanvasStyle, bands: { top: number; height: number }[]) {
  const projection = params.projection;
  if (!projection || projection.from === null || bands.length === 0) return;
  const x = Math.round(params.zoomedXScale(projection.from)) + 0.5;
  if (x < 0 || x > params.dims.boundedWidth) return;
  ctx.save();
  ctx.strokeStyle = style.colorMuted;
  ctx.globalAlpha = 0.7;
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  for (const b of bands) {
    ctx.moveTo(x, b.top + 2);
    ctx.lineTo(x, b.top + b.height);
  }
  ctx.stroke();
  ctx.restore();
}
