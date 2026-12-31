import type { ChartCanvasStyle } from "../interfaces/ChartCanvasStyle.interface";
import { chartSurfaceColor, lineDash, type ChartStyleSettings } from "../chartStyle";
import { readableOn } from "../../../forms/themedColor";

/** Lit une fois, sur le DOM, les couleurs et réglages de dessin du canvas (un canvas n'a aucune
 *  liaison vivante avec les propriétés CSS). Partagé par le graphique principal et la colonne des
 *  volets ancrés, pour qu'ils ne divergent jamais. Les surcharges de couleur (props) passent devant. */
export function readChartCanvasStyle(wrapper: HTMLElement, upColorOverride?: string, downColorOverride?: string): ChartCanvasStyle {
  const computed = getComputedStyle(wrapper);
  // Les variables optionnelles --lq-chart-* (jamais déclarées par tokens.css) : vides si le thème
  // ne les pose pas, d'où les replis — qui sont les valeurs d'avant leur introduction.
  const token = (name: string) => computed.getPropertyValue(name).trim();
  const tokenNumber = (name: string, fallback: number) => {
    const n = parseFloat(token(name));
    return Number.isFinite(n) ? n : fallback;
  };
  const dashToken = token("--lq-chart-grid-dash");
  const gridDash =
    dashToken === "" ? [2, 3] : dashToken === "none" ? [] : dashToken.split(/[\s,]+/).map(parseFloat).filter((n) => Number.isFinite(n));
  const colorUp = computed.getPropertyValue("--lq-color-up").trim();
  const colorDown = computed.getPropertyValue("--lq-color-down").trim();
  return {
    colorUp: upColorOverride ?? colorUp,
    colorDown: downColorOverride ?? colorDown,
    colorCandleUp: upColorOverride ?? (token("--lq-chart-candle-up") || colorUp),
    colorCandleDown: downColorOverride ?? (token("--lq-chart-candle-down") || colorDown),
    wickWidth: tokenNumber("--lq-chart-candle-wick-width", 1),
    gridWidth: tokenNumber("--lq-chart-grid-width", 1),
    gridDash,
    volumeOpacity: tokenNumber("--lq-chart-volume-opacity", 0.55),
    colorBg: computed.getPropertyValue("--lq-color-bg").trim(),
    colorText: computed.getPropertyValue("--lq-color-text").trim(),
    colorMuted: computed.getPropertyValue("--lq-color-text-muted").trim(),
    colorAccent: computed.getPropertyValue("--lq-color-accent").trim(),
    colorGrid: token("--lq-chart-grid-color") || computed.getPropertyValue("--lq-color-border-subtle").trim(),
    fontFamily: computed.getPropertyValue("--lq-font-family").trim() || "sans-serif",
    isEink: wrapper.closest('[data-lq-palette="eink"]') !== null,
  };
}

/** Les couleurs du thème, complétées des réglages de la fenêtre des paramètres (`ChartStyleSettings`) : mèches et
 *  bordures, grilles, séparateurs, réticule, ligne du dernier prix, fond. Sans réglage, le style reste tel quel. */
export function applyChartStyle(style: ChartCanvasStyle, chartStyle: ChartStyleSettings | undefined): ChartCanvasStyle {
  if (!chartStyle || Object.keys(chartStyle).length === 0) return style;
  const s = chartStyle;
  // Mode jour / nuit imposé, différent de celui du site : les couleurs de texte et de grille de ce mode.
  const themed = s.surfaceTokens ? { colorText: s.surfaceTokens.text, colorMuted: s.surfaceTokens.muted, colorGrid: s.surfaceTokens.borderSubtle, colorAccent: s.surfaceTokens.accent } : {};
  // Toile d'une couleur réglée (blanche en mode nuit, par exemple) : l'accent (ligne de clôture par défaut, dessins),
  // le texte et le gris du thème restent lisibles dessus, éclaircis ou assombris au besoin.
  const surface = chartSurfaceColor(s, style.colorBg);
  const readable = surface
    ? {
        colorText: readableOn(themed.colorText ?? style.colorText, surface, 3),
        colorMuted: readableOn(themed.colorMuted ?? style.colorMuted, surface, 2),
        colorAccent: readableOn(themed.colorAccent ?? style.colorAccent, surface, 2),
      }
    : {};
  return {
    ...style,
    colorBg: s.backgroundColor ?? style.colorBg,
    ...themed,
    ...readable,
    chartTypes: {
      ha: { up: s.haUpColor, down: s.haDownColor, borderUp: s.haBorderUpColor, borderDown: s.haBorderDownColor, wickUp: s.haWickUpColor, wickDown: s.haWickDownColor },
      bar: { up: s.barUpColor, down: s.barDownColor, width: s.barWidth },
      line: {
        color: s.lineColor,
        strokeGradient: s.lineGradient ? { top: s.lineTopColor ?? s.lineColor ?? readable.colorAccent ?? style.colorAccent, bottom: s.lineBottomColor ?? s.lineColor ?? readable.colorAccent ?? style.colorAccent } : undefined,
        width: s.lineWidth,
        dash: s.lineStyle ? lineDash(s.lineStyle, []) : undefined,
        fill: s.lineFill,
        fillColor: s.lineFillColor,
        gradient: s.lineFillGradient,
        top: s.lineFillTopColor,
        bottom: s.lineFillBottomColor,
      },
      renko: { up: s.renkoUpColor, down: s.renkoDownColor, borderUp: s.renkoBorderUpColor, borderDown: s.renkoBorderDownColor },
      lineBreak: { up: s.lineBreakUpColor, down: s.lineBreakDownColor, borderUp: s.lineBreakBorderUpColor, borderDown: s.lineBreakBorderDownColor },
      hollow: s.hollowCandles,
      volumeBar: { up: s.volumeBarUpColor, down: s.volumeBarDownColor },
      column: { up: s.columnUpColor, down: s.columnDownColor },
      highLow: { up: s.highLowUpColor, down: s.highLowDownColor },
      lineMarkers: { color: s.lineMarkersColor, size: s.lineMarkersSize, area: s.lineMarkersArea, areaColor: s.lineMarkersAreaColor },
      stepLine: { color: s.stepLineColor, width: s.stepLineWidth, area: s.stepLineArea, areaColor: s.stepLineAreaColor },
      tpo: { blockMinutes: s.tpoBlockMinutes, period: s.tpoPeriod, valueAreaPercent: s.tpoValueAreaPercent, value: s.tpoValueColor, outside: s.tpoOutsideColor, poc: s.tpoPocColor, level: s.tpoLevelColor, initialBalance: s.tpoInitialBalance, singlePrints: s.tpoSinglePrints, ib: s.tpoIbColor, singlePrint: s.tpoSinglePrintColor },
    },
    colorWickUp: s.wickUpColor,
    colorWickDown: s.wickDownColor,
    colorBorderUp: s.borderUpColor,
    colorBorderDown: s.borderDownColor,
    horzGridVisible: s.horzGridVisible,
    colorGridH: s.horzGridColor,
    gridDashH: s.horzGridStyle ? lineDash(s.horzGridStyle, style.gridDash) : undefined,
    vertGrid: s.vertGridVisible ? { color: s.vertGridColor ?? style.colorGrid, dash: lineDash(s.vertGridStyle, style.gridDash) } : undefined,
    colorPaneSeparator: s.paneSeparatorColor,
    paneSeparatorWidth: s.paneSeparatorWidth,
    crosshair:
      s.crosshairColor || s.crosshairStyle || s.crosshairWidth
        ? { color: s.crosshairColor ?? style.colorMuted, dash: lineDash(s.crosshairStyle, [3, 3]), width: s.crosshairWidth ?? 1 }
        : undefined,
    lastPriceLine:
      s.lastPriceLine !== undefined || s.lastPriceLineStyle || s.lastPriceLineColor || s.lastPriceLineUpColor || s.lastPriceLineDownColor
        ? {
            visible: s.lastPriceLine,
            dash: lineDash(s.lastPriceLineStyle, [3, 3]),
            color: s.lastPriceLineColor,
            upColor: s.lastPriceLineUpColor,
            downColor: s.lastPriceLineDownColor,
          }
        : undefined,
  };
}
