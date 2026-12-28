import type { ScaleLinear } from "d3";
import type { ChartCanvasStyle } from "../interfaces/ChartCanvasStyle.interface";
import type { Indicator } from "../interfaces/Indicator.interface";
import type { IndicatorValue } from "../interfaces/IndicatorValue.interface";
import type { IndicatorMACD } from "../interfaces/IndicatorMACD.interface";
import type { IndicatorADXPoint } from "../interfaces/IndicatorADXPoint.interface";
import type { IndicatorBand } from "../interfaces/IndicatorBand.interface";
import { defaultIndicatorColor, isFundamentalKind } from "../indicatorCatalog";
import { crispLineY, paneLevelLineDash, paneLevelLineThemeAlpha, paneLevelLineThemeColor, paneLevelLines, resolvePaneLevelLine } from "../paneLevelLines";
import { chopZonesEnabled, layoutChopZoneTexts, resolveChopZoneText } from "../chopZones";
import { applyLineStyle } from "./drawPriceCandles";
import { strokeCrossColoredLine } from "./strokeCrossColoredLine";
import { isRsiKind, resolveRsiZoneLine, RSI_ZONE_LINE_KEYS, RSI_ZONE_LINE_LABELS, type RsiZoneLevels } from "../rsiZones";
import { MACD_ZONE_LINE_KEYS, MACD_ZONE_LINE_LABELS, resolveMacdZoneLine } from "../macdZones";
import { drawDivergenceSegments } from "../divergences";
import { formatCompactNumber, formatPlainNumber, valueFormatter } from "../formatting";
import type { IndicatorPaneExtras } from "../interfaces/IndicatorPaneExtras.interface";
import type { IndicatorLineStyle } from "../interfaces/IndicatorLineStyle.interface";
import { textPx } from "./canvasTextScale";
import { drawMtfInertia } from "./drawMtfInertia";
import type { IndicatorMtfInertiaPoint } from "../mtfInertia";

/** One "own"-pane indicator's own series (RSI/CHOP/MACD/ADX/correlation/a fundamental/a
 *  `plot.pane`-produced custom line/area/histogram/band/multi pane), drawn into whatever clipped
 *  rect the caller has already `ctx.translate`d/clipped to — extracted out of
 *  `drawVolumeAndPanes.ts`'s own bottom-stack loop (which still calls this, unchanged in
 *  behavior) so a `plot.pane(name, { dock: "left"|"right" })` script pane's own column
 *  (`renderSidePaneColumn.ts`) can paint its own indicators the *exact* same way, against its own
 *  (differently-scaled) `zoomedXScale`/`width` instead of the main plot's — every reference to
 *  the main canvas' own `dims.boundedWidth` below is `width`, a plain parameter, for exactly that
 *  reason. Deliberately excludes the hover crosshair line and "horizontal"/"ray" drawings anchored
 *  to this pane (`hoverIndicatorPaneY`/`visibleDrawings` in the original) — those stay in
 *  `drawVolumeAndPanes.ts` itself, a bottom-stack-only affordance a docked side column doesn't
 *  offer in this first version. */
export function drawOwnPaneIndicatorSeries(
  ctx: CanvasRenderingContext2D,
  ind: Indicator,
  points: { i: number; value: IndicatorValue }[],
  zoomedXScale: (i: number) => number,
  candleWidth: number,
  width: number,
  indicators: Indicator[],
  scale: ScaleLinear<number, number>,
  style: ChartCanvasStyle,
  /** Relevé par l'appelant sur toute la série : les lignes de zones d'un RSI, les lignes des pics et des creux d'un
   *  MACD, les divergences (voir IndicatorPaneExtras). */
  extras?: IndicatorPaneExtras | null
) {
  // Masqué (œil ou menu « … » de son en-tête) : le panneau reste, vide, avec son en-tête pour le réafficher.
  if (ind.hidden === true) return;
  drawOwnPaneSeries(ctx, ind, points, zoomedXScale, candleWidth, width, indicators, scale, style, extras);
  // Les divergences par-dessus la courbe : leurs pivots sont sur elle.
  if (extras?.divergences && extras.divergences.length > 0) {
    drawDivergenceSegments(ctx, extras.divergences, ind, zoomedXScale, (d, which) => scale(which === 1 ? d.v1 : d.v2), width, style);
  }
}

function drawOwnPaneSeries(
  ctx: CanvasRenderingContext2D,
  ind: Indicator,
  points: { i: number; value: IndicatorValue }[],
  zoomedXScale: (i: number) => number,
  candleWidth: number,
  width: number,
  indicators: Indicator[],
  scale: ScaleLinear<number, number>,
  style: ChartCanvasStyle,
  extras: IndicatorPaneExtras | null | undefined
) {
  const rsiZoneLevels = extras?.rsiZoneLevels;
  const { colorUp, colorDown, colorText, isEink } = style;
  const color = ind.color ?? defaultIndicatorColor(indicators.indexOf(ind));
  // Les couleurs conditionnelles (onglet Style) sont peintes par l'appelant, qui connaît aussi les indicateurs posés sur
  // ce panneau (voir drawIndicatorStyleRules).

  if (ind.kind === "mtfInertia") {
    drawMtfInertia(ctx, ind, points as { i: number; value: IndicatorMtfInertiaPoint }[], zoomedXScale, candleWidth, width, scale, style);
    return;
  }
  if (isRsiKind(ind.kind) || ind.kind === "chop") {
    // Seuils (rsiOverbought/rsiOversold, chopUpperThreshold/chopLowerThreshold) et médiane 50 du RSI : couleur,
    // épaisseur, style et visibilité réglables (onglet Style, voir paneLevelLines.ts), sous la courbe.
    drawPaneLevelLines(ctx, ind, scale, width, style);
    if (rsiZoneLevels) drawRsiZoneLines(ctx, ind, rsiZoneLevels, scale, width, style);
    // Zones de lecture du CHOP : le texte de chaque zone, sous la courbe (voir chopZones.ts).
    if (ind.kind === "chop") drawChopZoneTexts(ctx, ind, scale, width, style);

    ctx.strokeStyle = color;
    ctx.lineWidth = ind.lineWidth ?? 1.5;
    ctx.setLineDash([]);
    ctx.beginPath();
    points.forEach((p, k) => {
      const x = zoomedXScale(p.i + 0.5);
      const y = scale(p.value as number);
      if (k === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
  } else if (ind.kind === "correlation") {
    // Ligne neutre 0 et seuils « fortement corrélé » à +/- correlationStrongThreshold (voir paneLevelLines.ts).
    drawPaneLevelLines(ctx, ind, scale, width, style);

    ctx.strokeStyle = color;
    ctx.lineWidth = ind.lineWidth ?? 1.5;
    ctx.setLineDash([]);
    ctx.beginPath();
    points.forEach((p, k) => {
      const x = zoomedXScale(p.i + 0.5);
      const y = scale(p.value as number);
      if (k === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
  } else if (ind.kind === "macd") {
    const macdPoints = points as { i: number; value: IndicatorMACD }[];
    const zeroY = scale(0);

    // Ligne neutre (0) : sous l'histogramme et les courbes, réglable et masquable (onglet Style, paneLevelLines.ts).
    drawPaneLevelLines(ctx, ind, scale, width, style);

    if (ind.macdShowHistogram !== false) {
      const histUpColor = ind.macdHistogramUpColor ?? colorUp;
      const histDownColor = ind.macdHistogramDownColor ?? colorDown;
      for (const p of macdPoints) {
        if (p.value.histogram === null) continue;
        const x = zoomedXScale(p.i + 0.5);
        const y = scale(p.value.histogram);
        const up = p.value.histogram >= 0;
        ctx.globalAlpha = isEink ? (up ? 0.25 : 0.45) : 0.6;
        ctx.fillStyle = isEink ? colorText : up ? histUpColor : histDownColor;
        ctx.fillRect(x - candleWidth / 2, Math.min(y, zeroY), Math.max(candleWidth, 1), Math.abs(y - zeroY));
      }
      ctx.globalAlpha = 1;
    }
    // Lignes des pics et des creux : sous les courbes, comme celles des zones du RSI.
    if (extras?.macdZoneLevels) {
      const levels = extras.macdZoneLevels;
      const fmt = valueFormatter(ind.valueFormat) ?? ((v: number) => formatCompactNumber(v, formatPlainNumber));
      drawZoneLines(
        ctx,
        MACD_ZONE_LINE_KEYS.map((key) => ({
          value: levels[key],
          line: resolveMacdZoneLine(ind, key),
          label: MACD_ZONE_LINE_LABELS[key].short,
          // Les libellés des pics au-dessus de leur ligne, ceux des creux en dessous : loin de zéro, où les deux
          // moyennes se rapprochent souvent.
          outside: key === "peakMax" || key === "peakMean",
        })),
        scale,
        width,
        style,
        fmt
      );
    }

    ctx.strokeStyle = color;
    ctx.lineWidth = ind.lineWidth ?? 1.5;
    ctx.setLineDash([]);
    if (ind.macdCrossColors) {
      // Couleur selon la position face au signal : elle change à chaque croisement.
      strokeCrossColoredLine(
        ctx,
        macdPoints.map((p) => ({
          x: zoomedXScale(p.i + 0.5),
          y: scale(p.value.macd),
          above: p.value.signal === null ? null : p.value.macd >= p.value.signal,
        })),
        { above: ind.macdLineAboveColor ?? colorUp, below: ind.macdLineBelowColor ?? colorDown, base: color },
      );
    } else {
      ctx.beginPath();
      macdPoints.forEach((p, k) => {
        const x = zoomedXScale(p.i + 0.5);
        const y = scale(p.value.macd);
        if (k === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
    }

    // Ligne de signal : sa couleur et son épaisseur (onglet Style), sinon la couleur atténuée du thème (e-ink compris).
    ctx.strokeStyle = isEink ? style.colorMuted : (ind.macdSignalColor ?? style.colorMuted);
    ctx.lineWidth = ind.macdSignalWidth ?? 1;
    ctx.beginPath();
    let started = false;
    for (const p of macdPoints) {
      if (p.value.signal === null) continue;
      const x = zoomedXScale(p.i + 0.5);
      const y = scale(p.value.signal);
      if (!started) {
        ctx.moveTo(x, y);
        started = true;
      } else {
        ctx.lineTo(x, y);
      }
    }
    ctx.stroke();
  } else if (ind.kind === "adx") {
    // Three independent lines sharing this pane's own fixed 0-100 scale (see
    // useIndicatorPaneScales) — the ADX line itself in this indicator's own configurable
    // color (the "how strong" reading), +DI/-DI in their own configurable colors (the "which
    // direction" reading), defaulting to the chart's own up/down colors, same "leaving both
    // unset reproduces the exact prior behavior" convention as Supertrend/Parabolic SAR/
    // Chandelier Exit's own directional-color pairs — plus the user-adjustable "strong trend"
    // reference level (adxThreshold — see its own doc on Indicator).
    drawPaneLevelLines(ctx, ind, scale, width, style);

    const adxPoints = points as { i: number; value: IndicatorADXPoint }[];
    const strokeField = (get: (v: IndicatorADXPoint) => number, lineColor: string, lineWidth: number) => {
      ctx.save();
      ctx.strokeStyle = lineColor;
      ctx.lineWidth = lineWidth;
      ctx.setLineDash([]);
      ctx.beginPath();
      adxPoints.forEach((p, k) => {
        const x = zoomedXScale(p.i + 0.5);
        const y = scale(get(p.value));
        if (k === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
      ctx.restore();
    };
    strokeField((v) => v.plusDI, ind.adxPlusColor ?? colorUp, 1);
    strokeField((v) => v.minusDI, ind.adxMinusColor ?? colorDown, 1);
    strokeField((v) => v.adx, color, 1.5);
  } else if (ind.customData?.draw === "dots") {
    // One unconnected dot per bar that has a value — see drawPriceCandles.ts's own identical
    // branch for why a scatter is a shape of its own rather than a line with gaps.
    const numericPoints = points as { i: number; value: number }[];
    const radius = Math.max(0.75, (ind.customData?.lineWidth ?? 1.5) * 0.9);
    ctx.fillStyle = color;
    for (const p of numericPoints) {
      ctx.beginPath();
      ctx.arc(zoomedXScale(p.i + 0.5), scale(p.value), radius, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (ind.customData?.draw === "histogram") {
    // Same zero-baseline bar shape as MACD's own histogram above, just against this pane's
    // own auto-fit scale instead of MACD's fixed one — `scale(0)` still works as a baseline
    // even when the visible values never actually cross zero (e.g. a metric that's always
    // positive), since it just lands outside the pane's own clipped area rather than at some
    // meaningless position.
    const numericPoints = points as { i: number; value: number }[];
    const zeroY = scale(0);
    ctx.globalAlpha = isEink ? 0.35 : 0.6;
    ctx.fillStyle = isEink ? colorText : color;
    for (const p of numericPoints) {
      const x = zoomedXScale(p.i + 0.5);
      const y = scale(p.value);
      ctx.fillRect(x - candleWidth / 2, Math.min(y, zeroY), Math.max(candleWidth, 1), Math.abs(y - zeroY));
    }
    ctx.globalAlpha = 1;
  } else if (ind.customData?.draw === "area") {
    const numericPoints = points as { i: number; value: number }[];
    const zeroY = scale(0);
    ctx.globalAlpha = 0.12;
    ctx.fillStyle = color;
    ctx.beginPath();
    numericPoints.forEach((p, k) => {
      const x = zoomedXScale(p.i + 0.5);
      if (k === 0) ctx.moveTo(x, zeroY);
      ctx.lineTo(x, scale(p.value));
    });
    ctx.lineTo(zoomedXScale(numericPoints[numericPoints.length - 1].i + 0.5), zeroY);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;

    ctx.strokeStyle = color;
    ctx.lineWidth = ind.lineWidth ?? 1.5;
    ctx.setLineDash([]);
    ctx.beginPath();
    numericPoints.forEach((p, k) => {
      const x = zoomedXScale(p.i + 0.5);
      const y = scale(p.value);
      if (k === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
  } else if (ind.customData?.draw === "multi") {
    // A `plot.pane("Nom").line/.area/.histogram/.band(...)` pane with 2+ of its own series —
    // same shape as the ADX branch above (several independent fields sharing this one pane's
    // own scale), generalized to an arbitrary, script-declared list instead of 3 fixed ones.
    const multiPoints = points as { i: number; value: { multi: Record<string, number | IndicatorBand | null> } }[];
    (ind.customData.multiSeries ?? []).forEach((subEntry, subIdx) => {
      const seriesColor = subEntry.color ?? defaultIndicatorColor(indicators.indexOf(ind) + subIdx);
      const seriesPoints = multiPoints.filter((p) => p.value.multi[subEntry.key] !== null);
      if (seriesPoints.length === 0) return;
      if (subEntry.draw === "band") {
        const bandSeriesPoints = seriesPoints as { i: number; value: { multi: Record<string, IndicatorBand> } }[];
        ctx.globalAlpha = 0.08;
        ctx.fillStyle = seriesColor;
        ctx.beginPath();
        bandSeriesPoints.forEach((p, k) => {
          const x = zoomedXScale(p.i + 0.5);
          const y = scale(p.value.multi[subEntry.key].upper);
          if (k === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        for (let k = bandSeriesPoints.length - 1; k >= 0; k--) {
          ctx.lineTo(zoomedXScale(bandSeriesPoints[k].i + 0.5), scale(bandSeriesPoints[k].value.multi[subEntry.key].lower));
        }
        ctx.closePath();
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.strokeStyle = seriesColor;
        ctx.lineWidth = subEntry.lineWidth ?? 1;
        applyLineStyle(ctx, subEntry.lineStyle);
        (["upper", "lower"] as const).forEach((key) => {
          ctx.beginPath();
          bandSeriesPoints.forEach((p, k) => {
            const x = zoomedXScale(p.i + 0.5);
            const y = scale(p.value.multi[subEntry.key][key]);
            if (k === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          });
          ctx.stroke();
        });
      } else if (subEntry.draw === "dots") {
        const radius = Math.max(0.75, (subEntry.lineWidth ?? 1.5) * 0.9);
        ctx.fillStyle = seriesColor;
        for (const p of seriesPoints) {
          ctx.beginPath();
          ctx.arc(zoomedXScale(p.i + 0.5), scale(p.value.multi[subEntry.key] as number), radius, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (subEntry.draw === "histogram") {
        const zeroY = scale(0);
        ctx.globalAlpha = isEink ? 0.35 : 0.6;
        ctx.fillStyle = isEink ? colorText : seriesColor;
        for (const p of seriesPoints) {
          const x = zoomedXScale(p.i + 0.5);
          const y = scale(p.value.multi[subEntry.key] as number);
          ctx.fillRect(x - candleWidth / 2, Math.min(y, zeroY), Math.max(candleWidth, 1), Math.abs(y - zeroY));
        }
        ctx.globalAlpha = 1;
      } else {
        if (subEntry.draw === "area") {
          const zeroY = scale(0);
          ctx.globalAlpha = 0.12;
          ctx.fillStyle = seriesColor;
          ctx.beginPath();
          seriesPoints.forEach((p, k) => {
            const x = zoomedXScale(p.i + 0.5);
            if (k === 0) ctx.moveTo(x, zeroY);
            ctx.lineTo(x, scale(p.value.multi[subEntry.key] as number));
          });
          ctx.lineTo(zoomedXScale(seriesPoints[seriesPoints.length - 1].i + 0.5), zeroY);
          ctx.closePath();
          ctx.fill();
          ctx.globalAlpha = 1;
        }
        ctx.strokeStyle = seriesColor;
        ctx.lineWidth = subEntry.lineWidth ?? 1.5;
        applyLineStyle(ctx, subEntry.lineStyle);
        const cross = ind.seriesCross?.[subEntry.key];
        if (cross) {
          // Couleur selon la position face à une autre série du panneau : elle change à chaque croisement.
          strokeCrossColoredLine(
            ctx,
            seriesPoints.map((p) => {
              const v = p.value.multi[subEntry.key] as number;
              const ref = p.value.multi[cross.versus];
              return { x: zoomedXScale(p.i + 0.5), y: scale(v), above: typeof ref === "number" ? v >= ref : null };
            }),
            { above: cross.above, below: cross.below, base: seriesColor },
          );
        } else {
          ctx.beginPath();
          seriesPoints.forEach((p, k) => {
            const x = zoomedXScale(p.i + 0.5);
            const y = scale(p.value.multi[subEntry.key] as number);
            if (k === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          });
          ctx.stroke();
        }
      }
    });
  } else {
    // Fundamental indicators (Free Cash Flow, Net Income, P/E…) and a custom "line"-draw one:
    // no fixed reference levels either way — unlike RSI/CHOP there's no universal
    // "overbought/oversold"-style threshold that would mean anything across arbitrary
    // metrics/companies. A fundamental's own `fundamentalChartStyle` (see its doc on
    // Indicator) picks "step"/"area" instead of the default plain diagonal line — a custom
    // indicator has no such setting and always gets the plain line.
    const numericPoints = points as { i: number; value: number }[];
    const lineStyle = isFundamentalKind(ind.kind) ? (ind.fundamentalChartStyle ?? "line") : "line";

    if (lineStyle === "area") {
      const zeroY = scale(0);
      ctx.globalAlpha = 0.12;
      ctx.fillStyle = color;
      ctx.beginPath();
      numericPoints.forEach((p, k) => {
        const x = zoomedXScale(p.i + 0.5);
        if (k === 0) ctx.moveTo(x, zeroY);
        ctx.lineTo(x, scale(p.value));
      });
      ctx.lineTo(zoomedXScale(numericPoints[numericPoints.length - 1].i + 0.5), zeroY);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    ctx.strokeStyle = color;
    ctx.lineWidth = ind.lineWidth ?? 1.5;
    ctx.setLineDash([]);
    ctx.beginPath();
    numericPoints.forEach((p, k) => {
      const x = zoomedXScale(p.i + 0.5);
      const y = scale(p.value);
      if (k === 0) ctx.moveTo(x, y);
      else if (lineStyle === "step") {
        // A flat hold at the previous value's own height, then a vertical jump to this one —
        // the step function the underlying data (forward-filled between report dates) already
        // literally is, rather than "line"'s diagonal interpolation implying a gradual change
        // that didn't really happen.
        const prevY = scale(numericPoints[k - 1].value);
        ctx.lineTo(x, prevY);
        ctx.lineTo(x, y);
      } else {
        ctx.lineTo(x, y);
      }
    });
    ctx.stroke();
  }
}

/** Les quatre lignes d'un « rsiZones » (moyenne et extrême de la survente et du surachat), chacune avec sa couleur, son
 *  style, son opacité et son épaisseur, et son libellé avec la valeur. En e-ink, la couleur du texte. */
/** Les lignes de niveau fixes du panneau (voir paneLevelLines.ts) : couleur réglée, sinon la couleur atténuée du thème à
 *  l'opacité de `paneLevelLineThemeAlpha` (la médiane plus marquée que les seuils) ; en e-ink, toujours celle du thème.
 *  Calées sur la grille des pixels pour rester nettes. */
function drawPaneLevelLines(ctx: CanvasRenderingContext2D, ind: Indicator, scale: ScaleLinear<number, number>, width: number, style: ChartCanvasStyle) {
  ctx.save();
  for (const { key, value } of paneLevelLines(ind)) {
    const line = resolvePaneLevelLine(ind, key);
    if (!line.show) continue;
    const raw = scale(value);
    if (!Number.isFinite(raw)) continue;
    const y = crispLineY(raw, line.width);
    if (style.isEink || line.color === null) {
      const themed = paneLevelLineThemeColor(key, style.colorMuted, style.colorBg);
      ctx.strokeStyle = themed ?? (style.colorMuted || style.colorGrid);
      ctx.globalAlpha = themed ? 1 : paneLevelLineThemeAlpha(key);
    } else {
      ctx.strokeStyle = line.color;
      ctx.globalAlpha = 1;
    }
    ctx.lineWidth = line.width;
    ctx.setLineDash(paneLevelLineDash(line.lineStyle));
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }
  ctx.restore();
}

/** Hauteur réservée à l'en-tête du panneau (nom et valeur de l'indicateur, en haut à gauche), en px. */
const PANE_HEADER_HEIGHT = 22;

/** Les textes des zones du CHOP (« Marché indécis », « Zone de transition », « Marché directionnel ») : couleur réglée,
 *  sinon la couleur atténuée du thème ; en e-ink, la couleur du texte. */
export function drawChopZoneTexts(ctx: CanvasRenderingContext2D, ind: Indicator, scale: ScaleLinear<number, number>, width: number, style: ChartCanvasStyle) {
  const cfg = resolveChopZoneText(ind);
  if (!chopZonesEnabled(ind) || !cfg.show) return;
  const [r0, r1] = scale.range();
  ctx.save();
  const size = textPx(cfg.size);
  ctx.font = `${cfg.bold ? 600 : 400} ${size}px ${style.fontFamily}`;
  const boxes = layoutChopZoneTexts({
    ind,
    yOf: (v) => scale(v),
    top: Math.min(r0, r1),
    bottom: Math.max(r0, r1),
    width,
    lineHeight: Math.ceil(size * 1.2),
    measure: (t) => ctx.measureText(t).width,
    headerHeight: textPx(PANE_HEADER_HEIGHT),
  });
  ctx.fillStyle = style.isEink ? style.colorText : (cfg.color ?? style.colorMuted);
  // Un détourage de la couleur du fond sous chaque texte : lisible même quand la courbe le traverse, de jour comme de nuit.
  ctx.strokeStyle = style.colorBg;
  ctx.lineWidth = 3;
  ctx.lineJoin = "round";
  ctx.setLineDash([]);
  for (const b of boxes) {
    ctx.textAlign = b.align;
    ctx.textBaseline = b.baseline;
    if (style.colorBg) ctx.strokeText(b.text, b.x, b.y);
    ctx.fillText(b.text, b.x, b.y);
  }
  ctx.restore();
}

function drawRsiZoneLines(
  ctx: CanvasRenderingContext2D,
  ind: Indicator,
  levels: RsiZoneLevels,
  scale: ScaleLinear<number, number>,
  width: number,
  style: ChartCanvasStyle
) {
  drawZoneLines(
    ctx,
    RSI_ZONE_LINE_KEYS.map((key) => ({
      value: levels[key],
      line: resolveRsiZoneLine(ind, key),
      label: RSI_ZONE_LINE_LABELS[key].short,
      outside: key === "overboughtExtreme" || key === "oversoldMean",
    })),
    scale,
    width,
    style,
    (v) => v.toFixed(1)
  );
}

/** Des lignes horizontales de niveau (zones du RSI, pics et creux du MACD), de haut en bas, chacune avec son libellé et
 *  sa valeur écrits à droite. `outside` : le libellé au-dessus de la ligne, sinon en dessous ; deux libellés qui se
 *  chevaucheraient (lignes très proches) s'écrivent côte à côte. */
function drawZoneLines(
  ctx: CanvasRenderingContext2D,
  lines: { value: number | null; line: Required<IndicatorLineStyle>; label: string; outside: boolean }[],
  scale: ScaleLinear<number, number>,
  width: number,
  style: ChartCanvasStyle,
  format: (value: number) => string
) {
  ctx.save();
  ctx.font = `600 ${textPx(10)}px ${style.fontFamily}`;
  // Les libellés déjà écrits : un libellé qui en chevaucherait un (deux lignes très proches) se décale à sa gauche.
  const placed: { left: number; right: number; top: number; bottom: number }[] = [];
  for (const { value, line, label, outside } of lines) {
    if (value === null) continue;
    if (!line.show || line.opacity <= 0) continue;
    const y = scale(value);
    if (!Number.isFinite(y)) continue;
    const color = style.isEink ? style.colorText : line.color;
    ctx.globalAlpha = line.opacity / 100;
    ctx.strokeStyle = color;
    ctx.lineWidth = line.width;
    applyLineStyle(ctx, line.lineStyle);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
    // À droite (la légende du panneau occupe la gauche), du côté demandé — pour le RSI, au-dessus du maximum de surachat
    // et de la moyenne de survente, en dessous des deux autres : les deux libellés d'une zone ne se recouvrent pas.
    // Pas la place au bord du panneau (ligne collée en haut ou en bas) : de l'autre côté de la ligne.
    const [r0, r1] = scale.range();
    const lineH = textPx(14);
    const above = outside ? y - lineH >= Math.min(r0, r1) : y + lineH > Math.max(r0, r1);
    ctx.textBaseline = above ? "bottom" : "top";
    ctx.textAlign = "right";
    ctx.fillStyle = color;
    const text = `${label} ${format(value)}`;
    const textWidth = ctx.measureText(text).width;
    const top = above ? y - lineH : y + 2;
    const bottom = top + textPx(12);
    let right = width - 6;
    for (let guard = 0; guard < placed.length; guard++) {
      const hit = placed.find((b) => top < b.bottom && bottom > b.top && right - textWidth < b.right && right > b.left);
      if (!hit) break;
      right = hit.left - 10;
    }
    placed.push({ left: right - textWidth, right, top, bottom });
    ctx.fillText(text, right, above ? y - 2 : y + 2);
  }
  ctx.restore();
}
