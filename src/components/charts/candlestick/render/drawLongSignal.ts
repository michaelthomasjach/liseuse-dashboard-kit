import type { RenderCandlestickChartParams } from "../interfaces/RenderCandlestickChartParams.interface";
import type { ChartCanvasStyle } from "../interfaces/ChartCanvasStyle.interface";
import type { Indicator } from "../interfaces/Indicator.interface";
import { LONG_SIGNAL_DEFAULTS, type IndicatorLongSignalPoint } from "../longSignal";
import { textPx } from "./canvasTextScale";

/** Écart entre le plus bas de la bougie et le haut de la pastille. */
const GAP = 6;

/** Rayon de la pastille L, en px (suit l'échelle du texte). */
export function longSignalRadius(): number {
  return textPx(8);
}

/** Centre vertical de la pastille sous la bougie `low`, ramené dans le panneau des prix pour qu'elle ne sorte pas du
 *  bas (ni du haut) du graphique. */
export function longSignalCenterY(lowY: number, priceHeight: number, radius: number): number {
  const y = lowY + GAP + radius;
  return Math.max(radius + 1, Math.min(priceHeight - radius - 1, y));
}

/** « Signal Long RSI/MACD/3LB » : une pastille ronde (vert par défaut) avec un L blanc sous chaque bougie marquée.
 *  Les critères s'affichent au survol (`LongSignalHoverTip`). */
export function drawLongSignal(
  ctx: CanvasRenderingContext2D,
  points: { i: number; value: IndicatorLongSignalPoint }[],
  indicator: Indicator,
  params: RenderCandlestickChartParams,
  style: ChartCanvasStyle
) {
  const { zoomedXScale, zoomedPriceScale, data, priceHeight } = params;
  const color = indicator.lsigColor ?? LONG_SIGNAL_DEFAULTS.color;
  const r = longSignalRadius();
  ctx.save();
  ctx.setLineDash([]);
  ctx.font = `700 ${textPx(10)}px ${style.fontFamily}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (const { value } of points) {
    const candle = data[value.index];
    if (!candle) continue;
    const x = zoomedXScale(value.index + 0.5);
    const y = longSignalCenterY(zoomedPriceScale(candle.low), priceHeight, r);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.fillText("L", x, y + 0.5);
  }
  ctx.restore();
}
