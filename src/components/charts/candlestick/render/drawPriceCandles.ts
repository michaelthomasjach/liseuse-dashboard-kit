import type { RenderCandlestickChartParams } from "../interfaces/RenderCandlestickChartParams.interface";
import { drawTpoChart } from "./drawTpoChart";
import { drawExtraChartMode, EXTRA_CHART_MODES } from "./drawExtraChartModes";
import type { Candle } from "../interfaces/Candle.interface";
import type { CandleColorOverride } from "../interfaces/CandleColorRule.interface";
import { candleDensity, contextPixelRatio, drawDenseCandles } from "./denseCandles";
import { strokeCrossColoredLine } from "./strokeCrossColoredLine";
import type { ChartCanvasStyle } from "../interfaces/ChartCanvasStyle.interface";
import { heatmapReplacesPrice } from "./drawScriptHeatmaps";
import type { IndicatorBand } from "../interfaces/IndicatorBand.interface";
import type { IndicatorZigZagPoint } from "../interfaces/IndicatorZigZagPoint.interface";
import type { IndicatorSupertrendPoint } from "../interfaces/IndicatorSupertrendPoint.interface";
import type { IndicatorIchimokuPoint } from "../interfaces/IndicatorIchimokuPoint.interface";
import type { IndicatorGapPoint } from "../interfaces/IndicatorGapPoint.interface";
import type { IndicatorPivotPointsPoint } from "../interfaces/IndicatorPivotPointsPoint.interface";
import type { IndicatorSRLevel } from "../interfaces/IndicatorSRLevel.interface";
import type { IndicatorChandelierPoint } from "../interfaces/IndicatorChandelierPoint.interface";
import type { IndicatorPatternMatch } from "../interfaces/IndicatorPatternMatch.interface";
import type { IndicatorCandleMatch } from "../interfaces/IndicatorCandleMatch.interface";
import { snapPixel } from "../drawingGeometry";
import { drawPillLabel } from "../drawingRender";
import { supertrendGeometry } from "./supertrendGeometry";
import { indicatorCatalogEntry, defaultIndicatorColor } from "../indicatorCatalog";
import { drawCandleIcons } from "./drawCandleIcons";
import { drawIndicatorStyleRules, type StyleRulePane } from "./drawIndicatorStyleRules";
import { drawPaneSeriesOnPrice, drawVolumeOnPrice } from "./drawPriceOverlaySeries";
import { drawPatternRecognitionMatches } from "./drawPatternRecognition";
import { drawCandleRecognitionMatches } from "./drawCandleRecognition";
import { drawCandleDetectionMatches } from "./drawCandleDetection";
import { drawLongSignal } from "./drawLongSignal";
import type { IndicatorLongSignalPoint } from "../longSignal";
import { drawIndicatorBoxes, drawIndicatorZones } from "./drawIndicatorZones";
import { drawExpectedVolatility } from "./drawExpectedVolatility";
import { drawSupertrendStrategy, drawSupertrendStrategyTradeFill } from "./drawSupertrendStrategy";
import { drawMaRibbon } from "./drawMaRibbon";
import type { IndicatorMaRibbonPoint } from "../maRibbon";
import type { IndicatorSupertrendStrategyPoint } from "../supertrendStrategy";
import { drawRangeDetection } from "./drawRangeDetection";
import { drawConfluence } from "./drawConfluence";
import { drawMtfInertiaPrice } from "./drawMtfInertiaPrice";
import { drawDonchianBand } from "./drawDonchian";
import { drawSrBounce } from "./drawSrBounce";
import type { IndicatorBounceZone } from "../interfaces/IndicatorBounceZone.interface";
import type { IndicatorRangeDetectionPoint } from "../interfaces/IndicatorRangeDetectionPoint.interface";
import type { IndicatorExpectedVolatilityPoint } from "../interfaces/IndicatorExpectedVolatilityPoint.interface";
import { textPx } from "./canvasTextScale";
import { drawProjectedCandles, drawProjectionStart, projectedCandlesDrawnApart } from "./drawProjectedCandles";

// "gaps"/"parabolicSar"/"pivotPoints" are point-based (a rectangle, a dot, or a single flat
// segment all render fine on their own) rather than line-shaped like every other indicator here,
// so they're exempt from the "needs at least 2 points to draw anything" gate below.
// "patternRecognition"/"candleRecognition" join them for the same reason — a match found (or not)
// within their own recent window has nothing to do with how many points happen to be visible.
const POINT_BASED_KINDS = new Set(["confluence", "gaps", "parabolicSar", "pivotPoints", "supportResistance", "patternRecognition", "candleRecognition", "candleDetection", "longSignal", "expectedVolatility", "rangeDetection", "srBounce"]);

// A `CustomIndicatorDef.lineStyle` (script/caller-chosen) mapped to `ctx.setLineDash` — every
// built-in indicator with a fixed dash style (Ichimoku's chikou span, pivot levels,
// support/resistance) already calls setLineDash directly with its own hardcoded array; this is
// the same mechanism, just exposed as a per-series choice instead of baked into one indicator kind.
// Exported so `drawVolumeAndPanes.ts`'s own "multi" branch can reuse it rather than duplicate it.
export function applyLineStyle(ctx: CanvasRenderingContext2D, style: "solid" | "dashed" | "dotted" | undefined) {
  if (style === "dashed") ctx.setLineDash([6, 4]);
  else if (style === "dotted") ctx.setLineDash([1.5, 3]);
  else ctx.setLineDash([]);
}

// TPO's own 4-stop gradient (red → green → cyan → purple, roughly matching every real TPO tool's
// own default palette) — `t` (0 = a session's first block, 1 = its last) picked over the theme's
// own colors since it's meant to read the same "how early/late in the session" way regardless of
// light/dark/E-ink, not adapt to it the way indicator lines normally do.
const TPO_GRADIENT_STOPS: [number, number, number][] = [
  [224, 92, 110],
  [111, 174, 111],
  [79, 195, 200],
  [143, 111, 209],
];
function tpoGradientColor(t: number): string {
  const scaled = Math.min(1, Math.max(0, t)) * (TPO_GRADIENT_STOPS.length - 1);
  const i = Math.min(TPO_GRADIENT_STOPS.length - 2, Math.floor(scaled));
  const localT = scaled - i;
  const [r0, g0, b0] = TPO_GRADIENT_STOPS[i];
  const [r1, g1, b1] = TPO_GRADIENT_STOPS[i + 1];
  const r = Math.round(r0 + (r1 - r0) * localT);
  const g = Math.round(g0 + (g1 - g0) * localT);
  const b = Math.round(b0 + (b1 - b0) * localT);
  return `rgb(${r}, ${g}, ${b})`;
}

/** Phase 1 of `renderCandlestickChart`: opens the price section's own clip (left open — closed by
 *  `drawPriceDrawings`, always called right after this in the same synchronous pass, see
 *  `renderChart.ts`), then paints its gridlines, the candles themselves (or Renko/Line Break
 *  bricks, a plain close line, or TPO's histogram overlay — whichever `chartDisplayMode` is
 *  active), price-overlay indicator lines (SMA/EMA/WMA/VWAP/Bollinger), and the hover crosshair's
 *  horizontal line. */
export function drawPriceCandles(ctx: CanvasRenderingContext2D, params: RenderCandlestickChartParams, style: ChartCanvasStyle) {
  const { dims, priceHeight, zoomedPriceScale, zoomedXScale, chartDisplayMode, visible: allVisible, heikinAshiCandles, candleWidth, tpoOverlays, visibleIndicators, hovered, hoverY, data, visibleRange, renkoBricks, lineBreakBricks, overlayProjections } =
    params;
  // Bougies futures : peintes à part, avec leur propre style (drawProjectedCandles), pas dans les passes ci-dessous.
  const projectedFrom = projectedCandlesDrawnApart(params);
  const visible = projectedFrom === null ? allVisible : allVisible.filter((v) => v.i < projectedFrom);
  const realParams = projectedFrom === null ? params : { ...params, visible };
  const { colorUp, colorDown, colorBg, colorText, colorMuted, colorAccent, colorGrid, fontFamily, isEink } = style;
  const { colorCandleUp, colorCandleDown, wickWidth } = style;
  // Bougies recolorées par une règle ou un script : sorties des passes groupées par sens, peintes ensuite une couleur à
  // la fois (voir `drawRecoloredCandles`). Sans elles (le cas courant), rien ne change au chemin rapide.
  const candleColors = params.candleColors;
  // Palier de rendu au dézoom (voir denseCandles.ts) : traits seuls sous le seuil, corps sans bordure juste au-dessus.
  const density = candleDensity(zoomedXScale, contextPixelRatio(ctx), params.denseCandleThreshold);

    // Everything in price space (gridlines, candles, drawings, the price hover line) is clipped
    // to the price section's own rectangle — without this, panning/zooming the price axis could
    // push candles/drawings visually down into the volume area below, since rescaling the scale
    // doesn't clamp the pixels it produces to any particular range.
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, dims.boundedWidth, priceHeight);
    ctx.clip();

    // Drawn first, underneath everything else — mirrors ChartAxis's own grid (same `ticks(5)`
    // the SVG price axis would otherwise use), kept on canvas so it stays behind the candles
    // instead of the SVG (which paints on top of the canvas) covering them.
    // Masquable, recolorable et restylable depuis la Toile des paramètres (`horzGridVisible`, `colorGridH`, `gridDashH`).
    if (style.horzGridVisible !== false) {
    ctx.save();
    ctx.strokeStyle = style.colorGridH ?? colorGrid;
    ctx.lineWidth = style.gridWidth;
    ctx.setLineDash(style.gridDashH ?? style.gridDash);
    for (const tick of zoomedPriceScale.ticks(5)) {
      const y = snapPixel(zoomedPriceScale(tick));
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(dims.boundedWidth, y);
      ctx.stroke();
    }
    ctx.restore();
    }

    // Indicateurs de zones (bandes de temps fournies par l'application) : sous les bougies, comme un fond.
    drawIndicatorZones(ctx, params, style);
    // Rectangles fournis par l'application (`CustomIndicatorDef.draw: "boxes"`) : sous les bougies aussi.
    drawIndicatorBoxes(ctx, params, style);

    // Volume affiché sur le graphique des prix (paramètres du panneau Volume) : barres en bas, sous les bougies.
    drawVolumeOnPrice(ctx, params, style);

    // Stratégie Supertrend : remplissage clôture / ligne pendant chaque trade, sous les bougies et les zones SL / TP.
    drawSupertrendStrategyTradeFill(ctx, params, style);

    // The "0%" baseline while comparing against a symbol overlay (see compareMode/
    // overlayProjections) — every overlay projects onto the same mainReference price, so any one
    // of them gives the level. A solid, slightly darker line (colorMuted, not the dashed
    // colorGrid above) since this one's a meaningful reference threshold, not just a scale tick.
    if (overlayProjections.length > 0) {
      const y = snapPixel(zoomedPriceScale(overlayProjections[0].mainReference));
      ctx.save();
      ctx.strokeStyle = colorMuted;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(dims.boundedWidth, y);
      ctx.stroke();
      ctx.restore();
    }

    // A liquidity map that paints the whole pane opaque has already covered the price series, and
    // drawing it underneath would be dark ink on a dark ground. The map's own trade trail is what
    // stands in for it — see `heatmapReplacesPrice`. Everything else in this pass (gridlines above,
    // indicators and overlays below) still draws: the map replaces the candles, not the chart.
    if (params.priceSeriesHidden || heatmapReplacesPrice(params)) {
      // nothing (prix masqués : les indicateurs et dessins restent)
    } else if (chartDisplayMode === "tpo") {
      drawTpoChart(ctx, realParams, style);
    } else if (EXTRA_CHART_MODES.has(chartDisplayMode)) {
      drawExtraChartMode(ctx, realParams, style);
    } else if (chartDisplayMode === "line") {
      // A plain close-price line, same treatment as the light area fill under an indicator
      // band (globalAlpha 0.08) rather than a fully opaque fill, so gridlines/drawings under it
      // stay legible.
      if (visible.length > 0) {
        // Onglet « Bougies » → Ligne de clôture : couleur, épaisseur, style, remplissage (uni ou dégradé, ou aucun).
        const lt = style.chartTypes?.line;
        const lineColor = lt?.color ?? colorAccent;
        ctx.save();
        if (lt?.strokeGradient) {
          // Dégradé vertical sur le trait : du point le plus haut de la courbe visible à son point le plus bas.
          let yTop = Infinity;
          let yBottom = -Infinity;
          for (const { d } of visible) {
            const y = zoomedPriceScale(d.close);
            if (y < yTop) yTop = y;
            if (y > yBottom) yBottom = y;
          }
          if (!(yBottom > yTop)) yBottom = yTop + 1;
          const strokeGradient = ctx.createLinearGradient(0, yTop, 0, yBottom);
          strokeGradient.addColorStop(0, lt.strokeGradient.top);
          strokeGradient.addColorStop(1, lt.strokeGradient.bottom);
          ctx.strokeStyle = strokeGradient;
        } else {
          ctx.strokeStyle = lineColor;
        }
        ctx.lineWidth = lt?.width ?? 1.5;
        ctx.setLineDash(lt?.dash ?? []);
        ctx.beginPath();
        visible.forEach(({ d, i }, k) => {
          const x = zoomedXScale(i + 0.5);
          const y = zoomedPriceScale(d.close);
          if (k === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.stroke();
        if (visible.length > 1 && lt?.fill === true) {
          ctx.lineTo(zoomedXScale(visible[visible.length - 1].i + 0.5), priceHeight);
          ctx.lineTo(zoomedXScale(visible[0].i + 0.5), priceHeight);
          ctx.closePath();
          if (lt?.gradient) {
            // Du haut de la courbe (son point le plus haut à l'écran) jusqu'au bas du panneau des prix.
            let top = priceHeight;
            for (const { d } of visible) top = Math.min(top, zoomedPriceScale(d.close));
            const gradient = ctx.createLinearGradient(0, Math.max(0, top), 0, priceHeight);
            gradient.addColorStop(0, lt.top ?? colorWithAlpha(lineColor, 0.35));
            gradient.addColorStop(1, lt.bottom ?? colorWithAlpha(lineColor, 0));
            ctx.fillStyle = gradient;
          } else if (lt?.fillColor) {
            ctx.fillStyle = lt.fillColor;
          } else {
            ctx.globalAlpha = 0.08;
            ctx.fillStyle = lineColor;
          }
          ctx.fill();
        }
        ctx.restore();
        // Ligne de clôture : une bougie recolorée devient un point de sa couleur sur la ligne.
        if (candleColors) drawRecoloredCloseDots(ctx, params, candleColors);
      }
    } else if (chartDisplayMode === "renko" || chartDisplayMode === "lineBreak") {
      // Bricks are positioned on the *existing* index-based X scale (see PriceBrick's own
      // comment) rather than a dedicated brick-index axis, so they zoom/pan in lockstep with
      // everything else instead of needing a parallel scale threaded through the whole file.
      const bricks = chartDisplayMode === "renko" ? renkoBricks : lineBreakBricks;
      const rangeStart = Math.max(0, visibleRange.start - 2);
      const rangeEnd = Math.min(data.length, visibleRange.end + 2);
      for (let bi = 0; bi < bricks.length; bi++) {
        const brick = bricks[bi];
        if (brick.endIndex < rangeStart || brick.startIndex > rangeEnd) continue;
        const up = brick.direction > 0;
        const bt = chartDisplayMode === "renko" ? style.chartTypes?.renko : style.chartTypes?.lineBreak;
        const hueColor = (up ? bt?.up : bt?.down) ?? (up ? colorCandleUp : colorCandleDown);
        const brickBorder = (up ? bt?.borderUp : bt?.borderDown) ?? hueColor;
        // A brick's own `startIndex` is set to the *previous* brick's `endIndex` (see
        // computeRenkoBricks/computeLineBreakBricks) — both bricks legitimately claim that same
        // candle when it's the one that confirmed the earlier brick AND kicked off this one, so
        // rendering both from that literal index doubled up one full candle-slot's width of
        // overlap at every single transition, painting the new brick's color over part of the
        // old one. Bumped forward by one slot here (render-only — the stored index driving the
        // price math is untouched) whenever that overlap actually applies, i.e. never for the
        // very first brick and never for one of several bricks confirmed within the same candle
        // (startIndex === endIndex there already renders as a single deliberate 1-slot sliver).
        const prevBrick = bi > 0 ? bricks[bi - 1] : null;
        const sharesBoundaryWithPrev = prevBrick !== null && brick.startIndex === prevBrick.endIndex && brick.startIndex !== brick.endIndex;
        const renderStartIndex = sharesBoundaryWithPrev ? brick.startIndex + 1 : brick.startIndex;
        const x1 = zoomedXScale(renderStartIndex);
        const x2 = zoomedXScale(brick.endIndex + 1);
        const top = zoomedPriceScale(Math.max(brick.open, brick.close));
        const bottom = zoomedPriceScale(Math.min(brick.open, brick.close));
        const inset = Math.min(1.5, (x2 - x1) / 4);
        const rectX = x1 + inset;
        const rectWidth = Math.max(1, x2 - x1 - inset * 2);
        const rectHeight = Math.max(1, bottom - top);

        ctx.lineWidth = 1;
        ctx.fillStyle = isEink ? (up ? colorBg : colorText) : hueColor;
        ctx.strokeStyle = isEink ? colorText : brickBorder;
        ctx.fillRect(rectX, top, rectWidth, rectHeight);
        ctx.strokeRect(rectX, top, rectWidth, rectHeight);
      }
    } else if ((chartDisplayMode === "bar" && density === "dense") || ((chartDisplayMode === "candle" || chartDisplayMode === "heikinAshi") && density !== "normal" && !(isEink && density === "thin"))) {
      // Fort dézoom (bougies, Heikin Ashi, barres) : traits nets du plus bas au plus haut, ou corps sans bordure au
      // palier intermédiaire. Les couleurs conditionnelles s'appliquent comme au rendu normal. E-ink : une seule encre,
      // le trait prend la couleur du texte ; son palier intermédiaire garde le rendu creux/plein normal.
      const ha = chartDisplayMode === "heikinAshi" ? heikinAshiCandles : null;
      const typeColors = chartDisplayMode === "bar" ? style.chartTypes?.bar : ha ? style.chartTypes?.ha : undefined;
      const hue = (d: Candle) =>
        isEink ? colorText : d.close >= d.open ? (typeColors?.up ?? colorCandleUp) : (typeColors?.down ?? colorCandleDown);
      drawDenseCandles(ctx, density as "thin" | "dense", visible, (i, d) => (ha ? ha[i] : d), zoomedXScale, zoomedPriceScale, {
        body: (i, d) => candleColors?.get(i)?.body ?? hue(ha ? ha[i] : d),
        wick: (i, d) => candleColors?.get(i)?.wick ?? hue(ha ? ha[i] : d),
      });
    } else if (chartDisplayMode === "bar") {
      // OHLC bars: a vertical high-low line with the open ticking left and the close ticking
      // right. The oldest notation there is, and still the most honest at density — a bar carries
      // the same four numbers a candle does in about a third of the ink, so a screen that turns
      // into a wall of overlapping bodies stays readable as bars.
      // Half the candle's own width per side, floored at a pixel: at the zoom levels where bars
      // earn their keep the ticks are what still distinguishes one bar from the next, and a tick
      // rounded away to nothing turns the whole thing into a bare range line.
      const tick = Math.max(1, candleWidth / 2);
      const bars = style.chartTypes?.bar;
      ctx.lineWidth = bars?.width ?? wickWidth;
      // One path per direction, stroked once, rather than one stroke (and one colour change) per
      // bar: the same pixels, a handful of draw calls instead of hundreds — what keeps a pan at
      // full frame rate on a phone.
      for (const side of [true, false]) {
        ctx.beginPath();
        for (const { d, i } of visible) {
          if (d.close >= d.open !== side) continue;
          if (candleColors?.has(i)) continue;
          const cx = zoomedXScale(i + 0.5);
          ctx.moveTo(cx, zoomedPriceScale(d.high));
          ctx.lineTo(cx, zoomedPriceScale(d.low));
          const openY = zoomedPriceScale(d.open);
          ctx.moveTo(cx - tick, openY);
          ctx.lineTo(cx, openY);
          const closeY = zoomedPriceScale(d.close);
          ctx.moveTo(cx, closeY);
          ctx.lineTo(cx + tick, closeY);
        }
        // E-ink has one ink and cannot code direction by hue — but a bar already says its
        // direction by where its two ticks sit, which is exactly why this notation survives on
        // paper. So it simply draws in the text colour there rather than inventing a fallback.
        ctx.strokeStyle = isEink ? colorText : side ? (bars?.up ?? colorCandleUp) : (bars?.down ?? colorCandleDown);
        ctx.stroke();
      }
      if (candleColors) drawRecoloredCandles(ctx, realParams, candleColors, "bar", null, bars?.width ?? wickWidth);
    } else {
      // "candle"/"heikinAshi" (same candle body/wick drawing, just fed transformed OHLC values
      // that stay 1:1 with `data`'s own indices).
      const useHA = chartDisplayMode === "heikinAshi" && heikinAshiCandles;
      // Heikin Ashi : ses propres couleurs (onglet « Bougies »), à défaut celles des bougies.
      const hat = useHA ? style.chartTypes?.ha : undefined;
      const hollowBodies = !useHA && !isEink && style.chartTypes?.hollow === true;
      // Grouped by direction: every wick of one colour in a single path, then every body as
      // rectangles of a single path filled and outlined once. Each body still covers its own wick,
      // as when they were drawn candle by candle, but with four draw calls per direction instead of
      // three per candle (and no colour change per candle) — the candles were the largest part of
      // each repaint while panning.
      for (const side of [true, false]) {
        const hueColor = (side ? hat?.up : hat?.down) ?? (side ? colorCandleUp : colorCandleDown);
        ctx.beginPath();
        for (const { d: rawD, i } of visible) {
          const d = useHA ? heikinAshiCandles![i] : rawD;
          if (d.close >= d.open !== side || candleColors?.has(i)) continue;
          const cx = zoomedXScale(i + 0.5);
          if (hollowBodies) {
            // Corps creux : la mèche s'arrête au corps au lieu de le traverser.
            ctx.moveTo(cx, zoomedPriceScale(d.high));
            ctx.lineTo(cx, zoomedPriceScale(Math.max(d.open, d.close)));
            ctx.moveTo(cx, zoomedPriceScale(Math.min(d.open, d.close)));
            ctx.lineTo(cx, zoomedPriceScale(d.low));
            continue;
          }
          ctx.moveTo(cx, zoomedPriceScale(d.high));
          ctx.lineTo(cx, zoomedPriceScale(d.low));
        }
        ctx.lineWidth = wickWidth;
        ctx.strokeStyle = isEink ? colorText : ((side ? (hat?.wickUp ?? style.colorWickUp) : (hat?.wickDown ?? style.colorWickDown)) ?? hueColor);
        ctx.stroke();
      }
      for (const side of [true, false]) {
        const hueColor = (side ? hat?.up : hat?.down) ?? (side ? colorCandleUp : colorCandleDown);
        ctx.beginPath();
        for (const { d: rawD, i } of visible) {
          const d = useHA ? heikinAshiCandles![i] : rawD;
          if (d.close >= d.open !== side || candleColors?.has(i)) continue;
          const cx = zoomedXScale(i + 0.5);
          const bodyTop = zoomedPriceScale(Math.max(d.open, d.close));
          const bodyBottom = zoomedPriceScale(Math.min(d.open, d.close));
          ctx.rect(cx - candleWidth / 2, bodyTop, candleWidth, Math.max(1, bodyBottom - bodyTop));
        }
        ctx.lineWidth = 1;
        // E-ink can't code up/down by hue, so it falls back to the standard hollow/filled OHLC convention.
        // Bougies creuses (interrupteur du menu des types) : corps transparent, la bordure garde la couleur.
        ctx.fillStyle = isEink ? (side ? colorBg : colorText) : hueColor;
        ctx.strokeStyle = isEink ? colorText : ((side ? (hat?.borderUp ?? style.colorBorderUp) : (hat?.borderDown ?? style.colorBorderDown)) ?? hueColor);
        if (!hollowBodies) ctx.fill();
        ctx.stroke();
      }
      if (candleColors) drawRecoloredCandles(ctx, realParams, candleColors, "candle", useHA ? heikinAshiCandles : null, wickWidth);
    }
    if (!params.priceSeriesHidden && chartDisplayMode !== "tpo" && !heatmapReplacesPrice(params)) drawProjectedCandles(ctx, params, style);
    drawProjectionStart(ctx, params, style);

    // "tpo" is an overlay indicator (like S/R or Pivot Points), not a chartDisplayMode — drawn
    // here, before the generic visibleIndicators loop below (which explicitly skips it, see its
    // own comment), so it layers over the candles just drawn but under every other overlay.
    // One profile per session (see computeTPOSessionProfiles' own doc) per active "tpo"
    // indicator, each drawn against its *own* bars, growing rightward from that session's own
    // left edge — but NOT one shared time-based column per block across every row (that draws a
    // zigzag tracing price over time, not a real TPO profile). A real TPO/Market Profile lays
    // each price ROW out on its own: every block that touched that row appends its own letter to
    // that row's own left-aligned run, in chronological order, *independently* of what any other
    // row is doing — a row many blocks lingered at reaches further right than one only a couple
    // passed through. That per-row accumulation is what produces the classic "lying bell curve"
    // silhouette (wide through the middle, narrow at the extremes), not a diagonal.
    for (const overlay of tpoOverlays) {
      for (const session of overlay.profiles) {
        const { rows, blocks, pocRow, vahRow, valRow } = session;
        const x0 = zoomedXScale(session.startIndex);
        const sessionWidth = Math.max(1, zoomedXScale(session.endIndex + 1) - x0);

        const rowLetters: { label: string; color: string }[][] = rows.map(() => []);
        blocks.forEach((block, bi) => {
          const color = tpoGradientColor(blocks.length > 1 ? bi / (blocks.length - 1) : 0);
          for (const r of block.rows) rowLetters[r].push({ label: block.label, color });
        });
        // Sized off the row with the *most* touches (normally at/near POC) so that row's own
        // run spans the full session width — same "fills its own candle's footprint" sizing the
        // old time-column approach had, just measured in touches instead of elapsed time.
        const maxTouches = rowLetters.reduce((m, letters) => Math.max(m, letters.length), 1);
        const cellWidth = sessionWidth / maxTouches;
        // "Split by blocks": a small gap between adjacent letters' own cells, even within the
        // same row, so distinct blocks read as visually separate rather than one unbroken run.
        const gap = overlay.splitByBlocks ? Math.min(1.5, cellWidth * 0.12) : 0;
        const showLetters = cellWidth > 9;

        ctx.save();
        ctx.font = `700 8px ${fontFamily}`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        rowLetters.forEach((letters, r) => {
          if (letters.length === 0) return;
          const yTop = zoomedPriceScale(rows[r].priceHigh);
          const cellHeight = Math.max(1, zoomedPriceScale(rows[r].priceLow) - yTop);
          const insideValueArea = r >= valRow && r <= vahRow;
          // overlay.opacity (see Indicator.tpoOpacity's own doc) scales both tiers together
          // rather than replacing the value-area/rest distinction with one flat alpha — a row
          // outside the value area stays visibly less prominent than one inside it at any
          // opacity setting, same ~0.55 ratio the old fixed 0.5/0.9 (color) and 0.35/0.7 (E-ink)
          // pairs already had. No isEink branch anymore: TPO's own gradient is already
          // deliberately theme-blind (see tpoGradientColor's own doc) for the same reason.
          const valueAreaAlpha = Math.min(1, Math.max(0, overlay.opacity / 100));
          const cellAlpha = insideValueArea ? valueAreaAlpha : valueAreaAlpha * 0.55;
          letters.forEach((letter, ci) => {
            const cellX = x0 + ci * cellWidth;
            ctx.globalAlpha = cellAlpha;
            ctx.fillStyle = letter.color;
            ctx.fillRect(cellX + gap / 2, yTop, Math.max(1, cellWidth - gap), cellHeight);
            if (showLetters && cellHeight > 7) {
              ctx.globalAlpha = 1;
              ctx.fillStyle = "#ffffff";
              ctx.fillText(letter.label, cellX + cellWidth / 2, yTop + cellHeight / 2 + 0.5);
            }
          });
        });
        ctx.globalAlpha = 1;
        ctx.restore();

        // VAH/POC/VAL, scoped to this session's own width — same convention every other
        // horizontal-level indicator (Pivot Points, S/R) already draws its own reference lines.
        ctx.save();
        ctx.setLineDash([4, 3]);
        ctx.lineWidth = 1;
        ctx.font = `600 ${textPx(9)}px ${fontFamily}`;
        ctx.textAlign = "left";
        ctx.textBaseline = "bottom";
        const levels: [number, string][] = [
          [rows[vahRow].priceHigh, "VAH"],
          [(rows[pocRow].priceLow + rows[pocRow].priceHigh) / 2, "POC"],
          [rows[valRow].priceLow, "VAL"],
        ];
        for (const [price, label] of levels) {
          const y = snapPixel(zoomedPriceScale(price));
          ctx.strokeStyle = colorMuted;
          ctx.beginPath();
          ctx.moveTo(x0, y);
          ctx.lineTo(x0 + sessionWidth, y);
          ctx.stroke();
          if (sessionWidth > 24) {
            ctx.fillStyle = colorMuted;
            ctx.fillText(label, x0 + 2, y - 2);
          }
        }
        ctx.restore();
      }
    }

    // Only price-overlay indicators draw here — "own"-pane ones (RSI/CHOP/MACD/ATR/fundamentals)
    // get their own clipped section further down, alongside volume. "tpo" is drawn separately
    // above (a session profile, not a value at a fixed index — see computeIndicatorValues' own
    // "tpo" case) and never reaches a branch below: computeIndicatorValues returns it an
    // all-null array, so `points` is always empty and the next line skips it here for free.
    // Style conditionnel (onglet Style) des indicateurs tracés sur les prix : une règle peut citer n'importe
    // quelle courbe du panneau (deux moyennes qui se croisent) ou le cours. Remplissages et fonds sous toutes les
    // courbes, segments recolorés et croisements par-dessus (après la boucle).
    const priceRulePane: StyleRulePane = {
      members: visibleIndicators.filter((v) => !v.indicator.sourceId && indicatorCatalogEntry(v.indicator).pane === "price"),
      xAt: zoomedXScale,
      yAt: zoomedPriceScale,
      closeAt: (i) => data[i]?.close,
      candleWidth,
      height: priceHeight,
      ringColor: colorBg,
    };
    drawIndicatorStyleRules(ctx, priceRulePane, "under");
    // « Inertie multi-UT » : l'indicateur a son panneau, et peint aussi son calque ici (droites, phases, fond).
    for (const { indicator, points } of visibleIndicators) {
      if (indicator.kind === "mtfInertia" && !indicator.hidden) drawMtfInertiaPrice(ctx, indicator, points, params, style);
    }
    visibleIndicators.forEach(({ indicator, points }, index) => {
      if (indicator.hidden || indicatorCatalogEntry(indicator).pane !== "price") return;
      if (points.length === 0 || (points.length < 2 && !POINT_BASED_KINDS.has(indicator.kind))) return;
      const color = indicator.color ?? defaultIndicatorColor(index);
      ctx.save();
      ctx.strokeStyle = color;
      ctx.setLineDash([]);

      if (indicator.kind === "zigzag") {
        // A straight line through each confirmed pivot only (points is already compacted down to
        // just those — see computeZigZagValues/visibleIndicators), not a value at every candle —
        // this reuses the same moveTo/lineTo shape as the plain-number branch below, just walking
        // far fewer points since everything in between two pivots is skipped entirely.
        const zzPoints = points as { i: number; value: IndicatorZigZagPoint }[];
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        zzPoints.forEach((p, k) => {
          const x = zoomedXScale(p.i + 0.5);
          const y = zoomedPriceScale(p.value.price);
          if (k === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.stroke();

        if (indicator.zigzagShowLabels ?? true) {
          ctx.font = `600 ${textPx(10)}px ${fontFamily}`;
          ctx.textAlign = "center";
          ctx.fillStyle = color;
          for (const p of zzPoints) {
            if (!p.value.label) continue; // First high/first low: nothing to compare against yet.
            const x = zoomedXScale(p.i + 0.5);
            const y = zoomedPriceScale(p.value.price);
            // Above a high pivot, below a low one, so the label never sits on top of the line
            // itself or the candle wick right at the pivot.
            ctx.textBaseline = p.value.kind === "high" ? "bottom" : "top";
            ctx.fillText(p.value.label, x, y + (p.value.kind === "high" ? -5 : 5));
          }
        }
      } else if (indicator.kind === "maRibbon") {
        drawMaRibbon(ctx, points as { i: number; value: IndicatorMaRibbonPoint }[], indicator, params, style);
      } else if (indicator.kind === "supertrend" || indicator.kind === "supertrendStrategy") {
        // One stroke per same-trend run (the chart's own up/down colors unless overridden by the
        // indicator's own supertrendUpColor/supertrendDownColor): at a flip the old band stops and
        // the new one starts at the flip bar, with no stroke joining them (see supertrendGeometry).
        const stPoints = points as { i: number; value: IndicatorSupertrendPoint }[];
        const stUpColor = indicator.supertrendUpColor ?? colorUp;
        const stDownColor = indicator.supertrendDownColor ?? colorDown;
        const st = supertrendGeometry(stPoints);
        ctx.lineWidth = 1.5;
        for (const run of st.runs) {
          if (run.points.length < 2) continue;
          ctx.strokeStyle = run.trend === "up" ? stUpColor : stDownColor;
          ctx.beginPath();
          run.points.forEach((p, k) => {
            const x = zoomedXScale(p.i + 0.5);
            const y = zoomedPriceScale(p.value);
            if (k === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          });
          ctx.stroke();
        }
        if (indicator.supertrendShowLabels ?? true) {
          for (const f of st.flips) {
            const isBuy = f.kind === "buy";
            const x = zoomedXScale(f.i + 0.5);
            const y = zoomedPriceScale(f.value);
            drawPillLabel(ctx, x, isBuy ? y + 14 : y - 14, isBuy ? "▲B" : "▼S", isBuy ? stUpColor : stDownColor, colorBg, fontFamily, "center", colorBg);
          }
        }
        if (indicator.kind === "supertrendStrategy") {
          // Trades de la stratégie (zones, SL, entrée, TP1-3, étiquettes du dernier trade), sous les étiquettes ▲B / ▼S.
          const priceText = (v: number) => {
            const abs = Math.abs(v);
            return String(Number(v.toFixed(abs >= 100 ? 2 : abs >= 1 ? 4 : 6)));
          };
          drawSupertrendStrategy(ctx, points as { i: number; value: IndicatorSupertrendStrategyPoint }[], indicator, params, style, priceText);
        }
      } else if (indicator.kind === "chandelierExit") {
        // Two *broken* lines (only one active per bar, selected by `dir` — see
        // IndicatorChandelierPoint's own doc), unlike Supertrend's own single always-connected
        // line just above: the Pine Script original plots each stop with `style_linebr`, so the
        // line stops entirely at the last bar of one direction and doesn't resume until that same
        // direction returns, rather than jumping straight across to the other stop's own level.
        const cePoints = points as { i: number; value: IndicatorChandelierPoint }[];
        const ceUpColor = indicator.chandelierUpColor ?? colorUp;
        const ceDownColor = indicator.chandelierDownColor ?? colorDown;
        const strokeStop = (get: (v: IndicatorChandelierPoint) => number | null, lineColor: string) => {
          ctx.save();
          ctx.strokeStyle = lineColor;
          ctx.lineWidth = 2;
          ctx.setLineDash([]);
          ctx.beginPath();
          let drawing = false;
          for (const p of cePoints) {
            const v = get(p.value);
            if (v === null) {
              drawing = false;
              continue;
            }
            const x = zoomedXScale(p.i + 0.5);
            const y = zoomedPriceScale(v);
            if (!drawing) {
              ctx.moveTo(x, y);
              drawing = true;
            } else ctx.lineTo(x, y);
          }
          ctx.stroke();
          ctx.restore();
        };
        strokeStop((v) => (v.dir === 1 ? v.longStop : null), ceUpColor);
        strokeStop((v) => (v.dir === -1 ? v.shortStop : null), ceDownColor);

        // Fill between price (Pine's own `ohlc4`) and whichever stop is active, one small quad
        // per consecutive same-direction pair rather than one big closed path — same technique
        // Ichimoku's own cloud fill below already uses, since which stop (and so the fill's own
        // color) is active can flip partway through.
        if (indicator.chandelierHighlightState ?? true) {
          ctx.save();
          ctx.globalAlpha = 0.12;
          for (let k = 1; k < cePoints.length; k++) {
            const prev = cePoints[k - 1];
            const curr = cePoints[k];
            if (prev.value.dir !== curr.value.dir) continue;
            const stop0 = prev.value.dir === 1 ? prev.value.longStop : prev.value.shortStop;
            const stop1 = curr.value.dir === 1 ? curr.value.longStop : curr.value.shortStop;
            const candle0 = data[prev.i];
            const candle1 = data[curr.i];
            const mid0 = (candle0.open + candle0.high + candle0.low + candle0.close) / 4;
            const mid1 = (candle1.open + candle1.high + candle1.low + candle1.close) / 4;
            const x0 = zoomedXScale(prev.i + 0.5);
            const x1 = zoomedXScale(curr.i + 0.5);
            ctx.fillStyle = curr.value.dir === 1 ? ceUpColor : ceDownColor;
            ctx.beginPath();
            ctx.moveTo(x0, zoomedPriceScale(mid0));
            ctx.lineTo(x1, zoomedPriceScale(mid1));
            ctx.lineTo(x1, zoomedPriceScale(stop1));
            ctx.lineTo(x0, zoomedPriceScale(stop0));
            ctx.closePath();
            ctx.fill();
          }
          ctx.restore();
        }

        // A small dot, plus (optionally) a pill badge ("Achat"/"Vente"), at the exact bar `dir`
        // flips — Pine's own `plotshape(..., style=shape.circle)` and `shape.labelup/labeldown`.
        for (const p of cePoints) {
          if (!p.value.buySignal && !p.value.sellSignal) continue;
          const isBuy = p.value.buySignal;
          const x = zoomedXScale(p.i + 0.5);
          const y = zoomedPriceScale(isBuy ? p.value.longStop : p.value.shortStop);
          const signalColor = isBuy ? ceUpColor : ceDownColor;
          ctx.beginPath();
          ctx.fillStyle = signalColor;
          ctx.arc(x, y, 3, 0, Math.PI * 2);
          ctx.fill();
          if (indicator.chandelierShowLabels ?? true) {
            drawPillLabel(ctx, x, isBuy ? y + 18 : y - 18, isBuy ? "Achat" : "Vente", signalColor, colorBg, fontFamily, "center", colorBg);
          }
        }
      } else if (indicator.kind === "ichimoku") {
        const icPoints = points as { i: number; value: IndicatorIchimokuPoint }[];
        // Cloud: a small quad per consecutive pair that has both spans, rather than one big
        // closed path — the winning span (and so the fill color, bullish vs. bearish) can flip
        // partway through, needing a fresh color exactly at that crossing point.
        ctx.save();
        ctx.globalAlpha = 0.12;
        for (let k = 1; k < icPoints.length; k++) {
          const { spanA: a0, spanB: b0 } = icPoints[k - 1].value;
          const { spanA: a1, spanB: b1 } = icPoints[k].value;
          if (a0 === null || b0 === null || a1 === null || b1 === null) continue;
          const x0 = zoomedXScale(icPoints[k - 1].i + 0.5);
          const x1 = zoomedXScale(icPoints[k].i + 0.5);
          ctx.fillStyle = a0 + a1 >= b0 + b1 ? colorUp : colorDown;
          ctx.beginPath();
          ctx.moveTo(x0, zoomedPriceScale(a0));
          ctx.lineTo(x1, zoomedPriceScale(a1));
          ctx.lineTo(x1, zoomedPriceScale(b1));
          ctx.lineTo(x0, zoomedPriceScale(b0));
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();

        // Four lines, each walked independently since the five components warm up at different
        // rates (some fields can be null while others on the same point aren't) — lifting the pen
        // across any null gap instead of connecting straight across it. Conventional fixed colors
        // (not `indicator.color`, which can't represent five differently-colored lines) — same
        // reasoning Supertrend's own up/down colors aren't user-configurable either.
        const strokeIchimokuField = (get: (v: IndicatorIchimokuPoint) => number | null, lineColor: string, dashed: boolean) => {
          ctx.save();
          ctx.strokeStyle = lineColor;
          ctx.lineWidth = 1.25;
          ctx.setLineDash(dashed ? [4, 3] : []);
          ctx.beginPath();
          let drawing = false;
          for (const p of icPoints) {
            const v = get(p.value);
            if (v === null) {
              drawing = false;
              continue;
            }
            const x = zoomedXScale(p.i + 0.5);
            const y = zoomedPriceScale(v);
            if (!drawing) {
              ctx.moveTo(x, y);
              drawing = true;
            } else ctx.lineTo(x, y);
          }
          ctx.stroke();
          ctx.restore();
        };
        strokeIchimokuField((v) => v.conversion, "#e0a95c", false);
        strokeIchimokuField((v) => v.base, "#6c87c9", false);
        strokeIchimokuField((v) => v.spanA, colorUp, false);
        strokeIchimokuField((v) => v.spanB, colorDown, false);
        strokeIchimokuField((v) => v.chikou, colorMuted, true);
      } else if (indicator.kind === "parabolicSar") {
        // Dots, not a connected line — real Parabolic SAR jumps discontinuously at every trend
        // flip, so a line through consecutive points would draw a misleading diagonal across the
        // flip instead of the dots-flip-sides-of-price reading every trading platform shows.
        // Colored by which side of price each dot is actually on (a plain price value has no
        // trend flag of its own to read instead — see computeParabolicSARValues) rather than
        // `indicator.color`, matching Supertrend's own reasoning — sarUpColor/sarDownColor
        // override the chart's own up/down colors the same way supertrendUpColor/DownColor do.
        const sarPoints = points as { i: number; value: number }[];
        const sarUpColor = indicator.sarUpColor ?? colorUp;
        const sarDownColor = indicator.sarDownColor ?? colorDown;
        for (const p of sarPoints) {
          const candle = data[p.i];
          if (!candle) continue;
          const above = p.value > candle.close;
          ctx.fillStyle = above ? sarDownColor : sarUpColor;
          ctx.beginPath();
          ctx.arc(zoomedXScale(p.i + 0.5), zoomedPriceScale(p.value), 2, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (indicator.kind === "gaps") {
        // Rectangles, not a line — see IndicatorGapPoint's own doc. Faded once filled (still
        // shown, for context, but visually secondary to a still-open one).
        const gapPoints = points as { i: number; value: IndicatorGapPoint }[];
        for (const p of gapPoints) {
          const g = p.value;
          const x0 = zoomedXScale(p.i - 1 + 0.5);
          const x1 = zoomedXScale(g.endIndex + 0.5);
          const y0 = zoomedPriceScale(g.top);
          const y1 = zoomedPriceScale(g.bottom);
          ctx.save();
          ctx.globalAlpha = g.filled ? 0.08 : 0.18;
          ctx.fillStyle = g.direction === "up" ? colorUp : colorDown;
          ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
          ctx.restore();
        }
      } else if (indicator.kind === "pivotPoints") {
        // Grouped into one segment per reference period (shared `periodStart` — see
        // IndicatorPivotPointsPoint's own doc) rather than one continuous line: each period's own
        // levels only ever apply across its own date range, the "staircase" every trading platform
        // draws for this indicator, unlike every line-shaped indicator above which is a single
        // continuous series spanning the whole visible window.
        const ppPoints = points as { i: number; value: IndicatorPivotPointsPoint }[];
        ctx.save();
        ctx.setLineDash([4, 3]);
        ctx.lineWidth = 1;
        ctx.font = `600 ${textPx(10)}px ${fontFamily}`;
        ctx.textAlign = "left";
        ctx.textBaseline = "bottom";
        let groupStart = 0;
        for (let k = 0; k <= ppPoints.length; k++) {
          if (k < ppPoints.length && ppPoints[k].value.periodStart === ppPoints[groupStart].value.periodStart) continue;
          // "Show only the last pivot": every earlier group still needs walking (to find where
          // the final one actually starts), just not drawn — skip straight to advancing groupStart.
          const isLastGroup = k === ppPoints.length;
          if (indicator.pivotShowLastOnly && !isLastGroup) {
            groupStart = k;
            continue;
          }
          const first = ppPoints[groupStart];
          const last = ppPoints[k - 1];
          const x0 = zoomedXScale(first.i);
          const x1 = zoomedXScale(last.i + 1);
          const levels: [string, number][] = [
            ["R3", first.value.r3],
            ["R2", first.value.r2],
            ["R1", first.value.r1],
            ["PP", first.value.pp],
            ["S1", first.value.s1],
            ["S2", first.value.s2],
            ["S3", first.value.s3],
          ];
          for (const [label, price] of levels) {
            const y = snapPixel(zoomedPriceScale(price));
            const levelColor = label === "PP" ? color : colorMuted;
            ctx.strokeStyle = levelColor;
            ctx.beginPath();
            ctx.moveTo(x0, y);
            ctx.lineTo(x1, y);
            ctx.stroke();
            ctx.fillStyle = levelColor;
            ctx.fillText(label, x0 + 2, y - 2);
          }
          groupStart = k;
        }
        ctx.restore();
      } else if (indicator.kind === "supportResistance") {
        // Every point in range shares the same ranked levels array (see
        // computeSupportResistanceValues) — reading it off the last one is just the simplest way
        // to get at it. Colored by whether the most recent close sits above (support) or below
        // (resistance) each — dynamic, not fixed to whichever side a level started on, since one
        // often flips role over time. Drawn from its own first touch out to the chart's right
        // edge (into "future" empty space, same as a "ray" drawing already extends), the usual
        // forward-projecting way a support/resistance line is actually used.
        const srPoints = points as { i: number; value: IndicatorSRLevel[] }[];
        const levels = srPoints.length > 0 ? srPoints[srPoints.length - 1].value : [];
        const lastClose = data.length > 0 ? data[data.length - 1].close : 0;
        ctx.save();
        ctx.setLineDash([4, 3]);
        ctx.lineWidth = 1;
        ctx.font = `600 ${textPx(10)}px ${fontFamily}`;
        ctx.textAlign = "left";
        ctx.textBaseline = "bottom";
        for (const level of levels) {
          const levelColor = lastClose >= level.price ? colorUp : colorDown;
          const x0 = zoomedXScale(level.startIndex);
          const y = snapPixel(zoomedPriceScale(level.price));
          ctx.strokeStyle = levelColor;
          ctx.beginPath();
          ctx.moveTo(x0, y);
          ctx.lineTo(dims.boundedWidth, y);
          ctx.stroke();
          ctx.fillStyle = levelColor;
          ctx.fillText(`${level.price.toFixed(2)} ×${level.touchCount}`, x0 + 2, y - 2);
        }
        ctx.restore();
      } else if (indicator.kind === "confluence") {
        drawConfluence(ctx, indicator, points, params, style);
      } else if (indicator.kind === "srBounce") {
        drawSrBounce(ctx, points as { i: number; value: IndicatorBounceZone[] }[], indicator, params, style);
      } else if (indicator.kind === "rangeDetection") {
        drawRangeDetection(ctx, points as { i: number; value: IndicatorRangeDetectionPoint }[], indicator, params, style);
      } else if (indicator.kind === "expectedVolatility") {
        drawExpectedVolatility(ctx, points as { i: number; value: IndicatorExpectedVolatilityPoint }[], indicator, color, params, style);
      } else if (indicator.kind === "patternRecognition") {
        drawPatternRecognitionMatches(ctx, points as { i: number; value: IndicatorPatternMatch }[], params, style, color);
      } else if (indicator.kind === "candleRecognition") {
        drawCandleRecognitionMatches(ctx, points as { i: number; value: IndicatorCandleMatch }[], params, style);
      } else if (indicator.kind === "longSignal") {
        drawLongSignal(ctx, points as { i: number; value: IndicatorLongSignalPoint }[], indicator, params, style);
      } else if (indicator.kind === "candleDetection") {
        drawCandleDetectionMatches(ctx, points as { i: number; value: IndicatorCandleMatch }[], params, style);
      } else if (indicator.customData?.draw === "histogram") {
        // A custom overlay indicator drawn as bars — the price pane has no meaningful "zero"
        // baseline to bar-chart against the way an own-pane one does (see the own-pane branch's
        // own doc for that one), so bars run from the pane's own bottom edge up to each value
        // instead, same spirit as a volume pane's own bars running from its own floor.
        const numericPoints = points as { i: number; value: number }[];
        ctx.globalAlpha = isEink ? 0.35 : 0.6;
        ctx.fillStyle = isEink ? colorText : color;
        for (const p of numericPoints) {
          const x = zoomedXScale(p.i + 0.5);
          const y = zoomedPriceScale(p.value);
          ctx.fillRect(x - candleWidth / 2, y, Math.max(candleWidth, 1), priceHeight - y);
        }
        ctx.globalAlpha = 1;
      } else if (indicator.customData?.draw === "dots") {
        // One unconnected dot per bar that actually has a value — never a path, so a series whose
        // value jumps between unrelated levels (a support/resistance level that appears, moves and
        // vanishes) reads as the set of samples it is instead of a zigzag joining points that have
        // nothing to do with each other. Radius follows lineWidth so the one knob a script already
        // has for "how heavy is this series" keeps working here.
        const numericPoints = points as { i: number; value: number }[];
        const radius = Math.max(0.75, (indicator.customData?.lineWidth ?? 1.5) * 0.9);
        ctx.fillStyle = color;
        for (const p of numericPoints) {
          ctx.beginPath();
          ctx.arc(zoomedXScale(p.i + 0.5), zoomedPriceScale(p.value), radius, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (indicator.customData?.draw === "area") {
        const numericPoints = points as { i: number; value: number }[];
        ctx.globalAlpha = 0.12;
        ctx.fillStyle = color;
        ctx.beginPath();
        numericPoints.forEach((p, k) => {
          const x = zoomedXScale(p.i + 0.5);
          if (k === 0) ctx.moveTo(x, priceHeight);
          ctx.lineTo(x, zoomedPriceScale(p.value));
        });
        ctx.lineTo(zoomedXScale(numericPoints[numericPoints.length - 1].i + 0.5), priceHeight);
        ctx.closePath();
        ctx.fill();
        ctx.globalAlpha = 1;

        ctx.lineWidth = indicator.lineWidth ?? indicator.customData?.lineWidth ?? 1.5;
        applyLineStyle(ctx, indicator.customData?.lineStyle);
        ctx.beginPath();
        numericPoints.forEach((p, k) => {
          const x = zoomedXScale(p.i + 0.5);
          const y = zoomedPriceScale(p.value);
          if (k === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.stroke();
      } else if (typeof points[0].value === "number") {
        ctx.lineWidth = indicator.lineWidth ?? indicator.customData?.lineWidth ?? 1.5;
        applyLineStyle(ctx, indicator.customData?.lineStyle);
        ctx.beginPath();
        points.forEach((p, k) => {
          const x = zoomedXScale(p.i + 0.5);
          const y = zoomedPriceScale(p.value as number);
          if (k === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.stroke();
      } else if (indicator.customData?.draw === "multi") {
        // A `plot.overlay("Nom").line/.area/.histogram/.band(...)` pane with 2+ of its own series
        // — same per-series loop as `drawVolumeAndPanes.ts`'s own "multi" branch, just against
        // `zoomedPriceScale` directly (the price pane has one shared scale, no per-pane one to
        // pick like an own-pane indicator needs). Each series reads its own value out of this
        // point's `value.multi[key]` rather than `value` itself.
        const multiPoints = points as { i: number; value: { multi: Record<string, number | IndicatorBand | null> } }[];
        (indicator.customData.multiSeries ?? []).forEach((entry, subIdx) => {
          const seriesColor = entry.color ?? defaultIndicatorColor(index + subIdx);
          const seriesPoints = multiPoints.filter((p) => p.value.multi[entry.key] !== null);
          if (seriesPoints.length === 0) return;
          if (entry.draw === "band") {
            const bandSeriesPoints = seriesPoints as { i: number; value: { multi: Record<string, IndicatorBand> } }[];
            ctx.globalAlpha = 0.08;
            ctx.fillStyle = seriesColor;
            ctx.beginPath();
            bandSeriesPoints.forEach((p, k) => {
              const x = zoomedXScale(p.i + 0.5);
              const y = zoomedPriceScale(p.value.multi[entry.key].upper);
              if (k === 0) ctx.moveTo(x, y);
              else ctx.lineTo(x, y);
            });
            for (let k = bandSeriesPoints.length - 1; k >= 0; k--) {
              ctx.lineTo(zoomedXScale(bandSeriesPoints[k].i + 0.5), zoomedPriceScale(bandSeriesPoints[k].value.multi[entry.key].lower));
            }
            ctx.closePath();
            ctx.fill();
            ctx.globalAlpha = 1;
            ctx.strokeStyle = seriesColor;
            ctx.lineWidth = entry.lineWidth ?? 1;
            applyLineStyle(ctx, entry.lineStyle);
            (["upper", "lower"] as const).forEach((key) => {
              ctx.beginPath();
              bandSeriesPoints.forEach((p, k) => {
                const x = zoomedXScale(p.i + 0.5);
                const y = zoomedPriceScale(p.value.multi[entry.key][key]);
                if (k === 0) ctx.moveTo(x, y);
                else ctx.lineTo(x, y);
              });
              ctx.stroke();
            });
          } else if (entry.draw === "histogram") {
            ctx.globalAlpha = isEink ? 0.35 : 0.6;
            ctx.fillStyle = isEink ? colorText : seriesColor;
            for (const p of seriesPoints) {
              const x = zoomedXScale(p.i + 0.5);
              const y = zoomedPriceScale(p.value.multi[entry.key] as number);
              ctx.fillRect(x - candleWidth / 2, y, Math.max(candleWidth, 1), priceHeight - y);
            }
            ctx.globalAlpha = 1;
          } else if (entry.draw === "dots") {
            // Same scatter as the single-series branch above — see its own doc.
            const radius = Math.max(0.75, (entry.lineWidth ?? 1.5) * 0.9);
            ctx.fillStyle = seriesColor;
            for (const p of seriesPoints) {
              ctx.beginPath();
              ctx.arc(zoomedXScale(p.i + 0.5), zoomedPriceScale(p.value.multi[entry.key] as number), radius, 0, Math.PI * 2);
              ctx.fill();
            }
          } else {
            if (entry.draw === "area") {
              ctx.globalAlpha = 0.12;
              ctx.fillStyle = seriesColor;
              ctx.beginPath();
              seriesPoints.forEach((p, k) => {
                const x = zoomedXScale(p.i + 0.5);
                if (k === 0) ctx.moveTo(x, priceHeight);
                ctx.lineTo(x, zoomedPriceScale(p.value.multi[entry.key] as number));
              });
              ctx.lineTo(zoomedXScale(seriesPoints[seriesPoints.length - 1].i + 0.5), priceHeight);
              ctx.closePath();
              ctx.fill();
              ctx.globalAlpha = 1;
            }
            ctx.strokeStyle = seriesColor;
            ctx.lineWidth = entry.lineWidth ?? 1.5;
            applyLineStyle(ctx, entry.lineStyle);
            const cross = indicator.seriesCross?.[entry.key];
            if (cross) {
              // Couleur selon la position face à une autre série (deux moyennes…) : elle change à chaque croisement.
              strokeCrossColoredLine(
                ctx,
                seriesPoints.map((p) => {
                  const v = p.value.multi[entry.key] as number;
                  const ref = p.value.multi[cross.versus];
                  return { x: zoomedXScale(p.i + 0.5), y: zoomedPriceScale(v), above: typeof ref === "number" ? v >= ref : null };
                }),
                { above: cross.above, below: cross.below, base: seriesColor },
              );
            } else {
              ctx.beginPath();
              seriesPoints.forEach((p, k) => {
                const x = zoomedXScale(p.i + 0.5);
                const y = zoomedPriceScale(p.value.multi[entry.key] as number);
                if (k === 0) ctx.moveTo(x, y);
                else ctx.lineTo(x, y);
              });
              ctx.stroke();
            }
          }
        });
      } else if (indicator.kind === "donchian") {
        // Canaux de Donchian : chaque ligne et le fond ont leurs propres réglages (onglet Style).
        drawDonchianBand(ctx, indicator, points as { i: number; value: IndicatorBand }[], zoomedXScale, zoomedPriceScale, isEink, colorText);
      } else {
        // Band indicator (Bollinger, or a script/caller's own `CustomIndicatorDef` with
        // `draw: "band"` — both reach here identically, see that field's own doc): translucent
        // fill between the bands, thin upper/lower lines, and a solid middle line — the
        // conventional "channel" rendering.
        const bandPoints = points as { i: number; value: IndicatorBand }[];
        ctx.globalAlpha = 0.08;
        ctx.fillStyle = color;
        ctx.beginPath();
        bandPoints.forEach((p, k) => {
          const x = zoomedXScale(p.i + 0.5);
          const y = zoomedPriceScale(p.value.upper);
          if (k === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        for (let k = bandPoints.length - 1; k >= 0; k--) {
          ctx.lineTo(zoomedXScale(bandPoints[k].i + 0.5), zoomedPriceScale(bandPoints[k].value.lower));
        }
        ctx.closePath();
        ctx.fill();
        ctx.globalAlpha = 1;

        const bandLineWidth = indicator.lineWidth ?? indicator.customData?.lineWidth ?? 1;
        ctx.lineWidth = bandLineWidth;
        applyLineStyle(ctx, indicator.customData?.lineStyle);
        (["upper", "lower"] as const).forEach((key) => {
          ctx.beginPath();
          bandPoints.forEach((p, k) => {
            const x = zoomedXScale(p.i + 0.5);
            const y = zoomedPriceScale(p.value[key]);
            if (k === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          });
          ctx.stroke();
        });

        ctx.lineWidth = bandLineWidth + 0.5;
        ctx.beginPath();
        bandPoints.forEach((p, k) => {
          const x = zoomedXScale(p.i + 0.5);
          const y = zoomedPriceScale(p.value.middle);
          if (k === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.stroke();
      }
      ctx.restore();
    });
    // Séries de panneau affichées sur le graphique des prix (RSI, MACD, script…), chacune sur son échelle à elle.
    drawPaneSeriesOnPrice(ctx, params, style);
    drawIndicatorStyleRules(ctx, priceRulePane, "over");
    // Icônes du style conditionnel des bougies : au-dessus des courbes, sous le réticule et les dessins.
    if (params.candleIcons) drawCandleIcons(ctx, params, colorBg);

    if (hovered && hoverY !== null) {
      ctx.save();
      ctx.strokeStyle = colorMuted;
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(0, hoverY);
      ctx.lineTo(dims.boundedWidth, hoverY);
      ctx.stroke();
      ctx.restore();
    }
}

/** Regroupe les bougies recolorées visibles par couleur : une couleur, un chemin, un tracé. */
function groupByColor(
  visible: RenderCandlestickChartParams["visible"],
  colors: Map<number, CandleColorOverride>,
  pick: (o: CandleColorOverride) => string,
): Map<string, number[]> {
  const groups = new Map<string, number[]>();
  for (const { i } of visible) {
    const o = colors.get(i);
    if (!o) continue;
    const key = pick(o);
    const list = groups.get(key);
    if (list) list.push(i);
    else groups.set(key, [i]);
  }
  return groups;
}

/**
 * Les bougies recolorées (règles des paramètres du graphique, `plot.candleColor`), peintes après les autres : mèches
 * d'abord, puis corps remplis de leur couleur et bordés de la leur. En mode Barres, la barre entière prend la couleur
 * du corps. `ohlc` : les bougies Heikin Ashi quand ce mode est actif — la condition a été lue sur la vraie bougie, la
 * couleur se pose sur celle qu'on voit. Pas de cas E-ink à part : la couleur a été choisie exprès, elle s'affiche.
 */
function drawRecoloredCandles(
  ctx: CanvasRenderingContext2D,
  params: RenderCandlestickChartParams,
  colors: Map<number, CandleColorOverride>,
  mode: "candle" | "bar",
  ohlc: Candle[] | null,
  wickWidth: number,
): void {
  const { visible, data, zoomedXScale, zoomedPriceScale, candleWidth } = params;
  const at = (i: number): Candle | undefined => (ohlc ? ohlc[i] : data[i]);
  ctx.save();
  if (mode === "bar") {
    const tick = Math.max(1, candleWidth / 2);
    ctx.lineWidth = wickWidth;
    for (const [color, indices] of groupByColor(visible, colors, (o) => o.body)) {
      ctx.beginPath();
      for (const i of indices) {
        const d = at(i);
        if (!d) continue;
        const cx = zoomedXScale(i + 0.5);
        ctx.moveTo(cx, zoomedPriceScale(d.high));
        ctx.lineTo(cx, zoomedPriceScale(d.low));
        const openY = zoomedPriceScale(d.open);
        ctx.moveTo(cx - tick, openY);
        ctx.lineTo(cx, openY);
        const closeY = zoomedPriceScale(d.close);
        ctx.moveTo(cx, closeY);
        ctx.lineTo(cx + tick, closeY);
      }
      ctx.strokeStyle = color;
      ctx.stroke();
    }
    ctx.restore();
    return;
  }
  ctx.lineWidth = wickWidth;
  for (const [color, indices] of groupByColor(visible, colors, (o) => o.wick)) {
    ctx.beginPath();
    for (const i of indices) {
      const d = at(i);
      if (!d) continue;
      const cx = zoomedXScale(i + 0.5);
      ctx.moveTo(cx, zoomedPriceScale(d.high));
      ctx.lineTo(cx, zoomedPriceScale(d.low));
    }
    ctx.strokeStyle = color;
    ctx.stroke();
  }
  ctx.lineWidth = 1;
  for (const [key, indices] of groupByColor(visible, colors, (o) => `${o.body}|${o.border}`)) {
    const [fill, border] = key.split("|");
    ctx.beginPath();
    for (const i of indices) {
      const d = at(i);
      if (!d) continue;
      const cx = zoomedXScale(i + 0.5);
      const bodyTop = zoomedPriceScale(Math.max(d.open, d.close));
      const bodyBottom = zoomedPriceScale(Math.min(d.open, d.close));
      ctx.rect(cx - candleWidth / 2, bodyTop, candleWidth, Math.max(1, bodyBottom - bodyTop));
    }
    ctx.fillStyle = fill!;
    ctx.strokeStyle = border!;
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

/** Mode Ligne : un point de la couleur du corps sur la ligne de clôture, à chaque bougie recolorée. */
function drawRecoloredCloseDots(ctx: CanvasRenderingContext2D, params: RenderCandlestickChartParams, colors: Map<number, CandleColorOverride>): void {
  const { visible, data, zoomedXScale, zoomedPriceScale, candleWidth } = params;
  const radius = Math.max(2, Math.min(4, candleWidth / 2));
  ctx.save();
  for (const [color, indices] of groupByColor(visible, colors, (o) => o.body)) {
    ctx.beginPath();
    for (const i of indices) {
      const d = data[i];
      if (!d) continue;
      const x = zoomedXScale(i + 0.5);
      const y = zoomedPriceScale(d.close);
      ctx.moveTo(x + radius, y);
      ctx.arc(x, y, radius, 0, Math.PI * 2);
    }
    ctx.fillStyle = color;
    ctx.fill();
  }
  ctx.restore();
}

/** Une couleur CSS (`#rgb`, `#rrggbb`, `rgb()`) à l'opacité `alpha`, pour les arrêts d'un dégradé ; une autre écriture
 *  reste telle quelle. */
function colorWithAlpha(color: string, alpha: number): string {
  const c = color.trim();
  let m = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(c);
  if (m) return `rgba(${parseInt(m[1] + m[1], 16)}, ${parseInt(m[2] + m[2], 16)}, ${parseInt(m[3] + m[3], 16)}, ${alpha})`;
  m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i.exec(c);
  if (m) return `rgba(${parseInt(m[1], 16)}, ${parseInt(m[2], 16)}, ${parseInt(m[3], 16)}, ${alpha})`;
  m = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/i.exec(c);
  if (m) return `rgba(${m[1]}, ${m[2]}, ${m[3]}, ${alpha})`;
  return c;
}
