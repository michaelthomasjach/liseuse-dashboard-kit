import type { ScaleLinear } from "d3";
import type { ChartDimensions } from "../../internal/useChartDimensions";
import type { Candle } from "./Candle.interface";
import type { TrendLineDrawing } from "./TrendLineDrawing.interface";
import type { DataPoint } from "./DataPoint.interface";
import type { Indicator } from "./Indicator.interface";
import type { IndicatorProjection } from "../indicatorProjection";
import type { ScriptHeatmapOutput } from "../scripting/interfaces/ScriptRunResult.interface";
import type { IndicatorValue } from "./IndicatorValue.interface";
import type { ChartDisplayMode } from "./ChartDisplayMode.interface";
import type { DrawingToolType } from "./DrawingToolType.interface";
import type { PriceBrick } from "../chartModes";
import type { TpoOverlay } from "../hooks/useTpoOverlay";
import type { ChartStyleSettings } from "../chartStyle";
import type { DrawingStyle } from "../drawingStylePresets";

/** Every value `renderCandlestickChart` (and the drawPriceCandles/drawPriceDrawings/
 *  drawVolumeAndPanes phase functions it calls) needs to paint one frame — a plain data bag, not
 *  a class, so the canvas draw effect in CandlestickChart.tsx can build a fresh one from its own
 *  render's state/memos on every call with no lifecycle of its own. */
export interface RenderCandlestickChartParams {
  dims: ChartDimensions;
  plotBoundedHeight: number;
  visible: { d: Candle; i: number }[];
  zoomedXScale: ScaleLinear<number, number>;
  zoomedPriceScale: ScaleLinear<number, number>;
  candleWidth: number;
  /** Espace par bougie (px CSS) sous lequel les bougies deviennent de simples traits (voir render/denseCandles.ts). */
  denseCandleThreshold?: number;
  chartDisplayMode: ChartDisplayMode;
  heikinAshiCandles: Candle[] | null;
  renkoBricks: PriceBrick[];
  lineBreakBricks: PriceBrick[];
  tpoOverlays: TpoOverlay[];
  /** Séance de cotation du symbole (prop `tradingSession`) : le type TPO découpe ses profils par séance. */
  tradingSession?: import("../chartModes").TpoTradingSession | null;
  data: Candle[];
  visibleRange: { start: number; end: number };
  upColorOverride: string | undefined;
  downColorOverride: string | undefined;
  volumeUpColorOverride: string | undefined;
  volumeDownColorOverride: string | undefined;
  volumeVisible: boolean;
  /** Volume dessiné sur la zone des prix (barres en bas, sur leur propre échelle) au lieu de son panneau. */
  volumeOnPrice?: boolean;
  /** Prix masqués (menu « … » de la ligne du symbole) : la série du symbole n'est pas dessinée, le reste oui. */
  priceSeriesHidden?: boolean;
  /** Panneau des prix replié : rien n'est dessiné dans sa zone (réduite à sa ligne de titre). */
  pricePaneCollapsed?: boolean;
  /** Séries de panneau dessinées sur la zone des prix (`Indicator.priceOverlay`), et leur échelle (cachée). */
  priceOverlayIndicators?: Indicator[];
  priceOverlayScales?: Record<string, ScaleLinear<number, number>>;
  volumeCollapsed: boolean;
  zoomedVolumeScale: ScaleLinear<number, number>;
  volumeHeight: number;
  volumeTop: number;
  priceHeight: number;
  ownPaneIndicators: Indicator[];
  indicatorPaneHeights: number[];
  /** L'indicateur sélectionné par un clic : des cercles à intervalle régulier sur sa ligne. */
  selectedIndicatorId?: string | null;
  /** Séparateurs de jours (outil du rail de gauche), voir daySeparators.ts. */
  daySeparators?: import("../daySeparators").DaySeparatorSettings | null;
  /** Alertes de prix de l'application, en lignes pointillées (voir drawPriceAlertLines). */
  priceAlertLines?: import("../render/drawPriceAlertLines").PriceAlertLine[];
  indicatorPaneTops: number[];
  zoomedOwnPaneScales: Record<string, ScaleLinear<number, number>>;
  indicators: Indicator[];
  overlayProjections: {
    drawing: TrendLineDrawing;
    mainReference: number;
    points: { i: number; price: number; open?: number; high?: number; low?: number }[];
    /** Only set when `drawing.overlayDisplayMode === "heikinAshi"` (and `points` has OHLC) —
     *  `points` transformed the same way `useChartDisplayMode`'s own `heikinAshiCandles` derives
     *  from `data`, just applied to the overlay's already-rebased series instead. */
    haPoints?: { i: number; price: number; open: number; high: number; low: number }[];
    /** Only set when `drawing.overlayDisplayMode` is "renko"/"lineBreak" (and `points` has OHLC)
     *  — same `PriceBrick` shape `useChartDisplayMode`'s own renkoBricks/lineBreakBricks use for
     *  `data`, just computed from the overlay's own rebased series, with `startIndex`/`endIndex`
     *  already remapped from positions in that series to real `data`-aligned indices (via
     *  `indexForDate`) so bricks land in the right place on the shared X scale. */
    bricks?: PriceBrick[];
  }[];
  symbolOverlays: TrendLineDrawing[];
  hovered: Candle | null;
  hoverY: number | null;
  hoverVolumeY: number | null;
  hoverIndicatorPaneId: string | null;
  hoverIndicatorPaneY: number | null;
  hoverIndex: number | null;
  /** Case du réticule vertical : comme hoverIndex, mais sans borne (espace vide à droite de la dernière bougie). */
  crosshairIndex?: number | null;
  visibleDrawings: TrendLineDrawing[];
  hoveredDrawingId: string | null;
  /** Dessins sélectionnés : leur étiquette d'unité de temps reste affichée, ramenée au bord, même quand
   *  leur point d'ancrage sort de l'écran (celle des autres dessins disparaît alors). */
  selectedDrawingIds?: string[];
  /** Libellé d'une unité de temps de dessin (« 1week » → « 1 semaine »), d'après la liste `timeframes`. */
  drawingTimeframeLabel: (timeframe: string) => string;
  /** Unité de temps affichée par le graphique (valeur de `timeframe`) : un dessin tracé dans cette unité n'y affiche
   *  pas son étiquette d'unité de temps (voir `showsTimeframeLabel`). */
  chartTimeframe?: string | null;
  /** Réglages par défaut de l'outil armé (dernier style ou style enregistré actif), lus par l'aperçu du tracé
   *  (étiquettes des points d'une figure masquées ou non). */
  pendingToolStyle?: DrawingStyle | null;
  activeTool: DrawingToolType | null;
  pendingPoint: DataPoint | null;
  previewPoint: DataPoint | null;
  pendingSecondPoint: DataPoint | null;
  pendingExtraPoints: DataPoint[];
  brushPreview: DataPoint[] | null;
  measurePoints: { p1: DataPoint; p2: DataPoint } | null;
  /** Panneau du dessin en cours de pose ("price", "volume" ou l'id d'un indicateur, voir paneDrawings.ts) : son aperçu
   *  (points posés, trait jusqu'au pointeur, pinceau) est peint dans ce panneau, sur son échelle. Absent : les prix. */
  placementAxis?: string;
  livePrice: boolean;
  /** Avec ce que certains indicateurs tracent en plus de leur série (lignes de zones, divergences : voir IndicatorPaneExtras). */
  visibleIndicators: ({ indicator: Indicator; points: { i: number; value: IndicatorValue }[] } & import("./IndicatorPaneExtras.interface").IndicatorPaneExtras)[];
  /** Each projecting indicator's own continuation past the last bar — see `drawIndicatorProjections`
   *  and `computeIndicatorProjection`. Empty when nothing has the option on, which is the default. */
  indicatorProjections: IndicatorProjection[];
  /** Liquidity fields a script drew — see `drawScriptHeatmaps`. Empty unless a script called
   *  `plot.overlay(...).heatmap(...)`, which is the normal case. */
  scriptHeatmaps: ScriptHeatmapOutput[];
  /** Bougies recolorées (règles des paramètres du graphique et `plot.candleColor` des scripts), par index dans
   *  `data` — voir `computeCandleColors`. `null` : aucune, le cas courant. */
  candleColors: Map<number, import("./CandleColorRule.interface").CandleColorOverride> | null;
  /** Icônes posées au-dessus ou en dessous des bougies par les règles du style conditionnel des bougies — voir
   *  `computeCandleIcons`. Absent ou `null` : aucune, le cas courant. */
  candleIcons?: import("./CandleColorRule.interface").CandleIconMark[] | null;
  indexForDate: (d: Date) => number;
  /** Outil « Interroger l'IA sur une zone » : index de la dernière bougie close, où s'arrête la zone en cours de pose
   *  (voir `lastClosedCandleIndex`). Absent : la dernière bougie. */
  rangeAskMaxIndex?: number;
  /** Draws a diagonal-hatched marker over the price pane's own "future" — from just past the last
   *  candle to the plot's right edge — see drawFutureZone.ts. A chart-settings toggle, not a
   *  prop; default false. */
  futureZoneVisible: boolean;
  /** Mirror of `futureZoneVisible` — see `drawPastZone.ts`'s own doc (in `drawFutureZone.ts`). */
  pastZoneVisible: boolean;
  /** Voir `CandlestickChartProps.timeMarker` et drawTimeMarker.ts. */
  timeMarker?: { date: Date; color?: string } | null;
  /** Replay mode — see CandlestickChartProps.replay, useReplayState.ts, and drawReplayMask.ts's
   *  own doc. `replayPreviewIndex` drives the translucent preview while `replayArmed` (choosing
   *  a cutoff); `replayCutoffIndex` drives the opaque cover once `replayActive` (committed). */
  replayArmed: boolean;
  replayActive: boolean;
  replayPreviewIndex: number | null;
  replayCutoffIndex: number | null;
  /** Réglages de la fenêtre des paramètres (grilles, réticule, mèches, ligne du dernier prix…) — voir
   *  `ChartStyleSettings`. Absent : rendu par défaut. */
  chartStyle?: ChartStyleSettings;
  /** Facteur de taille des textes dessinés sur le canvas (« Textes dans le graphique » de l'appareil). Absent : 1. */
  textScale?: number;
  /** Format des cours écrits sur le canvas (libellés des dessins, niveaux) : celui du graphique. Absent : 2 décimales. */
  priceFormat?: (value: number) => string;
  /** Alertes à signaler d'une cloche contre l'axe des prix : dessins qui en portent une, et niveaux des alertes de prix
   *  posées sans dessin (voir drawAlertMarkers.ts). */
  alertMarkers?: { drawingIds: string[]; priceLevels: number[] };
  /** Positions des dates de l'axe du temps, pour la grille verticale. */
  dateTickValues?: number[];
  /** Bougies futures (outil « Bougies futures ») : `data` se termine par des bougies projetées à partir de l'indice
   *  `from` (la dernière bougie réelle quand la projection y est fusionnée), dessinées à part (drawProjectedCandles.ts)
   *  après le trait « Projection » (`label`). `realLength` : les bougies réelles ; `realLastClose` : la clôture réelle de
   *  la dernière, pour la ligne du dernier prix. Absent ou `from` null : pas de projection. */
  projection?: {
    from: number | null;
    realLength: number;
    realLastClose: number;
    label: string;
    /** Bougies affichées du segment sélectionné (indices inclus) : leur fond est teinté. */
    selected?: { start: number; end: number } | null;
  } | null;
}
