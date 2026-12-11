import type { RenderCandlestickChartParams } from "../interfaces/RenderCandlestickChartParams.interface";
import type { ChartCanvasStyle } from "../interfaces/ChartCanvasStyle.interface";
import type { Indicator } from "../interfaces/Indicator.interface";
import type { IndicatorSupertrendStrategyPoint, SupertrendStrategyTrade } from "../supertrendStrategy";
import { supertrendTradeFillRange } from "../supertrendStrategy";
import { withAlpha } from "../../../forms/colorUtils";
import { snapPixel } from "../drawingGeometry";
import { drawPillLabel } from "../drawingRender";
import { textPx } from "./canvasTextScale";

/** Couleurs de la stratégie : réglages de l'indicateur, sinon baisse / hausse / texte atténué du thème. */
export function supertrendStrategyColors(indicator: Indicator, style: ChartCanvasStyle) {
  return {
    stop: indicator.strategyStopColor ?? style.colorDown,
    target: indicator.strategyTargetColor ?? style.colorUp,
    entry: indicator.strategyEntryColor ?? style.colorMuted,
  };
}

/** « Stratégie Supertrend » : pour chaque trade visible, de l'entrée à la sortie (la dernière bougie pour le trade en
 *  cours), une zone de risque teintée (entrée → stop) et une zone d'objectif teintée (entrée → TP3), les lignes du stop,
 *  de l'entrée et des trois objectifs (vert de plus en plus franc), une coche à la bougie où chaque objectif est
 *  touché et une croix au stop touché ; sur le dernier trade, les étiquettes SL / TP1-3 avec leur prix. Fonds teintés
 *  seulement, aucune barre sur un bord. La ligne Supertrend elle-même est tracée par drawPriceCandles. */
export function drawSupertrendStrategy(
  ctx: CanvasRenderingContext2D,
  points: { i: number; value: IndicatorSupertrendStrategyPoint }[],
  indicator: Indicator,
  params: RenderCandlestickChartParams,
  style: ChartCanvasStyle,
  formatPrice: (v: number) => string
) {
  const { zoomedXScale, zoomedPriceScale, data } = params;
  const colors = supertrendStrategyColors(indicator, style);
  const opacity = Math.max(0, Math.min(100, indicator.strategyOpacity ?? 12)) / 100;
  const showLabels = indicator.strategyShowLabels ?? true;
  const trades: SupertrendStrategyTrade[] = [];
  for (const p of points) if (p.value.trade && !trades.includes(p.value.trade)) trades.push(p.value.trade);
  if (trades.length === 0) return;
  const lastTrade = points[points.length - 1]?.value.trade ?? null;
  const lastIndex = Math.max(0, data.length - 1);
  const targetAlphas = [0.55, 0.78, 1];

  ctx.save();
  ctx.setLineDash([]);
  for (const t of trades) {
    const endIndex = t.exitIndex ?? lastIndex;
    const x0 = zoomedXScale(t.entryIndex + 0.5);
    const x1 = Math.max(x0 + 2, zoomedXScale(endIndex + 0.5));
    const yEntry = snapPixel(zoomedPriceScale(t.entryPrice));
    const yStop = snapPixel(zoomedPriceScale(t.stop));
    const yTp3 = snapPixel(zoomedPriceScale(t.targets[2]));
    // Zones teintées.
    ctx.fillStyle = withAlpha(colors.stop, opacity);
    ctx.fillRect(x0, Math.min(yEntry, yStop), x1 - x0, Math.abs(yStop - yEntry));
    ctx.fillStyle = withAlpha(colors.target, opacity);
    ctx.fillRect(x0, Math.min(yEntry, yTp3), x1 - x0, Math.abs(yTp3 - yEntry));
    // Lignes.
    const line = (y: number, color: string, width: number, dash: number[] = []) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.setLineDash(dash);
      ctx.beginPath();
      ctx.moveTo(x0, y);
      ctx.lineTo(x1, y);
      ctx.stroke();
    };
    line(yEntry, colors.entry, 1, [4, 3]);
    line(yStop, colors.stop, 1.5);
    t.targets.forEach((tp, k) => line(snapPixel(zoomedPriceScale(tp)), withAlpha(colors.target, targetAlphas[k]), k === 2 ? 1.5 : 1));
    ctx.setLineDash([]);
    // Objectifs touchés (✓) et stop touché (✕), à la bougie où ils l'ont été.
    ctx.font = `700 ${textPx(11)}px ${style.fontFamily}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    t.targetHitIndex.forEach((hit, k) => {
      if (hit === null) return;
      ctx.fillStyle = colors.target;
      ctx.fillText("✓", zoomedXScale(hit + 0.5), zoomedPriceScale(t.targets[k]) + (t.side === "long" ? -7 : 7));
    });
    if (t.stopHitIndex !== null) {
      ctx.fillStyle = colors.stop;
      ctx.fillText("✕", zoomedXScale(t.stopHitIndex + 0.5), zoomedPriceScale(t.stop) + (t.side === "long" ? 7 : -7));
    }
  }
  ctx.restore();

  // Étiquettes du dernier trade visible (le trade en cours quand il l'est), au bout de ses lignes.
  if (!showLabels || !lastTrade) return;
  const xEnd = Math.max(zoomedXScale(lastTrade.entryIndex + 0.5) + 2, zoomedXScale((lastTrade.exitIndex ?? lastIndex) + 0.5));
  const labels: { price: number; text: string; color: string }[] = [
    { price: lastTrade.stop, text: `SL ${formatPrice(lastTrade.stop)}${lastTrade.stopHitIndex !== null ? " ✕" : ""}`, color: colors.stop },
    ...lastTrade.targets.map((tp, k) => ({
      price: tp,
      text: `TP${k + 1} ${formatPrice(tp)}${lastTrade.targetHitIndex[k] !== null ? " ✓" : ""}`,
      color: colors.target,
    })),
  ];
  // À gauche du bout des lignes (le trade en cours finit sur la dernière bougie, au bord de l'axe), écartées d'au moins
  // une hauteur d'étiquette quand deux niveaux sont proches.
  const gap = textPx(17) + 2;
  const placed = labels.map((l) => ({ ...l, y: zoomedPriceScale(l.price) })).sort((a, b) => a.y - b.y);
  for (let k = 1; k < placed.length; k++) if (placed[k].y - placed[k - 1].y < gap) placed[k].y = placed[k - 1].y + gap;
  for (const l of placed) drawPillLabel(ctx, xEnd, l.y, l.text, l.color, style.colorBg, style.fontFamily, "left", style.colorBg);
}

/** Remplissage entre la clôture de chaque bougie et la ligne Supertrend tant qu'un trade est actif (bornes :
 *  supertrendTradeFillRange), vert teinté à l'achat, rouge teinté à la vente (couleurs de la ligne, thème jour / nuit).
 *  Appelé avant les bougies, donc dessous, et avant les zones SL / TP. Fond teinté seulement, aucun trait. */
export function drawSupertrendStrategyTradeFill(ctx: CanvasRenderingContext2D, params: RenderCandlestickChartParams, style: ChartCanvasStyle) {
  const { visibleIndicators, zoomedXScale, zoomedPriceScale, data } = params;
  const lastIndex = Math.max(0, data.length - 1);
  for (const { indicator, points } of visibleIndicators) {
    if (indicator.kind !== "supertrendStrategy" || indicator.hidden || indicator.strategyTradeFill === false) continue;
    const opacity = Math.max(0, Math.min(100, indicator.strategyTradeFillOpacity ?? 18)) / 100;
    if (opacity === 0 || points.length === 0) continue;
    const pts = points as { i: number; value: IndicatorSupertrendStrategyPoint }[];
    const byIndex = new Map(pts.map((p) => [p.i, p.value]));
    const trades: SupertrendStrategyTrade[] = [];
    for (const p of pts) if (p.value.trade && !trades.includes(p.value.trade)) trades.push(p.value.trade);
    const up = indicator.supertrendUpColor ?? style.colorUp;
    const down = indicator.supertrendDownColor ?? style.colorDown;
    ctx.save();
    for (const t of trades) {
      const range = supertrendTradeFillRange(t, lastIndex);
      if (!range) continue;
      const seg: { x: number; yc: number; ys: number }[] = [];
      for (let i = range[0]; i <= range[1]; i++) {
        const v = byIndex.get(i);
        const bar = data[i];
        if (!v || !bar) continue;
        seg.push({ x: zoomedXScale(i + 0.5), yc: zoomedPriceScale(bar.close), ys: zoomedPriceScale(v.value) });
      }
      if (seg.length < 2) continue;
      ctx.fillStyle = withAlpha(t.side === "long" ? up : down, opacity);
      ctx.beginPath();
      seg.forEach((s, k) => (k === 0 ? ctx.moveTo(s.x, s.yc) : ctx.lineTo(s.x, s.yc)));
      for (let k = seg.length - 1; k >= 0; k--) ctx.lineTo(seg[k].x, seg[k].ys);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
}
