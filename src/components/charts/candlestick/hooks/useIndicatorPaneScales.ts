import { useMemo } from "react";
import { withAttachedValues } from "../attachedIndicators";
import { unavailableForSymbol } from "../equityOnly";
import * as d3 from "d3";
import type { Candle } from "../interfaces/Candle.interface";
import type { FundamentalDataPoint } from "../interfaces/FundamentalDataPoint.interface";
import type { Indicator } from "../interfaces/Indicator.interface";
import type { IndicatorValue } from "../interfaces/IndicatorValue.interface";
import type { TrendLineDrawing } from "../interfaces/TrendLineDrawing.interface";
import { computeIndicatorValues } from "../indicators";
import { computeIndicatorProjection, type IndicatorProjection } from "../indicatorProjection";
import { indicatorLabel } from "../indicatorCatalog";
import { rsiZoneLevelsFor, rsiZonesActive, type RsiZoneLevels } from "../rsiZones";
import { macdZoneLevelsFor, macdZonesActive } from "../macdZones";
import { divergencesActive, divergencesFor } from "../divergences";
import type { IndicatorPaneExtras } from "../interfaces/IndicatorPaneExtras.interface";
import { usePaneStackScales } from "./usePaneStackScales";
import { uiText } from "../uiText";
import { drawableAxisAtY as drawableAxisAtYIn, resolvePaneFrame, type PaneFrame, type PaneFrameLayout } from "../paneDrawings";

export interface UseIndicatorPaneScalesArgs {
  data: Candle[];
  fundamentals: FundamentalDataPoint[] | undefined;
  /** Voir `CandlestickChartProps.dailyCandles`. */
  dailyCandles?: Candle[];
  /** Voir `CandlestickChartProps.timeframeCandles`. */
  timeframeCandles?: import("../indicators").TimeframeCandles;
  /** Voir `CandlestickChartProps.symbolIsEquity` : false, un indicateur réservé aux actions n'a aucune valeur. */
  symbolIsEquity?: boolean;
  indicators: Indicator[];
  ownPaneIndicators: Indicator[];
  indicatorPaneHeights: number[];
  indicatorPaneTops: number[];
  paneYTransform: Record<string, d3.ZoomTransform>;
  visibleRange: { start: number; end: number };
  zoomedPriceScale: d3.ScaleLinear<number, number>;
  zoomedVolumeScale: d3.ScaleLinear<number, number>;
  volumeVisible: boolean;
  /** Volume replié (sa ligne de titre seule) : aucun dessin ne s'y pose ni ne s'y trace. */
  volumeCollapsed?: boolean;
  volumeTop: number;
  volumeHeight: number;
  priceHeight: number;
  /** Séries de panneau affichées sur le graphique des prix (`Indicator.priceOverlay`) : une échelle chacune, ajustée
   *  à ses valeurs visibles, sur toute la hauteur de la zone des prix. */
  priceOverlayIndicators?: Indicator[];
  /** Dernière bougie visible (sous replay, la coupure) : les lignes d'un « rsiZones » ne lisent rien au-delà. */
  lastIndex?: number;
}

const NO_TRANSFORM: Record<string, d3.ZoomTransform> = {};

/** Every indicator's own computed values (full + windowed to the visible range) and, for
 *  "own"-pane ones (RSI/CHOP/MACD/fundamentals), their own Y-scale — plus the small helpers that
 *  resolve a drawing's `valueAxis` (price/volume/an indicator's own pane id) to the right scale
 *  and pixel offset, used both to place a drawing on the pane the user clicked and to read one
 *  back for rendering/hit-testing. */
export function useIndicatorPaneScales({
  data,
  fundamentals,
  dailyCandles,
  timeframeCandles,
  symbolIsEquity,
  indicators,
  ownPaneIndicators,
  indicatorPaneHeights,
  indicatorPaneTops,
  paneYTransform,
  visibleRange,
  zoomedPriceScale,
  zoomedVolumeScale,
  volumeVisible,
  volumeCollapsed = false,
  volumeTop,
  volumeHeight,
  priceHeight,
  priceOverlayIndicators = [],
  lastIndex,
}: UseIndicatorPaneScalesArgs) {
  // Expensive (O(data.length) per indicator) — recomputed only when the data or the indicator
  // list itself changes, never on pan/zoom (which would otherwise redo this every frame).
  const indicatorValues = useMemo(
    () =>
      withAttachedValues(
        indicators,
        (indicator) => (unavailableForSymbol(indicator, symbolIsEquity) ? new Array<null>(data.length).fill(null) : computeIndicatorValues(data, indicator, fundamentals, dailyCandles, timeframeCandles)),
        data.map((d) => d.volume ?? null),
      ),
    [data, indicators, fundamentals, dailyCandles, timeframeCandles, symbolIsEquity]
  );

  // Lignes des pics et des creux d'un MACD, divergences d'un RSI ou d'un MACD : relevées sur tout l'historique (jusqu'à
  // la coupure du replay), une fois par changement de données ou de réglages, jamais au défilement.
  const indicatorExtras = useMemo(() => {
    const out = new Map<string, Omit<IndicatorPaneExtras, "rsiZoneLevels">>();
    for (const { indicator, values } of indicatorValues) {
      const macdZoneLevels = macdZonesActive(indicator) ? macdZoneLevelsFor(indicator, values, lastIndex) : null;
      const divergences = divergencesActive(indicator) ? divergencesFor(indicator, values, data, lastIndex) : null;
      if (macdZoneLevels || divergences) out.set(indicator.id, { macdZoneLevels, divergences });
    }
    return out;
  }, [indicatorValues, data, lastIndex]);

  // Cheap: slices the precomputed arrays down to the same padded visible window `visible` uses,
  // dropping the null (warm-up period) entries.
  const visibleIndicators = useMemo(() => {
    const start = Math.max(0, visibleRange.start - 2);
    const end = Math.min(data.length, visibleRange.end + 2);
    return indicatorValues.map(({ indicator, values }) => {
      const points: { i: number; value: IndicatorValue }[] = [];
      for (let i = start; i < end; i++) {
        const v = values[i];
        if (v !== null) points.push({ i, value: v });
      }
      // Relevées sur les dernières bougies de l'historique, pas sur celles à l'écran : les lignes ne bougent pas au défilement.
      const rsiZoneLevels: RsiZoneLevels | null = rsiZonesActive(indicator) ? rsiZoneLevelsFor(indicator, values, lastIndex) : null;
      return { indicator, points, rsiZoneLevels, ...indicatorExtras.get(indicator.id) };
    });
  }, [indicatorValues, indicatorExtras, data.length, visibleRange, lastIndex]);

  /** Each projecting indicator's own continuation past the last bar.
   *
   *  Beside `visibleIndicators` rather than inside it: that one is a window onto data that exists,
   *  clipped to what is on screen, and these points are on the other side of the last bar — they
   *  would be filtered straight back out. It is also why this reads the *full* `indicatorValues`
   *  and not the visible slice: a projection fitted on the thirty bars that happen to be in view
   *  would change every time the chart is panned. */
  const indicatorProjections = useMemo(
    () =>
      indicatorValues
        .map(({ indicator, values }) => computeIndicatorProjection(indicator, values, data.length))
        .filter((projection): projection is IndicatorProjection => projection !== null),
    [indicatorValues, data.length]
  );

  // One Y-scale per "own"-pane indicator, shared between the canvas draw effect and the SVG axis
  // ticks below it (computed once here instead of duplicated in both places, which would risk
  // the two drifting out of sync). RSI/CHOP are always 0-100 by definition; MACD and every
  // fundamental indicator auto-fit to whatever's currently visible, same spirit as YAutoScaling
  // for price — a fundamental's own unit varies wildly by metric (revenue in the billions, a P/E
  // ratio in the tens) and by company, so no fixed domain could ever make sense for it. See
  // usePaneStackScales.ts's own doc for why this one stack's own scale computation is a call into
  // a shared hook instead of being inlined here — a `plot.pane(..., {dock})` script pane's own
  // left/right column needs the exact same logic for its own (separate) stack of indicators.
  const { ownPaneScales, zoomedOwnPaneScales } = usePaneStackScales({ ownPaneIndicators, indicatorPaneHeights, visibleIndicators, paneYTransform });
  // Sur les prix : la même logique d'échelle qu'un panneau (0-100 pour un RSI, ajustée sinon), sur la hauteur des prix.
  const priceOverlayHeights = useMemo(() => priceOverlayIndicators.map(() => priceHeight), [priceOverlayIndicators, priceHeight]);
  const { zoomedOwnPaneScales: priceOverlayScales } = usePaneStackScales({
    ownPaneIndicators: priceOverlayIndicators,
    indicatorPaneHeights: priceOverlayHeights,
    visibleIndicators,
    paneYTransform: NO_TRANSFORM,
  });

  // Resolves a drawing's own `valueAxis` (undefined/"price", "volume", or an own-pane
  // indicator's id) to that pane's current zoomed scale plus its vertical offset within the
  // plot's overall (untranslated) canvas coordinate space — the same space toDataPoint/the
  // drawing-rendering effect already work in for price, just generalized to reach any pane.
  // Falls back to price if `valueAxis` names a pane that's gone (indicator removed, volume
  // hidden) rather than crashing — the drawing just renders using the price scale until edited.
  function paneScaleAndOffset(valueAxis: string | undefined): { scale: d3.ScaleLinear<number, number>; offset: number } {
    if (!valueAxis || valueAxis === "price") return { scale: zoomedPriceScale, offset: 0 };
    if (valueAxis === "volume" && volumeVisible) return { scale: zoomedVolumeScale, offset: priceHeight + volumeTop };
    const idx = ownPaneIndicators.findIndex((ind) => ind.id === valueAxis);
    if (idx !== -1) return { scale: zoomedOwnPaneScales[valueAxis], offset: priceHeight + indicatorPaneTops[idx] };
    return { scale: zoomedPriceScale, offset: 0 };
  }

  // A "horizontal"/"ray" drawing's own y1, converted to a pixel Y in the plot's overall
  // (untranslated) coordinate space via paneScaleAndOffset — the one-liner every rendering/
  // hit-testing/handle-positioning site for these two lineTypes needs, spelled out once instead
  // of repeating the same scale-then-offset pair at each call site.
  function pixelYForDrawing(dr: TrendLineDrawing): number {
    const { scale, offset } = paneScaleAndOffset(dr.valueAxis);
    return offset + scale(dr.y1);
  }

  // Human-readable name for a valueAxis value, for the edit modal's own field label.
  function valueAxisLabel(valueAxis: string | undefined): string {
    if (!valueAxis || valueAxis === "price") return uiText("Prix", "Price", "Precio");
    if (valueAxis === "volume") return "Volume";
    const ind = ownPaneIndicators.find((i) => i.id === valueAxis);
    return ind ? indicatorLabel(ind) : uiText("Prix", "Price", "Precio");
  }

  // The inverse: given a mouseY (relative to the plot's own top, e.clientY - rect.top — same
  // convention as toDataPoint), which pane it's currently over — used when a new "horizontal"/
  // "ray"/free two-point line is first placed, to decide which pane it gets anchored to.
  function resolveValueAxisAtY(mouseY: number): string {
    if (mouseY <= priceHeight) return "price";
    if (volumeVisible && mouseY > priceHeight + volumeTop && mouseY <= priceHeight + volumeTop + volumeHeight) return "volume";
    const relY = mouseY - priceHeight;
    const idx = indicatorPaneTops.findIndex((top, i) => relY >= top && relY < top + indicatorPaneHeights[i]);
    return idx !== -1 ? ownPaneIndicators[idx].id : "price";
  }

  // Dessins de panneau (voir paneDrawings.ts) : le cadre d'un panneau (échelle, haut, hauteur), null s'il n'accepte
  // pas de dessin ; et le panneau sous le pointeur où un dessin peut être posé.
  const paneLayout: PaneFrameLayout = {
    priceHeight,
    zoomedPriceScale,
    volumeVisible,
    volumeCollapsed,
    volumeTop,
    volumeHeight,
    zoomedVolumeScale,
    ownPaneIndicators,
    indicatorPaneTops,
    indicatorPaneHeights,
    zoomedOwnPaneScales,
  };
  function paneFrame(axis: string | undefined): PaneFrame | null {
    return resolvePaneFrame(paneLayout, !axis ? "price" : axis);
  }
  function drawableAxisAtY(mouseY: number): string | null {
    return drawableAxisAtYIn(paneLayout, mouseY);
  }

  return {
    paneFrame,
    drawableAxisAtY,
    indicatorValues,
    indicatorProjections,
    visibleIndicators,
    ownPaneScales,
    zoomedOwnPaneScales,
    priceOverlayScales,
    paneScaleAndOffset,
    pixelYForDrawing,
    valueAxisLabel,
    resolveValueAxisAtY,
  };
}
