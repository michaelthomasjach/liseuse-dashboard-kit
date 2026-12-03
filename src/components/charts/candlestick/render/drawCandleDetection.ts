import { textPx } from "./canvasTextScale";
import type { RenderCandlestickChartParams } from "../interfaces/RenderCandlestickChartParams.interface";
import type { ChartCanvasStyle } from "../interfaces/ChartCanvasStyle.interface";
import type { IndicatorCandleMatch } from "../interfaces/IndicatorCandleMatch.interface";
import { drawPillLabel } from "../drawingRender";
import { PILL_HEIGHT } from "../tagPlacement";
import { candleDetectionTag, candleMatchesOf } from "../candleDetection";
import { getIndicatorLanguage } from "../indicatorLanguage";

/** Écart entre la bougie et le premier tag, puis entre deux tags empilés. */
const FIRST_GAP = 6;
const STACK_GAP = 2;
/** Sous cette largeur de bougie (px), un tag déborderait sur les voisines : un point de couleur à la place. */
const MIN_STEP_FOR_TAGS = 9;

/** « Détection de bougies » : un tag arrondi (le même que les autres figures du kit, `drawPillLabel`) par figure,
 *  avec son abréviation dans la langue de l'interface, sous le plus bas pour une figure haussière, au-dessus du plus
 *  haut pour une baissière ou neutre (doji). Plusieurs figures sur la même bougie s'empilent en s'éloignant d'elle.
 *  Le nom complet s'affiche au survol de la bougie (`ChartHoverBadges`). */
export function drawCandleDetectionMatches(
  ctx: CanvasRenderingContext2D,
  points: { i: number; value: IndicatorCandleMatch }[],
  params: RenderCandlestickChartParams,
  style: ChartCanvasStyle
) {
  const { zoomedXScale, zoomedPriceScale, data } = params;
  const { colorUp, colorDown, colorMuted, colorBg, fontFamily } = style;
  const language = getIndicatorLanguage();
  const step = Math.abs(zoomedXScale(1) - zoomedXScale(0));
  const dense = step < MIN_STEP_FOR_TAGS;
  for (const { value } of points) {
    const candle = data[value.index];
    if (!candle) continue;
    const x = zoomedXScale(value.index + 0.5);
    let above = 0;
    let below = 0;
    for (const match of candleMatchesOf(value)) {
      const color = match.direction === "bullish" ? colorUp : match.direction === "bearish" ? colorDown : colorMuted;
      const under = match.direction === "bullish";
      const rank = under ? below++ : above++;
      const edge = zoomedPriceScale(under ? candle.low : candle.high);
      if (dense) {
        const y = edge + (under ? 1 : -1) * (FIRST_GAP + rank * 6);
        ctx.save();
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(x, y, 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        continue;
      }
      const offset = FIRST_GAP + textPx(PILL_HEIGHT) / 2 + rank * (textPx(PILL_HEIGHT) + STACK_GAP);
      drawPillLabel(ctx, x, edge + (under ? offset : -offset), candleDetectionTag(match.type, language), color, colorBg, fontFamily, "center", colorBg);
    }
  }
}
