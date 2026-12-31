import { defaultDeviation, supportsDeviation } from "./candlestick/lineDeviation";
import { ThemedColorContext } from "../forms/themedColor";
import { resolveRegressionDrawings } from "./candlestick/regressionTrend";
import { CHANNEL_MARGIN_TYPES, clampChannelMarginPct } from "./candlestick/channelMargin";
import { ChartStyleDefaultsContext } from "./candlestick/chartStyle";
import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { RunStatsBand, RUN_STATS_BAND_HEIGHT } from "./candlestick/components/RunStatsBand";
import { computeColorRunStats, heikinAshiDirection } from "./candlestick/runStats";
import type { ChartTemplateSnapshot } from "./candlestick/interfaces/ChartTemplate.interface";
import { createPortal } from "react-dom";
import type { IndicatorKind } from "./candlestick/interfaces/IndicatorKind.interface";
import type { IndicatorCodeTarget } from "./candlestick/interfaces/IndicatorInfoTarget.interface";
import type { Indicator } from "./candlestick/interfaces/Indicator.interface";
import { INDICATOR_SCRIPT_SOURCES } from "./candlestick/indicatorScriptSources";
import { scriptIdFromIndicatorId } from "./candlestick/scripting/scriptOutputToCustomIndicatorDef";
import { scriptPaneRemoval } from "./candlestick/scriptPaneRemoval";
import * as d3 from "d3";
import { useChartDimensions } from "./internal/useChartDimensions";
import { useViewportWidth } from "./internal/useViewportWidth";
import { useChartFontDevice } from "./candlestick/hooks/useChartFontDevice";
import { AXIS_FONT_PX, NO_FONT_SCALE, fontScaleCssVars, resolveFontScales } from "./candlestick/chartFontScales";
import type { ChartMargin, ChartDimensions } from "./internal/useChartDimensions";
import { useFullscreen } from "./internal/useFullscreen";
import { useSymbolSearchState } from "./candlestick/hooks/useSymbolSearchState";
import type { SymbolSearchTab } from "./candlestick/symbolSearchTabs";
import { useChartEvents } from "./candlestick/hooks/useChartEvents";
import { useChartDisplayMode } from "./candlestick/hooks/useChartDisplayMode";
import { useTpoOverlay } from "./candlestick/hooks/useTpoOverlay";
import { useChartAppearance } from "./candlestick/hooks/useChartAppearance";
import { usePaneLayout } from "./candlestick/hooks/usePaneLayout";
import { useChartTemplates } from "./candlestick/hooks/useChartTemplates";
import { useStrategyMarkers } from "./candlestick/hooks/useStrategyMarkers";
import { useStrategyPanelState } from "./candlestick/hooks/useStrategyPanelState";
import { useAiChartContext } from "./candlestick/ai/useAiChartContext";
import { useAiAssistant } from "./candlestick/ai/useAiAssistant";
import { RangeAskOverlay } from "./candlestick/components/RangeAskOverlay";
import { buildRangeAskRequest, clampRangeToCandles, lastClosedCandleIndex, orderedRange, rangeAskLength } from "./candlestick/rangeAsk";
import type { ChartRangeAsk, ChartRangeAskKind, ChartRangeAskLength } from "./candlestick/interfaces/ChartRangeAsk.interface";
import { AiHost, type AiView } from "./candlestick/ai/components/AiHost";
import { AiPanel } from "./candlestick/ai/components/AiPanel";
import { ChartWatermark } from "./candlestick/components/ChartWatermark";
import { TrendCalculatorPane } from "./candlestick/components/TrendCalculatorPane";
import { TREND_CALC_TIMEFRAMES } from "./candlestick/trendCalculator";
import { confluenceNeededTimeframes, resolveConfluenceSettings } from "./candlestick/confluence";
import { mtfInertiaLoadTimeframes, resolveMtfInertiaSettings } from "./candlestick/mtfInertia";
import type { CandleTimeframe } from "./candlestick/indicators";
import { ChartCustomWatermark } from "./candlestick/components/ChartCustomWatermark";
import { customWatermarkShown, resetCustomWatermarkPosition } from "./candlestick/customWatermark";
import type { ChartCustomWatermark as ChartCustomWatermarkValue } from "./candlestick/interfaces/ChartCustomWatermark.interface";
import { ChartNavigationButtons } from "./candlestick/components/ChartNavigationButtons";
import { IndicatorHelpProvider } from "./candlestick/components/IndicatorHelp";
import { strategyAiRequest, type StrategyAiPrompt } from "./candlestick/strategy/strategyAiPrompts";
import { anthropicSend } from "./candlestick/ai/anthropicSend";
import { useHoverSync } from "./candlestick/hooks/useHoverSync";
import { usePaneDragReorder } from "./candlestick/hooks/usePaneDragReorder";
import { useThemePaletteTick } from "./candlestick/hooks/useThemePaletteTick";
import { useDefaultDrawingColor } from "./candlestick/hooks/useDefaultDrawingColor";
import { useThemeCandleColors } from "./candlestick/hooks/useThemeCandleColors";
import { useAddLineHandlers } from "./candlestick/hooks/useAddLineHandlers";
import { useZoomAndScales } from "./candlestick/hooks/useZoomAndScales";
import { useBarRangeSelection } from "./candlestick/hooks/useBarRangeSelection";
import { useIndicatorPaneScales } from "./candlestick/hooks/useIndicatorPaneScales";
import { computeCandleColors, computeCandleIcons } from "./candlestick/candleColorRules";
import { useDockedPaneColumnsState } from "./candlestick/hooks/useDockedPaneColumnsState";
import { useDrawingState } from "./candlestick/hooks/useDrawingState";
import { useDrawingInteractions } from "./candlestick/hooks/useDrawingInteractions";
import { useMobilePointPlacement } from "./candlestick/hooks/useMobilePointPlacement";
import { useDrawingToolMenuAnchors } from "./candlestick/hooks/useDrawingToolMenuAnchors";
import { useFloatingToolbarState } from "./candlestick/hooks/useFloatingToolbarState";
import { useAlertFlow } from "./candlestick/hooks/useAlertFlow";
import { useReplayState } from "./candlestick/hooks/useReplayState";
import { useFutureCandles } from "./candlestick/hooks/useFutureCandles";
import { FutureCandlesOverlay, FutureCandlesSegmentModal, FutureCandlesSelectionBar, FutureCandlesSettingsModal } from "./candlestick/components/FutureCandlesOverlay";
import { autoChannelOffset } from "./candlestick/drawingGeometry";
import { hideDrawingLabels, hideIndicatorLabels } from "./candlestick/chartLabels";
import { MAX_FUTURE_CANDLES_PER_SEGMENT, MAX_FUTURE_CANDLES_PER_SYMBOL, futureCandlesEdgeScroll, futureCandlesRoomShift } from "./candlestick/futureCandles";
import { useClosePulse } from "./candlestick/hooks/useClosePulse";
import { useCorrelationSetup } from "./candlestick/hooks/useCorrelationSetup";
import { instrumentPriceDecimals } from "./candlestick/instrumentPrecision";
import { useRenderCandlestickChart } from "./candlestick/hooks/useRenderCandlestickChart";
import { useSidePanel } from "./candlestick/hooks/useSidePanel";
import { useChartScripting } from "./candlestick/hooks/useChartScripting";
import { ScriptRunnerHost } from "./candlestick/scripting/components/ScriptRunnerHost";
import { ChartHeader, shortTimeframeLabel } from "./candlestick/components/ChartHeader";
import type { TemplateControlsHandle } from "./candlestick/components/TemplateControls";
import type { ChartContextMenuItem } from "./candlestick/components/ChartContextMenu";
import { ChartMarketState } from "./candlestick/components/ChartMarketState";
import { ChartSidePanel } from "./candlestick/components/ChartSidePanel";
import { ChartStrategyHost } from "./candlestick/strategy/ChartStrategyHost";
import { DEFAULT_STRATEGY_SETTINGS } from "./candlestick/interfaces/StrategySettings.interface";
import type { StrategySettings } from "./candlestick/interfaces/StrategySettings.interface";
import { ChartSidePaneColumn } from "./candlestick/components/ChartSidePaneColumn";
import { ToolsRail } from "./candlestick/components/ToolsRail";
import { SketchOverlay } from "./candlestick/components/SketchOverlay";
import { calendarTickLabel } from "./candlestick/timeTicks";
import { getIndicatorLanguage } from "./candlestick/indicatorLanguage";
import { SketchHelpModal } from "./candlestick/components/SketchHelpModal";
import { CustomToolbarsLayer } from "./candlestick/components/CustomToolbarsLayer";
import { useCustomToolbars } from "./candlestick/hooks/useCustomToolbars";
import { ChartLegend } from "./candlestick/components/ChartLegend";
import { PaneHeaders } from "./candlestick/components/PaneHeaders";
import { ObjectTreeModal, type ObjectTreeItem, type ObjectTreeZone } from "./candlestick/components/ObjectTreeModal";
import { AlarmClockIcon, BarChartIcon, MaximizeIcon, MinimizeIcon, CodeIcon, LineCloseModeIcon, OverlayBadgeIcon, PaneBadgeIcon } from "../icons";
import { ChartPlotOverlays } from "./candlestick/components/ChartPlotOverlays";
import { ScriptTableOverlay } from "./candlestick/components/ScriptTableOverlay";
import { ScriptLabelOverlay } from "./candlestick/components/ScriptLabelOverlay";
import { OverlayInteractionLayer, type OverlayDragPart } from "./candlestick/components/OverlayInteractionLayer";
import { FloatingDrawingToolbar } from "./candlestick/components/FloatingDrawingToolbar";
import { ChartModals } from "./candlestick/components/ChartModals";
import { ChartEventTooltip } from "./EventTooltip";
import { SeasonalityView } from "./SeasonalityView";
import "./charts-shared.css";

import type { CandlestickChartProps } from "./CandlestickChart.types";
import type { Candle as AiCandle } from "./candlestick/interfaces/Candle.interface";
import type { OverlayDataPoint as AiOverlayPoint } from "./candlestick/interfaces/TrendLineDrawing.interface";
import { formatNumber } from "../../theme/numberFormat";

export type {
  Candle,
  ChartEvent,
  FundamentalDataPoint,
  SymbolSearchCategory,
  SymbolSearchResult,
  SymbolSearchList,
  TrendLineDrawing,
  OverlayDataPoint,
  IndicatorKind,
  IndicatorBand,
  IndicatorMACD,
  Indicator,
  CustomIndicatorDef,
  ChartTemplate,
  ChartTemplateSnapshot,
  ChartTemplateScript,
  ChartTemplateMenuItem,
  ChartTemplateMenuSection,
  ChartPaneLayout,
  ChartDisplayMode,
  TimeframeOption,
  TimeframeGroup,
  TimeframeEntry,
  CandlestickChartProps, ChartAlert, ChartAlertDraft, ChartAlertCrossing,
  ScriptDef, ScriptAlertEvent, ChartVisibleRange,
} from "./CandlestickChart.types";

import { drawingLabel, drawingToolMeta } from "./candlestick/drawingCatalog";
import { indicatorCatalogEntry, indicatorLabel, defaultIndicatorColor, INDICATOR_CATALOG } from "./candlestick/indicatorCatalog";
import { unavailableForSymbol } from "./candlestick/equityOnly";
import { drawingAxisAnnotations, indicatorAxisAnnotations } from "./candlestick/axisAnnotations";
import { ChartContextMenu } from "./candlestick/components/ChartContextMenu";
import { buildChartContextMenu, type ChartContextMenuAnchor } from "./candlestick/buildChartContextMenu";
import { canIsolate, pendingRestoreIds, planIsolation, withHidden, type IndicatorIsolation } from "./candlestick/indicatorIsolation";
import { ShortcutsModal } from "./candlestick/components/ShortcutsPanel";
import { captureChartCanvas, runChartCapture } from "./candlestick/captureChart";
import { createChartToolBridge } from "./candlestick/ai/chartToolBridge";
import { buildAiChartControls, type AiControlsState } from "./candlestick/ai/aiChartControls";
import { forwardWorkspaceExtras } from "./candlestick/ai/workspaceTools";
import { toolMetaForType } from "./candlestick/drawingCatalog";
import { DEFAULT_DAY_SEPARATORS, type DaySeparatorSettings } from "./candlestick/daySeparators";
import { DaySeparatorsModal } from "./candlestick/components/DaySeparatorsModal";
import { playAlertSound } from "./candlestick/alertSounds";
import type { ChartCaptureAction } from "./candlestick/components/ChartHeader";
import { attachedDefaults, VOLUME_PANE_ID } from "./candlestick/attachedIndicators";
import { CHART_DISPLAY_MODES } from "./candlestick/chartModes";
import { findTimeframeLabel, findTimeframeShortLabel, flattenTimeframeValues, isTimeframeGroup } from "./candlestick/timeframes";
import { sameStyle, styleOf, toolKeyOf, useDrawingStylePresets, withStyle } from "./candlestick/drawingStylePresets";
import { useIndicatorTemplates } from "./candlestick/hooks/useIndicatorPresets";
import { dayMonthYearFormat } from "./internal/dateFormat";
import { axisLabelsAttribute, chartStyleCssVars, chartStyleDateFormatter, DEFAULT_RESET_ZOOM_BARS, effectiveChartStyle, isTranslucentChart, type ChartYAxisGutter } from "./candlestick/chartStyle";
import { paneValueFormatter } from "./candlestick/indicatorCatalog";
import { indicatorLanguageOf, setIndicatorLanguage, volumeLabel } from "./candlestick/indicatorLanguage";
import { uiLocale, uiText } from "./candlestick/uiText";
import { formatCompactNumber } from "./candlestick/formatting";
import { DEFAULT_MARGIN, TOUCH_LIFTED_BADGE_MS, MOBILE_LAYOUT_BREAKPOINT, NARROW_EMBED_BREAKPOINT, PRICE_AXIS_WIDTH_MOBILE, SUB_PANE_COLLAPSED_HEIGHT, TOOLS_RAIL_HEIGHT_MOBILE, TOOLS_RAIL_WIDTH } from "./candlestick/constants";
import { formatPercentFromReference, computeOhlcReadout, computeDayQuote, toDayInputValue, candleIndexForDay, formatVolumeValue } from "./candlestick/formatting";
import { supportsProjection, projectionSettingsOf } from "./candlestick/indicatorProjection";
import { bindDepthToBars, packDepth } from "./candlestick/marketDepth";
import { stableMemo } from "./candlestick/stableMemo";
import { cachedBy } from "./candlestick/renderCache";
import type { ChartStyleSettings } from "./candlestick/chartStyle";
import { pushRecentIndicator, toggleFavoriteIndicatorKey } from "./candlestick/recentIndicators";
import { resolveIndicatorWatermark } from "./candlestick/indicatorWatermark";
import { ChartMenuTargetHighlight } from "./candlestick/components/ChartMenuTargetHighlight";
import type { ChartMenuTarget } from "./candlestick/components/ChartContextMenu";
import { claimChartContextMenu } from "../../internal/chartContextMenu";
import { ColorPreferencesProvider } from "../forms/ColorPreferences";
import { hasPatternTags, patternTagsShown, withPatternTags } from "./candlestick/patternTags";
import { drawingsWithoutPanes, toolDrawsOnPanes } from "./candlestick/paneDrawings";
import { useAxisBadgeContrast } from "./internal/axisBadgeContrast";

/** Les interrupteurs du menu des types de graphique, gardés tant que le style ne change pas (voir renderCache) : un objet
 *  neuf à chaque rendu redessinait l’en-tête mémorisé à chaque image d’un glisser. */
type ChartTypeSwitches = NonNullable<ComponentProps<typeof ChartHeader>["chartTypeSwitches"]>;
const chartTypeSwitchesCache = new WeakMap<ChartStyleSettings, { deps: readonly unknown[]; value: ChartTypeSwitches }>();
function chartTypeSwitchesFor(chartStyle: ChartStyleSettings, setChartStyle: (next: ChartStyleSettings) => void): ChartTypeSwitches {
  return cachedBy(chartTypeSwitchesCache, chartStyle, [setChartStyle, getIndicatorLanguage()], () => ({
    candle: { label: uiText("Bougie creuse", "Hollow candles", "Velas huecas"), checked: chartStyle.hollowCandles === true, onToggle: () => setChartStyle({ ...chartStyle, hollowCandles: chartStyle.hollowCandles ? undefined : true }) },
    line: { label: uiText("Aire sous la courbe", "Area under the curve", "Área bajo la curva"), checked: chartStyle.lineFill === true, onToggle: () => setChartStyle({ ...chartStyle, lineFill: chartStyle.lineFill ? undefined : true }) },
    lineMarkers: { label: uiText("Aire sous la courbe", "Area under the curve", "Área bajo la curva"), checked: chartStyle.lineMarkersArea === true, onToggle: () => setChartStyle({ ...chartStyle, lineMarkersArea: chartStyle.lineMarkersArea ? undefined : true }) },
    stepLine: { label: uiText("Aire sous la courbe", "Area under the curve", "Área bajo la curva"), checked: chartStyle.stepLineArea === true, onToggle: () => setChartStyle({ ...chartStyle, stepLineArea: chartStyle.stepLineArea ? undefined : true }) },
    heikinAshi: { label: uiText("Statistiques des séries", "Run statistics", "Estadísticas de series"), checked: chartStyle.heikinAshiRunStats === true, onToggle: () => setChartStyle({ ...chartStyle, heikinAshiRunStats: chartStyle.heikinAshiRunStats ? undefined : true }) },
    renko: { label: uiText("Statistiques des séries", "Run statistics", "Estadísticas de series"), checked: chartStyle.renkoRunStats === true, onToggle: () => setChartStyle({ ...chartStyle, renkoRunStats: chartStyle.renkoRunStats ? undefined : true }) },
    lineBreak: { label: uiText("Statistiques des séries", "Run statistics", "Estadísticas de series"), checked: chartStyle.lineBreakRunStats === true, onToggle: () => setChartStyle({ ...chartStyle, lineBreakRunStats: chartStyle.lineBreakRunStats ? undefined : true }) },
  }));
}
/** Voir renderCache : la liste des segments de bougies futures, gardée tant que les segments n’ont pas changé. */
const futureSegmentListCache = new WeakMap<object, { deps: readonly unknown[]; value: { key: string; label: string; detail: string }[] }>();
/** Sans alertes de l’application : le même tableau à chaque rendu (voir useAlertFlow). */
const NO_CHART_ALERTS: NonNullable<CandlestickChartProps["alerts"]> = [];
const NO_FUTURE_SEGMENTS: { key: string; label: string; detail: string }[] = [];

// Subtrees that show nothing about the cursor: memoized so a mouse move (which re-renders this
// chart for its crosshair) no longer re-renders them too — see stableMemo.
const StableToolsRail = stableMemo(ToolsRail);
const StableChartHeader = stableMemo(ChartHeader);
const StableChartModals = stableMemo(ChartModals);
// 100 → « 100 », 100 000 → « 100k », 1 000 000 000 → « 1B » (et non le « 1G » de d3.format(".2s")).
const DEFAULT_VOLUME_FORMAT = formatVolumeValue;
/** Ce qui fait une étape de Ctrl+Z dans la disposition : la liste des indicateurs et le panneau du volume fermé ou non. */
// L'ordre des panneaux aussi (volume et panneaux de scripts, déplacés par glisser), pour qu'un glisser s'annule.
const layoutShape = (s: ChartTemplateSnapshot): string =>
  `${s.indicators.map((i) => i.id).join("|")}#${s.volumePaneState === "hidden"}#${s.volumePaneOrder}#${(s.paneOrder ?? []).join("|")}`;
// En-têtes des panneaux : rien n'y bouge pendant un glisser (seulement au survol), mais ils étaient
// recalculés à chaque image avec toutes leurs icônes. `vFmt` est appelé pendant le rendu : gardé tel quel.
/** Aucune bougie d'autre unité de temps (« Calculateur tendance MTF » sans `timeframeCandles`). */
const EMPTY_TF_CANDLES = {};
const StablePaneHeaders = stableMemo(PaneHeaders, { raw: ["vFmt", "indicatorLabel", "hasIndicatorCode"] });

/** Stands in for the plot's own pointer-down/up handlers while replay is armed — see where it is
 *  passed below. A module-level constant rather than an inline arrow so the overlay isn't handed a
 *  fresh function identity on every render of an already-armed chart. */
const noopPointerHandler = () => {};

/** A single interactive candlestick chart — drawing tools, indicators, pickers, alerts, symbol
 *  search, and everything else documented on its own props below. Usable standalone, but a few
 *  features (multi-panel layouts, workspace-wide fullscreen, linked panes, the shared watchlist/
 *  alerts side panel) only exist at the `ChartWorkspace` level — use it alongside this component. */
/** The chart Ctrl+Z / Ctrl+Y act on when the pointer is over none of them: the one last clicked. */
let lastUsedChart: object | null = null;

// Vue Saisonnalité pendant le chargement de son historique : rien à calculer (pas un aperçu sur les bougies affichées).
const NO_SEASONALITY_CANDLES: AiCandle[] = [];

export function CandlestickChart(props: CandlestickChartProps) {
  // Langue des noms d'indicateurs (légende, liste, réglages, tags de « Détection de bougies ») : posée avant le rendu des
  // enfants. Un graphique qui ne dit rien (ni langue, ni locale) ne touche pas à celle qu'un autre a posée.
  if (props.indicatorLanguage || props.locale) setIndicatorLanguage(props.indicatorLanguage ?? indicatorLanguageOf(props.locale));
  // Couleurs récentes et jeux de couleurs, communs à tous les sélecteurs de couleur du graphique (voir `colorPreferences`).
  return (
    <ColorPreferencesProvider value={props.colorPreferences} onChange={props.onColorPreferencesChange}>
      <CandlestickChartBody {...props} />
    </ColorPreferencesProvider>
  );
}

/** Pas de valeurs par défaut propres à l'application : « Réinitialiser » revient au thème. */
const NO_STYLE_DEFAULTS = {};

function CandlestickChartBody({
  data: realData,
  width,
  height = 380,
  zoomable = true,
  panInertia = true,
  showVolume = true,
  formatDate,
  locale,
  formatPrice,
  formatVolume,
  fullscreenToggle = true,
  isFullscreen: isFullscreenProp,
  onFullscreenChange,
  settingsOpen: settingsOpenProp,
  onSettingsOpenChange,
  settingsExit,
  menuExit,
  workspaceFullscreen = false,
  onToggleWorkspaceFullscreen,
  panelExpandButton = false,
  seasonality = false,
  loadSeasonalityData,
  seasonalityCountry,
  replay = false,
  timeMarker = null,
  onReplayChange,
  syncedReplay,
  onReplaySync,
  drawingTools = false,
  onOpenShortcuts,
  onOpenSketchHelp: onOpenSketchHelpProp,
  defaultDrawings,
  onDrawingsChange,
  projectedCandles: projectedCandlesProp,
  defaultProjectedCandles,
  onProjectedCandlesChange,
  futureCandlesSettings: futureCandlesSettingsProp,
  defaultFutureCandlesSettings,
  onFutureCandlesSettingsChange,
  drawingsHidden: drawingsHiddenProp,
  onDrawingsHiddenChange,
  defaultTimeframeScoped = false,
  defaultVolumePaneState,
  onVolumePaneStateChange,
  onTimeframeScopedChange,
  defaultLabelsHidden = false,
  onLabelsHiddenChange,
  alerts, onCreateAlert, onUpdateAlert, onDeleteAlert, alertSoundOptions, onPlaySound, alertPhoneNotification,
  showIndicators = false,
  defaultIndicators,
  showCustomToolbars = true, defaultCustomToolbars, onCustomToolbarsChange,
  onIndicatorsChange, customIndicators, customTools, overlayDrawings, overlayInteractions, headerActions, futureBars: futureBarsProp,
  showTemplates = false,
  templateMenuSections,
  defaultTemplates,
  onTemplatesChange,
  defaultActiveTemplateId, onActiveTemplateChange, defaultStartupTemplateId, onStartupTemplateChange, applyStartupTemplate,
  defaultPaneLayout, onPaneLayoutChange,
  initialVisibleCandles = 500,
  initialVisibleRange,
  viewResetKey,
  defaultPaneHeightFraction,
  YAutoScaling = true,
  onYAutoScalingChange,
  extendedHours = true,
  tradingSession,
  onExtendedHoursChange,
  defaultAppearance,
  chartStyleDefaults,
  onAppearanceChange,
  defaultDrawingStyles,
  onDrawingStylesChange,
  recentEmojis: recentEmojisProp,
  onRecentEmojisChange,
  emojiTool = true,
  futureCandlesTool = true,
  sketchDrawing = true,
  timeframeMove = true,
  defaultDrawingStylePresets,
  onDrawingStylePresetsChange,
  defaultIndicatorSettings,
  onIndicatorSettingsChange,
  defaultIndicatorTemplates,
  onIndicatorTemplatesChange,
  indicatorPresets = true,
  candleColorRules: candleColorRulesProp,
  onCandleColorRulesChange,
  showCandleColorRules = true,
  showAreaFills = true,
  showPaneOverlay = true,
  defaultLegendPrefs,
  onLegendPrefsChange,
  symbolName,
  advancedAppearance = true,
  fontSizeSettings = true,
  hostColorScheme,
  onOpenIndicatorHelp,
  timeframes,
  favoriteTimeframes: favoriteTimeframesProp,
  timeframeTones,
  defaultFavoriteTimeframes,
  onFavoriteTimeframesChange,
  timeframe,
  onTimeframeChange,
  defaultChartDisplayMode,
  chartDisplayMode: chartDisplayModeProp,
  chartTypeStyle,
  onChartTypeStyleChange,
  onChartDisplayModeChange, renkoAtrPeriod = 14,
  denseCandleThreshold,
  symbol,
  captureButton = true,
  defaultWatermark,
  onWatermarkChange,
  defaultCustomWatermark,
  onCustomWatermarkChange,
  customWatermarkSettings = true,
  defaultSymbolInfoHidden = false,
  onSymbolInfoHiddenChange,
  defaultVolumeLegendHidden = false,
  onVolumeLegendHiddenChange,
  defaultDaySeparators,
  onDaySeparatorsChange,
  priceAlertLines,
  onToolBridge,
  loadSymbolCandles,
  ratioSymbol,
  aiWorkspace,
  onAiContext,
  events,
  renderEventPreview,
  onEventOpen,
  fundamentals,
  dailyCandles,
  timeframeCandles,
  onTimeframeCandlesNeeded,
  symbolIsEquity,
  previousDayClose,
  dayOpen,
  rangeLabels,
  communityIndicators,
  hiddenIndicatorKinds,
  depth,
  tape,
  symbolSearch = false,
  symbolSearchResults,
  symbolSearchPending,
  symbolLists,
  recentSymbols,
  recentIndicatorIds: recentIndicatorIdsProp,
  onRecentIndicatorIdsChange,
  favoriteIndicatorIds: favoriteIndicatorIdsProp,
  onFavoriteIndicatorIdsChange,
  onAddToSymbolList,
  onRemoveFromSymbolList,
  onCreateSymbolList,
  onSymbolSearchChange,
  onSymbolSelect,
  onAddSymbolOverlay,
  defaultFavoriteSymbolIds,
  onFavoriteSymbolIdsChange,
  livePrice = false,
  syncedHoverDate,
  onHoverDateChange,
  syncedHoverPrice, onHoverPriceChange,
  syncedVisibleRange, onVisibleRangeChange,
  syncedPriceScaleMode, onPriceScaleModeChange,
  linkable = false,
  isLinked = false,
  onLinkClick,
  onSymbolClick,
  symbolClickActive = false,
  fillHeight = false,
  layout = "auto",
  sidePanel, defaultSidePanelOpen, onSidePanelOpenChange,
  scripts, onScriptsChange, onScriptAlert, quantData, ai, aiOpen: aiOpenProp, onAiOpenChange, aiPortalTarget, rangeAsk = false, railToggles, railBottomToggles, contextMenuActions, onRangeAsk, defaultRangeAskLength, onRangeAskLengthChange, aiPrompt, onAiPromptHandled, onEditScript: onEditScriptProp, onCreateScript, onDeleteScript, onCreateStrategyFromIndicator, onScriptRunOutput, lastCandleOpen = false,
  emptyLabel,
  notice,
  margin,
  className,
}: CandlestickChartProps) {
  const clipId = useId();
  // Historique de Ctrl+Z / Ctrl+Y : l'ordre des étapes entre les dessins (pile tenue par useDrawingState), la disposition
  // des indicateurs (piles ci-dessous, remplies plus bas, une fois la disposition connue) et les bougies futures (pile
  // tenue par useFutureCandles).
  const undoOrder = useRef<("drawings" | "layout" | "future")[]>([]);
  const redoOrder = useRef<("drawings" | "layout" | "future")[]>([]);
  const mainRef = useRef<HTMLDivElement | null>(null);
  // Étiquettes des axes (lignes, indicateurs, sélection, dernier cours, curseur) : fond opaque et texte lisible dessus,
  // quelle que soit la couleur choisie (voir axisBadgeContrast.ts).
  useAxisBadgeContrast(mainRef);
  // Appelé avant les bougies futures (masquées pendant un replay) et avant useZoomAndScales, pour que `replayState.armed`
  // existe à temps pour suspendre son déplacement et son zoom pendant le choix d'une coupure — voir useReplayState.ts sur
  // la raison pour laquelle `zoomedXScale` ne peut pas en être un argument (la dépendance inverse). Sur les bougies
  // réelles : un replay ne montre jamais de bougies futures.
  const replayState = useReplayState({ dataLength: realData.length, containerRef: mainRef });
  // Outil « Bougies futures » : `data`, partout plus bas, ce sont les bougies réelles suivies des bougies projetées
  // (et de l'aperçu sous le pointeur), dans l'unité affichée — les indicateurs, scripts et panneaux se recalculent dessus.
  const futureCandles = useFutureCandles({
    realData,
    symbolKey: symbol ?? "",
    timeframe,
    // Outil retiré par l'application (`futureCandlesTool={false}`) : les bougies enregistrées ne sont ni montrées ni
    // prises dans les indicateurs.
    disabled: !futureCandlesTool || replayState.active || replayState.armed,
    projectedCandles: projectedCandlesProp,
    defaultProjectedCandles,
    onProjectedCandlesChange,
    settings: futureCandlesSettingsProp,
    defaultSettings: defaultFutureCandlesSettings,
    onSettingsChange: onFutureCandlesSettingsChange,
    onUndoStep: () => {
      undoOrder.current.push("future");
      if (undoOrder.current.length > 200) undoOrder.current.shift();
      redoOrder.current = [];
    },
  });
  const data = futureCandles.projection.data;
  const projection = futureCandles.projection;
  const [futureCandlesSettingsOpen, setFutureCandlesSettingsOpen] = useState(false);
  const [futureSegmentEditOpen, setFutureSegmentEditOpen] = useState(false);
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  // hoverIndex suit le pointeur sans borne (le réticule va dans l'espace vide à droite) : la bougie, elle, existe.
  const hovered = hoverIndex !== null && data.length > 0 ? data[Math.min(data.length - 1, Math.max(0, hoverIndex))] : null;

  // Styles de dessin enregistrés (« types de lignes »), gardés par l'hôte, sinon dans ce navigateur : voir drawingStylePresets.
  const drawingStyles = useDrawingStylePresets({ defaultDrawingStylePresets, onDrawingStylePresetsChange });
  // Option « dessins et indicateurs propres à l'unité de temps » (barre d'outils de gauche).
  const [labelsHidden, setLabelsHidden] = useState(defaultLabelsHidden);
  // Valeur du compte arrivée après le montage : reprise.
  useEffect(() => setLabelsHidden(defaultLabelsHidden), [defaultLabelsHidden]);
  const toggleLabelsHidden = () => {
    const next = !labelsHidden;
    setLabelsHidden(next);
    onLabelsHiddenChange?.(next);
  };
  const [timeframeScoped, setTimeframeScoped] = useState(defaultTimeframeScoped);
  const toggleTimeframeScoped = () => {
    const next = !timeframeScoped;
    setTimeframeScoped(next);
    onTimeframeScopedChange?.(next);
  };
  const layoutUndo = useRef<ChartTemplateSnapshot[]>([]);
  const layoutRedo = useRef<ChartTemplateSnapshot[]>([]);
  const layoutPrev = useRef<ChartTemplateSnapshot | null>(null);
  const layoutRestoring = useRef(false);
  const historyRef = useRef<{ undo: () => boolean; redo: () => boolean }>({ undo: () => false, redo: () => false });
  const {
    drawings,
    activeTool,
    setActiveTool,
    selectedToolByCategory,
    openToolMenu,
    setOpenToolMenu,
    infoTool,
    setInfoTool,
    pendingPoint,
    setPendingPoint,
    previewPoint,
    setPreviewPoint,
    pendingSecondPoint,
    setPendingSecondPoint,
    pendingExtraPoints,
    setPendingExtraPoints,
    magnetActive,
    setMagnetActive,
    drawingsHidden,
    setDrawingsHidden,
    drawingsLocked,
    setDrawingsLocked,
    visibleDrawings: visibleDrawingsRaw,
    measurePoints,
    clearMeasurement,
    setMeasurePoints,
    quickMeasureRef,
    placementAxisRef,
    brushPreview,
    setBrushPreview,
    brushPointsRef,
    brushDrawingRef,
    hoveredDrawingId,
    setHoveredDrawingId,
    hoverY,
    setHoverY,
    hoverVolumeY,
    setHoverVolumeY,
    hoverIndicatorPaneId,
    setHoverIndicatorPaneId,
    hoverIndicatorPaneY,
    setHoverIndicatorPaneY,
    textEntry, setTextEntry, commitTextEntry, cancelTextEntry,
    editingCell, setEditingCell, commitCellEntry, cancelCellEntry,
    setEditingId,
    draft,
    setDraft,
    editModalTab,
    setEditModalTab,
    selectedDrawingId,
    setSelectedDrawingId,
    selectedDrawingIds,
    setDrawingSelection,
    selectedIndicatorId,
    setSelectedIndicatorId,
    defaultDrawingStyle,
    setDefaultDrawingStyle,
    addingOverlaySymbols,
    dragEndpointRef,
    dragAxisRef,
    dragMeasureRef, dragMeasureBodyRef, measureBodyHoveredRef,
    drawingIdRef,
    hoveredDrawingIdRef,
    updateHoveredDrawingId,
    dragLineRef,
    isPanningYRef,
    commitDrawings,
    currentDrawings,
    removeSymbolOverlay,
    handleAddSymbolOverlay,
    handleReplaceSymbolOverlay,
    cancelDrawingTool,
    finalizeElbowArrow,
    handleToolClick,
    handleSelectToolType,
    activeEmoji,
    recentEmojis,
    pickEmoji,
    magnetSnapPrice,
    closeEditModal,
    saveEditModal,
    deleteEditingDrawing,
    duplicateEditingDrawing,
    undoDrawings,
    redoDrawings,
    lastDrawingStyles,
  } = useDrawingState({
    data,
    defaultDrawings,
    onDrawingsChange,
    onAddSymbolOverlay,
    timeframe,
    timeframeScoped,
    styleForNew: drawingStyles.activeStyleFor,
    defaultDrawingStyles,
    onDrawingStylesChange,
    recentEmojis: recentEmojisProp,
    onRecentEmojisChange,
    onUndoStep: () => {
      undoOrder.current.push("drawings");
      if (undoOrder.current.length > 200) undoOrder.current.shift();
      redoOrder.current = [];
      layoutRedo.current = [];
    },
  });
  // « Régression linéaire » posée sur sa droite de base calculée (poignées, survol, glisser), qui suit les bougies.
  const visibleDrawings = useMemo(() => resolveRegressionDrawings(visibleDrawingsRaw, data), [visibleDrawingsRaw, data]);
  // Masquage des dessins piloté par l'application (prop `drawingsHidden`), sinon par le bouton œil seul.
  useEffect(() => {
    if (drawingsHiddenProp !== undefined) setDrawingsHidden(drawingsHiddenProp);
  }, [drawingsHiddenProp, setDrawingsHidden]);
  const onDrawingsHiddenChangeRef = useRef(onDrawingsHiddenChange);
  onDrawingsHiddenChangeRef.current = onDrawingsHiddenChange;
  const firstHiddenReport = useRef(true);
  useEffect(() => {
    if (firstHiddenReport.current) {
      firstHiddenReport.current = false;
      return;
    }
    onDrawingsHiddenChangeRef.current?.(drawingsHidden);
  }, [drawingsHidden]);
  // Verrou d'angle des dessins (bouton « 45° » de la barre flottante) : Maj maintenue, pour le doigt.
  const [angleLock, setAngleLock] = useState(false);
  // Barre flottante du dessin repliée sur sa poignée : gardé d'une sélection à l'autre, le temps de la session.
  const [floatingToolbarCollapsed, setFloatingToolbarCollapsed] = useState(false);
  // Étiquette d'unité de temps des dessins : le libellé de la liste `timeframes`, sinon la valeur brute.
  const drawingTimeframeLabel = useCallback((tf: string) => findTimeframeLabel(timeframes, tf) ?? tf, [timeframes]);

  const [tfOpen, setTfOpen] = useState(false);
  // Paramètres du graphique (clic droit sur les prix → « Paramètres du graphique (symbole)… ») : onglet du symbole, puis
  // un onglet par indicateur tracé sur les prix. Les paramètres système, eux, restent `settingsOpen`.
  const [priceSettingsOpen, setPriceSettingsOpen] = useState(false);
  const {
    settingsOpen, setSettingsOpen, settingsPage, openSettingsAt,
    closePulseVisible, setClosePulseVisible,
    upColorOverride, setUpColorOverride,
    downColorOverride, setDownColorOverride,
    volumeUpColorOverride, setVolumeUpColorOverride,
    volumeDownColorOverride, setVolumeDownColorOverride,
    volumeSettingsOpen, setVolumeSettingsOpen,
    yAutoScalingState, setYAutoScalingState,
    priceScaleMode, setPriceScaleMode,
    futureZoneVisible, setFutureZoneVisible,
    pastZoneVisible, setPastZoneVisible,
    candleColorRules, setCandleColorRules,
    chartStyle, setChartStyle,
    styleTemplates, setStyleTemplates,
    now,
  } = useChartAppearance({
    YAutoScaling,
    livePrice,
    defaultAppearance,
    onAppearanceChange,
    candleColorRules: candleColorRulesProp,
    onCandleColorRulesChange,
    hostColorScheme,
    chartTypeStyle,
    onChartTypeStyleChange,
    // Same shape and same condition as `useFullscreen`'s own controlled argument below: the pair
    // only takes over once a caller has supplied the callback to report changes back through.
    controlledSettings: onSettingsOpenChange ? { open: settingsOpenProp ?? false, onChange: onSettingsOpenChange } : undefined,
  });
  // Réglages avancés appliqués (sans la personnalisation avancée de l'offre, ceux de la Toile sont ignorés).
  const appliedStyle = useMemo(() => effectiveChartStyle(chartStyle, advancedAppearance), [chartStyle, advancedAppearance]);
  const themedColorContext = useMemo(() => ({ mode: chartStyle.resolvedMode ?? ("light" as const) }), [chartStyle.resolvedMode]);
  // Taille du texte (Toile → Taille du texte) : celle de l'appareil courant, téléphone ou ordinateur.
  const fontDevice = useChartFontDevice();
  const fontScales = useMemo(
    () => (fontSizeSettings ? resolveFontScales(chartStyle.fontScales, fontDevice) : NO_FONT_SCALE),
    [fontSizeSettings, chartStyle.fontScales, fontDevice],
  );
  const fontVars = useMemo(() => fontScaleCssVars(fontScales), [fontScales]);
  // Swaps the whole chart body for SeasonalityView — its own flag, not folded into
  // `chartDisplayMode`: its x-axis shares no meaningful relationship with candle/line/Renko's.
  const [seasonalityOpen, setSeasonalityOpen] = useState(false);
  // Historique de la vue Saisonnalité (`loadSeasonalityData`), relu à chaque ouverture (et au changement de symbole) ;
  // sans chargeur ou en cas d'échec, la vue prend les bougies affichées.
  const [seasonalityHistory, setSeasonalityHistory] = useState<{ candles: AiCandle[] | null; done: boolean }>({ candles: null, done: false });
  const loadSeasonalityDataRef = useRef(loadSeasonalityData);
  loadSeasonalityDataRef.current = loadSeasonalityData;
  useEffect(() => {
    const load = loadSeasonalityDataRef.current;
    setSeasonalityHistory({ candles: null, done: false });
    if (!seasonalityOpen || !load) return;
    let alive = true;
    load().then(
      (candles) => alive && setSeasonalityHistory({ candles: candles.length > 0 ? candles : null, done: true }),
      () => alive && setSeasonalityHistory({ candles: null, done: true }),
    );
    return () => {
      alive = false;
    };
  }, [seasonalityOpen, symbol]);
  const seasonalityLoading = !!loadSeasonalityData && !seasonalityHistory.done;
  const { symbolSearchOpen, setSymbolSearchOpen, symbolSearchMode, symbolSearchReplaceId, openSymbolSearch, symbolSearchQuery, setSymbolSearchQuery, symbolSearchCategory, setSymbolSearchCategory, favoriteSymbolIds, toggleFavoriteSymbol } =
    useSymbolSearchState({ defaultFavoriteSymbolIds, onFavoriteSymbolIdsChange, onSymbolSearchChange });
  // Tickers whose "+" is currently awaiting onAddSymbolOverlay — a Set (not one at a time) since
  // comparing against AAPL shouldn't block also comparing against GOOGL mid-fetch. Just drives
  // each row's own spinner.
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const crosshairCanvasRef = useRef<HTMLCanvasElement>(null);
  // Doigt levé : le réticule (lignes verticale et horizontale) n'est plus dessiné. Le survol, lui, est gardé, pour
  // que les pastilles de l'axe (prix, « + ») restent touchables juste après. Le prochain toucher ou mouvement de
  // souris le fait revenir.
  const [touchLifted, setTouchLifted] = useState(false);
  // Doigt levé : les pastilles d'axe (prix et « + », date) disparaissent aussitôt, comme le réticule
  // (TOUCH_LIFTED_BADGE_MS = 0). Un toucher hors du graphique les efface aussi.
  useEffect(() => {
    if (!touchLifted) return;
    const clear = () => {
      setHoverIndex(null);
      setHoverY(null);
      setHoverVolumeY(null);
      setHoverIndicatorPaneId(null);
      setHoverIndicatorPaneY(null);
    };
    const timer = window.setTimeout(clear, TOUCH_LIFTED_BADGE_MS);
    const onOutside = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (target && mainRef.current?.contains(target)) return;
      clear();
    };
    document.addEventListener("pointerdown", onOutside, true);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("pointerdown", onOutside, true);
    };
  }, [touchLifted, setHoverY, setHoverVolumeY, setHoverIndicatorPaneId, setHoverIndicatorPaneY]);
  const tfAnchorRef = useRef<HTMLButtonElement>(null);
  const { menuAnchorRefFor } = useDrawingToolMenuAnchors();
  const { isFullscreen, toggle: toggleFullscreen } = useFullscreen(
    onFullscreenChange ? { isFullscreen: isFullscreenProp ?? false, onChange: onFullscreenChange } : undefined
  );
  const sidePanelState = useSidePanel({ defaultSidePanelOpen, onSidePanelOpenChange });
  const baseMargin = margin ?? DEFAULT_MARGIN;
  // Plusieurs fenêtres dans un espace de travail à barre du haut : une seule barre d'outils, à gauche de l'espace
  // (emplacement `.lq-chart-workspace__rail-dock`), celle de la fenêtre active ; les autres fenêtres n'en ont pas.
  const [railProbe, setRailProbe] = useState<HTMLSpanElement | null>(null);
  const [railDock, setRailDock] = useState<{ el: HTMLElement | null; header: HTMLElement | null; active: boolean }>({ el: null, header: null, active: false });
  const railDockRef = useRef(railDock);
  railDockRef.current = railDock;
  useEffect(() => {
    const probe = railProbe;
    const ws = probe?.closest(".lq-chart-workspace");
    if (!probe || !ws) return;
    const update = () => {
      const el = ws.querySelector<HTMLElement>(".lq-chart-workspace__rail-dock");
      const header = ws.querySelector<HTMLElement>(".lq-chart-workspace__header-dock");
      // Aucune fenêtre active marquée : la barre va à la première fenêtre.
      const active = ws.querySelector(".lq-chart-workspace__panel--active")
        ? !!probe.closest(".lq-chart-workspace__panel--active")
        : ws.querySelector("[data-lq-rail-probe]") === probe;
      // Comparé avant d’appeler le setter : l’observateur se déclenche à chaque image d’un glisser (le graphique déplacé
      // modifie l’espace de travail), et même une mise à jour sans effet refaisait passer le graphique dans React.
      const p = railDockRef.current;
      if (p.el === el && p.header === header && p.active === active) return;
      railDockRef.current = { el, header, active };
      setRailDock(railDockRef.current);
    };
    update();
    const mo = new MutationObserver(update);
    mo.observe(ws, { subtree: true, attributes: true, attributeFilter: ["class"], childList: true });
    return () => mo.disconnect();
  }, [railProbe]);
  const railDocked = !!railDock.el;
  // L'en-tête (symbole, unité de temps, zone visible…) de la fenêtre active va de même dans la barre unique de l'espace.
  const dockHeader = (node: ReactNode): ReactNode => (railDock.header ? createPortal(node, railDock.header) : node);
  const verticalRailMargin = drawingTools && !railDocked
    ? { ...baseMargin, left: (baseMargin.left ?? DEFAULT_MARGIN.left ?? 0) + TOOLS_RAIL_WIDTH }
    : baseMargin;
  const [ref, rawDims] = useChartDimensions(verticalRailMargin, {
    width: isFullscreen ? undefined : width,
    height: isFullscreen || fillHeight ? undefined : height,
  });
  // The rail docks to the bottom instead of the left once the wrapper is too narrow to stack every
  // tool button vertically (see MOBILE_LAYOUT_BREAKPOINT's own doc) — decided off `rawDims.width`,
  // which useChartDimensions measures straight from the wrapper element regardless of which margin
  // was passed in (margin only affects the *derived* boundedWidth/boundedHeight/margin fields, see
  // that hook's own doc), so it's accurate here even though `verticalRailMargin` above assumed the
  // desktop layout. `rawDims.margin` already has TOOLS_RAIL_WIDTH folded into `left` from that
  // assumption — on mobile, undo that and fold TOOLS_RAIL_HEIGHT_MOBILE into `bottom` instead, then
  // recompute the two bounded dimensions the same way the hook itself does.
  // The phone layout, as a plain width question. `isMobileRail` below is this *and* there being a
  // rail to flip in the first place — a gate that matters only to the rail itself, not to the
  // other things this width decides: a narrower price axis, a script's docked pane opening folded,
  // the legend stacking its quote onto a second line.
  // Pinned by the settings modal's own "Mise en page" toggle; `null` leaves the width in charge.
  // Kept here, beside the measurement it overrides, rather than in useChartAppearance — nothing
  // else in this component's state cluster is about layout, and this reads as one line with the
  // rule it replaces.
  const [layoutOverride, setLayoutOverride] = useState<"mobile" | "desktop" | null>(null);
  // Two separate questions, either of which engages the touch layout — see the two constants'
  // own docs: is the *screen* a phone/tablet (the window's width), or is this particular chart's
  // box too narrow for a left-docked rail regardless of the screen (one panel of a wide split).
  // Both read as "not yet measured" at 0 rather than as "narrow".
  const viewportWidth = useViewportWidth();
  const isNarrowLayout =
    layoutOverride !== null
      ? layoutOverride === "mobile"
      : layout !== "auto"
        ? layout === "mobile"
        : (viewportWidth > 0 && viewportWidth < MOBILE_LAYOUT_BREAKPOINT) || (rawDims.width > 0 && rawDims.width < NARROW_EMBED_BREAKPOINT);
  const isMobileRail = drawingTools && isNarrowLayout;
  // Téléphone (largeur de l'écran, pas celle d'une fenêtre d'un partage) : en-tête allégé, voir ChartHeader `phone`.
  const isPhoneLayout =
    layoutOverride !== null ? layoutOverride === "mobile" : layout !== "auto" ? layout === "mobile" : viewportWidth > 0 && viewportWidth < MOBILE_LAYOUT_BREAKPOINT;
  const templateControlsRef = useRef<TemplateControlsHandle | null>(null);
  // Clamped, never widened past the caller's own gutter — a caller that already asked for a
  // narrower one keeps it. Within that, wide enough for the widest price label: a flat 44 px fitted
  // "60,00" but cut four-digit prices ("1 234,56") down to their last characters. Estimated from
  // the label's length (the axis figures are tabular, ~6.5 px a character at the axis' 0.7rem) plus
  // the tick and its gap, so it costs no measurement pass.
  // Précision des cours : celle de l'hôte (`formatPrice`), sinon celle de l'instrument d'après son nom et son dernier
  // cours (paire de devises au pip : 1.0612 ; contre le yen : 151.23 ; action : 2 décimales). Même fonction d'un
  // rendu à l'autre tant que la précision ne change pas.
  const defaultPriceDecimals = instrumentPriceDecimals({ symbol, price: data.length > 0 ? data[data.length - 1].close : null });
  const pFmt = useMemo(() => formatPrice ?? ((v: number) => v.toFixed(defaultPriceDecimals)), [formatPrice, defaultPriceDecimals]);
  // Pour le canvas : une fonction qui ne change que si l'écriture des cours change (un `formatPrice` recréé à chaque
  // rendu par l'hôte ne repeint pas tout le graphique à chaque rendu).
  const pFmtRef = useRef(pFmt);
  pFmtRef.current = pFmt;
  const pFmtSample = pFmt(-1234.567891);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const canvasPriceFormat = useMemo(() => (v: number) => pFmtRef.current(v), [pFmtSample]);
  const widestPriceLabel = useMemo(() => {
    const fmt = pFmt;
    let high = -Infinity;
    let low = Infinity;
    for (const candle of data) {
      if (candle.high > high) high = candle.high;
      if (candle.low < low) low = candle.low;
    }
    if (!Number.isFinite(high)) return 0;
    return Math.max(fmt(high).length, fmt(low).length);
  }, [data, pFmt]);
  const narrowAxisRight0 = Math.min(rawDims.margin.right, Math.max(PRICE_AXIS_WIDTH_MOBILE, Math.ceil(widestPriceLabel * 6.5 + 10)));
  // Texte agrandi (Toile → Taille du texte, ou taille du texte des échelles au-dessus de 0.7rem) : la colonne des prix
  // s'élargit pour le prix le plus long, à la taille de l'axe ou des pastilles (dernier prix, réticule), la plus grande.
  const axisYFontFactor = fontScales.axisY * (appliedStyle.scaleTextSize ? appliedStyle.scaleTextSize / AXIS_FONT_PX : 1);
  const yTextGrow = Math.max(axisYFontFactor, fontScales.chartText);
  const grownAxisRight = (right: number) => (yTextGrow > 1 ? Math.max(right, Math.ceil(widestPriceLabel * 6.5 * yTextGrow + 12)) : right);
  const narrowAxisRight = grownAxisRight(narrowAxisRight0);
  // Hauteur de l'axe du temps : graduation et écart (9 px), la ligne de texte, un peu d'air ; et la pastille de date du
  // réticule. Ne grandit que si le texte dépasse ce que la marge du bas prévoit déjà.
  const timeAxisRoom = Math.ceil(Math.max(9 + (appliedStyle.scaleTextSize ?? AXIS_FONT_PX) * fontScales.axisX + 3, AXIS_FONT_PX * fontScales.chartText * 1.3 + 4));
  const timeTextGrown = fontScales.axisX > 1 || fontScales.chartText > 1 || (appliedStyle.scaleTextSize ?? 0) > AXIS_FONT_PX;
  const timeAxisExtra = timeTextGrown ? Math.max(0, timeAxisRoom - (baseMargin.bottom ?? DEFAULT_MARGIN.bottom ?? 0)) : 0;
  // `null` (not `false`) until the wrapper has actually been measured — see usePaneLayout's own
  // `dockedPanesStartFolded` doc, which reads that as "decide nothing yet" rather than "this is a
  // desktop", so a pane present at width 0 isn't permanently written off as already handled.
  //
  // `true` on every layout, not only the narrow one it started as. A docked pane is produced by a
  // script, and a script's pane arriving *expanded* takes a column of the chart the moment the
  // worker's first run lands — the KDE profile is 220px of the candles, claimed before anyone
  // asked to see it. Folded, it is a strip at the edge that one click opens, so the feature is
  // announced without taking the space. Only the *opening* default: past that the fold state is
  // the user's, and this never re-folds a pane they have opened.
  const dockedPanesStartFolded = rawDims.width > 0 ? true : null;
  const resolvedMargin: ChartMargin = isMobileRail
    ? {
        ...rawDims.margin,
        left: rawDims.margin.left - TOOLS_RAIL_WIDTH,
        bottom: rawDims.margin.bottom + TOOLS_RAIL_HEIGHT_MOBILE,
        right: narrowAxisRight,
      }
    : isNarrowLayout
      ? { ...rawDims.margin, right: narrowAxisRight }
      : yTextGrow > 1
        ? { ...rawDims.margin, right: grownAxisRight(rawDims.margin.right) }
        : rawDims.margin;
  // Gated on `isNarrowLayout`, not `isMobileRail`: the price axis narrows on this layout whether or
  // not there are drawing tools, so a drawing-tools-less phone chart needs the recomputation too.
  // Memoized on the numbers it is made of: `dims` is a dependency of most memos and of the canvas
  // draw, and a fresh object per render (every mouse move) recomputed all of them for nothing.
  const { top: rmTop, right: rmRight0, bottom: rmBottom0, left: rmLeft0 } = resolvedMargin;
  // Échelles et lignes (paramètres) : la colonne des axes Y passe à gauche ou disparaît quand tous les axes Y sont
  // masqués ; l'axe du temps masqué rend sa hauteur au tracé.
  const priceAxisShown = appliedStyle.priceAxisVisible !== false;
  const paneAxesShown = appliedStyle.paneAxesVisible !== false;
  const timeAxisShown = appliedStyle.timeAxisVisible !== false;
  const yAxisWidth = priceAxisShown || paneAxesShown ? rmRight0 : 0;
  const yAxisOnLeft = yAxisWidth > 0 && appliedStyle.priceAxisSide === "left";
  const rmRight = yAxisOnLeft ? 0 : yAxisWidth;
  const rmLeft = rmLeft0 + (yAxisOnLeft ? yAxisWidth : 0);
  const rmBottom = timeAxisShown ? rmBottom0 + timeAxisExtra : Math.max(0, rmBottom0 - (baseMargin.bottom ?? DEFAULT_MARGIN.bottom ?? 0));
  // Comparé à la marge mesurée : un texte agrandi change la marge même sur ordinateur.
  const styledLayout = isNarrowLayout || rmRight !== rawDims.margin.right || rmLeft !== rawDims.margin.left || rmBottom !== rawDims.margin.bottom;
  const dims: ChartDimensions = useMemo(
    () =>
      !styledLayout
        ? rawDims
        : {
            ...rawDims,
            boundedWidth: Math.max(0, rawDims.width - rmLeft - rmRight),
            boundedHeight: Math.max(0, rawDims.height - rmTop - rmBottom),
            margin: { top: rmTop, right: rmRight, bottom: rmBottom, left: rmLeft },
          },
    [rawDims, styledLayout, rmTop, rmRight, rmBottom, rmLeft],
  );
  const yGutter: ChartYAxisGutter = useMemo(
    () => ({
      side: yAxisOnLeft ? "left" : "right",
      width: yAxisWidth,
      x: yAxisOnLeft ? -yAxisWidth : dims.boundedWidth,
      priceVisible: priceAxisShown,
      panesVisible: paneAxesShown,
      timeVisible: timeAxisShown,
      separator: appliedStyle.priceAxisSeparatorVisible !== false,
      timeSeparator: appliedStyle.timeAxisSeparatorVisible !== false,
      textScale: fontScales.chartText,
      fontKey: `${fontScales.axisY}/${fontScales.axisX}/${appliedStyle.scaleTextSize ?? ""}`,
    }),
    [yAxisOnLeft, yAxisWidth, dims.boundedWidth, priceAxisShown, paneAxesShown, timeAxisShown, appliedStyle.priceAxisSeparatorVisible, appliedStyle.timeAxisSeparatorVisible, fontScales.chartText, fontScales.axisY, fontScales.axisX, appliedStyle.scaleTextSize],
  );
  // Le rail d'outils garde sa largeur quand l'échelle des prix passe à gauche (elle se loge entre lui et le tracé).
  const railDims: ChartDimensions = useMemo(
    () => (yAxisOnLeft ? { ...dims, margin: { ...dims.margin, left: dims.margin.left - yAxisWidth } } : dims),
    [dims, yAxisOnLeft, yAxisWidth],
  );
  // Marges haut / bas de la Toile : fractions de l'amplitude, mémorisées pour garder la même identité.
  const pricePadding = useMemo(
    () =>
      appliedStyle.marginTop === undefined && appliedStyle.marginBottom === undefined
        ? undefined
        : { top: (appliedStyle.marginTop ?? 8) / 100, bottom: (appliedStyle.marginBottom ?? 8) / 100 },
    [appliedStyle.marginTop, appliedStyle.marginBottom],
  );
  // Synchro « Échelle des prix » de l'espace de travail : suit l'échelle imposée, annonce la sienne.
  useEffect(() => {
    if (syncedPriceScaleMode) setPriceScaleMode(syncedPriceScaleMode);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [syncedPriceScaleMode]);
  const onScaleChangeRef = useRef(onPriceScaleModeChange);
  onScaleChangeRef.current = onPriceScaleModeChange;
  useEffect(() => {
    onScaleChangeRef.current?.(priceScaleMode);
  }, [priceScaleMode]);

  const { scriptingState, scriptChartIndicators } = useChartScripting({ scripts, onScriptsChange, communityIndicators });

  /** What goes when an indicator is removed — the rule itself lives in `scriptPaneRemoval`; this
   *  is the seam `usePaneLayout` calls it through (see its own `beforeRemoveIndicator`).
   *
   *  Held behind a ref because the rule needs `indicatorValues`, which comes from a hook that runs
   *  *after* `usePaneLayout` — the callback handed over has to be stable, the logic it runs does
   *  not. Assigned during render, same pattern `useFullscreen` uses for its own controlled setter. */
  const beforeRemoveIndicatorRef = useRef<(id: string) => string[]>((id) => [id]);
  const beforeRemoveIndicator = useCallback((id: string) => beforeRemoveIndicatorRef.current(id), []);
  const {
    strategyScriptIds,
    openStrategyId,
    openStrategy,
    view: strategyView,
    setView: setStrategyView,
    detachedWindow: detachedStrategyWindow,
    setDetachedWindow: setDetachedStrategyWindow,
    close: closeStrategyPanel,
    toggle: toggleStrategyPanel,
    detach: detachStrategyPanel,
    closedPrefixes: closedStrategyPrefixes,
  } = useStrategyPanelState({ scripts: scriptingState.scripts, withheldScriptIds: scriptingState.withheldScriptIds,
    restoreScriptOutput: scriptingState.restoreScriptOutput });
  // Favoris de l'onglet Indicateurs : tenus par l'application quand elle les fournit (une liste pour tout le compte,
  // la même dans chaque fenêtre et pour chaque symbole), sinon par ce graphique seul.
  const [ownFavoriteIndicatorIds, setOwnFavoriteIndicatorIds] = useState<string[]>([]);
  const favoriteIndicatorIds = favoriteIndicatorIdsProp ?? ownFavoriteIndicatorIds;
  const favoriteIndicatorIdsRef = useRef(favoriteIndicatorIds);
  favoriteIndicatorIdsRef.current = favoriteIndicatorIds;
  const toggleFavoriteIndicator = useCallback(
    (key: string) => {
      const next = toggleFavoriteIndicatorKey(favoriteIndicatorIdsRef.current, key);
      favoriteIndicatorIdsRef.current = next;
      if (favoriteIndicatorIdsProp === undefined) setOwnFavoriteIndicatorIds(next);
      onFavoriteIndicatorIdsChange?.(next);
    },
    [favoriteIndicatorIdsProp, onFavoriteIndicatorIdsChange]
  );
  // « Utilisés récemment » de l'onglet Indicateurs : tenus par l'application quand elle les fournit (enregistrés sur le
  // compte), sinon par le graphique.
  const [ownRecentIndicatorIds, setOwnRecentIndicatorIds] = useState<string[]>([]);
  const recentIndicatorIds = recentIndicatorIdsProp ?? ownRecentIndicatorIds;
  const recentIndicatorIdsRef = useRef(recentIndicatorIds);
  recentIndicatorIdsRef.current = recentIndicatorIds;
  const onIndicatorUsed = useCallback(
    (key: string) => {
      const next = pushRecentIndicator(recentIndicatorIdsRef.current, key, undefined, hiddenIndicatorKinds);
      recentIndicatorIdsRef.current = next;
      if (recentIndicatorIdsProp === undefined) setOwnRecentIndicatorIds(next);
      onRecentIndicatorIdsChange?.(next);
    },
    [recentIndicatorIdsProp, onRecentIndicatorIdsChange, hiddenIndicatorKinds]
  );
  // Where the right-click landed, in both coordinate spaces the menu needs: `menuX/menuY` against
  // the chart's own positioned root (to place the menu), `price`/`index` against the plot's own
  // scales (to say what the commands will act on). Captured at click time rather than read from
  // hover state when a command runs — by then the pointer has moved onto the menu itself.
  const [contextMenu, setContextMenu] = useState<ChartContextMenuAnchor | null>(null);
  // « Isoler l'indicateur » (clic droit, un indicateur sélectionné) : ce que l'isolement a masqué, pour le rendre avec
  // « Réafficher les indicateurs ». En mémoire, propre à ce graphique (chaque fenêtre a le sien) ; voir indicatorIsolation.
  const [indicatorIsolation, setIndicatorIsolation] = useState<IndicatorIsolation | null>(null);
  // « Voir les raccourcis… » : l'aide de l'hôte (un espace de travail) s'il en fournit une, sinon la fenêtre du graphique.
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const openShortcuts = onOpenShortcuts ?? (() => setShortcutsOpen(true));
  // Pointeur sur la courbe d'un indicateur ou une barre de volume (tenu par useDrawingInteractions) : le double-clic
  // y ouvre ses paramètres, et d3-zoom le laisse passer (useZoomAndScales).
  const dblClickTargetRef = useRef(false);
  // Le petit message après une capture (« Image copiée… »), effacé de lui-même.
  // Rappel de la zone visible de l'en-tête pour un zoom (renseigné une fois useBarRangeSelection appelé).
  const rangeXZoomRef = useRef<(() => void) | null>(null);
  // Filigrane du symbole et ligne d'informations : réglages du lecteur, rendus à l'application pour qu'elle les garde.
  const [watermark, setWatermarkState] = useState(() => ({ visible: defaultWatermark?.visible ?? false, opacity: defaultWatermark?.opacity ?? 0.08, size: defaultWatermark?.size ?? 100 }));
  const setWatermark = (next: { visible: boolean; opacity: number; size?: number }) => {
    const full = { ...next, size: next.size ?? 100 };
    setWatermarkState(full);
    onWatermarkChange?.(full);
  };
  // Filigrane personnalisé (texte et / ou image, Paramètres système → Filigrane) et son mode de placement à la souris.
  const [customWatermark, setCustomWatermarkState] = useState<ChartCustomWatermarkValue>(() => defaultCustomWatermark ?? {});
  const setCustomWatermark = (next: ChartCustomWatermarkValue) => {
    setCustomWatermarkState(next);
    onCustomWatermarkChange?.(next);
  };
  const [customWatermarkPositioning, setCustomWatermarkPositioning] = useState(false);
  // Pour l'assistant (outil regler_le_filigrane) : la valeur et le réglage du dernier rendu.
  const customWatermarkApiRef = useRef({ value: customWatermark, set: setCustomWatermark });
  customWatermarkApiRef.current = { value: customWatermark, set: setCustomWatermark };
  const [symbolInfoHidden, setSymbolInfoHiddenState] = useState(defaultSymbolInfoHidden);
  // Légende du panneau Volume masquée (celle d'un indicateur est un champ de l'indicateur, `legendHidden`).
  const [volumeLegendHiddenLocal, setVolumeLegendHiddenState] = useState(defaultVolumeLegendHidden);
  const toggleVolumeLegend = () => {
    setVolumeLegendHiddenState(!volumeLegendHidden);
    onVolumeLegendHiddenChange?.(!volumeLegendHidden);
    // Préférences du compte : retenu pour tous les symboles.
    if (legendPrefsMode) setLegendHiddenPref("volume", !volumeLegendHidden);
  };
  // Cible de l'entrée survolée du menu contextuel, entourée sur le graphique (ChartMenuTargetHighlight).
  const [menuTarget, setMenuTarget] = useState<ChartMenuTarget | null>(null);
  // Séparateurs de jours (rail de gauche) : réglages du lecteur, rendus à l'application.
  const [daySeparators, setDaySeparatorsState] = useState<DaySeparatorSettings>(() => ({ ...DEFAULT_DAY_SEPARATORS, ...defaultDaySeparators }));
  const setDaySeparators = (next: DaySeparatorSettings) => {
    setDaySeparatorsState(next);
    onDaySeparatorsChange?.(next);
  };
  const [daySeparatorsSettingsOpen, setDaySeparatorsSettingsOpen] = useState(false);
  const setSymbolInfoHidden = (hidden: boolean) => {
    setSymbolInfoHiddenState(hidden);
    onSymbolInfoHiddenChange?.(hidden);
  };
  const [captureToast, setCaptureToast] = useState<string | null>(null);
  useEffect(() => {
    if (captureToast === null) return;
    const t = setTimeout(() => setCaptureToast(null), 2600);
    return () => clearTimeout(t);
  }, [captureToast]);

  function handlePlotContextMenu(e: React.MouseEvent<HTMLDivElement>) {
    const main = mainRef.current;
    const plot = ref.current;
    if (!main || !plot) return;
    // Un clic droit dans une modale ou un menu rendus en portail remonte ici par l'arbre React : ce n'est pas la zone de tracé.
    if (!plot.contains(e.target as Node)) return;
    e.preventDefault();
    const mainRect = main.getBoundingClientRect();
    const plotRect = plot.getBoundingClientRect();
    // Both scales map the *bounded* plot — the area inside the axis gutters — so the margins have
    // to come off before inverting. Measured against `dims.margin` rather than the overlay rect
    // because that is the same pair every badge and every renderer already offsets by.
    const plotX = e.clientX - plotRect.left - dims.margin.left;
    const plotY = e.clientY - plotRect.top - dims.margin.top;
    setContextMenu({
      menuX: e.clientX - mainRect.left,
      menuY: e.clientY - mainRect.top,
      price: zoomedPriceScale.invert(plotY),
      index: Math.round(zoomedXScale.invert(plotX) - 0.5),
      // The box the menu has to stay inside is the element it is positioned against, measured
      // here rather than reconstructed from `dims` — `dims` describes the plot alone, and this
      // root also holds the header, the docked columns and the strategy tester.
      bounds: { width: mainRect.width, height: mainRect.height },
      // Sous les prix : le panneau d'indicateur cliqué, s'il y en a un (pour y poser une moyenne).
      ...(() => {
        if (plotY <= priceHeight) return {};
        if (volumeVisible && !volumeCollapsed && plotY >= priceHeight + volumeTop && plotY < priceHeight + volumeTop + volumeHeight) return { volumePane: true, volumeValue: zoomedVolumeScale.invert(plotY - priceHeight - volumeTop) };
        const at = ownPaneIndicators.findIndex((_, i) => plotY >= priceHeight + indicatorPaneTops[i] && plotY < priceHeight + indicatorPaneTops[i] + indicatorPaneHeights[i]);
        const pane = at >= 0 ? ownPaneIndicators[at] : undefined;
        if (!pane) return {};
        const paneScale = zoomedOwnPaneScales[pane.id];
        const paneValue = paneScale ? paneScale.invert(plotY - priceHeight - indicatorPaneTops[at]) : undefined;
        return { paneId: pane.id, paneLabel: indicatorLabel(pane), paneValue, paneLegendHidden: Boolean(pane.legendHidden) };
      })(),
      // Sur la ligne d'un indicateur (celle sous le pointeur, sinon la sélectionnée) : de quoi ouvrir ses paramètres.
      ...(() => {
        // Celui sous le pointeur ; à défaut le sélectionné, mais seulement s'il est tracé dans la zone cliquée (un RSI
        // sélectionné ne doit pas devenir la cible d'un clic droit sur les prix).
        // Sous les prix, la zone est le panneau cliqué (son indicateur et ce qui est posé dessus), ou le volume.
        const inVolume =
          plotY > priceHeight && volumeVisible && !volumeCollapsed && plotY >= priceHeight + volumeTop && plotY < priceHeight + volumeTop + volumeHeight;
        const paneAt = ownPaneIndicators.findIndex((_, i) => plotY >= priceHeight + indicatorPaneTops[i] && plotY < priceHeight + indicatorPaneTops[i] + indicatorPaneHeights[i]);
        const paneId = plotY > priceHeight && !inVolume && paneAt >= 0 ? ownPaneIndicators[paneAt].id : null;
        // Les indicateurs d'un script (`plot.*`) ne sont pas dans la liste `indicators` mais dans `activeScriptIndicators` :
        // ne chercher que dans la première, c'était ne jamais proposer « Paramètres de … » pour eux.
        const findAny = (id: string) => indicators.find((i) => i.id === id) ?? activeScriptIndicators.find((i) => i.id === id);
        const selected = selectedIndicatorId === null ? undefined : findAny(selectedIndicatorId);
        const selectedInZone =
          selected &&
          (plotY <= priceHeight
            ? indicatorCatalogEntry(selected).pane === "price" && !selected.sourceId
            : inVolume
              ? selected.sourceId === VOLUME_PANE_ID
              : paneId !== null && (selected.id === paneId || selected.sourceId === paneId));
        const id = hoveredIndicatorId ?? (selectedInZone ? selectedIndicatorId : null);
        const target = id === null ? undefined : findAny(id);
        return target ? { indicatorId: target.id, indicatorLabel: indicatorLabel(target), indicatorLegendHidden: Boolean(target.legendHidden) } : {};
      })(),
      // Sur un axe (sous le tracé : le temps ; dans la colonne de l'échelle : les valeurs) : le menu propre à l'axe.
      ...(plotY > dims.boundedHeight && plotX >= 0 && plotX <= dims.boundedWidth
        ? { axis: "x" as const }
        : yGutter.width > 0 && plotX >= yGutter.x && plotX <= yGutter.x + yGutter.width && plotY >= 0 && plotY <= dims.boundedHeight
          ? { axis: "y" as const }
          : {}),
    });
  }


  // Which indicator's source the code viewer is showing. Owned here rather than inside the picker
  // because two places open it: the picker's own rows, and each indicator's legend row.
  const [codeTarget, setCodeTarget] = useState<IndicatorCodeTarget | null>(null);
  const codeViewer = useMemo(() => ({ codeTarget, setCodeTarget }), [codeTarget]);
  // Copie de l'indicateur d'un autre membre (onglet « Communauté ») : lecture seule, son « </> » ouvre le code en
  // consultation au lieu de l'éditeur.
  const onEditScript =
    onEditScriptProp &&
    ((scriptId: string) => (scripts?.find((s) => s.id === scriptId)?.community ? setCodeTarget({ scriptId }) : onEditScriptProp(scriptId)));

  /** Opens the source behind an indicator that is already on the chart.
   *
   *  A script-produced one shows the script itself; a built-in one shows the script that would
   *  reproduce it (see INDICATOR_SCRIPT_SOURCES). A kind with neither — one that detects its own
   *  structure by looking at bars on both sides of a pivot, say — has nothing honest to show, and
   *  its row simply has no button. */
  const openIndicatorCode = useCallback((indicator: Indicator) => {
    const scriptId = scriptIdFromIndicatorId(indicator.customData?.id);
    setCodeTarget(scriptId !== null ? { scriptId } : indicator.kind);
  }, []);

  /** Whether that button should exist at all for a given indicator. */
  const hasIndicatorCode = useCallback(
    (indicator: Indicator) =>
      scriptIdFromIndicatorId(indicator.customData?.id) !== null || INDICATOR_SCRIPT_SOURCES[indicator.kind] !== undefined,
    []
  );


  // Every control that lives in `ChartHeader` has to be listed here, or enabling that control
  // alone renders nothing at all — the button exists in the header's JSX, but the header itself
  // is never mounted. `zoomable`/`fullscreenToggle` default to true, which masked the gap: a
  // caller had to opt out of both before `replay`/`seasonality`/`showTemplates`/`linkable`/
  // `sidePanel` silently stopped working. Found while capturing one illustration per prop for
  // the props reference (see `propShots/`), each of which turns the defaults off so the shot
  // shows only the prop it documents.
  // The Market State readout (see `MarketStatePanel`), toggled from the tools rail. Closed by
  // default: it is a summary of the indicators on the chart, and a chart with none has nothing
  // for it to summarise beyond its own price and volume baselines.
  const [marketStateOpen, setMarketStateOpen] = useState(false);
  // Controlled by `ChartWorkspace` when there is one — its right-hand rail owns the button (see
  // the prop's own doc). Uncontrolled for a standalone chart, which puts the button on its own
  // tools rail because that is the only rail it has.
  const [uncontrolledAiOpen, setUncontrolledAiOpen] = useState(false);
  const aiControlled = onAiOpenChange !== undefined;
  const aiOpen = aiControlled ? aiOpenProp === true : uncontrolledAiOpen;
  const setAiOpen = useCallback(
    (open: boolean) => {
      if (onAiOpenChange) onAiOpenChange(open);
      else setUncontrolledAiOpen(open);
    },
    [onAiOpenChange],
  );
  /** How the assistant reaches a model. A caller's own `send` wins over `apiKey`: it is the shape
   *  this library recommends, and a caller who supplied both has told us where they want the key
   *  to live. Null when neither is set, which the panel says out loud rather than offering a box
   *  that could never answer. */
  const aiSend = useMemo(() => {
    if (ai?.send) return ai.send;
    if (ai?.apiKey) return anthropicSend({ apiKey: ai.apiKey, model: ai.model, baseUrl: ai.baseUrl, workspaceId: ai.workspaceId });
    return null;
  }, [ai?.send, ai?.apiKey, ai?.model, ai?.baseUrl, ai?.workspaceId]);
  const showHeader =
    fullscreenToggle || zoomable || !!timeframes?.length || showIndicators ||
    seasonality || replay || showTemplates || !!templateMenuSections?.length || linkable || !!sidePanel;
  // `dims.height` is measured off `.lq-chart__plot-column`, already below `.lq-chart__main`'s own
  // header in the flex-column layout (see charts-shared.css's own doc on that element) — no more
  // `- HEADER_HEIGHT` subtraction needed here, the browser already did it via ordinary flex.
  const plotHeight = dims.height;
  const plotBoundedHeight = Math.max(0, plotHeight - dims.margin.top - dims.margin.bottom);

  const themeTick = useThemePaletteTick(ref);
  const defaultDrawingColor = useDefaultDrawingColor(ref, themeTick);
  // Couleurs de hausse et de baisse de la série principale (personnalisées, sinon du thème) : par défaut
  // celles des bougies d'un symbole comparé, montrées dans ses paramètres.
  const themeCandleColors = useThemeCandleColors(ref, themeTick);

  const {
    showFloatingToolbar, showToolbarStyleControls,
    toolbarColor, toolbarTextColor, toolbarStrokeWidth, updateDrawingOrDefaultStyle,
    floatingToolbarStyle, floatingToolbarOrientation, floatingToolbarRef, startFloatingToolbarDrag, alertTarget,
  } = useFloatingToolbarState({
    activeTool,
    selectedDrawingId,
    drawings,
    commitDrawings,
    defaultDrawingStyle,
    setDefaultDrawingStyle,
    defaultDrawingColor,
    plotWidth: dims.boundedWidth,
    plotLeft: dims.margin.left,
    plotBottom: dims.margin.bottom,
  });
  const alertFlow = useAlertFlow(alerts ?? NO_CHART_ALERTS, selectedDrawingId);
  // Cloches des alertes sur le graphique : dessins concernés, et niveaux des alertes de prix sans dessin.
  const alertMarkers = useMemo(() => {
    const list = alerts ?? [];
    return {
      drawingIds: [...new Set(list.flatMap((a) => (a.drawingId ? [a.drawingId] : [])))],
      priceLevels: list.flatMap((a) => (!a.drawingId && a.conditionIndicatorId === "price" && typeof a.value === "number" ? [a.value] : [])),
    };
  }, [alerts]);

  // A strategy's panes and overlays belong to its tester: closing the panel takes them off the
  // chart with it, reopening brings them back. Derived from the very prefixes the fills already
  // use, so the two can never disagree about what "this strategy is closed" means.
  const openScriptChartIndicators = useMemo(
    () => scriptChartIndicators.filter((ind) => !closedStrategyPrefixes.some((prefix) => ind.id.startsWith(prefix))),
    [scriptChartIndicators, closedStrategyPrefixes],
  );

  const {
    indicators,
    infoKind,
    setInfoKind,
    editingIndicatorId,
    indicatorDraft,
    setIndicatorDraft,
    updateIndicatorStyleRules,
    hoveredIndicatorId,
    setHoveredIndicatorId,
    indicatorsManagerOpen,
    setIndicatorsManagerOpen,
    draggingPaneId,
    setDraggingPaneId,
    volumePaneOrder,
    paneOrder,
    volumePaneState,
    setVolumePaneState,
    paneHeightFractions,
    paneYTransform,
    getPaneYTransform,
    panPaneY,
    handlePaneYAxisPointerDown,
    handlePaneYAxisPointerMove,
    handlePaneYAxisPointerUp,
    resetPaneYAxis, resetAllPaneYAxes,
    commitIndicators,
    loadIndicatorLayout,
    addIndicator, addCustomIndicator, appendIndicator,
    openIndicatorSettings, closeIndicatorSettings,
    saveIndicatorSettings,
    deleteEditingIndicator, toggleIndicatorHidden,
    patchIndicator,
    removeIndicator,
    copiedIndicatorRef,
    volumeVisible, volumeCollapsed,
    volumeOverlay, setVolumeOverlay, volumeOnPrice, priceOverlayIndicators,
    legendCollapsed, toggleLegendCollapsed,
    legendPrefsMode, legendPrefs, setLegendHiddenPref,
    startPaneResize, reorderPanesRef,
    ownPaneIndicators,
    indicatorPaneHeights, indicatorPaneTops,
    volumeTop, allPanesOrder, bottomPanesSequence,
    volumeHeight, priceHeight,
    priceCollapsed, priceCollapsedRequested, setPriceCollapsed, priceHidden, setPriceHidden,
    fullscreenPaneId, togglePaneFullscreen,
    leftPaneIndicators, leftPaneHeights, leftPaneTops, leftPaneStackOrder,
    rightPaneIndicators, rightPaneHeights, rightPaneTops, rightPaneStackOrder,
    toggleSidePaneCollapsed,
    extraIndicators: activeScriptIndicators,
  } = usePaneLayout({
    defaultIndicators,
    onIndicatorsChange,
    showVolume,
    plotBoundedHeight,
    extraIndicators: openScriptChartIndicators,
    dockedPanesStartFolded,
    beforeRemoveIndicator,
    // Un panneau retiré emporte les dessins posés dedans (voir paneDrawings.ts) ; Ctrl + Z les rend.
    onIndicatorsRemoved: (ids: string[]) => {
      const current = currentDrawings();
      const next = drawingsWithoutPanes(current, ids);
      if (next !== current) commitDrawings(next);
    },
    defaultPaneHeightFraction,
    liveCustomIndicators: customIndicators,
    timeframe,
    timeframeScoped,
    defaultVolumePaneState,
    onVolumePaneStateChange,
    defaultPaneLayout,
    onPaneLayoutChange,
    defaultLegendPrefs,
    onLegendPrefsChange,
    defaultIndicatorSettings,
    onIndicatorSettingsChange,
    rememberIndicatorSettings: indicatorPresets,
  });
  // Modèles de configuration d'indicateur (menu « Modèles » de ses paramètres).
  const indicatorTemplates = useIndicatorTemplates({ defaultIndicatorTemplates, onIndicatorTemplatesChange });
  const volumeLegendHidden = legendPrefsMode ? (legendPrefs.hidden?.volume ?? volumeLegendHiddenLocal) : volumeLegendHiddenLocal;
  // Onglet de la fenêtre « Rechercher un symbole » : « Symboles », « Indicateurs » (le catalogue « Ajouter un
  // indicateur », qui n'a plus de fenêtre à lui) ou « Assistant IA ». Le panneau visé par le catalogue quand il est
  // ouvert depuis son clic droit ; l'un et l'autre oubliés à la fermeture, pour que les autres façons de l'ouvrir
  // retrouvent la fenêtre complète.
  const [searchTab, setSearchTab] = useState<SymbolSearchTab>("symbols");
  const [pickerTargetPane, setPickerTargetPane] = useState<{ id: string; label: string } | null>(null);
  useEffect(() => {
    if (symbolSearchOpen) return;
    setPickerTargetPane(null);
    setSearchTab("symbols");
  }, [symbolSearchOpen]);
  const indicatorPickerOpen = symbolSearchOpen && searchTab === "indicators";
  /** Tous les points d'entrée « Ajouter un indicateur » (bouton de l'en-tête, Ctrl+Espace, clic droit, barres d'outils,
   *  assistant) : la fenêtre de recherche, directement sur l'onglet « Indicateurs », champ vidé. */
  const openIndicatorPicker = (pane?: { id: string; label: string } | null) => {
    setPickerTargetPane(pane ?? null);
    setSymbolSearchQuery("");
    setSearchTab("indicators");
    openSymbolSearch("select");
  };
  const openIndicatorPickerRef = useRef(openIndicatorPicker);
  openIndicatorPickerRef.current = openIndicatorPicker;
  const addIndicatorOnPane = (kind: IndicatorKind, paneId: string) => appendIndicator({ kind, ...attachedDefaults(kind), sourceId: paneId });
  // App-defined tools (see ChartCustomTool): one armed at a time, disarmed by placing, Escape or its own button.
  const [activeCustomToolId, setActiveCustomToolId] = useState<string | null>(null);
  const activeCustomTool = customTools?.find((t) => t.id === activeCustomToolId) ?? null;
  // Raccourci « Maj + clic pour mesurer » (voir useDrawingInteractions) : avec les outils de dessin,
  // tant qu'aucun outil personnalisé n'attend le prochain clic.
  const measureShortcut = drawingTools && !activeCustomTool;
  // First click of a two-click tool (`points: 2`), kept until the second one; dropped when the tool changes.
  const [customToolFirst, setCustomToolFirst] = useState<{ price: number; date: Date } | null>(null);
  useEffect(() => setCustomToolFirst(null), [activeCustomToolId]);
  // Overlay drawings the user drags or selects (see OverlayDrawingInteraction): the live shift while dragging, and
  // the one whose « Supprimer » bubble is open.
  const [overlayDrag, setOverlayDrag] = useState<{ id: string; delta: number; part: OverlayDragPart } | null>(null);
  const [selectedOverlayId, setSelectedOverlayId] = useState<string | null>(null);
  // « Object tree » (menu « … » d'un indicateur) : l'arborescence des objets du graphique, ouverte ou non.
  const [objectTreeOpen, setObjectTreeOpen] = useState(false);
  const shownOverlayDrawings = useMemo(() => {
    const list = (overlayDrawings ?? []).map((d) => {
      const drag = overlayDrag?.id === d.id ? overlayDrag : null;
      const selected = selectedOverlayId === d.id;
      if (!drag && !selected) return d;
      // A whole drawing shifts both prices; a zone edge only the higher ("high") or the lower ("low") one.
      const hiIsY1 = d.y1 >= d.y2;
      const moves = (isY1: boolean) => !drag ? false : drag.part === "body" || (drag.part === "high") === (isY1 === hiIsY1);
      const dy = drag?.delta ?? 0;
      return {
        ...d,
        y1: d.y1 + (moves(true) ? dy : 0),
        y2: d.y2 + (moves(false) ? dy : 0),
        ...(selected ? { strokeWidth: (d.strokeWidth ?? 1.5) + 1 } : {}),
      };
    });
    if (customToolFirst && overlayDrawings !== undefined)
      list.push({
        id: "__custom-tool-first",
        lineType: "horizontal",
        x1: customToolFirst.date,
        x2: customToolFirst.date,
        y1: customToolFirst.price,
        y2: customToolFirst.price,
        lineStyle: "dashed",
        strokeWidth: 1,
        text: uiText("1er point — cliquez le second", "1st point — click the second", "1.er punto — haga clic en el segundo"),
      });
    return list;
  }, [overlayDrawings, overlayDrag, selectedOverlayId, customToolFirst]);
  // Ctrl+Espace (⌘+Espace sur Mac) : ouvre la liste des indicateurs, comme le bouton de l'en-tête.
  // Seulement le graphique sous le pointeur ou qui a le focus — une page en affiche parfois plusieurs.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey || (e.code !== "Space" && e.key !== " ")) return;
      const root = mainRef.current;
      if (!root || !(root.matches(":hover") || root.contains(document.activeElement))) return;
      e.preventDefault();
      openIndicatorPickerRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // Ctrl + flèche haut / bas (⌘ sur Mac) : unité de temps suivante, plus longue, ou précédente, plus courte, dans
  // l'ordre de la liste de l'en-tête. Même cible que Ctrl+Espace (graphique survolé ou qui a le focus) ; jamais pendant
  // une saisie, où la combinaison appartient au champ.
  const [ownFavoriteTimeframes, setOwnFavoriteTimeframes] = useState<string[]>(() => defaultFavoriteTimeframes ?? []);
  const favoriteTimeframes = favoriteTimeframesProp ?? ownFavoriteTimeframes;
  const favoriteTimeframesRef = useRef(favoriteTimeframes);
  favoriteTimeframesRef.current = favoriteTimeframes;
  const onFavoriteTimeframesChangeRef = useRef(onFavoriteTimeframesChange);
  onFavoriteTimeframesChangeRef.current = onFavoriteTimeframesChange;
  const toggleFavoriteTimeframe = useCallback((value: string) => {
    const cur = favoriteTimeframesRef.current;
    const next = cur.includes(value) ? cur.filter((v) => v !== value) : [...cur, value];
    setOwnFavoriteTimeframes(next);
    onFavoriteTimeframesChangeRef.current?.(next);
  }, []);
  const timeframeStepRef = useRef({ timeframes, timeframe, onTimeframeChange });
  timeframeStepRef.current = { timeframes, timeframe, onTimeframeChange };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey || (e.key !== "ArrowUp" && e.key !== "ArrowDown")) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) return;
      const root = mainRef.current;
      if (!root || !(root.matches(":hover") || root.contains(document.activeElement))) return;
      const { timeframes: list, timeframe: current, onTimeframeChange: change } = timeframeStepRef.current;
      const values = flattenTimeframeValues(list);
      if (!change || values.length === 0) return;
      const at = current === undefined ? -1 : values.indexOf(current);
      const next = values[Math.max(0, Math.min(values.length - 1, (at === -1 ? 0 : at) + (e.key === "ArrowUp" ? 1 : -1)))];
      e.preventDefault();
      if (next !== undefined && next !== current) change(next);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  // Ctrl+Z / Cmd+Z undoes the last change to the drawings, Ctrl+Y / Ctrl+Shift+Z (Cmd+Shift+Z) redoes
  // it. Only for this chart when several share a page: the one under the pointer or holding focus,
  // else the one last clicked (so it still works once the pointer has left the plot). Skipped while
  // typing in a field, where Ctrl+Z belongs to the field.
  const chartToken = useRef({});
  useEffect(() => {
    const root = mainRef.current;
    if (!root) return;
    const mark = () => {
      lastUsedChart = chartToken.current;
    };
    root.addEventListener("pointerdown", mark);
    return () => root.removeEventListener("pointerdown", mark);
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      const key = e.key.toLowerCase();
      const isUndo = key === "z" && !e.shiftKey;
      const isRedo = key === "y" || (key === "z" && e.shiftKey);
      if (!isUndo && !isRedo) return;
      const active = document.activeElement;
      if (active instanceof HTMLElement && (active.tagName === "INPUT" || active.tagName === "TEXTAREA" || active.tagName === "SELECT" || active.isContentEditable)) return;
      const root = mainRef.current;
      if (!root) return;
      const focused = root.matches(":hover") || root.contains(active);
      if (!focused && lastUsedChart !== chartToken.current) return;
      if (isUndo ? historyRef.current.undo() : historyRef.current.redo()) e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  useEffect(() => {
    if (!activeCustomToolId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setActiveCustomToolId(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [activeCustomToolId]);
  // Which chart placements each script actually produced — "price" for a plot.overlay, "own" for a
  // plot.pane — so the picker can badge a row with both when a script draws both. Read off the raw
  // list, not the filtered one above: a closed strategy's row still has to say what it will bring
  // back.
  const scriptPlacements = useMemo(() => {
    const placements: Record<string, ("price" | "own")[]> = {};
    for (const ind of scriptChartIndicators) {
      const scriptId = scriptIdFromIndicatorId(ind.customData?.id ?? ind.id);
      if (scriptId === null) continue;
      // Un indicateur de script n'est jamais posé sur un autre panneau (« attached ») : prix ou panneau à lui.
      const pane = indicatorCatalogEntry(ind).pane as "price" | "own";
      const seen = placements[scriptId] ?? (placements[scriptId] = []);
      if (!seen.includes(pane)) seen.push(pane);
    }
    return placements;
  }, [scriptChartIndicators]);

  const correlationSetup = useCorrelationSetup({ appendIndicator, onAddSymbolOverlay, onSymbolSearchChange });
  // `activeScriptIndicators`, not the raw `scriptChartIndicators` — script outputs the user has
  // deleted from the chart are already filtered out of it (see usePaneLayout's own
  // `dismissedScriptIndicators` doc), so the legend and the overlay list drop them too rather than
  // still listing a pane that is no longer drawn anywhere.
  const combinedIndicators = useMemo(() => [...indicators, ...activeScriptIndicators], [indicators, activeScriptIndicators]);
  // Masque / affiche d'un coup : les indicateurs de la liste en une étape (une seule annulation), les sorties de scripts
  // par leur bascule (`toggleIndicatorHidden`, qui ne les touche que si leur état change vraiment).
  const setIndicatorsHidden = (hide: ReadonlySet<string>, show: ReadonlySet<string>) => {
    const next = withHidden(indicators, hide, show);
    if (next !== indicators) commitIndicators(next);
    const crud = new Set(indicators.map((ind) => ind.id));
    for (const ind of activeScriptIndicators) {
      if (crud.has(ind.id)) continue;
      if ((hide.has(ind.id) && !ind.hidden) || (show.has(ind.id) && ind.hidden)) toggleIndicatorHidden(ind.id);
    }
  };
  const isolateIndicator = (id: string) => {
    const plan = planIsolation(combinedIndicators, id, indicatorIsolation);
    setIndicatorsHidden(new Set(plan.hideIds), new Set(plan.showIds));
    setIndicatorIsolation(plan.isolation);
  };
  const isolationRestoreIds = pendingRestoreIds(combinedIndicators, indicatorIsolation);
  const restoreIsolatedIndicators = () => {
    setIndicatorsHidden(new Set(), new Set(isolationRestoreIds));
    setIndicatorIsolation(null);
  };
  // Clic sur le nom d'un indicateur dans la légende : la même sélection qu'un clic sur sa courbe (ou dans l'arborescence).
  const selectIndicatorFromList = (id: string) => {
    setDrawingSelection([]);
    setSelectedIndicatorId(id);
  };
  // « Vol. jour ATR » sur une autre échelle que le graphique : l'application charge les bougies de cette échelle.
  const neededTimeframesKey = useMemo(
    () =>
      [...new Set<string>([
        ...combinedIndicators.filter((i) => i.kind === "expectedVolatility" && !i.hidden && i.expVolTimeframe && i.expVolTimeframe !== "chart").map((i) => i.expVolTimeframe!),
        // « 1 jour » / « 1 semaine » : l'ouverture de la période est lue sur les bougies d'une heure (même valeur
        // quelle que soit l'unité du graphique).
        ...(combinedIndicators.some((i) => i.kind === "expectedVolatility" && !i.hidden && (i.expVolTimeframe === "1d" || i.expVolTimeframe === "1w")) ? ["1h"] : []),
        // « Calculateur tendance MTF » : chaque rangée sur les bougies de son UT, quelle que soit l'échelle du graphique.
        ...(combinedIndicators.some((i) => i.kind === "trendCalculator" && !i.hidden) ? TREND_CALC_TIMEFRAMES : []),
        // « Confluence des niveaux » : les unités de ses sources (moyennes, Bollinger, Fibonacci, swings) et 1 h pour VWAP / profil.
        ...combinedIndicators.filter((i) => i.kind === "confluence" && !i.hidden).flatMap((i) => confluenceNeededTimeframes(resolveConfluenceSettings(i.confluence))),
        // « Inertie multi-UT » : les UT réglées, sur leurs propres bougies (même chargement).
        ...combinedIndicators.filter((i) => i.kind === "mtfInertia" && !i.hidden).flatMap((i) => mtfInertiaLoadTimeframes(resolveMtfInertiaSettings(i.mtfInertia))),
      ])]
        .sort()
        .join(","),
    [combinedIndicators],
  );
  const onTimeframeCandlesNeededRef = useRef(onTimeframeCandlesNeeded);
  onTimeframeCandlesNeededRef.current = onTimeframeCandlesNeeded;
  useEffect(() => {
    onTimeframeCandlesNeededRef.current?.(neededTimeframesKey ? (neededTimeframesKey.split(",") as CandleTimeframe[]) : []);
  }, [neededTimeframesKey]);
  // Memoized, and declared here above the early return below (hooks cannot follow it): a prop of
  // the memoized modals and of the legend.
  const overlayIndicators = useMemo(() => combinedIndicators.filter((ind) => indicatorCatalogEntry(ind).pane === "price"), [combinedIndicators]);
  // Render-only concat — script signals stay out of the *interactive* `visibleDrawings` every
  // pointer-handler in useDrawingInteractions below still reads (they're read-only in v1, no
  // select/drag/double-click-edit), only the canvas draw pass (ChartPlotOverlays) sees this one.
  // Suppr (ou Retour arrière) sur un indicateur sélectionné : il est retiré, et sa sélection avec.
  useEffect(() => {
    if (selectedIndicatorId === null) return;
    const id = selectedIndicatorId;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key !== "Delete" && e.key !== "Backspace") return;
      const active = document.activeElement;
      if (active instanceof HTMLElement && (active.tagName === "INPUT" || active.tagName === "TEXTAREA" || active.tagName === "SELECT" || active.isContentEditable)) return;
      // Une sortie de script aussi (removeIndicator l'écarte du graphique sans toucher au script).
      if (!indicators.some((i) => i.id === id) && !activeScriptIndicators.some((i) => i.id === id)) return;
      e.preventDefault();
      removeIndicator(id);
      setSelectedIndicatorId(null);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedIndicatorId, indicators, activeScriptIndicators, removeIndicator, setSelectedIndicatorId]);

  const combinedVisibleDrawings = useMemo(
    () => [
      ...visibleDrawings,
      ...scriptingState.scriptDrawings.filter((d) => !closedStrategyPrefixes.some((prefix) => d.id.startsWith(prefix))),
      ...shownOverlayDrawings,
    ],
    [visibleDrawings, scriptingState.scriptDrawings, closedStrategyPrefixes, shownOverlayDrawings],
  );

  // Ctrl+Z / Ctrl+Y sur la disposition des indicateurs : un indicateur ajouté ou supprimé, le panneau du volume fermé ou
  // rouvert. Chaque étape garde la disposition d'avant (indicateurs avec leurs réglages, ordre et hauteur des panneaux) ;
  // un simple réglage (période, couleur, masquage) n'en crée pas. L'ordre avec les étapes des dessins est dans undoOrder.
  useEffect(() => {
    const snap: ChartTemplateSnapshot = { indicators, volumePaneOrder, volumePaneState, paneHeightFractions, paneOrder };
    // Un glisser de panneau passe d'un voisin à l'autre en plusieurs déplacements : une seule étape, à la fin du geste
    // (la disposition d'avant le glisser reste la référence jusque-là).
    if (draggingPaneId !== null) return;
    const prev = layoutPrev.current;
    layoutPrev.current = snap;
    if (layoutRestoring.current) {
      layoutRestoring.current = false;
      return;
    }
    if (!prev || layoutShape(prev) === layoutShape(snap)) return;
    layoutUndo.current.push(prev);
    if (layoutUndo.current.length > 100) layoutUndo.current.shift();
    layoutRedo.current = [];
    undoOrder.current.push("layout");
    if (undoOrder.current.length > 200) undoOrder.current.shift();
    redoOrder.current = [];
  }, [indicators, volumePaneOrder, volumePaneState, paneHeightFractions, paneOrder, draggingPaneId]);
  // Un autre symbole : les étapes de disposition de l'ancien ne s'appliquent plus.
  const historySymbol = useRef(symbol);
  useEffect(() => {
    if (historySymbol.current === symbol) return;
    historySymbol.current = symbol;
    layoutUndo.current = [];
    layoutRedo.current = [];
    // Les étapes des bougies futures aussi (useFutureCandles vide sa pile au changement de symbole).
    undoOrder.current = undoOrder.current.filter((k) => k === "drawings");
    redoOrder.current = redoOrder.current.filter((k) => k === "drawings");
  }, [symbol]);
  function restoreLayout(from: ChartTemplateSnapshot[], to: ChartTemplateSnapshot[]): boolean {
    const snap = from.pop();
    if (!snap) return false;
    if (layoutPrev.current) to.push(layoutPrev.current);
    layoutRestoring.current = layoutPrev.current ? layoutShape(layoutPrev.current) !== layoutShape(snap) : false;
    loadIndicatorLayout(snap);
    return true;
  }
  historyRef.current = {
    undo: () => {
      const kind = undoOrder.current.pop();
      if (kind === "layout") {
        if (!restoreLayout(layoutUndo.current, layoutRedo.current)) return false;
        redoOrder.current.push("layout");
        return true;
      }
      if (kind === "future") {
        if (!futureCandles.undo()) return false;
        redoOrder.current.push("future");
        return true;
      }
      if (!undoDrawings()) return false;
      redoOrder.current.push("drawings");
      return true;
    },
    redo: () => {
      const kind = redoOrder.current.pop();
      if (kind === "layout") {
        if (!restoreLayout(layoutRedo.current, layoutUndo.current)) return false;
        undoOrder.current.push("layout");
        return true;
      }
      if (kind === "future") {
        if (!futureCandles.redo()) return false;
        undoOrder.current.push("future");
        return true;
      }
      if (!redoDrawings()) return false;
      undoOrder.current.push("drawings");
      return true;
    },
  };

  // Les scripts posés sur le graphique, avec leurs entrées : ce qu'un modèle en retient.
  const templateScripts = useMemo(
    () => scriptingState.scripts.filter((s) => s.enabled !== false).map((s) => (s.paramValues && Object.keys(s.paramValues).length > 0 ? { id: s.id, paramValues: s.paramValues } : { id: s.id })),
    [scriptingState.scripts],
  );
  const {
    templates,
    activeTemplateId,
    startupTemplateId,
    isDirty: templatesDirty,
    saveTemplate,
    saveTemplateAs,
    overwriteTemplate,
    loadTemplate,
    deleteTemplate,
    renameTemplate,
    toggleStartupTemplate,
    currentSnapshot: templateSnapshot,
    applySnapshot: applyTemplateSnapshot,
  } = useChartTemplates({
    defaultTemplates,
    onTemplatesChange,
    defaultActiveTemplateId,
    onActiveTemplateChange,
    defaultStartupTemplateId,
    onStartupTemplateChange,
    applyStartupTemplate,
    indicators,
    volumePaneOrder,
    volumePaneState,
    volumeOverlay,
    paneHeightFractions,
    activeScripts: templateScripts,
    loadIndicatorLayout,
    applyActiveScripts: scriptingState.applyActiveScripts,
  });

  // The last bar the user can actually see. Under replay that is the cutoff, not the end of the
  // data — every feature that reports "the current value" of anything reads this one definition,
  // so none of them can quietly leak a number computed from candles the replay is hiding.
  // Hauteur réservée au bandeau des séries en bas du tracé des prix (voir `runStats`, plus bas).
  const [runStatsInset, setRunStatsInset] = useState(0);
  const lastRevealedIndex = useMemo(
    () => Math.min(replayState.active && replayState.cutoffIndex !== null ? replayState.cutoffIndex : data.length - 1, data.length - 1),
    [data.length, replayState.active, replayState.cutoffIndex],
  );
  // Random replay: a past instant drawn uniformly, leaving at least 50 candles (or 20 % of the history) before it for
  // indicators to settle and at least 20 (or 5 %) after it to replay; the view is then framed around it at the
  // current zoom, the cutoff about three quarters of the way across.
  const startRandomReplay = () => {
    const n = data.length;
    if (n < 2) return;
    const lo = Math.min(n - 2, Math.max(50, Math.floor(n * 0.2)));
    const hi = Math.max(lo, n - 1 - Math.max(20, Math.floor(n * 0.05)));
    const index = lo + Math.floor(Math.random() * (hi - lo + 1));
    replayState.startAt(index);
    frameReplayAt(index);
  };
  /** Frames the view around a replay cutoff at the current zoom, the cutoff about three quarters of the way across. */
  function frameReplayAt(index: number) {
    const n = data.length;
    const span = Math.max(30, visibleRange.end - visibleRange.start);
    const x0 = xScale(Math.max(0, index - span * 0.75));
    const x1 = xScale(Math.min(n, index + span * 0.25));
    if (x1 - x0 > 0) {
      const k = Math.min(maxXZoom, Math.max(1, dims.boundedWidth / (x1 - x0)));
      setXTransformAnimated(new d3.ZoomTransform(k, -k * x0, 0));
      setYManuallyAdjusted(false);
    }
  }
  // Replay cutoff reported to the app (see `onReplayChange`): the date of the last revealed candle, or null outside a
  // replay. Keyed on the time value so a re-render with the same cutoff never re-reports it.
  const replayCutoffTime =
    replayState.active && replayState.cutoffIndex !== null ? (data[Math.min(replayState.cutoffIndex, data.length - 1)]?.date.getTime() ?? null) : null;
  const onReplayChangeRef = useRef(onReplayChange);
  onReplayChangeRef.current = onReplayChange;
  useEffect(() => {
    onReplayChangeRef.current?.(replayCutoffTime === null ? null : new Date(replayCutoffTime));
  }, [replayCutoffTime]);
  // Replay shared between the charts of a workspace. A move received from another chart (`syncedReplay`) is
  // applied here and remembered in `mirroredReplayRef`, so the report effect below does not send it back.
  const mirroredReplayRef = useRef<number | null | undefined>(undefined);
  const lastReplaySeqRef = useRef<number | null>(null);
  useEffect(() => {
    if (!syncedReplay || syncedReplay.seq === lastReplaySeqRef.current) return;
    lastReplaySeqRef.current = syncedReplay.seq;
    const t = syncedReplay.time;
    if (t === null) {
      if (replayState.active || replayState.armed) {
        mirroredReplayRef.current = null;
        replayState.quit();
      }
      return;
    }
    if (data.length === 0) return;
    let lo = 0;
    let hi = data.length - 1;
    let idx = 0;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (data[mid].date.getTime() <= t) {
        idx = mid;
        lo = mid + 1;
      } else hi = mid - 1;
    }
    const time = data[idx].date.getTime();
    if (replayCutoffTime === time && !replayState.playing && !replayState.armed) return;
    mirroredReplayRef.current = time;
    replayState.mirrorAt(idx);
    // Une date hors de la vue (un replay qui démarre ailleurs) : la vue s'y recadre. Pendant la lecture, la date
    // avance d'une bougie à la fois et le suivi automatique suffit.
    if (idx < visibleRange.start || idx > visibleRange.end) frameReplayAt(idx);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [syncedReplay?.seq]);
  const onReplaySyncRef = useRef(onReplaySync);
  onReplaySyncRef.current = onReplaySync;
  const reportedReplayRef = useRef(replayCutoffTime);
  useEffect(() => {
    if (reportedReplayRef.current === replayCutoffTime) return;
    reportedReplayRef.current = replayCutoffTime;
    const mirrored = mirroredReplayRef.current;
    mirroredReplayRef.current = undefined;
    if (mirrored !== undefined && mirrored === replayCutoffTime) return;
    onReplaySyncRef.current?.(replayCutoffTime);
  }, [replayCutoffTime]);

  // The closing price marked permanently on the price axis (see ChartHoverBadges' own `lastClose`).
  // Under replay it is the last *revealed* candle's close, not the dataset's: the replay hides the
  // bars past its cutoff precisely so they cannot be read, and printing their price on the axis
  // would hand back exactly what it withholds. Direction against the previous close, which is the
  // same comparison the candles themselves are coloured by.
  // Bougies futures : le dernier cours réel, pas la fin de la projection (une projection n'est pas un cours).
  const lastCloseBadge = useMemo(() => {
    const projected = projection.from !== null && lastRevealedIndex >= projection.from;
    const source = projected ? realData : data;
    const index = projected ? realData.length - 1 : lastRevealedIndex;
    if (index < 0) return null;
    const price = source[index].close;
    const previous = index > 0 ? source[index - 1].close : source[index].open;
    return { price, direction: price >= previous ? ("up" as const) : ("down" as const) };
  }, [data, realData, projection.from, lastRevealedIndex]);

  // Whether the touch placement flow (see useMobilePointPlacement below) currently owns the plot's
  // gestures. Computed up here, ahead of the two hooks that need to know: while a point is being
  // positioned, a finger dragged across the chart must move the *marker* and nothing else — panning
  // the view at the same time moves the very reference the point is being aimed against.
  const placementActive = isNarrowLayout && activeTool !== null && !replayState.armed;

  /** How much empty room the plot keeps on its right, in bars: the longest horizon among the
   *  indicators currently projecting, and zero when none is.
   *
   *  Read off the indicator list rather than off the computed projections, which are produced by a
   *  hook that runs *after* this one — and which would be circular anyway, since they are drawn
   *  against the very scale this number sizes. The settings are enough: a projection's horizon is
   *  one of them, not something the maths decides. */
  /** The host's depth feed and tape, binned onto this chart's own bars, once.
   *
   *  Here rather than inside the script engine because it is chart data, not script data: the same
   *  binding serves every script on the chart, and doing it per script would repeat a linear pass
   *  over the whole feed for each one. Recomputed only when the data or the feed itself changes —
   *  never on pan, zoom or a re-run. */
  const barDepth = useMemo(
    () => (depth === undefined && tape === undefined ? undefined : packDepth(bindDepthToBars(data, depth, tape))),
    [data, depth, tape]
  );

  const projectionRoom = useMemo(
    () =>
      indicators.reduce(
        (room, indicator) =>
          indicator.projection === true && supportsProjection(indicator)
            ? Math.max(room, projectionSettingsOf(indicator).bars)
            : room,
        0
      ),
    [indicators]
  );

  // Vrai pendant un dessin à main levée (useSketchDrawing) : le glisser commencé par d3-zoom ne déplace plus la vue.
  const zoomSuspendedRef = useRef(false);
  const [sketchHelpOpen, setSketchHelpOpen] = useState(false);
  const openSketchHelp = onOpenSketchHelpProp ?? (() => setSketchHelpOpen(true));

  const {
    yTransform,
    setYTransform,
    setYManuallyAdjusted,
    priceYAuto,
    percentReference,
    xScale, zoomedXScale,
    indexForDate, dateForIndex,
    visibleRange,
    symbolOverlays,
    compareMode,
    overlayProjections,
    priceScale,
    zoomedPriceScale,
    clampToPriceAxis,
    zoomedVolumeScale,
    maxXZoom,
    zoomRef,
    resetX,
    setXTransformAnimated,
    xAxisDrag,
    yAxisDrag,
    xAxisWheelRef,
    yAxisWheelRef,
    isZoomed,
    resetZoom, setVisibleCandleCount, zoomXBy, scrollXBy, panXByPixels,
    resetYAxis,
    candleWidth,
    dateTickValues,
    replayFollowSuspended,
  } = useZoomAndScales({
    overlayBrickSettings: {
      renko: { boxMode: chartStyle.renkoBoxMode, atrPeriod: chartStyle.renkoAtrPeriod ?? renkoAtrPeriod, boxSize: chartStyle.renkoBoxSize, source: chartStyle.renkoSource },
      lineBreakLines: chartStyle.lineBreakLines,
    },
    data,
    dateLabelScale: fontScales.axisX * (appliedStyle.scaleTextSize ? appliedStyle.scaleTextSize / AXIS_FONT_PX : 1),
    dims,
    // Marge droite de la Toile (en bougies), à la place de celle de l'application quand elle est réglée.
    futureBars: Math.max(projectionRoom, (() => {
      const bars = appliedStyle.marginRightBars ?? futureBarsProp;
      return bars !== undefined && bars > 0 ? Math.round(bars) : 0;
    })()),
    plotBoundedHeight,
    priceHeight,
    volumeHeight,
    paneYTransform,
    drawings,
    activeTool,
    replayArmed: replayState.armed,
    placementActive,
    hoveredDrawingIdRef, measureBodyHoveredRef, zoomSuspendedRef,
    shiftMeasureEnabled: measureShortcut,
    dblClickTargetRef,
    yAutoScalingState,
    priceScaleMode,
    zoomable,
    panInertia,
    initialVisibleCandles,
    resetVisibleCandles: appliedStyle.resetZoomBars ?? DEFAULT_RESET_ZOOM_BARS,
    initialVisibleRange,
    viewResetKey,
    replayActive: replayState.active,
    replayCutoffIndex: replayState.cutoffIndex,
    replayFollowKey: replayState.followKey,
    syncedVisibleRange,
    onVisibleRangeChange,
    // Zone visible choisie dans l'en-tête : un zoom à la main la fait repasser en « Custom ».
    onXZoom: () => rangeXZoomRef.current?.(),
    resetSubPaneYAxes: resetAllPaneYAxes,
    pricePadding,
    // Bandeau des séries (Line Break, Renko, Heikin Ashi) : l'ajustement de l'axe des prix lui laisse sa hauteur.
    priceBottomInset: runStatsInset,
    // Bougies futures : l'axe du temps reste celui des bougies réelles, l'échelle des prix ignore l'aperçu.
    projectedCandles: projection.from !== null ? { realLength: projection.realLength, fitLength: futureCandles.committed.data.length } : undefined,
  });

  // Mode de chaque axe Y, même règle pour tous les panneaux : automatique (il suit les données
  // visibles en X) tant que l'utilisateur ne l'a pas réglé à la main ; manuel ensuite, jusqu'au
  // double-clic sur cet axe. "price" pour les prix, "volume", sinon l'id d'un panneau d'indicateur.
  const isYAxisAuto = (paneId: string) => (paneId === "price" ? priceYAuto : !(paneId in paneYTransform));
  // Pastille « M » : l'axe des prix n'est « manuel » que si l'automatique est possible (YAutoScaling) ;
  // coupé, son échelle fixe sur tout l'historique est le réglage choisi, pas un écart à signaler.
  const isYAxisManual = (paneId: string) => (paneId === "price" ? yAutoScalingState && !priceYAuto : paneId in paneYTransform);

  const { effectiveHoverIndex, effectiveHovered, effectiveHoverY, crosshairIndex, crosshairDate } = useHoverSync({ data, hoverIndex, indexForDate, dateForIndex, syncedHoverDate, onHoverDateChange, hoverY, zoomedPriceScale, clampToPriceAxis, syncedHoverPrice, onHoverPriceChange });

  const barRangeState = useBarRangeSelection({ data, timeframe, setVisibleCandleCount, rangeLabels });
  rangeXZoomRef.current = barRangeState.noteXZoom;

  usePaneDragReorder({
    draggingPaneId,
    setDraggingPaneId,
    allPanesOrder,
    ownPaneIndicators,
    indicatorPaneTops,
    indicatorPaneHeights,
    volumeTop,
    volumeHeight,
    priceHeight,
    zoomRef,
    reorderPanesRef,
  });

  const { chartDisplayMode, setChartDisplayMode, displayModeOpen, setDisplayModeOpen, displayModeAnchorRef, visible, heikinAshiCandles, renkoBricks, lineBreakBricks } =
    useChartDisplayMode({ data, visibleRange, renkoAtrPeriod: chartStyle.renkoAtrPeriod ?? renkoAtrPeriod, renko: { boxMode: chartStyle.renkoBoxMode, boxSize: chartStyle.renkoBoxSize, source: chartStyle.renkoSource }, lineBreakLines: chartStyle.lineBreakLines, defaultChartDisplayMode, chartDisplayMode: chartDisplayModeProp });
  const tpoOverlays = useTpoOverlay(data, visibleRange, indicators, tradingSession);
  // Statistiques des séries de même couleur (interrupteur « Stats » du menu des types) : sur les briques ou bougies
  // transformées du type affiché, jusqu'à la dernière bougie révélée (replay compris).
  const runStatsOn =
    (chartDisplayMode === "heikinAshi" && chartStyle.heikinAshiRunStats === true) ||
    (chartDisplayMode === "renko" && chartStyle.renkoRunStats === true) ||
    (chartDisplayMode === "lineBreak" && chartStyle.lineBreakRunStats === true);
  const runStats = useMemo(() => {
    if (!runStatsOn) return null;
    // Les briques ou bougies transformées passent aussi leurs ouvertures et clôtures : l'amplitude en points des séries.
    if (chartDisplayMode === "heikinAshi") {
      const ha = (heikinAshiCandles ?? []).slice(0, lastRevealedIndex + 1);
      return computeColorRunStats(ha.map(heikinAshiDirection), ha);
    }
    const bricks = (chartDisplayMode === "renko" ? renkoBricks : lineBreakBricks).filter((b) => b.endIndex <= lastRevealedIndex);
    return computeColorRunStats(bricks.map((b) => b.direction), bricks);
  }, [runStatsOn, chartDisplayMode, heikinAshiCandles, renkoBricks, lineBreakBricks, lastRevealedIndex]);
  const runStatsShown = runStats !== null && data.length > 0;
  useLayoutEffect(() => setRunStatsInset(runStatsShown ? RUN_STATS_BAND_HEIGHT : 0), [runStatsShown]);


  // The ripple on the close line's own last point. `useClosePulse` fires on a *change* of the last
  // revealed close, which is what makes this a live/replay feature without having to be told about
  // either — see its own doc. The display mode is checked here rather than inside the hook, which
  // stays about one question: did the price move.
  const closePulse = useClosePulse(
    chartDisplayMode === "line" && closePulseVisible,
    lastRevealedIndex >= 0 ? data[lastRevealedIndex]?.close : undefined,
  );

  const { hiddenEventKinds, setHiddenEventKinds, activeEventStack, setActiveEventStack, eventModalOpen, setEventModalOpen, eventKinds, eventStacks } =
    useChartEvents({
      events,
      indexForDate,
      visibleRange,
      dataLength: data.length,
      // The same index `drawReplayMask` covers from, so a marker is hidden exactly when the cover
      // that would have clipped it is drawn — see this argument's own doc.
      lastVisibleIndex: replayState.active ? replayState.cutoffIndex : replayState.armed ? replayState.previewIndex : null,
    });

  // The bottom axis's own scale is index-based, so its auto tick generator would label raw
  // indices (0, 100, 200…) instead of dates — explicit tickValues (dateTickValues) plus this
  // index-to-date lookup, same fix BarChart/DeltaChart already use for their categorical axis.
  function dateTickFormat(v: number): string {
    const idx = Math.min(data.length - 1, Math.max(0, Math.round(v - 0.5)));
    const lang = getIndicatorLanguage();
    // Graduation précédente : le mois s'affiche sur la première graduation du mois, même si elle ne tombe pas le 1er.
    let prevTickValue: number | undefined;
    for (const t of dateTickValues) if (t < v - 0.25) prevTickValue = t;
    const prevTickIdx = prevTickValue === undefined ? -1 : Math.min(data.length - 1, Math.max(0, Math.round(prevTickValue - 0.5)));
    return calendarTickLabel(
      data[idx].date,
      lang === "en" ? "en-US" : lang === "es" ? "es-ES" : "fr-FR",
      data[idx - 1]?.date,
      prevTickIdx >= 0 ? data[prevTickIdx]?.date : undefined
    );
  }

  // Coin des axes (ETH, A, L, alarme) : sur téléphone la colonne des prix est plus étroite que la rangée de boutons, qui
  // déborde alors sur l'axe du temps (ETH déborde aussi sur ordinateur). Ce débordement, calculé d'après les tailles fixes
  // de charts-shared.css (boutons de 18 px, ETH de 28 px, écart de 3 px, 6 px au doigt, 4 px de marge sur téléphone),
  // sert à retirer les dates qui tomberaient dessous au lieu de les recouvrir. Calculé plutôt que mesuré : une mesure
  // prise avant le chargement de la feuille de style restait fausse (rien ne change de taille quand elle arrive).
  const axisCornerCoarse = useMemo(() => typeof window !== "undefined" && !!window.matchMedia?.("(pointer: coarse)").matches, []);
  const axisCornerOverhang = useMemo(() => {
    if (yAxisWidth <= 0) return 0;
    const gap = axisCornerCoarse ? 6 : 3;
    const session = onExtendedHoursChange ? 28 + gap : 0;
    if (!isNarrowLayout) return yAxisOnLeft ? 0 : session;
    return Math.max(0, 4 + session + 3 * 18 + 2 * gap + 4 - yAxisWidth);
  }, [yAxisWidth, axisCornerCoarse, onExtendedHoursChange, isNarrowLayout, yAxisOnLeft]);
  const axisLabelTickValues = useMemo(() => {
    if (axisCornerOverhang <= 0) return dateTickValues;
    // Une date est centrée sur sa graduation : une demi-étiquette de marge en plus du débordement.
    const reserve = axisCornerOverhang + 24;
    return dateTickValues.filter((v) => {
      const x = zoomedXScale(v);
      return yAxisOnLeft ? x >= reserve : x <= dims.boundedWidth - reserve;
    });
  }, [dateTickValues, axisCornerOverhang, zoomedXScale, yAxisOnLeft, dims.boundedWidth]);

  const {
    indicatorValues,
    visibleIndicators,
    indicatorProjections,
    zoomedOwnPaneScales,
    priceOverlayScales,
    paneScaleAndOffset,
    pixelYForDrawing,
    valueAxisLabel,
    resolveValueAxisAtY,
    paneFrame,
    drawableAxisAtY,
  } = useIndicatorPaneScales({
    data,
    fundamentals,
    dailyCandles,
    timeframeCandles,
    symbolIsEquity,
    indicators: combinedIndicators,
    ownPaneIndicators,
    indicatorPaneHeights,
    indicatorPaneTops,
    paneYTransform,
    visibleRange,
    zoomedPriceScale,
    zoomedVolumeScale,
    volumeVisible,
    volumeCollapsed,
    volumeTop,
    volumeHeight,
    priceHeight,
    priceOverlayIndicators,
    lastIndex: lastRevealedIndex,
  });


  // Style conditionnel des bougies : règles des paramètres (si la section est permise) puis `plot.candleColor`
  // des scripts, calculées sur toutes les bougies une fois par changement de données ou de règles — jamais au glisser.
  const candleColors = useMemo(
    () =>
      computeCandleColors({
        data,
        rules: showCandleColorRules ? candleColorRules : undefined,
        indicatorValues,
        scriptColors: scriptingState.scriptCandleColors,
      }),
    [data, showCandleColorRules, candleColorRules, indicatorValues, scriptingState.scriptCandleColors],
  );

  // Icônes du style conditionnel des bougies (« Ajouter une icône »), calculées de même une fois par changement.
  const candleIcons = useMemo(
    () => computeCandleIcons({ data, rules: showCandleColorRules ? candleColorRules : undefined, indicatorValues }),
    [data, showCandleColorRules, candleColorRules, indicatorValues],
  );

  beforeRemoveIndicatorRef.current = (id: string) => {
    const { removeIds, withholdScriptId } = scriptPaneRemoval(id, indicatorValues.map((entry) => entry.indicator));
    // Withheld rather than deleted (see `useScriptingState`): the script keeps running, so
    // reopening the pane brings its drawings back.
    if (withholdScriptId !== null) scriptingState.withholdScriptOutput(withholdScriptId);
    // Fermer le panneau d'un script le retire du graphique (il reste dans « Mes scripts ») : sans cela il tournait
    // toujours, et revenait au rechargement suivant alors que l'utilisateur l'avait fermé.
    if (withholdScriptId !== null) scriptingState.disableScript(withholdScriptId);
    return removeIds;
  };

  // Everything for the two `<ChartSidePaneColumn>` siblings mounted further down — see that
  // hook's own doc for why this is one call instead of being inlined here (keeping this file
  // under its own line budget chief among the reasons).
  const { leftColumnProps, rightColumnProps } = useDockedPaneColumnsState({
    leftPaneIndicators,
    leftPaneHeights,
    leftPaneTops,
    leftPaneStackOrder,
    rightPaneIndicators,
    rightPaneHeights,
    rightPaneTops,
    rightPaneStackOrder,
    visibleIndicators,
    paneYTransform,
    zoomedXScale,
    zoomedPriceScale,
    candleWidth,
    boundedWidth: dims.boundedWidth,
    plotBoundedHeight,
    marginBottom: dims.margin.bottom,
    marginRight: dims.margin.right,
    themeTick,
    data,
    indicators: combinedIndicators,
    hoverIndex: effectiveHoverIndex,
    hovered: effectiveHovered,
    hoverY: effectiveHoverY,
    dateTickFormat,
    startPaneResize,
    indicatorLabel,
    openIndicatorSettings,
    removeIndicator,
    indicatorValues,
    onOpenIndicatorInfo: setInfoKind,
    onEditScript,
    toggleSidePaneCollapsed,
  });


  const {
    barToleranceMs,
    handlePlotClick,
    markedTime: strategyMarkedTime,
    externalFills,
    setPanelHoveredTrades,
  } = useStrategyMarkers({ data, drawings: combinedVisibleDrawings, hoverIndex: effectiveHoverIndex, indexForDate });

  // What the current selection asks the two axes to show — its own prices and dates, plus the
  // band each gutter shades between them (see ChartAxisAnnotations). Null whenever nothing is
  // selected, which is the whole design: these are on-demand, so a chart carrying a dozen
  // indicators is not permanently carrying a dozen numbers up its price axis.
  //
  // An indicator selection wins over a drawing one when both somehow survive, matching the click
  // handler's own precedence — but in practice the two are kept mutually exclusive there.
  const axisAnnotations = useMemo(() => {
    if (selectedIndicatorId !== null) {
      const i = indicatorValues.findIndex(({ indicator }) => indicator.id === selectedIndicatorId);
      if (i === -1 || indicatorValues[i].indicator.hidden) return null;
      const { indicator, values } = indicatorValues[i];
      // Same colour resolution the legend and the indicator's own line use, so the labels read as
      // belonging to the line they came from rather than to the theme.
      return indicatorAxisAnnotations(indicator, values, lastRevealedIndex, indicator.color ?? defaultIndicatorColor(i));
    }
    if (selectedDrawingId !== null) {
      const dr = combinedVisibleDrawings.find((d) => d.id === selectedDrawingId);
      return dr ? drawingAxisAnnotations(dr, indexForDate) : null;
    }
    return null;
  }, [selectedIndicatorId, selectedDrawingId, indicatorValues, combinedVisibleDrawings, lastRevealedIndex, indexForDate]);

  const { addPriceLine, addVolumeLine, addDateLine, addIndicatorPaneLine } = useAddLineHandlers({
    data,
    drawings,
    commitDrawings,
    drawingIdRef,
    hoverY,
    zoomedPriceScale,
    hoverVolumeY,
    zoomedVolumeScale,
    hovered,
    crosshairDate,
    priceScale,
    hoverIndicatorPaneId,
    hoverIndicatorPaneY,
    paneScaleAndOffset,
  });

  // Outil « Interroger l'IA sur une zone » : la zone posée en deux clics (voir placeDrawingOnClick), affichée avec ses
  // poignées et l'infobulle des questions tant qu'aucune question n'est partie (voir RangeAskOverlay).
  const [askRange, setAskRange] = useState<ChartRangeAsk | null>(null);
  /** Longueur de réponse choisie dans l'infobulle de la zone : celle de l'application au montage, puis le dernier choix. */
  const [askLength, setAskLength] = useState<ChartRangeAskLength>(() => rangeAskLength(defaultRangeAskLength));
  const changeAskLength = useCallback(
    (next: ChartRangeAskLength) => {
      setAskLength(next);
      onRangeAskLengthChange?.(next);
    },
    [onRangeAskLengthChange],
  );
  const {
    toDataPoint,
    handleOverlayClick,
    handleOverlayDoubleClick,
    handleEndpointPointerDown,
    handleEndpointPointerMove,
    handleEndpointPointerUp,
    handleMeasureHandlePointerDown,
    handleMeasureHandlePointerMove,
    handleMeasureHandlePointerUp,
    handleAxisHandlePointerDown,
    handleAxisHandlePointerMove,
    handleAxisHandlePointerUp,
    handlePointerMove,
    handleOverlayPointerDown,
    handleOverlayPointerUp,
    selectionBox,
    sketchPathRef,
    sketchTag,
    sketchHold,
    cycleSketch,
  } = useDrawingInteractions({
    // Zone bornée aux bougies existantes et closes (ni futur, ni bougie en formation, ni avant la première bougie).
    onRangePicked: (a: Date, b: Date) => setAskRange(clampRangeToCandles(orderedRange(a, b), data, lastCandleOpen)),
    openIndicatorSettings,
    openVolumeSettings: () => setVolumeSettingsOpen(true),
    dblClickTargetRef,
    angleLock,
    data,
    indicatorValues,
    lastRevealedIndex,
    setSelectedIndicatorId,
    // The legend outlines whichever row belongs to the line under the pointer — same shared state
    // the legend's own hover writes, so hovering either surface produces the same outline.
    onHoveredIndicatorChange: setHoveredIndicatorId,
    dims,
    plotBoundedHeight,
    priceHeight,
    volumeHeight,
    volumeTop,
    volumeVisible,
    volumeCollapsed,
    setHoverIndex,
    setHoverY,
    setHoverVolumeY,
    setHoverIndicatorPaneId,
    setHoverIndicatorPaneY,
    ownPaneIndicators,
    drawings,
    commitDrawings,
    drawingIdRef,
    defaultDrawingStyle,
    activeTool,
    setActiveTool,
    pendingPoint,
    setPendingPoint,
    setPreviewPoint,
    pendingSecondPoint,
    setPendingSecondPoint,
    pendingExtraPoints,
    setPendingExtraPoints,
    measurePoints, setMeasurePoints,
    quickMeasureRef,
    measureShortcut,
    drawingsLocked,
    visibleDrawings,
    setBrushPreview,
    brushPointsRef,
    brushDrawingRef,
    hoveredDrawingId,
    hoveredDrawingIdRef,
    updateHoveredDrawingId,
    setSelectedDrawingId,
    selectedDrawingId,
    selectedDrawingIds,
    setDrawingSelection,
    setEditingId,
    setDraft,
    setEditModalTab,
    dragEndpointRef,
    dragAxisRef,
    dragMeasureRef, dragMeasureBodyRef, measureBodyHoveredRef,
    dragLineRef,
    isPanningYRef,
    cancelDrawingTool,
    finalizeElbowArrow,
    magnetSnapPrice,
    zoomRef,
    zoomedXScale,
    zoomedPriceScale,
    indexForDate,
    dateForIndex,
    priceScale,
    resetZoom,
    yTransform,
    setYTransform,
    setYManuallyAdjusted,
    // Not the raw prop: this hook's own pointerdown starts a price-scale pan, gated on `zoomable`
    // alone, and that pan is the one that kept dragging the view out from under a point being
    // placed. Denying it here means it cannot start even if the overlay routing below ever changes.
    zoomable: zoomable && !placementActive,
    panInertia,
    paneScaleAndOffset,
    paneFrame,
    drawableAxisAtY,
    placementAxisRef,
    magnetActive,
    pixelYForDrawing,
    resolveValueAxisAtY,
    getPaneYTransform,
    panPaneY,
    isYAxisAuto,
    overlayProjections,
    xScale,
    maxXZoom,
    setXTransformAnimated, setTextEntry, setEditingCell,
    // « Dessiner à main levée » : seulement avec les outils de dessin, hors replay et sans outil personnalisé armé (un
    // outil de dessin armé, « Bougies futures » compris, le coupe aussi, voir useSketchDrawing).
    sketchEnabled: sketchDrawing && drawingTools && !replayState.active && !replayState.armed && !activeCustomTool,
    zoomSuspendedRef,
    activeEmoji,
  });
  // An armed custom tool takes the next plot click (instead of the drawing tools), reports it, then disarms. A
  // two-click tool keeps the first point (shown as a dashed guide) and reports both on the second click.
  const handleArmedOverlayClick = activeCustomTool
    ? (e: React.MouseEvent<SVGRectElement>) => {
        const point = toDataPoint(e);
        const placed = { price: point.y, date: point.x };
        if (activeCustomTool.points === 2) {
          if (!customToolFirst) {
            setCustomToolFirst(placed);
            return;
          }
          activeCustomTool.onPlaceRange?.(customToolFirst, placed);
          setCustomToolFirst(null);
        } else activeCustomTool.onPlace?.(placed);
        setActiveCustomToolId(null);
      }
    : handleOverlayClick;

  // Bougies futures enregistrées, outil désarmé : un clic sur l'une d'elles sélectionne son segment (barre de
  // modification au-dessus), un double-clic ouvre sa modification. Un dessin sous le pointeur reste prioritaire.
  const futureSegmentAt = (e: React.MouseEvent<SVGRectElement>): number | null => {
    if (activeTool || activeCustomTool || hoveredDrawingId !== null || !futureCandlesTool) return null;
    const rect = e.currentTarget.getBoundingClientRect();
    return futureCandles.hitTest(e.clientX - rect.left, e.clientY - rect.top, zoomedXScale, zoomedPriceScale);
  };
  const handleFuturePlotClick = (e: React.MouseEvent<SVGRectElement>) => {
    const k = futureSegmentAt(e);
    if (k !== null) {
      futureCandles.select(k);
      setSelectedDrawingId(null);
      setSelectedIndicatorId(null);
      return;
    }
    if (futureCandles.selection) futureCandles.select(null);
    handleArmedOverlayClick(e);
  };
  const handleFuturePlotDoubleClick = (e: React.MouseEvent<SVGRectElement>) => {
    const k = futureSegmentAt(e);
    if (k !== null) {
      futureCandles.select(k);
      setFutureSegmentEditOpen(true);
      return;
    }
    handleOverlayDoubleClick(e);
  };

  const futureSelStart = futureCandles.selection?.start ?? null;
  const futureSelEnd = futureCandles.selection?.end ?? null;
  const futureSelectionRange = useMemo(
    () => (futureSelStart === null || futureSelEnd === null ? null : { start: futureSelStart, end: futureSelEnd }),
    [futureSelStart, futureSelEnd],
  );
  // Bougies futures pour le rendu (mémorisé : un nouvel objet à chaque rendu relancerait le repeint complet).
  const projectionRender = useMemo(
    () =>
      projection.from === null || realData.length === 0
        ? null
        : {
            from: projection.from,
            realLength: projection.realLength,
            realLastClose: realData[realData.length - 1].close,
            label: uiText("Projection", "Projection", "Proyección"),
            selected: futureSelectionRange,
          },
    [projection.from, projection.realLength, realData, futureSelectionRange],
  );
  // Fenêtre des paramètres d'un segment : ses changements en direct forment une seule étape d'annulation.
  const futureSegmentEditing = futureSegmentEditOpen && futureCandles.selection !== null;
  const { beginEdit: beginFutureEdit, endEdit: endFutureEdit } = futureCandles;
  useEffect(() => {
    if (!futureSegmentEditing) return;
    beginFutureEdit();
    return () => endFutureEdit();
  }, [futureSegmentEditing, beginFutureEdit, endFutureEdit]);
  // Un outil armé ou un dessin sélectionné : les bougies futures ne le sont plus.
  const selectFutureSegment = futureCandles.select;
  const hasFutureSelection = futureCandles.selection !== null;
  useEffect(() => {
    if (hasFutureSelection && (activeTool || selectedDrawingId !== null)) selectFutureSegment(null);
  }, [hasFutureSelection, activeTool, selectedDrawingId, selectFutureSegment]);
  // Échap désélectionne, Suppr supprime (hors saisie dans un champ, et pas pendant la modification).
  const deleteFutureSelection = futureCandles.deleteSelected;
  useEffect(() => {
    if (!hasFutureSelection || futureSegmentEditOpen) return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      if (e.key === "Escape") selectFutureSegment(null);
      else if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        deleteFutureSelection();
      } else return;
      e.stopPropagation();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [hasFutureSelection, futureSegmentEditOpen, selectFutureSegment, deleteFutureSelection]);
  // Outil « Bougies futures » armé (hors replay) : il prend les gestes du tracé, au doigt comme à la souris.
  const futureCandlesActive = futureCandlesTool && activeTool === "futureCandles" && !replayState.armed && !replayState.active;
  // Outil retiré par l'application alors qu'il était armé (barre personnalisée, pont des outils…) : désarmé.
  useEffect(() => {
    if (!futureCandlesTool && activeTool === "futureCandles") setActiveTool(null);
  }, [futureCandlesTool, activeTool, setActiveTool]);
  // De la place pour viser : à l'armement de l'outil et après chaque ajout, si moins de 35 % du tracé reste libre à
  // droite de la dernière bougie (réelle ou ajoutée), la vue avance (animée, même zoom) pour la ramener vers 62 % de
  // la largeur. Pas sur un graphique au zoom désactivé (`zoomable={false}` : la vue y est figée).
  const futureLastIndex = futureCandles.committed.data.length - 1;
  useEffect(() => {
    if (!futureCandlesActive || !zoomable || futureLastIndex < 0) return;
    const dx = futureCandlesRoomShift(zoomedXScale(futureLastIndex + 1), dims.boundedWidth);
    if (dx > 0.5) panXByPixels(dx, true);
    // Seulement à l'armement et après un ajout, pas à chaque déplacement de la vue.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [futureCandlesActive, futureCandles.committedCount]);
  // La vue bouge sous un pointeur immobile (défilement automatique ci-dessous, molette) : l'aperçu suit.
  const repointFutureCandles = futureCandles.repoint;
  useEffect(() => {
    if (futureCandlesActive) repointFutureCandles(zoomedXScale, zoomedPriceScale, priceHeight);
  }, [futureCandlesActive, zoomedXScale, zoomedPriceScale, priceHeight, repointFutureCandles]);
  // Pointeur contre le bord droit pendant l'aperçu : la vue avance d'image en image, pour viser plus loin que l'écran.
  // S'arrête dès que le pointeur s'éloigne du bord ou que la vue est en butée.
  const futurePreviewX = futureCandles.preview?.x ?? null;
  useEffect(() => {
    if (!futureCandlesActive || !zoomable || futurePreviewX === null) return;
    const step = futureCandlesEdgeScroll(futurePreviewX, dims.boundedWidth);
    if (step <= 0) return;
    const id = requestAnimationFrame(() => panXByPixels(step));
    return () => cancelAnimationFrame(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [futureCandlesActive, zoomable, futurePreviewX, zoomedXScale, dims.boundedWidth]);
  const futureCandlesHandlers = futureCandlesActive ? futureCandles.handlers(zoomedXScale, zoomedPriceScale, priceHeight) : null;
  // L'aperçu suit l'outil : il disparaît dès que l'outil est quitté (Échap, autre outil).
  const clearFutureCandlesPreview = futureCandles.clearPreview;
  useEffect(() => {
    if (!futureCandlesActive) clearFutureCandlesPreview();
  }, [futureCandlesActive, clearFutureCandlesPreview]);
  // Le pointeur quitte le tracé : plus d'aperçu (le tracé n'a pas d'autre écoute de sortie).
  useEffect(() => {
    const plot = zoomRef.current;
    if (!futureCandlesActive || !plot) return;
    const leave = (e: PointerEvent) => {
      if (e.pointerType === "mouse") clearFutureCandlesPreview();
    };
    plot.addEventListener("pointerleave", leave);
    return () => plot.removeEventListener("pointerleave", leave);
  }, [futureCandlesActive, clearFutureCandlesPreview, zoomRef]);

  // Mémorisé : un nouveau tableau à chaque rendu relancerait le repeint complet du canvas.
  const renderSelectedDrawingIds = useMemo(
    () => (selectedDrawingIds.length > 0 ? selectedDrawingIds : selectedDrawingId ? [selectedDrawingId] : []),
    [selectedDrawingIds, selectedDrawingId],
  );

  // « Masquer les libellés » : le rendu reçoit les dessins et indicateurs sans leurs étiquettes (l'état, lui, ne change pas).
  const renderDrawings = useMemo(() => (labelsHidden ? combinedVisibleDrawings.map(hideDrawingLabels) : combinedVisibleDrawings), [labelsHidden, combinedVisibleDrawings]);
  const renderIndicators = useMemo(() => (labelsHidden ? combinedIndicators.map(hideIndicatorLabels) : combinedIndicators), [labelsHidden, combinedIndicators]);
  const renderVisibleIndicators = useMemo(
    () => (labelsHidden ? visibleIndicators.map((v) => ({ ...v, indicator: hideIndicatorLabels(v.indicator) })) : visibleIndicators),
    [labelsHidden, visibleIndicators],
  );
  useRenderCandlestickChart({
    canvasRef,
    crosshairCanvasRef,
    wrapperRef: ref,
    themeTick,
    textScale: fontScales.chartText,
    priceFormat: canvasPriceFormat,
    selectedDrawingIds: renderSelectedDrawingIds,
    selectedIndicatorId,
    daySeparators,
    priceAlertLines,
    dims,
    plotBoundedHeight,
    visible,
    zoomedXScale,
    zoomedPriceScale,
    candleWidth,
    denseCandleThreshold,
    chartDisplayMode,
    heikinAshiCandles,
    renkoBricks,
    lineBreakBricks, tpoOverlays,
    tradingSession: tradingSession ?? null,
    data,
    visibleRange,
    upColorOverride,
    downColorOverride,
    volumeUpColorOverride,
    volumeDownColorOverride,
    chartStyle: appliedStyle,
    alertMarkers,
    dateTickValues,
    volumeVisible,
    volumeCollapsed,
    zoomedVolumeScale,
    volumeHeight,
    volumeTop,
    priceHeight,
    ownPaneIndicators,
    indicatorPaneHeights,
    indicatorPaneTops,
    zoomedOwnPaneScales,
    // Volume et séries de panneau affichés sur le graphique des prix ; l'œil de la légende masque le volume (replié).
    volumeOnPrice: volumeOnPrice && volumePaneState !== "collapsed",
    // Prix masqués ou panneau des prix replié (menu « … » de la ligne du symbole) : pas de série du symbole.
    priceSeriesHidden: priceHidden || priceCollapsed,
    pricePaneCollapsed: priceCollapsed,
    priceOverlayIndicators,
    priceOverlayScales,
    indicators: renderIndicators,
    overlayProjections,
    symbolOverlays,
    hovered: touchLifted ? null : effectiveHovered,
    hoverY: effectiveHoverY,
    hoverVolumeY,
    hoverIndicatorPaneId,
    hoverIndicatorPaneY,
    hoverIndex: effectiveHoverIndex,
    crosshairIndex,
    visibleDrawings: renderDrawings,
    hoveredDrawingId,
    drawingTimeframeLabel,
    chartTimeframe: timeframe,
    pendingToolStyle: activeTool ? (lastDrawingStyles.styleFor(activeTool) ?? drawingStyles.activeStyleFor(activeTool)) : null,
    activeTool,
    pendingPoint,
    previewPoint,
    pendingSecondPoint,
    pendingExtraPoints,
    brushPreview,
    measurePoints,
    // Lu à chaque rendu : posé au premier point, avant l'état qui redessine (voir useDrawingInteractions).
    placementAxis: placementAxisRef.current,
    livePrice,
    visibleIndicators: renderVisibleIndicators,
    indicatorProjections,
    scriptHeatmaps: scriptingState.scriptHeatmaps,
    candleColors,
    candleIcons,
    indexForDate,
    rangeAskMaxIndex: activeTool === "rangeAsk" ? lastClosedCandleIndex(data, lastCandleOpen) : undefined,
    futureZoneVisible,
    pastZoneVisible,
    timeMarker,
    replayArmed: replayState.armed,
    replayActive: replayState.active,
    replayPreviewIndex: replayState.previewIndex,
    replayCutoffIndex: replayState.cutoffIndex,
    projection: projectionRender,
  });

  // NOT the same element in both return paths, and that matters: this early one measures
  // `.lq-chart__main` (the full width), the normal one below measures `.lq-chart__plot-column`
  // (whatever the docked pane columns leave over). useChartDimensions' own callback ref re-attaches
  // its ResizeObserver to whichever is mounted, so each branch measures correctly on its own — but
  // the *branch condition* is that measurement, so the two can hand off to each other indefinitely
  // if the plot column is ever allowed to reach zero width while the parent has some. It can't:
  // `.lq-chart__plot-column` carries a min-width for exactly this reason (see charts-shared.css).

  // Everything the assistant may read and every lever it may pull, gathered in one place — see
  // `useAiChartContext`. Built regardless of whether `ai` is set: it is a plain memo over values
  // this component already holds, and branching on a prop would put a hook behind a condition.
  // Pont des outils pour un pilote extérieur (onToolBridge) : il lit toujours la dernière version du contexte.
  const aiChartRef = useRef<ReturnType<typeof useAiChartContext> | null>(null);
  const onToolBridgeRef = useRef(onToolBridge);
  onToolBridgeRef.current = onToolBridge;
  const hasToolBridge = onToolBridge !== undefined;
  useEffect(() => {
    if (!hasToolBridge) return;
    onToolBridgeRef.current?.(createChartToolBridge(() => aiChartRef.current!));
    return () => onToolBridgeRef.current?.(null);
  }, [hasToolBridge]);
  // L'assistant ne propose que ce que le catalogue montre : un indicateur « communauté » que l'application ne cite pas
  // dans `communityIndicators` (réservé à une autre offre) lui reste inconnu.
  const aiIndicatorCatalog = useMemo(
    () =>
      (communityIndicators === undefined ? INDICATOR_CATALOG : INDICATOR_CATALOG.filter((e) => !e.community || communityIndicators.some((c) => c.kind === e.kind))).filter(
        (e) => !hiddenIndicatorKinds?.includes(e.kind)
      ),
    [communityIndicators, hiddenIndicatorKinds]
  );
  const aiChartBase = useAiChartContext({
    indicatorCatalog: aiIndicatorCatalog,
    symbol,
    timeframe,
    availableTimeframes: flattenTimeframeValues(timeframes),
    data,
    fundamentals,
    symbolIsEquity,
    indicators: combinedIndicators,
    indicatorLabel,
    addIndicator,
    removeIndicator,
    volumeVisible,
    setVolumePaneState,
    drawings: currentDrawings,
    commitDrawings,
    nextDrawingId: () => `drawing-${drawingIdRef.current++}`,
    scripts: scriptingState.scripts,
    runOutputs: scriptingState.runOutputs,
    // `targetPanelIndex` at creation time, never as a follow-up: inside a `ChartWorkspace` each
    // panel is handed only the scripts that target it (see panelScriptingProps), so a script
    // created without one belongs to no panel and never runs. Taken from whichever panel this
    // chart already is — the assistant writes for the chart it was asked from.
    // Through the caller's own `onCreateScript` when there is one — that is the seam that knows
    // which panel this chart is, and stamps `targetPanelIndex` accordingly. Without it a script
    // created inside a workspace belongs to no panel and never runs. Falls back to this chart's own
    // list for a standalone chart, where there is only one panel and nothing to stamp.
    addScript: (name, code) => onCreateScript?.(name, code) ?? scriptingState.addScript(name, code, { named: true }),
    // Dans un espace de travail, par la liste commune : la part de cette fenêtre date du dernier rendu et ne contient
    // pas encore un script que l'outil vient de créer — l'exécuter par elle ne faisait rien.
    updateScript: (id, code) => (aiWorkspace?.updateScript ? aiWorkspace.updateScript(id, { code }) : scriptingState.updateScript(id, { code })),
    // Through `currentScripts()`, not the render's own `scripts`: the assistant creates a script
    // and runs it in one synchronous call, and reading the stale list here is what used to delete
    // the script it had just written (and revert the edit it had just made).
    runScript: (id) => {
      if (aiWorkspace?.runScript) return aiWorkspace.runScript(id);
      const script = scriptingState.currentScripts().find((s) => s.id === id);
      scriptingState.runScript(id, script?.code ?? "", script?.files);
    },
    onTimeframeChange,
    // The chart's own symbol prop is controlled by the caller, so "affiche MSFT" is a *request* to
    // them — routed through the very callback the symbol search already uses, which is what makes
    // the assistant's version of the action indistinguishable from a person's.
    // Everything but the ticker is unknown here — the assistant was given a symbol, not a search
    // result — and saying so plainly beats inventing a category and an exchange the caller would
    // then have to distrust.
    onSymbolChange: onSymbolSelect
      ? (ticker: string) => onSymbolSelect({ id: ticker, ticker, name: ticker, category: "stocks", source: "" })
      : undefined,
    onEditScript,
  });
  // Replay et filigrane pour l'assistant : lus au moment de l'appel (refs), pour garder `aiChart` stable.
  // Scripts et indicateurs personnels pour les garde-fous de l'assistant (noms uniques), lus au moment de l'appel.
  const aiScriptsRef = useRef({ scriptingState, customIndicators });
  aiScriptsRef.current = { scriptingState, customIndicators };
  const aiExtrasRef = useRef({ replayState, data, frameReplayAt, watermark, setWatermark, replayEnabled: replay, loadSymbolCandles, onAddSymbolOverlay, ratioSymbol, aiWorkspace, timeframe });
  aiExtrasRef.current = { replayState, data, frameReplayAt, watermark, setWatermark, replayEnabled: replay, loadSymbolCandles, onAddSymbolOverlay, ratioSymbol, aiWorkspace, timeframe };
  // Capture pour l'assistant (capturer_le_graphique) : période visible et légende, lues au moment de l'appel.
  const aiCaptureRef = useRef({ visibleRange, symbol });
  aiCaptureRef.current = { visibleRange, symbol };
  // Comparaisons entre symboles (voir comparisonTools) : présentes ou non selon ce que l'hôte fournit, mais lues au
  // moment de l'appel pour garder `aiChart` stable quand l'hôte recrée ses fonctions à chaque rendu.
  const canLoadCandles = loadSymbolCandles !== undefined || onAddSymbolOverlay !== undefined;
  const hasRatioSymbol = ratioSymbol !== undefined;
  const hasAiWorkspace = aiWorkspace !== undefined;
  // Leviers du contrôle complet par l'IA (navigation, axes, panneaux, apparence, fenêtres de paramètres, clic droit…) :
  // l'état de ce rendu, relu par `buildAiChartControls` au moment de chaque appel d'outil.
  const aiControlsRef = useRef<AiControlsState | null>(null);
  aiControlsRef.current = {
    plotElement: ref.current, chartRoot: mainRef.current, margin: { left: dims.margin.left, top: dims.margin.top }, dataLength: data.length,
    xScale, zoomedXScale, maxXZoom, boundedWidth: dims.boundedWidth, setXTransformAnimated, resetZoom,
    priceScaleMode, setPriceScaleMode, yAutoScaling: yAutoScalingState,
    setYAutoScaling: (on) => {
      setYAutoScalingState(on);
      onYAutoScalingChange?.(on);
      resetYAxis();
    },
    priceYAuto, priceHeight, zoomedPriceScale, yTransform, setYTransform, setYManuallyAdjusted, resetYAxis,
    volumeVisible, volumeCollapsed, volumePaneState, setVolumePaneState, volumeOverlay, setVolumeOverlay, volumeLegendHidden, toggleVolumeLegend,
    ownPaneIndicators, paneScaleAndOffset, paneYTransform, panPaneY, resetPaneYAxis, resetAllPaneYAxes, allPanesOrder,
    reorderPanes: (order) => reorderPanesRef.current(order), fullscreenPaneId, togglePaneFullscreen, legendCollapsed, toggleLegendCollapsed,
    indicators: combinedIndicators, indicatorLabel, patchIndicator, appendIndicator,
    chartStyle, setChartStyle, advancedAppearance,
    appearance: { upColor: upColorOverride, downColor: downColorOverride, volumeUpColor: volumeUpColorOverride, volumeDownColor: volumeDownColorOverride, closePulse: closePulseVisible, futureZone: futureZoneVisible, pastZone: pastZoneVisible },
    setUpColor: setUpColorOverride, setDownColor: setDownColorOverride, setVolumeUpColor: setVolumeUpColorOverride, setVolumeDownColor: setVolumeDownColorOverride,
    setClosePulse: setClosePulseVisible, setFutureZone: setFutureZoneVisible, setPastZone: setPastZoneVisible,
    candleColorRules, setCandleColorRules: (rules) => setCandleColorRules(rules as typeof candleColorRules),
    displayMode: chartDisplayMode, displayModes: CHART_DISPLAY_MODES.map((m) => ({ mode: m.mode, label: m.label })),
    setDisplayMode: (mode) => {
      setChartDisplayMode(mode as typeof chartDisplayMode);
      onChartDisplayModeChange?.(mode as typeof chartDisplayMode);
    },
    templates: templates.map((t) => ({ id: t.id, name: t.name })), activeTemplateId: activeTemplateId ?? null, loadTemplate, saveTemplateAs, overwriteTemplate, deleteTemplate, renameTemplate,
    templateSnapshot, applyTemplateSnapshot,
    drawingsHidden, setDrawingsHidden, drawingsLocked, setDrawingsLocked, drawings: currentDrawings,
    selectedDrawingIds: selectedDrawingIds.length > 0 ? selectedDrawingIds : selectedDrawingId ? [selectedDrawingId] : [],
    selectDrawings: setDrawingSelection,
    editDrawing: (dr) => {
      setEditingId(dr.id);
      setDraft(dr);
    },
    alerts: alerts ?? [], onCreateAlert, onUpdateAlert, onDeleteAlert,
    isFullscreen, toggleFullscreen: () => toggleFullscreen(), symbolInfoHidden, setSymbolInfoHidden, marketStateOpen, setMarketStateOpen,
    rangeAsk: askRange, setRangeAsk: (r: ChartRangeAsk | null) => setAskRange(r && clampRangeToCandles(r, data, lastCandleOpen)), rangeAskEnabled: rangeAsk && (onRangeAsk !== undefined || Boolean(ai?.send || ai?.apiKey)),
    undo: () => historyRef.current.undo(), redo: () => historyRef.current.redo(),
    openSymbolSearch: () => {
      if (!onSymbolSelect) return false;
      openSymbolSearch("select");
      return true;
    },
    openSystemSettings: () => setSettingsOpen(true), openSymbolSettings: () => setPriceSettingsOpen(true), openVolumeSettings: () => setVolumeSettingsOpen(true),
    openDaySeparators: () => setDaySeparatorsSettingsOpen(true), openIndicatorSettings,
  };
  // Chaque fenêtre d'un espace de travail donne son contexte à l'espace de travail, pour que les outils agissent sur la
  // fenêtre active (voir `ChartWorkspace` et `resolveToolTarget`).
  const onAiContextRef = useRef(onAiContext);
  onAiContextRef.current = onAiContext;
  const hasOnAiContext = onAiContext !== undefined;
  useEffect(() => {
    if (!hasOnAiContext) return;
    onAiContextRef.current?.(() => aiChartRef.current!);
    return () => onAiContextRef.current?.(null);
  }, [hasOnAiContext]);
  const aiChart = useMemo(
    () => ({
      ...aiChartBase,
      ...(replay
        ? {
            startReplay: (at: Date | null) => {
              const x = aiExtrasRef.current;
              const n = x.data.length;
              if (n < 2) return null;
              let index: number;
              if (at === null) {
                const lo = Math.min(n - 2, Math.max(50, Math.floor(n * 0.2)));
                const hi = Math.max(lo, n - 1 - Math.max(20, Math.floor(n * 0.05)));
                index = lo + Math.floor(Math.random() * (hi - lo + 1));
              } else {
                const t = at.getTime();
                index = 0;
                for (let k = n - 1; k >= 0; k--)
                  if (x.data[k].date.getTime() <= t) {
                    index = k;
                    break;
                  }
              }
              x.replayState.startAt(index);
              x.frameReplayAt(index);
              return x.data[index].date;
            },
            quitReplay: () => aiExtrasRef.current.replayState.quit(),
            replayCutoff: () => {
              const x = aiExtrasRef.current;
              return x.replayState.active && x.replayState.cutoffIndex !== null ? (x.data[Math.min(x.replayState.cutoffIndex, x.data.length - 1)]?.date ?? null) : null;
            },
          }
        : {}),
      watermark: () => aiExtrasRef.current.watermark,
      ...(customWatermarkSettings
        ? {
            customWatermark: () => customWatermarkApiRef.current.value,
            setCustomWatermark: (patch: Partial<ChartCustomWatermarkValue>) => {
              const x = customWatermarkApiRef.current;
              x.set({ ...x.value, ...patch });
            },
          }
        : {}),
      setWatermark: (patch: Partial<{ visible: boolean; opacity: number; size: number }>) => {
        const x = aiExtrasRef.current;
        x.setWatermark({ ...x.watermark, ...patch });
      },
      ...(canLoadCandles
        ? {
            // Les bougies d'un autre symbole, dans l'unité de temps de ce graphique : `loadSymbolCandles`, sinon la
            // série que `onAddSymbolOverlay` donne pour la comparaison (le reste d'une recherche est inconnu ici).
            loadCandles: async (ticker: string): Promise<AiCandle[]> => {
              const x = aiExtrasRef.current;
              if (x.loadSymbolCandles) return x.loadSymbolCandles(ticker, x.timeframe);
              if (!x.onAddSymbolOverlay) return [];
              const points = await x.onAddSymbolOverlay({ id: ticker, ticker, name: ticker, category: "stocks", source: "" });
              return (points ?? []).map((p) => ({ date: p.date, open: p.open ?? p.value, high: p.high ?? Math.max(p.value, p.open ?? p.value), low: p.low ?? Math.min(p.value, p.open ?? p.value), close: p.value }));
            },
          }
        : {}),
      ...(hasRatioSymbol ? { ratioSymbol: (a: string, b: string) => aiExtrasRef.current.ratioSymbol?.(a, b) ?? null } : {}),
      ...(hasAiWorkspace
        ? {
            workspace: {
              panels: () => aiExtrasRef.current.aiWorkspace?.panels() ?? [],
              maxPanels: aiWorkspace?.maxPanels ?? 8,
              showSymbols: (symbols: string[], arrangement: "cote_a_cote" | "empilees" | "grille") =>
                aiExtrasRef.current.aiWorkspace?.showSymbols(symbols, arrangement) ?? { layoutLabel: "", timeframe: undefined },
              addPanel: (ticker: string) => aiExtrasRef.current.aiWorkspace?.addPanel(ticker) ?? null,
              ...forwardWorkspaceExtras(() => aiExtrasRef.current.aiWorkspace),
            },
          }
        : {}),
      // Capture de l'écran pour que le modèle vérifie ce qu'il vient de faire : la composition du bouton appareil photo
      // (ce graphique, ou tout l'espace de travail quand il le demande), et la période des bougies visibles.
      capture: async (zone: "graphique" | "espace_de_travail") => {
        const x = aiExtrasRef.current;
        const { visibleRange: range, symbol: shownSymbol } = aiCaptureRef.current;
        const caption = [shownSymbol, x.timeframe].filter(Boolean).join(" · ") || undefined;
        const whole = zone === "espace_de_travail" ? ((await x.aiWorkspace?.capture?.()) ?? null) : null;
        const root = ref.current;
        const canvas = whole ?? (root ? await captureChartCanvas(root, caption ? { caption } : {}) : null);
        if (!canvas) return null;
        const n = x.data.length;
        const at = (i: number) => x.data[Math.max(0, Math.min(n - 1, i))]?.date;
        return { canvas, ...(n > 0 ? { visibleFrom: at(Math.ceil(range.start)), visibleTo: at(Math.floor(range.end)) } : {}) };
      },
      // La comparaison de symboles du graphique (le « + » de la recherche) : même dessin `symbolOverlay`, même
      // couleur suivante, ajouté aux dessins tels qu'ils sont à cet instant.
      addComparison: (ticker: string, name: string, points: AiOverlayPoint[]) => {
        const latest = currentDrawings();
        if (points.length === 0 || latest.some((d) => d.lineType === "symbolOverlay" && d.overlaySymbol === ticker)) return false;
        const sorted = [...points].sort((a, b) => a.date.getTime() - b.date.getTime());
        const first = sorted[0];
        const last = sorted[sorted.length - 1];
        commitDrawings([
          ...latest,
          {
            id: `drawing-${drawingIdRef.current++}`,
            x1: first.date,
            y1: first.value,
            x2: last.date,
            y2: last.value,
            lineType: "symbolOverlay",
            overlaySymbol: ticker,
            ...(name && name !== ticker ? { overlaySymbolName: name } : {}),
            overlayData: sorted,
            color: defaultIndicatorColor(latest.filter((d) => d.lineType === "symbolOverlay").length),
          },
        ]);
        return true;
      },
      // Tous les scripts du compte (la liste commune dans un espace de travail), pour refuser un nom déjà pris.
      allScripts: () => aiExtrasRef.current.aiWorkspace?.scripts?.() ?? aiScriptsRef.current.scriptingState.currentScripts(),
      renameScript: (id: string, name: string) => {
        const ws = aiExtrasRef.current.aiWorkspace;
        if (ws?.updateScript) ws.updateScript(id, { name });
        else aiScriptsRef.current.scriptingState.updateScript(id, { name, named: true });
      },
      customIndicatorDefs: () => aiScriptsRef.current.customIndicators ?? [],
      controls: buildAiChartControls(() => aiControlsRef.current!),
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [aiChartBase, replay, canLoadCandles, hasRatioSymbol, hasAiWorkspace],
  );
  aiChartRef.current = aiChart;

  // A second assistant, separate from the panel's own, for the strategy card's written-out
  // questions. Separate on purpose rather than shared: a backtest review is a one-shot question
  // with its own answer above the chart, and threading it into the chat's transcript would both
  // bury it and drag every previous turn of an unrelated conversation into the request. `send` is
  // null when the caller configured no transport — `ask` then does nothing and the card, which is
  // gated on the same thing, never renders.
  // The panel's own conversation, owned here rather than inside the panel: the panel is unmounted
  // and remounted as it moves between the dock, a floating window and a torn-off browser window,
  // and a transcript held down there would be discarded on every move.
  // Captures lisibles par le modèle : déclaré par l'hôte, sinon oui avec la clé Anthropic (le transport intégré les envoie).
  const aiImages = ai?.images ?? (!ai?.send && Boolean(ai?.apiKey));
  const assistant = useAiAssistant({ chart: aiChart, send: aiSend ?? null, serverTools: ai?.serverTools ?? [], conversations: ai?.conversations, images: aiImages });
  const [aiDraft, setAiDraft] = useState("");
  // L'outil de zone n'apparaît que s'il peut répondre : l'application reçoit la question (`onRangeAsk`), ou
  // l'assistant du graphique a un transport.
  const rangeAskEnabled = rangeAsk && (onRangeAsk !== undefined || (aiSend !== null && aiSend !== undefined));
  const closeAskRange = useCallback(() => setAskRange(null), []);
  /** Une question de l'infobulle : la demande complète (contexte de la zone + question) part vers l'application si
   *  elle la prend, sinon vers l'assistant du graphique, ouvert pour montrer la réponse. La zone se retire ensuite. */
  // Question venue d'une autre fenêtre de l'espace de travail (voir `aiPrompt`) : posée une fois, assistant ouvert.
  const lastAiPromptIdRef = useRef<number | null>(null);
  useEffect(() => {
    if (!aiPrompt || aiPrompt.id === lastAiPromptIdRef.current || !aiSend) return;
    lastAiPromptIdRef.current = aiPrompt.id;
    setAiOpen(true);
    void assistant.ask(aiPrompt.text, aiPrompt.display);
    onAiPromptHandled?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aiPrompt?.id, aiSend]);
  function askAboutRange(kind: ChartRangeAskKind, question?: string) {
    if (askRange === null) return;
    // Valeurs des indicateurs affichés (non masqués), jointes à la demande comme données de la zone.
    const indicators = indicatorValues.filter(({ indicator }) => !indicator.hidden).map(({ indicator, values }) => ({ label: indicatorLabel(indicator), values }));
    const request = buildRangeAskRequest({ kind, question, range: askRange, data, symbol: symbolName ?? symbol, timeframe, formatDate: dFmt, indicators, lastCandleOpen, length: askLength });
    if (onRangeAsk) onRangeAsk(request);
    else {
      setAiOpen(true);
      void assistant.ask(request.prompt, request.summary);
    }
    setAskRange(null);
  }
  /** Which of the strategy panel's written-out questions is in flight, so its own chip can say so.
   *  The answer itself lives in the assistant's transcript like any other. */
  const [strategyAiPromptId, setStrategyAiPromptId] = useState<string | null>(null);
  const [aiView, setAiView] = useState<AiView>("docked");
  // Assistant dans la fenêtre « Rechercher un symbole » (ordinateur, assistant ancré) : ouvrir l'assistant ouvre cette
  // fenêtre sur la bascule « Assistant IA », au lieu du panneau sur le côté. Le téléphone et les fenêtres flottante ou
  // détachée gardent leur affichage.
  const aiInSearch = Boolean(ai) && Boolean(onSymbolSelect) && !isNarrowLayout && aiView === "docked";
  useEffect(() => {
    if (!aiInSearch || !aiOpen) return;
    setSearchTab("ai");
    setSymbolSearchOpen(true);
    setAiOpen(false);
  }, [aiInSearch, aiOpen, setAiOpen, setSymbolSearchOpen]);
  const [detachedAiWindow, setDetachedAiWindow] = useState<Window | null>(null);
  /** Tears the assistant off into a window of its own, and closes the docked pane behind it —
   *  exigence : « quand on ouvre en modale ou dans une nouvelle fenêtre alors la PANE Assistant se
   *  ferme ». The window is opened inside the click for the same reason the strategy tester's is:
   *  a `window.open` deferred to an effect is no longer attributed to the gesture and browsers
   *  block it as an unsolicited popup. */
  const detachAiPanel = useCallback(() => {
    const child = window.open("", "", "width=520,height=760");
    if (child === null) return;
    setDetachedAiWindow(child);
    setAiView("detached");
    setAiOpen(false);
  }, [setAiOpen]);
  // Opening the floating window closes the pane too; closing it leaves the pane closed, which is
  // why this watches the *view* rather than living in the button: both routes out of "docked" go
  // through it, and only one of them is a click on a button in this file.
  useEffect(() => {
    if (aiView !== "docked") setAiOpen(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aiView]);


  const mobilePlacement = useMobilePointPlacement({
    enabled: placementActive,
    plotRef: zoomRef,
    onCommit: (point) => handleOverlayClick(point as unknown as React.MouseEvent<SVGRectElement>),
    onPreview: (point) => handlePointerMove(point as unknown as React.PointerEvent<SVGRectElement>),
  });

  // Au doigt, un point posé d'un dessin qui en attend d'autres : le repère du point suivant est proposé tout de suite
  // (plus besoin de toucher pour le faire apparaître), juste à droite du précédent — un glisser n'importe où l'amène, un
  // toucher le valide. Pour la largeur d'un canal, le repère est posé à la largeur qui englobe les bougies entre ses
  // deux points : un seul toucher suffit le plus souvent.
  const stagePlacement = mobilePlacement.stage;
  const stagedMarker = mobilePlacement.marker;
  const lastPendingPoint = pendingExtraPoints[pendingExtraPoints.length - 1] ?? pendingSecondPoint ?? pendingPoint;
  useEffect(() => {
    if (!placementActive || !lastPendingPoint || stagedMarker) return;
    const xOf = (d: Date) => zoomedXScale(indexForDate(d) + 0.5);
    let local: { x: number; y: number };
    if ((activeTool === "channel" || activeTool === "disjointChannel") && pendingPoint && pendingSecondPoint && pendingExtraPoints.length === 0) {
      const offset = autoChannelOffset(data, pendingPoint, pendingSecondPoint, indexForDate);
      local = { x: xOf(pendingSecondPoint.x), y: zoomedPriceScale(pendingSecondPoint.y + offset) };
    } else {
      local = { x: xOf(lastPendingPoint.x) + 48, y: zoomedPriceScale(lastPendingPoint.y) };
    }
    if (!Number.isFinite(local.x) || !Number.isFinite(local.y)) return;
    local = { x: Math.min(Math.max(8, local.x), dims.boundedWidth - 8), y: Math.min(Math.max(8, local.y), priceHeight - 8) };
    stagePlacement(local);
    // Seulement quand un point vient d'être posé : le reste (vue, données) ne doit pas replacer un repère déplacé.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [placementActive, pendingPoint, pendingSecondPoint, pendingExtraPoints.length]);

  // A staged marker belongs to the tool that was active when it was dropped — switching tools, or
  // finishing/cancelling a drawing (both of which clear `activeTool`), must take it with them
  // rather than leave a dot floating over the next thing.
  useEffect(() => {
    mobilePlacement.clear();
    // Only the tool changing matters; `clear` is stable and the hook object is a fresh literal
    // every render, so depending on either would fire this on every commit and wipe the marker
    // the moment it was placed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTool]);

  // Barres d'outils personnalisées (clic droit → « Ajouter une toolbar personnalisée ») : leurs boutons refont les gestes
  // du rail, de l'en-tête et du clic droit.
  const customToolbars = useCustomToolbars({
    enabled: showCustomToolbars,
    defaultCustomToolbars,
    onCustomToolbarsChange,
    plotLeft: dims.margin.left,
    plotWidth: dims.boundedWidth,
    catalogContext: { timeframes, canChangeTimeframe: !!onTimeframeChange, favoriteIndicatorKinds: favoriteIndicatorIds, hiddenIndicatorKinds, zoomable, replay, fullscreenToggle, futureCandlesTool },
    actions: {
      activeTool,
      toggleDrawingTool: (tool) => {
        setActiveCustomToolId(null);
        handleToolClick(tool);
      },
      magnetActive, toggleMagnet: () => setMagnetActive((v) => !v),
      drawingsHidden, toggleDrawingsHidden: () => setDrawingsHidden((v) => !v),
      drawingsLocked, toggleDrawingsLocked: () => setDrawingsLocked((v) => !v),
      resetZoom: () => resetZoom(),
      capture: (action) => void handleCapture(action),
      replayOn: replayState.armed || replayState.active,
      toggleReplay: () => (replayState.active ? replayState.quit() : replayState.toggleArm()),
      openIndicatorPicker: () => openIndicatorPicker(),
      drawingsManagerOpen: indicatorsManagerOpen, toggleDrawingsManager: () => setIndicatorsManagerOpen((v) => !v),
      marketStateOpen, toggleMarketState: () => setMarketStateOpen((v) => !v),
      openSettings: () => setSettingsOpen(true),
      openSymbolSettings: () => setPriceSettingsOpen(true),
      openShortcuts,
      isFullscreen, toggleFullscreen: () => toggleFullscreen(),
      timeframe,
      ...(onTimeframeChange ? { changeTimeframe: onTimeframeChange } : {}),
      addIndicator,
    },
  });
  // Sans bougies : la boîte « Aucune donnée » nue, sauf avec `emptyLabel` — le graphique garde alors toutes ses barres
  // (en-tête, outils de gauche) et le message se pose au centre du tracé vide (voir plus bas).
  const emptyWithChrome = data.length === 0 && emptyLabel !== undefined && emptyLabel !== null;
  if (dims.width === 0 || (data.length === 0 && !emptyWithChrome)) {
    return (
      // Mêmes classes de toile (translucide, bord à bord) que le graphique dessiné : pendant un chargement (aucune bougie
      // encore), l'application qui s'en sert pour sa mise en page (plein écran bord à bord) ne saute pas.
      <div className={["lq-chart", isFullscreen && "lq-chart--fullscreen", isTranslucentChart(appliedStyle) && "lq-chart--translucent", appliedStyle.edgeToEdge && "lq-chart--edge", className].filter(Boolean).join(" ")} style={{ width: isFullscreen ? undefined : width, height: isFullscreen ? undefined : height }}>
        <div ref={ref} className="lq-chart__main">
          {data.length === 0 && <div className="lq-chart__empty">{emptyWithChrome ? emptyLabel : uiText("Aucune donnée", "No data", "Sin datos")}</div>}
        </div>
        {sidePanel && sidePanelState.open && (
          <ChartSidePanel panelRef={sidePanelState.panelRef} widthPx={sidePanelState.widthPx} startResize={sidePanelState.startResize}>
            {sidePanel}
          </ChartSidePanel>
        )}
      </div>
    );
  }

  // French by default ("01 juin 2026"), like every other text of the kit — d3's `%d %b %Y` only
  // knows English month names. Cached per locale, so `dFmt` stays the same function across renders.
  // Format des étiquettes de temps choisi dans les paramètres (jour de la semaine, date, heure), sinon celui d'avant.
  const dFmtBase = formatDate ?? dayMonthYearFormat(locale);
  const intradayCandles = data.length > 1 && data[data.length - 1].date.getTime() - data[data.length - 2].date.getTime() < 86_400_000;
  const dFmt = chartStyleDateFormatter(appliedStyle, intradayCandles, dFmtBase) ?? dFmtBase;
  // Même identité d'un rendu à l'autre : passé tel quel aux en-têtes de panneau mémoïsés
  // (StablePaneHeaders). Et un seul formateur d3, au lieu d'un nouveau à chaque valeur affichée.
  const vFmt = formatVolume ?? DEFAULT_VOLUME_FORMAT;
  // Every price-axis-pinned badge reads through this instead of `pFmt` directly, so they always
  // agree with the axis right beside them (same compareMode check as its own tickFormat).
  // Échelle en % (Paramètres → Échelles) : même lecture, depuis la clôture de la première bougie visible.
  const priceAxisFmt = (v: number) =>
    compareMode
      ? formatPercentFromReference(v, overlayProjections[0]?.mainReference ?? v)
      : percentReference !== null
        ? formatPercentFromReference(v, percentReference)
        : pFmt(v);

  // Which drawing the menu's object commands will act on: the one under the pointer, or failing
  // that the selected one — the same precedence the floating toolbar uses.
  const contextMenuDrawing = (() => {
    const id = hoveredDrawingId ?? selectedDrawingId;
    return id === null ? null : drawings.find((d) => d.id === id) ?? null;
  })();
  // Every mode renders the same panel with the same props; only its chrome and its host differ.
  const strategyPanelProps = openStrategy === null
    ? null
    : {
        scriptName: openStrategy.name,
        result: scriptingState.runOutputs[openStrategy.id]?.result?.strategy ?? null,
        error: scriptingState.runOutputs[openStrategy.id]?.result?.error ?? null,
        running: scriptingState.runOutputs[openStrategy.id]?.running ?? false,
        settings: openStrategy.strategySettings ?? DEFAULT_STRATEGY_SETTINGS,
        onSettingsChange: (next: StrategySettings) => scriptingState.setStrategySettings(openStrategy.id, next),
        onHoverTrades: setPanelHoveredTrades,
        onClose: closeStrategyPanel,
        // Only when the host actually has an editor to open it in — the chart owns none of its own.
        onViewCode: onEditScript === undefined ? undefined : () => onEditScript(openStrategy.id),
        // Gated on a transport actually existing, which is what "the AI is on" means here: the
        // `ai` prop alone only says the caller wants an assistant, not that one can answer.
        // Asked of the panel's own assistant, not of a second one answering somewhere else: the
        // reply then lands where every other reply lands — in the transcript the reader already
        // knows how to scroll, detach and enlarge. The panel is opened by the question, since a
        // question whose answer appears in a closed panel has gone nowhere.
        ai:
          aiSend === null || aiSend === undefined
            ? undefined
            : {
                ask: (prompt: StrategyAiPrompt) => {
                  const result = scriptingState.runOutputs[openStrategy.id]?.result?.strategy ?? null;
                  if (result === null) return;
                  setAiOpen(true);
                  setStrategyAiPromptId(prompt.id);
                  void assistant.ask(
                    strategyAiRequest(prompt, openStrategy.name, result, openStrategy.strategySettings ?? DEFAULT_STRATEGY_SETTINGS)
                  );
                },
                pendingId: assistant.busy ? strategyAiPromptId : null,
              },
        formatDate: dFmt,
        markedTime: strategyMarkedTime,
        markedToleranceMs: barToleranceMs,
        initialWidth: dims.width,
      };

  /** Masque / réaffiche la légende d'un indicateur, ajouté ou produit par un script (menu contextuel, poignée). */
  function toggleIndicatorLegend(id: string) {
    const ind = indicators.find((i) => i.id === id) ?? activeScriptIndicators.find((i) => i.id === id);
    if (!ind) return;
    // Préférences du compte (clé stable) : retenu pour tous les symboles, même pour un indicateur de module ou de script.
    if (legendPrefsMode) setLegendHiddenPref(id, !ind.legendHidden);
    else patchIndicator(id, { legendHidden: !ind.legendHidden });
  }

  // Ce que vise l'entrée survolée du menu contextuel : le rectangle de son panneau et, pour une courbe, son tracé
  // (valeurs numériques seulement ; un MACD ou un panneau à plusieurs séries garde le seul cadre).
  const menuHighlight = (() => {
    if (!menuTarget || contextMenu === null) return null;
    const { pane, lineId } = menuTarget;
    let top = 0;
    let height = 0;
    if (pane === "chart") height = plotBoundedHeight;
    else if (pane === "price") height = priceHeight;
    else if (pane === "volume") {
      if (!volumeVisible) return null;
      top = priceHeight + volumeTop;
      height = volumeHeight;
    } else {
      const i = ownPaneIndicators.findIndex((ind) => ind.id === pane);
      if (i === -1) return null;
      top = priceHeight + indicatorPaneTops[i];
      height = indicatorPaneHeights[i];
    }
    if (height <= 0) return null;
    const rect = { left: dims.margin.left, top: dims.margin.top + top, width: dims.boundedWidth, height };
    let path: string | null = null;
    let color: string | undefined;
    const entryIndex = lineId ? indicatorValues.findIndex(({ indicator }) => indicator.id === lineId) : -1;
    if (entryIndex !== -1) {
      const { indicator, values } = indicatorValues[entryIndex];
      color = indicator.color ?? defaultIndicatorColor(entryIndex);
      const own = indicatorCatalogEntry(indicator).pane === "own";
      const { scale, offset } = paneScaleAndOffset(indicator.sourceId ?? (own ? indicator.id : "price"));
      const from = Math.max(0, visibleRange.start - 1);
      const to = Math.min(values.length - 1, visibleRange.end + 1, lastRevealedIndex);
      const parts: string[] = [];
      let pen = false;
      for (let k = from; k <= to; k++) {
        const v = values[k];
        const n = typeof v === "number" ? v : v !== null && typeof v === "object" && "macd" in v ? v.macd : null;
        if (n === null || !Number.isFinite(n)) {
          pen = false;
          continue;
        }
        parts.push(`${pen ? "L" : "M"}${zoomedXScale(k + 0.5).toFixed(1)},${(offset + scale(n) - top).toFixed(1)}`);
        pen = true;
      }
      if (parts.length > 1) path = parts.join("");
    }
    return { rect, path, color };
  })();

  // Le nom du symbole cité par le menu du clic droit : le nom complet s'il est connu (prop, résultats de recherche),
  // sinon le ticker.
  const symbolDisplayName = symbolName?.trim() || symbolSearchResults?.find((r) => r.ticker === symbol)?.name || symbol;
  // Les segments de bougies futures pour la fenêtre « Dessins et indicateurs » : nombre, variation et dates.
  const futureSegmentsForList = futureCandles.segments;
  // Calcul direct (pas de hook : on est après les retours anticipés du composant).
  const futureSegmentList =
      futureCandlesTool && futureSegmentsForList.length > 0
        ? cachedBy(futureSegmentListCache, futureSegmentsForList, [formatDate, locale, appliedStyle, intradayCandles, getIndicatorLanguage()], () => futureSegmentsForList.map((seg, i) => {
            const first = seg.c[0];
            const last = seg.c[seg.c.length - 1];
            const change = first && last && first[1] > 0 ? (last[4] / first[1] - 1) * 100 : 0;
            const sign = change > 0 ? "+" : change < 0 ? "−" : "";
            return {
              key: `future-${i}-${first?.[0] ?? 0}`,
              label: `${seg.c.length} ${seg.c.length > 1 ? uiText("bougies", "candles", "velas") : uiText("bougie", "candle", "vela")} ${sign}${formatNumber(Math.abs(change), uiLocale(), { minimumFractionDigits: 2, maximumFractionDigits: 2 })} %`,
              detail: first && last ? `${dFmt(new Date(first[0]))} → ${dFmt(new Date(last[0]))}` : "",
            };
          }))
        : NO_FUTURE_SEGMENTS;
  const baseContextMenuItems = buildChartContextMenu({
    timeframeMove: (() => {
      const options = (timeframes ?? []).flatMap((entry) => (isTimeframeGroup(entry) ? entry.options : [entry]));
      if (!timeframeMove || options.length < 2) return undefined;
      // Comme depuis la barre du dessin : si l'objet quitte l'unité affichée alors qu'il n'y serait plus visible, le
      // graphique le suit sur sa nouvelle unité.
      const follow = (tf: string, only: boolean) => {
        if ((only || timeframeScoped) && tf !== timeframe && onTimeframeChange) onTimeframeChange(tf);
      };
      return {
        options,
        moveDrawing: (id: string, tf: string) => {
          const dr = drawings.find((d) => d.id === id);
          commitDrawings(drawings.map((d) => (d.id === id ? { ...d, timeframe: tf } : d)));
          follow(tf, dr?.timeframeOnly ?? false);
        },
        indicatorTimeframe: (id: string) => {
          const ind = indicators.find((i) => i.id === id);
          return ind ? ind.timeframe : null;
        },
        moveIndicator: (id: string, tf: string) => {
          commitIndicators(indicators.map((ind) => (ind.id === id ? { ...ind, timeframe: tf } : ind)));
          follow(tf, false);
        },
      };
    })(),
    anchor: contextMenu,
    data,
    drawings,
    targetDrawing: contextMenuDrawing,
    commitDrawings,
    // Comme le double-clic sur le dessin : la fenêtre a besoin du brouillon, pas seulement de l'identifiant.
    setEditingDrawingId: (id: string) => {
      const dr = drawings.find((d) => d.id === id);
      if (!dr) return;
      setEditingId(id);
      setDraft(dr);
    },
    nextDrawingId: () => `drawing-${drawingIdRef.current++}`,
    priceScale,
    formatPrice: priceAxisFmt,
    formatDate: dFmt,
    openIndicatorPicker: (pane) => openIndicatorPicker(pane),
    addOnPane: addIndicatorOnPane,
    openIndicatorSettings,
    removeIndicator,
    ...(onCreateAlert ? { openIndicatorAlert: (id: string, label: string, value: number | undefined) => alertFlow.openForIndicator(id, label, value) } : {}),
    ...(onAddSymbolOverlay ? { openAddSymbol: () => openSymbolSearch("add") } : {}),
    resetZoom: () => resetZoom(),
    priceScaleMode,
    setPriceScaleMode,
    priceAutoFit: yAutoScalingState,
    setPriceAutoFit: (on: boolean) => {
      setYAutoScalingState(on);
      onYAutoScalingChange?.(on);
      resetYAxis();
    },
    fullscreenToggle,
    isFullscreen,
    toggleFullscreen: () => toggleFullscreen(),
    marketStateOpen,
    toggleMarketState: () => setMarketStateOpen((open) => !open),
    openSettings: () => setSettingsOpen(true),
    openShortcuts,
    exitChart: menuExit,
    openScaleSettings: () => openSettingsAt("echelles"),
    ...(advancedAppearance ? { openAxisLabelColors: () => openSettingsAt("echelles", "etiquettes") } : {}),
    openSymbolSettings: () => setPriceSettingsOpen(true),
    ...(symbolDisplayName ? { symbolLabel: symbolDisplayName } : {}),
    symbolInfoHidden,
    toggleSymbolInfo: () => setSymbolInfoHidden(!symbolInfoHidden),
    customToolbarItems: customToolbars.menuItems,
    // Bougies futures enregistrées : leurs réglages et leur effacement, au clic droit sur la zone des prix.
    appActions:
      futureCandlesTool && futureCandles.committedCount > 0
        ? [
            ...(contextMenuActions ?? []),
            { id: "lq-future-candles-settings", label: uiText("Paramètres des bougies futures…", "Future candles settings…", "Ajustes de las velas futuras…"), onSelect: () => setFutureCandlesSettingsOpen(true) },
            { id: "lq-future-candles-clear", label: uiText("Effacer les bougies futures", "Clear future candles", "Borrar las velas futuras"), onSelect: futureCandles.clear },
          ]
        : contextMenuActions,
    toggleIndicatorLegend,
    // « Isoler l'indicateur » : l'indicateur sélectionné, s'il y a d'autres indicateurs affichés à masquer ;
    // « Réafficher les indicateurs » tant qu'un isolement a masqué des indicateurs encore masqués.
    ...(() => {
      const target = selectedIndicatorId === null ? undefined : combinedIndicators.find((ind) => ind.id === selectedIndicatorId);
      const isolate =
        target && canIsolate(combinedIndicators, target.id) && !(indicatorIsolation?.isolatedId === target.id && isolationRestoreIds.length > 0)
          ? { label: indicatorLabel(target), onIsolate: () => isolateIndicator(target.id) }
          : undefined;
      const restore = isolationRestoreIds.length > 0 ? { count: isolationRestoreIds.length, onRestore: restoreIsolatedIndicators } : undefined;
      return { ...(isolate ? { isolateIndicator: isolate } : {}), ...(restore ? { restoreIndicators: restore } : {}) };
    })(),
    openVolumeSettings: () => setVolumeSettingsOpen(true),
    ...(volumeVisible ? { volumeLegendHidden, toggleVolumeLegend } : {}),
  });
  // Téléphone : les boutons des modèles ne sont plus dans l'en-tête ; leurs commandes passent dans ce menu.
  const hasTemplateCommands = showTemplates || !!templateMenuSections?.some((sec) => sec.items.length > 0);
  const contextMenuItems: ChartContextMenuItem[] =
    isPhoneLayout && hasTemplateCommands
      ? [
          ...baseContextMenuItems,
          { separator: true, heading: uiText("Modèles", "Templates", "Plantillas") },
          ...(showTemplates
            ? [
                { label: uiText("Enregistrer le modèle", "Save template", "Guardar la plantilla"), family: "templates", onSelect: () => templateControlsRef.current?.save() },
                { label: uiText("Enregistrer sous (nouveau modèle)", "Save as (new template)", "Guardar como (nueva plantilla)"), family: "templates", onSelect: () => templateControlsRef.current?.saveAs() },
              ]
            : []),
          { label: showTemplates ? uiText("Modèles enregistrés…", "Saved templates…", "Plantillas guardadas…") : uiText("Modèles…", "Templates…", "Plantillas…"), family: "templates", onSelect: () => templateControlsRef.current?.openList() },
        ]
      : baseContextMenuItems;
  const currentTimeframeLabel = findTimeframeLabel(timeframes, timeframe);
  const currentTimeframeShortLabel = findTimeframeShortLabel(timeframes, timeframe);

  /** Bouton appareil photo de l'en-tête : le graphique (tracé, axes, légendes) en PNG, avec en bas le symbole,
   *  l'intervalle et l'heure. Copier retombe sur un téléchargement quand le navigateur refuse le presse-papiers. */
  async function handleCapture(action: ChartCaptureAction) {
    const root = ref.current;
    if (!root) return;
    setCaptureToast(await runChartCapture(root, action, { symbol, timeframe: currentTimeframeLabel ?? undefined }));
  }
  const currentModeEntry = CHART_DISPLAY_MODES.find((m) => m.mode === chartDisplayMode) ?? CHART_DISPLAY_MODES[0];
  // The top-left legend's own indicators — price overlays only, `ownPaneIndicators` (RSI/CHOP/
  // MACD) already have their own pane header and don't belong here too.

  // Sur téléphone, la ligne sous le symbole donne toujours le prix actuel (clôture de la bougie en cours) et sa
  // variation : le réticule y reste posé après un toucher, et la ligne aurait affiché la bougie touchée, pas le cours.
  // Cours « actuel » : la dernière bougie RÉELLE visible — en replay celle de la coupure (pas la fin cachée de
  // l'historique), avec des bougies futures la dernière bougie de l'hôte (une projection n'est pas un cours). En replay,
  // la clôture de la veille et l'ouverture fournies par l'hôte sont celles du jour réel : on les ignore, le graphique
  // les prend dans ses bougies jusqu'à la coupure.
  const replayCutoffActive = replayState.active && replayState.cutoffIndex !== null;
  const quoteLastIndex = Math.min(lastRevealedIndex, realData.length - 1);
  const hostPreviousDayClose = replayCutoffActive ? null : previousDayClose;
  const legendHoverIndex = isNarrowLayout ? null : effectiveHoverIndex;
  const { candle: ohlcCandle, delta: ohlcDelta, deltaPct: ohlcDeltaPct, sign: ohlcSign } =
    legendHoverIndex === null
      ? computeOhlcReadout(quoteLastIndex === realData.length - 1 ? realData : realData.slice(0, quoteLastIndex + 1), null, hostPreviousDayClose)
      : computeOhlcReadout(data, legendHoverIndex, projection.from === null ? hostPreviousDayClose : null);
  // Bloc « O / C / variation du jour » au bout de la barre du haut (dernière bougie réelle, jamais celle survolée) :
  // même calcul que la légende, signes et couleurs alignés sur les valeurs affichées.
  const dayQuote = computeDayQuote(realData, { lastIndex: quoteLastIndex, previousDayClose: hostPreviousDayClose, dayOpen: replayCutoffActive ? null : dayOpen, format: pFmt });
  // Ligne d'état : valeur(s) d'un indicateur à la bougie que montre la légende (réglage « Valeurs des indicateurs »).
  const legendValueIndex = effectiveHoverIndex ?? data.length - 1;
  // Glisser-déposer dans la légende des prix : le nouvel ordre des lignes. Seuls les indicateurs de la liste du graphique
  // (pas les sorties de scripts, recréées à chaque exécution) changent de place, dans les emplacements qu'ils occupaient
  // déjà (les autres indicateurs ne bougent pas). Leur couleur par défaut dépend de leur rang : elle est figée à celle
  // qu'ils avaient, pour qu'un déplacement ne repeigne pas les courbes.
  const reorderLegendIndicators = (orderedIds: string[]) => {
    const movable = new Set(orderedIds.filter((id) => indicators.some((ind) => ind.id === id)));
    if (movable.size < 2) return;
    const queue = orderedIds
      .filter((id) => movable.has(id))
      .map((id) => {
        const index = indicators.findIndex((ind) => ind.id === id);
        const ind = indicators[index]!;
        return ind.color ? ind : { ...ind, color: defaultIndicatorColor(index) };
      });
    let k = 0;
    const next = indicators.map((ind) => (movable.has(ind.id) ? queue[k++]! : ind));
    if (next.every((ind, i) => ind.id === indicators[i]!.id)) return;
    commitIndicators(next);
  };
  const reorderableLegendIds = new Set(indicators.map((ind) => ind.id));
  // La légende des prix : les indicateurs tracés sur les prix, puis les séries de panneau affichées sur les prix.
  // Un indicateur indisponible pour le symbole affiché (réservé aux actions sur un indice…) ne figure pas dans la liste :
  // il y revient dès qu'on passe sur un symbole où il fonctionne.
  const legendOverlayIndicators = (priceOverlayIndicators.length > 0 ? [...overlayIndicators, ...priceOverlayIndicators] : overlayIndicators).filter(
    (ind) => !unavailableForSymbol(ind, symbolIsEquity),
  );
  // « Object tree » : l'arborescence des objets du graphique, zone par zone (le graphique des prix, chaque panneau du bas
  // dans son ordre, les panneaux latéraux). Construite seulement quand la fenêtre est ouverte. Les indicateurs de la liste
  // du graphique s'y réordonnent dans leur zone (même mécanisme que la légende, `reorderLegendIndicators`), les panneaux
  // du bas entre eux (`reorderPanes`, celui du glisser des en-têtes) ; les sorties de scripts n'y bougent pas.
  function buildObjectTreeZones(): ObjectTreeZone[] {
    const crudIds = new Set(indicators.map((ind) => ind.id));
    const byId = new Map(combinedIndicators.map((ind) => [ind.id, ind]));
    const indicatorItem = (ind: Indicator, icon: ReactNode, reorderable: boolean): ObjectTreeItem => {
      const fromScript = !crudIds.has(ind.id);
      return {
        id: ind.id,
        label: indicatorLabel(ind),
        ...(fromScript ? { detail: "script" } : {}),
        icon: fromScript ? <CodeIcon size={14} /> : icon,
        color: ind.color ?? defaultIndicatorColor(combinedIndicators.indexOf(ind)),
        hidden: ind.hidden === true,
        selected: selectedIndicatorId === ind.id,
        reorderable: reorderable && !fromScript,
        onSelect: () => {
          setDrawingSelection([]);
          setSelectedIndicatorId(ind.id);
        },
        onHover: (hovered) => setHoveredIndicatorId((cur) => (hovered ? ind.id : cur === ind.id ? null : cur)),
        onToggleHidden: () => toggleIndicatorHidden(ind.id),
        onSettings: () => openIndicatorSettings(ind.id),
        onRemove: () => removeIndicator(ind.id),
      };
    };
    const drawingItem = (dr: (typeof visibleDrawings)[number]): ObjectTreeItem => {
      const meta = drawingToolMeta(dr);
      return {
        id: dr.id,
        label: drawingLabel(dr),
        ...(dr.text ? { detail: meta.label } : {}),
        icon: <meta.icon size={14} />,
        ...(dr.color ? { color: dr.color } : {}),
        hidden: dr.hidden === true,
        selected: selectedDrawingId === dr.id || selectedDrawingIds.includes(dr.id),
        onSelect: () => setDrawingSelection([dr.id]),
        onHover: (hovered) => setHoveredDrawingId((cur) => (hovered ? dr.id : cur === dr.id ? null : cur)),
        onToggleHidden: () => commitDrawings(drawings.map((d) => (d.id === dr.id ? { ...d, hidden: !d.hidden } : d))),
        onSettings: () => {
          setEditingId(dr.id);
          setDraft(dr);
          setEditModalTab("coords");
        },
        onRemove: () => commitDrawings(drawings.filter((d) => d.id !== dr.id)),
      };
    };
    // Un dessin ancré à l'échelle d'un panneau (`valueAxis`) va dans ce panneau, les autres sur les prix.
    const paneIds = new Set([...bottomPanesSequence, ...leftPaneIndicators.map((ind) => ind.id), ...rightPaneIndicators.map((ind) => ind.id)]);
    const plainDrawings = visibleDrawings.filter((dr) => dr.lineType !== "symbolOverlay");
    const drawingsOf = (paneId: string | null) =>
      plainDrawings.filter((dr) => (paneId === null ? !dr.valueAxis || dr.valueAxis === "price" || !paneIds.has(dr.valueAxis) : dr.valueAxis === paneId)).map(drawingItem);
    const attachedTo = (paneId: string) => indicators.filter((ind) => ind.sourceId === paneId).map((ind) => indicatorItem(ind, <OverlayBadgeIcon size={14} />, true));
    const volumeItem = (onPrice: boolean): ObjectTreeItem => ({
      id: VOLUME_PANE_ID,
      label: volumeLabel(),
      ...(onPrice ? { detail: uiText("sur les prix", "on prices", "en los precios") } : {}),
      icon: <BarChartIcon size={14} />,
      hidden: volumePaneState === "collapsed",
      onToggleHidden: () => setVolumePaneState(volumePaneState === "collapsed" ? "expanded" : "collapsed"),
      onSettings: () => setVolumeSettingsOpen(true),
      onRemove: () => {
        if (onPrice) setVolumeOverlay(false);
        setVolumePaneState("hidden");
      },
    });
    const ModeIcon = currentModeEntry.icon;
    const price: ObjectTreeZone = {
      id: "price",
      title: uiText("Graphique des prix", "Price chart", "Gráfico de precios"),
      items: [
        {
          id: "__symbol",
          label: symbol ?? uiText("Série principale", "Main series", "Serie principal"),
          detail: currentModeEntry.label,
          icon: <ModeIcon size={14} />,
          onSettings: () => setPriceSettingsOpen(true),
        },
        ...symbolOverlays.map(
          (dr): ObjectTreeItem => ({
            id: dr.id,
            label: drawingLabel(dr),
            detail: "comparaison",
            icon: <LineCloseModeIcon size={14} />,
            color: dr.color ?? defaultIndicatorColor(symbolOverlays.indexOf(dr)),
            hidden: dr.hidden === true,
            onHover: (hovered) => setHoveredDrawingId((cur) => (hovered ? dr.id : cur === dr.id ? null : cur)),
            onToggleHidden: () => commitDrawings(drawings.map((d) => (d.id === dr.id ? { ...d, hidden: !d.hidden } : d))),
            onSettings: () => {
              setEditingId(dr.id);
              setDraft(dr);
              setEditModalTab("style");
            },
            onRemove: () => removeSymbolOverlay(dr.overlaySymbol ?? ""),
          }),
        ),
        ...(volumeOnPrice ? [volumeItem(true)] : []),
        ...legendOverlayIndicators.map((ind) => indicatorItem(ind, <OverlayBadgeIcon size={14} />, true)),
        ...drawingsOf(null),
      ],
    };
    const bottom = bottomPanesSequence.flatMap((paneId): ObjectTreeZone[] => {
      if (paneId === VOLUME_PANE_ID) {
        return [{ id: paneId, title: volumeLabel(), movable: true, items: [volumeItem(false), ...attachedTo(paneId), ...drawingsOf(paneId)] }];
      }
      const ind = byId.get(paneId);
      if (!ind) return [];
      return [
        {
          id: paneId,
          title: indicatorLabel(ind),
          movable: true,
          items: [indicatorItem(ind, <PaneBadgeIcon size={14} />, false), ...attachedTo(paneId), ...drawingsOf(paneId)],
        },
      ];
    });
    const side = (list: Indicator[], key: string, title: string): ObjectTreeZone[] =>
      list.length === 0
        ? []
        : [
            {
              id: `__side-${key}`,
              title,
              items: list.flatMap((ind) => [indicatorItem(ind, <PaneBadgeIcon size={14} />, false), ...attachedTo(ind.id), ...drawingsOf(ind.id)]),
            },
          ];
    return [price, ...bottom, ...side(leftPaneIndicators, "Panneau latéral gauche", uiText("Panneau latéral gauche", "Left side pane", "Panel lateral izquierdo")), ...side(rightPaneIndicators, "Panneau latéral droit", uiText("Panneau latéral droit", "Right side pane", "Panel lateral derecho"))];
  }
  const indicatorLegendValue = (indicator: Indicator): string | null => {
    const entry = indicatorValues.find((e) => e.indicator.id === indicator.id);
    if (!entry || legendValueIndex < 0) return null;
    const ann = indicatorAxisAnnotations(indicator, entry.values, legendValueIndex, undefined);
    if (ann.legend) return ann.legend;
    const fmt = ann.valueAxis === "price" ? pFmt : (paneValueFormatter(indicator) ?? formatCompactNumber);
    const labels = ann.y.filter((l) => !/hist/i.test(l.key)).slice(0, 3);
    return labels.length > 0 ? labels.map((l) => l.text ?? fmt(l.at)).join(" ") : null;
  };
  // Toile : fond, texte et lignes des échelles, posés en variables CSS sur la zone du graphique.
  const plotStyleVars = chartStyleCssVars(appliedStyle);

  // Touch placement for every drawing tool (see the hook's own doc). Only ever engaged on the
  // narrow layout and only with a tool selected — a chart being read keeps its ordinary pan,
  // zoom and hover. `handleOverlayClick`/`handlePointerMove` are handed the staged position as a
  // synthetic `{clientX, clientY}`, which is all their placement path ever reads from an event,
  // so no tool needs to know this exists.
  // Mounted in one of two places depending on the layout, hence the variable — the JSX itself is
  // identical either way. Vertical: inside `.lq-chart__plot-column`, whose box is exactly what its
  // `left: 0 / top: 0 / height: plotHeight` are meant to resolve against. Horizontal: one level up,
  // as a child of `.lq-chart__main`, so `width: 100%` covers the *whole* chart rather than only the
  // plot column — a `plot.pane(..., { dock })` column is a flex sibling of that column, and the
  // rail was stopping dead at its edge instead of running under it. It stays absolutely positioned
  // and so takes no flow space either way, which is what lets the bottom-margin reservation
  // (TOOLS_RAIL_HEIGHT_MOBILE, see resolvedMargin) keep working untouched — and that same
  // reservation is already made by the docked column too, through its own `marginBottom`, so there
  // is real empty space under it for the rail to run through.
  const toolsRail = (
    <StableToolsRail
      drawingTools={drawingTools}
      dims={railDocked ? { ...railDims, margin: { ...railDims.margin, left: TOOLS_RAIL_WIDTH } } : railDims}
      plotHeight={plotHeight}
      horizontal={isMobileRail}
      selectedToolByCategory={selectedToolByCategory}
      openToolMenu={openToolMenu}
      setOpenToolMenu={setOpenToolMenu}
      activeTool={activeTool}
      handleToolClick={(tool) => {
        setActiveCustomToolId(null);
        handleToolClick(tool);
      }}
      handleSelectToolType={handleSelectToolType}
      customTools={customTools}
      activeCustomToolId={activeCustomToolId}
      onCustomToolClick={(id) => {
        if (activeTool) cancelDrawingTool();
        setActiveCustomToolId((cur) => (cur === id ? null : id));
      }}
      menuAnchorRefFor={menuAnchorRefFor}
      magnetActive={magnetActive}
      setMagnetActive={setMagnetActive}
      drawingsHidden={drawingsHidden}
      setDrawingsHidden={setDrawingsHidden}
      labelsHidden={labelsHidden}
      onToggleLabelsHidden={onLabelsHiddenChange ? toggleLabelsHidden : undefined}
      {...(timeframe ? { timeframeScoped, onToggleTimeframeScoped: toggleTimeframeScoped } : {})}
      daySeparatorsEnabled={daySeparators.enabled}
      onToggleDaySeparators={() => setDaySeparators({ ...daySeparators, enabled: !daySeparators.enabled })}
      onOpenDaySeparatorsSettings={() => setDaySeparatorsSettingsOpen(true)}
      drawingsLocked={drawingsLocked}
      setDrawingsLocked={setDrawingsLocked}
      zoomable={zoomable}
      isZoomed={isZoomed}
      resetZoom={resetZoom}
      eventKinds={eventKinds}
      hiddenEventKinds={hiddenEventKinds}
      setHiddenEventKinds={setHiddenEventKinds}
      indicatorsManagerOpen={indicatorsManagerOpen}
      setIndicatorsManagerOpen={setIndicatorsManagerOpen}
      marketStateOpen={marketStateOpen}
      setMarketStateOpen={setMarketStateOpen}
      aiOpen={ai && !aiControlled ? aiOpen : undefined}
      setAiOpen={ai && !aiControlled ? setAiOpen : undefined}
      rangeAsk={rangeAskEnabled}
      railToggles={railToggles}
      railBottomToggles={railBottomToggles}
      onOpenToolInfo={setInfoTool}
      workspaceFullscreen={workspaceFullscreen}
      onToggleWorkspaceFullscreen={isMobileRail ? onToggleWorkspaceFullscreen : undefined}
      recentEmojis={recentEmojis}
      futureCandlesTool={futureCandlesTool}
      onOpenSketchHelp={sketchDrawing ? openSketchHelp : undefined}
      activeEmoji={activeEmoji}
      onPickEmoji={
        emojiTool
          ? (emoji) => {
              setActiveCustomToolId(null);
              pickEmoji(emoji);
            }
          : undefined
      }
    />
  );

  return (
    <div
      className={["lq-chart", isFullscreen && "lq-chart--fullscreen", placementActive && "lq-chart--placing", symbolSearchOpen && "lq-chart--symbol-search", isTranslucentChart(appliedStyle) && "lq-chart--translucent", appliedStyle.edgeToEdge && "lq-chart--edge", className].filter(Boolean).join(" ")}
      // Jamais le menu du navigateur sur le graphique, ses modales et ses menus compris (voir chartContextMenu).
      onContextMenuCapture={claimChartContextMenu}
      // Taille du texte de l'appareil (variables lues par ChartAxis.css et charts-shared.css), colonnes ancrées comprises.
      style={{ width: isFullscreen ? undefined : width, ...fontVars }}
    >
      {/* Boutons « ? » des indicateurs : page d'aide de l'application, sinon fenêtre intégrée. */}
      {/* Sélecteurs de couleur du graphique : choix « Identique / Jour et nuit / Auto », mode affiché connu. */}
      <ThemedColorContext.Provider value={themedColorContext}>
      <ChartStyleDefaultsContext.Provider value={chartStyleDefaults ?? NO_STYLE_DEFAULTS}>
      <IndicatorHelpProvider onOpenIndicatorHelp={onOpenIndicatorHelp}>
      <div ref={mainRef} className="lq-chart__main">
      {showHeader && !seasonalityOpen && (railDock.header ? !!railDock.active : true) && dockHeader(
        <StableChartHeader
          headerActions={headerActions}
          dayChangeText={dayQuote.changeText}
          dayChangeUp={dayQuote.changeUp}
          dayPriceText={dayQuote.priceText}
          dayOpenText={dayQuote.openText}
          dayAboveOpen={dayQuote.aboveOpen}
          {...(onSymbolSelect ? { symbolButtonLabel: symbol ?? uiText("Symbole", "Symbol", "Símbolo"), onSymbolButtonClick: () => openSymbolSearch("select") } : {})}
          timeframes={timeframes}
          timeframe={timeframe}
          onTimeframeChange={onTimeframeChange}
          favoriteTimeframes={favoriteTimeframes}
          timeframeTones={timeframeTones}
          onToggleFavoriteTimeframe={toggleFavoriteTimeframe}
          tfOpen={tfOpen}
          setTfOpen={setTfOpen}
          tfAnchorRef={tfAnchorRef}
          currentTimeframeLabel={currentTimeframeLabel}
          currentTimeframeShortLabel={currentTimeframeShortLabel}
          {...barRangeState}
          displayModeAnchorRef={displayModeAnchorRef}
          displayModeOpen={displayModeOpen}
          setDisplayModeOpen={setDisplayModeOpen}
          currentModeEntry={currentModeEntry}
          chartDisplayMode={chartDisplayMode}
          setChartDisplayMode={setChartDisplayMode}
          onChartDisplayModeChange={onChartDisplayModeChange}
          onOpenChartTypeSettings={(mode) => openSettingsAt("bougies", mode)}
          chartTypeSwitches={chartTypeSwitchesFor(chartStyle, setChartStyle)}
          showIndicators={showIndicators}
          openIndicatorPicker={() => openIndicatorPicker()}
          seasonality={seasonality}
          setSeasonalityOpen={setSeasonalityOpen}
          replay={replay}
          replayArmed={replayState.armed}
          replayActive={replayState.active}
          replayPlaying={replayState.playing}
          replaySpeed={replayState.speed}
          replaySpeedOpen={replayState.speedOpen}
          setReplaySpeedOpen={replayState.setSpeedOpen}
          replaySpeedAnchorRef={replayState.speedAnchorRef}
          onReplayTriggerClick={replayState.toggleArm}
          onReplayTogglePlay={replayState.togglePlay}
          onReplaySpeedChange={replayState.setSpeed}
          onReplayQuit={replayState.quit}
          replayFollowSuspended={replayFollowSuspended}
          onReplayFollow={replayState.follow}
          onReplayRandom={startRandomReplay}
          replayDateValue={toDayInputValue(replayState.cutoffIndex !== null ? data[replayState.cutoffIndex]?.date : undefined)}
          replayDateMin={toDayInputValue(data[0]?.date)}
          replayDateMax={toDayInputValue(data[data.length - 1]?.date)}
          onReplayDateChange={(value) => {
            // An empty value is the picker being cleared, not a date — leave the cutoff alone
            // rather than jumping to one end of the history.
            if (!value) return;
            const index = candleIndexForDay(data, value);
            if (index !== null) replayState.jumpTo(index);
          }}
          fullscreenToggle={fullscreenToggle}
          toggleFullscreen={toggleFullscreen}
          isFullscreen={isFullscreen}
          sidePanel={!!sidePanel}
          sidePanelOpen={sidePanelState.open}
          onToggleSidePanel={() => sidePanelState.commitOpen(!sidePanelState.open)}
          showTemplates={showTemplates}
          phone={isPhoneLayout}
          templateControlsRef={templateControlsRef}
          templateMenuSections={templateMenuSections}
          templates={templates}
          activeTemplateId={activeTemplateId}
          startupTemplateId={startupTemplateId}
          onToggleStartupTemplate={toggleStartupTemplate}
          templatesDirty={templatesDirty}
          onSaveTemplate={saveTemplate}
          onSaveTemplateAs={saveTemplateAs}
          onOverwriteTemplate={overwriteTemplate}
          onLoadTemplate={loadTemplate}
          onDeleteTemplate={deleteTemplate}
          linkable={linkable}
          isLinked={isLinked}
          onLinkClick={onLinkClick}
          {...(captureButton ? { onCapture: (action: ChartCaptureAction) => void handleCapture(action) } : {})}
        />
      )}

      {/* A `plot.pane(name, { dock: "left"|"right" })` script pane's own column, alongside the
          plot itself — a flex row nested *inside* `.lq-chart__main` (below its own header) rather
          than a sibling of `.lq-chart__main` in the outer `.lq-chart` row, so `.lq-chart__header`
          (above) naturally spans this row's own full width instead of stopping short at the
          plot's own edge — a docked column used to sit *outside* that header entirely, needing a
          separate decorative strip to visually fill the gap; nesting it here needs none. `ref`
          (useChartDimensions) now lives on `.lq-chart__plot-column`, not this row itself —
          flexbox hands that inner wrapper whatever width the docked column(s) don't take, so the
          plot genuinely shrinks with zero changes to any downstream axis/margin math (see
          ChartSidePaneColumn's own doc). */}
      <div className="lq-chart__main-row">
      {leftColumnProps && <ChartSidePaneColumn {...leftColumnProps} />}
      <div ref={ref} className="lq-chart__plot-column" onContextMenu={handlePlotContextMenu} onClick={handlePlotClick}>
      {seasonalityOpen ? (
        <SeasonalityView data={seasonalityLoading ? NO_SEASONALITY_CANDLES : (seasonalityHistory.candles ?? data)} loading={seasonalityLoading} country={seasonalityCountry} symbol={symbol} onBack={() => setSeasonalityOpen(false)} showHeader={showHeader} height={plotHeight} heightIncludesHeader mobile={isNarrowLayout} />
      ) : (
      <div
        className="lq-chart__plot"
        style={{ width: dims.width, height: plotHeight, ...plotStyleVars }}
        data-lq-custom-bg={appliedStyle.backgroundColor ? "" : undefined}
        data-lq-pane-buttons={appliedStyle.paneButtons}
        data-lq-axis-labels={axisLabelsAttribute(appliedStyle)}
        // Doigt levé (ou geste annulé par le navigateur) : plus de réticule, voir `touchLifted`.
        onPointerUp={(e) => {
          if (e.pointerType === "touch") setTouchLifted(true);
        }}
        onPointerCancel={(e) => {
          if (e.pointerType === "touch") setTouchLifted(true);
        }}
        onPointerDownCapture={() => setTouchLifted(false)}
        onPointerMoveCapture={(e) => {
          if (e.pointerType !== "touch" && touchLifted) setTouchLifted(false);
        }}
        onPointerLeave={(e) => {
          // Touch "leave" fires the instant a finger lifts — pin instead of clear (mouse still
          // clears normally) so the "+"/pane-action badges survive for a follow-up tap; the
          // next tap elsewhere already recomputes this via handlePointerMove. Only the crosshair
          // lines go (touchLifted).
          if (e.pointerType === "touch") {
            setTouchLifted(true);
            return;
          }
          setHoverIndex(null);
          setHoverY(null);
          setHoverVolumeY(null);
          setHoverIndicatorPaneId(null);
          setHoverIndicatorPaneY(null);
        }}
      >
        {/* Positioned relative to .lq-chart__plot (not .lq-chart__main), same reason the canvas
            is: only .lq-chart__plot's own box lines up with where the svg/canvas content starts.
            Explicitly sized (not left to intrinsic sizing from its svg child) so it never drifts
            from `dims` regardless of how the fullscreen flex container's own centering behaves.
            Width is the *entire* reserved left margin (not just TOOLS_RAIL_WIDTH) so its right
            border lands exactly where the plot content starts, not a bare-constant-sized gap
            short of it. Height spans the full plot down to the chart's own bottom border. (In
            horizontal/mobile mode the rail takes TOOLS_RAIL_HEIGHT_MOBILE and a plain CSS
            `width: 100%` of this column instead of any measured figure — see isMobileRail above
            and `.lq-chart__tools-rail--horizontal`'s own rule.) */}
        <span ref={setRailProbe} data-lq-rail-probe="" hidden />
        {!isMobileRail &&
          (railDocked ? (railDock.active && railDock.el ? createPortal(toolsRail, railDock.el) : null) : toolsRail)}
        {/* Aucune bougie (`emptyLabel`) : le message au centre du tracé des prix, les barres restent utilisables. */}
        {emptyWithChrome && (
          <div
            className="lq-chart__empty lq-chart__empty--plot"
            role="status"
            style={{ left: dims.margin.left, top: dims.margin.top, width: dims.boundedWidth, height: Math.max(0, priceHeight || plotBoundedHeight) }}
          >
            <span className="lq-chart__empty-label">{emptyLabel}</span>
          </div>
        )}
        {/* Bandeau des séries (Line Break, Renko, Heikin Ashi) : en bas du tracé des prix, sur toute sa largeur. */}
        {runStatsShown && runStats && priceHeight > RUN_STATS_BAND_HEIGHT * 3 && (
          <RunStatsBand
            stats={runStats}
            upColor={(chartDisplayMode === "renko" ? chartStyle.renkoUpColor : chartDisplayMode === "lineBreak" ? chartStyle.lineBreakUpColor : chartStyle.haUpColor) ?? upColorOverride ?? themeCandleColors.up}
            downColor={(chartDisplayMode === "renko" ? chartStyle.renkoDownColor : chartDisplayMode === "lineBreak" ? chartStyle.lineBreakDownColor : chartStyle.haDownColor) ?? downColorOverride ?? themeCandleColors.down}
            style={{ left: dims.margin.left, top: dims.margin.top + priceHeight - RUN_STATS_BAND_HEIGHT, width: dims.boundedWidth }}
            mode={chartDisplayMode === "renko" ? "renko" : chartDisplayMode === "lineBreak" ? "lineBreak" : "heikinAshi"}
          />
        )}
        {/* Message de l'application (`notice`) : en haut au centre du tracé des prix, seul lui capte le pointeur. */}
        {/* « Dessiner à main levée » : le trait en cours et l'étiquette de la forme reconnue. */}
        {sketchDrawing && drawingTools && priceHeight > 0 && (
          <SketchOverlay
            left={dims.margin.left}
            top={dims.margin.top}
            width={dims.boundedWidth + dims.margin.right}
            height={priceHeight}
            pathRef={sketchPathRef}
            tag={sketchTag}
            hold={sketchHold}
            onCycle={cycleSketch}
            onHelp={openSketchHelp}
            {...(() => {
              const dr = sketchTag ? drawings.find((d) => d.id === sketchTag.drawingId) : undefined;
              if (!dr) return {};
              return {
                style: { color: dr.color ?? "#4c8dff", strokeWidth: dr.strokeWidth ?? 1.5, lineStyle: dr.lineStyle ?? (dr.dashed ? "dashed" : "solid") },
                onStyleChange: (patch: { color?: string; strokeWidth?: number; lineStyle?: "solid" | "dashed" | "dotted" | "dashdot" }) =>
                  commitDrawings(drawings.map((d) => (d.id === dr.id ? { ...d, ...patch } : d))),
              };
            })()}
          />
        )}
        {/* Plusieurs fenêtres (en-tête unique) : agrandir / réduire cette fenêtre, en haut à droite du tracé. Aussi sur
            téléphone (`panelExpandButton`, posé par l'espace de travail mobile), où la grille garde sa disposition et
            où le bouton « Focus fenêtre active » de l'en-tête reste caché au bout d'un en-tête qui défile. */}
        {(railDocked || panelExpandButton) && plotBoundedHeight > 0 && (
          <button
            type="button"
            className={["lq-chart__panel-expand", isFullscreen && "lq-chart__panel-expand--restore"].filter(Boolean).join(" ")}
            style={{ left: dims.margin.left + dims.boundedWidth - (isFullscreen ? 34 : 30), top: dims.margin.top + 6 }}
            onClick={(e) => {
              e.stopPropagation();
              toggleFullscreen();
            }}
            onPointerDown={(e) => e.stopPropagation()}
            aria-label={isFullscreen ? uiText("Revenir aux fenêtres", "Back to all windows", "Volver a las ventanas") : uiText("Agrandir la fenêtre", "Expand window", "Ampliar la ventana")}
            title={isFullscreen ? uiText("Revenir aux fenêtres (Échap)", "Back to all windows (Esc)", "Volver a las ventanas (Esc)") : uiText("Agrandir la fenêtre", "Expand window", "Ampliar la ventana")}
          >
            {isFullscreen ? <MinimizeIcon size={16} /> : <MaximizeIcon size={14} />}
          </button>
        )}
        {/* Coin des axes (sous l'échelle des prix) : échelle auto, logarithmique, compte à rebours de la bougie. */}
        {yAxisWidth > 0 && plotBoundedHeight > 0 && (
          <div
            className={["lq-chart__axis-corner", isNarrowLayout && "lq-chart__axis-corner--touch", isNarrowLayout && yAxisOnLeft && "lq-chart__axis-corner--left"].filter(Boolean).join(" ")}
            style={{
              left: yAxisOnLeft ? dims.margin.left - yAxisWidth : dims.margin.left + dims.boundedWidth,
              top: dims.margin.top + plotBoundedHeight,
              // Téléphone : la marge du bas contient aussi la barre d'outils (TOOLS_RAIL_HEIGHT_MOBILE), posée par-dessus ;
              // centrés sur toute la marge, les boutons tombaient dessous. Seule la hauteur de l'axe du temps compte.
              height: isMobileRail ? Math.max(18, (dims.margin.bottom ?? 24) - TOOLS_RAIL_HEIGHT_MOBILE) : (dims.margin.bottom ?? 24),
              width: yAxisWidth,
            }}
          >
            {/* Horaires étendus / séance régulière : à gauche de « A », sur l'axe du temps (le coin n'a la largeur que de
                l'échelle des prix). */}
            {onExtendedHoursChange && (
              <button
                type="button"
                className={["lq-chart__log-toggle", "lq-chart__session-toggle", extendedHours && "lq-chart__log-toggle--on"].filter(Boolean).join(" ")}
                onClick={() => onExtendedHoursChange(!extendedHours)}
                aria-pressed={extendedHours}
                aria-label={extendedHours ? uiText("Horaires étendus", "Extended hours", "Horario extendido") : uiText("Séance régulière", "Regular session", "Sesión regular")}
                title={extendedHours
                  ? uiText("Horaires étendus (journée de 24 h) : passer à la séance régulière", "Extended hours (24-hour day): switch to the regular session", "Horario extendido (día de 24 h): pasar a la sesión regular")
                  : uiText("Séance régulière : passer aux horaires étendus", "Regular session: switch to extended hours", "Sesión regular: pasar al horario extendido")}
              >
                {extendedHours ? "ETH" : "RTH"}
              </button>
            )}
            <button
              type="button"
              className={["lq-chart__log-toggle", yAutoScalingState && "lq-chart__log-toggle--on"].filter(Boolean).join(" ")}
              onClick={() => {
                const on = !yAutoScalingState;
                setYAutoScalingState(on);
                onYAutoScalingChange?.(on);
                resetYAxis();
              }}
              aria-pressed={yAutoScalingState}
              title={uiText("Échelle automatique", "Auto scale", "Escala automática")}
            >
              A
            </button>
            <button
              type="button"
              className={["lq-chart__log-toggle", priceScaleMode === "log" && "lq-chart__log-toggle--on"].filter(Boolean).join(" ")}
              onClick={() => setPriceScaleMode(priceScaleMode === "log" ? "linear" : "log")}
              aria-pressed={priceScaleMode === "log"}
              title={priceScaleMode === "log" ? uiText("Échelle logarithmique : passer en linéaire", "Log scale: switch to linear", "Escala logarítmica: pasar a lineal") : uiText("Passer en échelle logarithmique", "Switch to log scale", "Pasar a escala logarítmica")}
            >
              L
            </button>
            <button
              type="button"
              className={["lq-chart__log-toggle", chartStyle?.countdown !== false && "lq-chart__log-toggle--on"].filter(Boolean).join(" ")}
              onClick={() => setChartStyle({ ...(chartStyle ?? {}), countdown: chartStyle?.countdown === false })}
              aria-pressed={chartStyle?.countdown !== false}
              title={uiText("Compte à rebours de la bougie", "Candle countdown", "Cuenta atrás de la vela")}
            >
              <AlarmClockIcon size={12} />
            </button>
          </div>
        )}
        {notice !== undefined && notice !== null && notice !== false && (
          <div className="lq-chart__notice" style={{ left: dims.margin.left, top: dims.margin.top + 8, width: dims.boundedWidth }}>
            {notice}
          </div>
        )}
        {/* Filigrane : le nom du symbole au fond du panneau des prix, derrière le canevas (transparent) qui suit. */}
        {watermark.visible && symbol && priceHeight > 0 && (appliedStyle.watermarkVisibility !== "replay" || replayState.active) && (
          <ChartWatermark
            text={symbol}
            left={dims.margin.left}
            top={dims.margin.top}
            width={dims.boundedWidth}
            height={priceHeight}
            opacity={watermark.opacity}
            size={watermark.size}
          />
        )}
        {/* Filigrane personnalisé (texte, image) : au fond comme celui du symbole ; au-dessus du graphique pendant son placement. */}
        {customWatermarkSettings && priceHeight > 0 && (customWatermarkPositioning || customWatermarkShown(customWatermark)) && (
          <ChartCustomWatermark
            watermark={customWatermark}
            left={dims.margin.left}
            top={dims.margin.top}
            width={dims.boundedWidth}
            height={priceHeight}
            positioning={customWatermarkPositioning}
            onMove={(part, x, y) => setCustomWatermark(part === "text" ? { ...customWatermark, textX: x, textY: y } : { ...customWatermark, imageX: x, imageY: y })}
            onResetPosition={() => setCustomWatermark(resetCustomWatermarkPosition(customWatermark))}
            onDone={() => {
              setCustomWatermarkPositioning(false);
              openSettingsAt("filigrane");
            }}
          />
        )}
        {priceHeight > 0 && (
          <ChartNavigationButtons
            visibility={appliedStyle.navigationButtons}
            centerX={dims.margin.left + dims.boundedWidth / 2}
            bottom={dims.margin.top + priceHeight}
            zoomBy={zoomXBy}
            scrollBy={scrollXBy}
            reset={resetZoom}
          />
        )}
        {/* Filigrane de chaque panneau d'indicateur qui en a un (paramètres de l'indicateur, ou `pane.watermark` d'un
            script), au fond de son panneau comme celui du symbole sur les prix. */}
        {/* « Calculateur tendance MTF » : sa grille DOM sur son panneau, sous la ligne de titre du panneau. */}
        {ownPaneIndicators.map((ind, i) => {
          if (ind.kind !== "trendCalculator" || ind.hidden || ind.paneCollapsed) return null;
          const height = (indicatorPaneHeights[i] ?? 0) - SUB_PANE_COLLAPSED_HEIGHT;
          if (height <= 8) return null;
          return (
            <TrendCalculatorPane
              key={`tcalc-${ind.id}`}
              indicator={ind}
              candles={timeframeCandles ?? EMPTY_TF_CANDLES}
              left={dims.margin.left}
              top={dims.margin.top + priceHeight + indicatorPaneTops[i] + SUB_PANE_COLLAPSED_HEIGHT}
              width={dims.boundedWidth + dims.margin.right}
              height={height}
              onChangeSettings={(patch) => patchIndicator(ind.id, { trendCalc: { ...(ind.trendCalc ?? {}), ...patch } })}
              drawingToolActive={!!activeTool && toolDrawsOnPanes(activeTool)}
            />
          );
        })}
        {ownPaneIndicators.map((ind, i) => {
          const mark = ind.paneCollapsed ? null : resolveIndicatorWatermark(ind);
          const height = indicatorPaneHeights[i] ?? 0;
          if (!mark || height <= SUB_PANE_COLLAPSED_HEIGHT) return null;
          return (
            <ChartWatermark
              key={`wm-${ind.id}`}
              text={mark.text}
              left={dims.margin.left}
              top={dims.margin.top + priceHeight + indicatorPaneTops[i]}
              width={dims.boundedWidth}
              height={height}
              opacity={mark.opacity}
              size={mark.size}
            />
          );
        })}
        {menuHighlight && <ChartMenuTargetHighlight rect={menuHighlight.rect} path={menuHighlight.path} color={menuHighlight.color} />}
        {/* Fixed to the plot's own top-left corner regardless of priceHeight — without this gate
            it would still render, and overlap, once a pane's own maximize button zeroes it out. */}
        {/* Panneau des prix replié : sa bande (axe des prix compris) prend un fond plein, par-dessus les marqueurs et les
            étiquettes de prix restés dans ces quelques pixels ; seule la ligne du symbole reste au-dessus. */}
        {priceCollapsed && (
          <div
            className="lq-chart__price-collapsed-strip"
            style={{ top: dims.margin.top, left: dims.margin.left, width: dims.boundedWidth + dims.margin.right, height: priceHeight }}
            aria-hidden="true"
          />
        )}
        {priceHeight > 0 && (
          <ChartLegend
            timeframeLabel={currentTimeframeLabel ? (currentTimeframeShortLabel ?? shortTimeframeLabel(currentTimeframeLabel)) : null}
            {...(symbol ? { symbolFavorite: { on: favoriteSymbolIds.includes(symbol), toggle: () => toggleFavoriteSymbol(symbol) } } : {})}
            {...(overlayIndicators.length > 0
              ? {
                  // L'œil de la ligne du symbole : les indicateurs tracés sur les prix seulement (pas le RSI ni le MACD,
                  // qui ont leur panneau), masqués ou affichés d'un coup — une seule étape d'annulation.
                  indicatorsVisibility: {
                    allHidden: overlayIndicators.every((ind) => ind.hidden),
                    toggle: () => {
                      const hide = !overlayIndicators.every((ind) => ind.hidden);
                      const ids = new Set(overlayIndicators.map((ind) => ind.id));
                      commitIndicators(indicators.map((ind) => (ids.has(ind.id) ? { ...ind, hidden: hide } : ind)));
                    },
                  },
                }
              : {})}
            statusLine={appliedStyle}
            vFmt={vFmt}
            indicatorLegendValue={indicatorLegendValue}
            symbolIsEquity={symbolIsEquity}
            symbolInfoHidden={symbolInfoHidden}
            strategyScriptIds={strategyScriptIds}
            onOpenIndicatorCode={openIndicatorCode}
            hasIndicatorCode={hasIndicatorCode}
            openStrategyId={openStrategyId}
            onToggleStrategyPanel={toggleStrategyPanel}
            dims={dims}
            symbol={symbol}
            symbolSearch={symbolSearch}
            onSymbolClick={onSymbolClick ?? (onSymbolSelect ? () => openSymbolSearch("select") : undefined)}
            symbolClickActive={symbolClickActive}
            setSymbolSearchOpen={setSymbolSearchOpen}
            setSettingsOpen={setSettingsOpen}
            currentModeEntry={currentModeEntry}
            ohlcCandle={ohlcCandle}
            ohlcDelta={ohlcDelta}
            ohlcDeltaPct={ohlcDeltaPct}
            ohlcSign={ohlcSign}
            mobile={isNarrowLayout}
            pFmt={pFmt}
            showIndicators={showIndicators}
            overlayIndicators={legendOverlayIndicators}
            onReorderIndicators={reorderLegendIndicators}
            reorderableIndicatorIds={reorderableLegendIds}
            onOpenObjectTree={() => setObjectTreeOpen(true)}
            // Menu « … » et plein écran du panneau des prix, au bout de la ligne du symbole (comme un panneau d'indicateur).
            priceMenu={{
              collapsed: priceCollapsed,
              canCollapse: ownPaneIndicators.some((ind) => !ind.paneCollapsed) || (volumeVisible && !volumeCollapsed),
              onToggleCollapsed: () => setPriceCollapsed(!priceCollapsedRequested),
              hidden: priceHidden,
              onToggleHidden: () => setPriceHidden(!priceHidden),
              onSettings: () => setSettingsOpen(true),
              ...(onCreateAlert ? { onAlert: () => alertFlow.openForIndicator("price", symbol ?? uiText("Prix", "Price", "Precio"), data[data.length - 1]?.close), hasAlert: alertFlow.alertedIndicatorIds.has("price") } : {}),
              onObjectTree: () => setObjectTreeOpen(true),
              fullscreen: fullscreenPaneId === "price",
              onToggleFullscreen: () => togglePaneFullscreen("price"),
            }}
            legendCollapsed={legendCollapsed.price === true}
            onToggleLegendCollapsed={() => toggleLegendCollapsed("price")}
            indicators={combinedIndicators}
            volumeOverlay={
              volumeOnPrice
                ? {
                    value: typeof data[legendValueIndex]?.volume === "number" ? formatCompactNumber(data[legendValueIndex]!.volume!) : null,
                    hidden: volumePaneState === "collapsed",
                    toggleHidden: () => setVolumePaneState(volumePaneState === "collapsed" ? "expanded" : "collapsed"),
                    openSettings: () => setVolumeSettingsOpen(true),
                    remove: () => {
                      setVolumeOverlay(false);
                      setVolumePaneState("hidden");
                    },
                  }
                : undefined
            }
            defaultIndicatorColor={defaultIndicatorColor}
            openIndicatorSettings={openIndicatorSettings}
            setHoveredIndicatorId={setHoveredIndicatorId}
            hoveredIndicatorId={hoveredIndicatorId}
            selectedIndicatorId={selectedIndicatorId}
            onSelectIndicator={selectIndicatorFromList}
            priceHeight={priceHeight}
            indicatorLabel={indicatorLabel}
            toggleIndicatorHidden={toggleIndicatorHidden}
            patchIndicator={patchIndicator}
            onToggleIndicatorLegend={toggleIndicatorLegend}
            removeIndicator={removeIndicator}
            copyIndicator={(id) => {
              const ind = combinedIndicators.find((i) => i.id === id);
              if (ind) copiedIndicatorRef.current = ind;
            }}
            alertedIndicatorIds={alertFlow.alertedIndicatorIds} onOpenIndicatorAlert={(ind) => alertFlow.openForIndicator(ind.id, indicatorLabel(ind))}
            symbolOverlays={symbolOverlays}
            drawings={drawings}
            commitDrawings={commitDrawings}
            drawingLabel={drawingLabel}
            setHoveredDrawingId={setHoveredDrawingId}
            setEditingId={setEditingId}
            setDraft={setDraft}
            setEditModalTab={setEditModalTab}
            removeSymbolOverlay={removeSymbolOverlay} onOpenIndicatorInfo={setInfoKind}
            {...(onAddSymbolOverlay ? { onReplaceOverlaySymbol: (id: string) => openSymbolSearch("replace", id) } : {})}
          />
        )}
        {priceHeight > 0 && scriptingState.scriptTables.length > 0 && <ScriptTableOverlay tables={scriptingState.scriptTables} />}
        {/* Not while a replay cutoff is being chosen: the host's grab strips sit above the plot and
            took the click meant for the cutoff (opening a level's bubble instead), leaving the chart
            armed — and armed, it cannot be panned. The choice owns the plot until it is made. */}
        {priceHeight > 0 && overlayInteractions && overlayInteractions.length > 0 && !activeCustomTool && !activeTool && !replayState.armed && (
          <OverlayInteractionLayer
            drawings={overlayDrawings ?? []}
            interactions={overlayInteractions}
            dims={dims}
            priceHeight={priceHeight}
            zoomedPriceScale={zoomedPriceScale}
            zoomedXScale={zoomedXScale}
            indexForDate={indexForDate}
            onPreview={setOverlayDrag}
            selectedId={selectedOverlayId}
            onSelect={setSelectedOverlayId}
          />
        )}
        {/* Armed replay says so on the plot itself: the chart stops panning while a cutoff is being
            chosen, and the trigger's colour alone did not tell anyone why. Low in the price pane,
            clear of the legend at the top and of the event markers along the bottom edge. */}
        {replayState.armed && (
          <div
            className="lq-chart__replay-hint"
            role="status"
            style={{ top: Math.max(dims.margin.top + 8, priceHeight - 72), left: dims.margin.left + dims.boundedWidth / 2 }}
          >
            {uiText(
              "Cliquez sur le graphique pour choisir le point de départ du replay · Échap pour annuler",
              "Click on the chart to choose the replay starting point · Esc to cancel",
              "Haga clic en el gráfico para elegir el punto de partida del replay · Esc para cancelar",
            )}
          </div>
        )}
        {priceHeight > 0 && scriptingState.scriptLabels.length > 0 && (
          <ScriptLabelOverlay
            labels={scriptingState.scriptLabels}
            dims={dims}
            priceHeight={priceHeight}
            ownPaneIndicators={ownPaneIndicators}
            indicatorPaneTops={indicatorPaneTops}
            indicatorPaneHeights={indicatorPaneHeights}
            zoomedXScale={zoomedXScale}
            zoomedPriceScale={zoomedPriceScale}
            zoomedOwnPaneScales={zoomedOwnPaneScales}
          />
        )}
        {/* Positioned against the plot, over the price area — it reads the chart, so it belongs on
            it. Fed the *visible* indicators only: a score built partly from something the reader
            has hidden would be unexplainable by looking at the chart, which is the one thing this
            panel promises. */}
        <ChartMarketState
          open={marketStateOpen}
          onClose={() => setMarketStateOpen(false)}
          candles={data}
          index={effectiveHoverIndex ?? lastRevealedIndex}
          indicatorValues={indicatorValues}
          formatDate={dFmt}
          bands={
            priceHeight > 0
              ? {
                  left: dims.margin.left,
                  top: dims.margin.top,
                  width: Math.max(0, dims.width - dims.margin.left - dims.margin.right),
                  height: Math.max(0, priceHeight - dims.margin.top),
                  xForIndex: (i) => zoomedXScale(i),
                }
              : null
          }
          // The theme *scope*, not the chart's own wrapper. `DetachedWindow` copies this element's
          // classes and data attributes onto the host it builds in the new window, and that is what
          // makes every `--lq-*` variable resolve there. Pointed at the wrapper, it copied nothing:
          // the readout arrived with its layout intact and every colour, border and gauge missing,
          // because a declaration whose `var()` is undefined is simply dropped.
          themeSource={(ref.current?.closest(".lq-root") as HTMLElement | null) ?? ref.current}
        />
        <StablePaneHeaders
          volumeVisible={volumeVisible}
          dims={dims}
          priceHeight={priceHeight}
          volumeTop={volumeTop}
          volumeCollapsed={volumeCollapsed}
          draggingPaneId={draggingPaneId}
          setDraggingPaneId={setDraggingPaneId}
          startPaneResize={startPaneResize}
          SUB_PANE_COLLAPSED_HEIGHT={SUB_PANE_COLLAPSED_HEIGHT}
          hoverVolumeY={hoverVolumeY}
          setVolumePaneState={setVolumePaneState}
          setVolumeSettingsOpen={setVolumeSettingsOpen}
          data={data}
          hoverIndex={effectiveHoverIndex}
          vFmt={vFmt}
          ownPaneIndicators={ownPaneIndicators}
          indicatorPaneTops={indicatorPaneTops}
          commitIndicators={commitIndicators}
          indicators={indicators}
          indicatorLabel={indicatorLabel}
          openIndicatorSettings={openIndicatorSettings}
          removeIndicator={removeIndicator}
          indicatorValues={indicatorValues} onOpenIndicatorInfo={setInfoKind}
          fullscreenPaneId={fullscreenPaneId}
          onTogglePaneFullscreen={togglePaneFullscreen}
          onEditScript={onEditScript}
          onTogglePaneLegend={toggleIndicatorLegend}
          volumeLegendHidden={volumeLegendHidden}
          onToggleVolumeLegend={toggleVolumeLegend}
          legendCollapsed={legendCollapsed}
          symbolIsEquity={symbolIsEquity}
          onToggleLegendCollapsed={toggleLegendCollapsed}
          toggleIndicatorHidden={toggleIndicatorHidden}
          hasIndicatorCode={hasIndicatorCode}
          onOpenIndicatorCode={openIndicatorCode}
          alertedIndicatorIds={alertFlow.alertedIndicatorIds}
          onOpenIndicatorAlert={(ind: Indicator) => alertFlow.openForIndicator(ind.id, indicatorLabel(ind))}
          onOpenObjectTree={() => setObjectTreeOpen(true)}
        />
        <ChartPlotOverlays
          yGutter={yGutter}
          chartStyle={appliedStyle}
          lastValueIndex={lastRevealedIndex >= 0 ? lastRevealedIndex : undefined}
          indicatorValues={indicatorValues}
          closePulse={
            closePulse === null || lastRevealedIndex < 0
              ? null
              : {
                  ...closePulse,
                  x: zoomedXScale(lastRevealedIndex + 0.5),
                  y: zoomedPriceScale(data[lastRevealedIndex].close),
                }
          }
          lastClose={lastCloseBadge}
          externalFills={externalFills}
          annotations={axisAnnotations}
          selectedDrawingId={selectedDrawingId}
          dateForIndex={dateForIndex}
          upColorOverride={upColorOverride}
          downColorOverride={downColorOverride}
          canvasRef={canvasRef}
          crosshairCanvasRef={crosshairCanvasRef}
          dims={dims}
          plotBoundedHeight={plotBoundedHeight}
          plotHeight={plotHeight}
          clipId={clipId}
          zoomedPriceScale={zoomedPriceScale}
          priceAxisFmt={priceAxisFmt}
          volumeVisible={volumeVisible}
          volumeCollapsed={volumeCollapsed}
          priceHeight={priceHeight}
          volumeTop={volumeTop}
          zoomedVolumeScale={zoomedVolumeScale}
          vFmt={vFmt}
          handlePaneYAxisPointerDown={handlePaneYAxisPointerDown}
          handlePaneYAxisPointerMove={handlePaneYAxisPointerMove}
          handlePaneYAxisPointerUp={handlePaneYAxisPointerUp}
          resetPaneYAxis={resetPaneYAxis}
          isYAxisManual={isYAxisManual}
          volumeHeight={volumeHeight}
          ownPaneIndicators={ownPaneIndicators}
          indicatorPaneTops={indicatorPaneTops}
          indicatorPaneHeights={indicatorPaneHeights}
          zoomedOwnPaneScales={zoomedOwnPaneScales}
          zoomedXScale={zoomedXScale}
          dateTickValues={axisLabelTickValues}
          dateTickFormat={dateTickFormat}
          zoomRef={zoomRef}
          activeTool={activeTool}
          /* Armed replay owns the plot's pointer gestures outright. Move and click below are
              swapped for its own; these two are stubbed instead, because it has nothing to do on
              them — but leaving the drawing-interaction pair in place is precisely what let a drag
              still pan the price scale while choosing a cutoff (see useDrawingInteractions' own
              isPanningYRef, gated on `zoomable` alone). The view then shifted out from under the
              very preview line being aimed with — the same thing `replayArmed` already stops
              d3-zoom's own X drag from doing (see useZoomAndScales' own filter). */
          /* Three-way routing, most specific first. Armed replay owns the plot outright; then
             touch placement, which turns the raw gestures into "stage a marker, nudge it, confirm
             it" and only replays a click once the position is settled; then the ordinary desktop
             handlers. Click is deliberately NOT routed to the placement layer — it replays through
             `handleOverlayClick` itself, so a committed point takes exactly the path a mouse click
             would. */
          placementMarker={mobilePlacement.marker}
          /* « Bougies futures » armé : ses propres gestionnaires, avant le placement au doigt (le glisser vise, le relâcher
             ajoute). Le survol garde le réticule et les valeurs (handlePointerMove), l'aperçu suit le pointeur. */
          handleOverlayPointerDown={
            replayState.armed ? noopPointerHandler : futureCandlesHandlers ? futureCandlesHandlers.onPointerDown : placementActive ? mobilePlacement.onPointerDown : handleOverlayPointerDown
          }
          handlePointerMove={
            replayState.armed
              ? replayState.handlePointerMove(zoomedXScale)
              : futureCandlesHandlers
                ? (e: React.PointerEvent<SVGRectElement>) => {
                    handlePointerMove(e);
                    futureCandlesHandlers.onPointerMove(e);
                  }
                : placementActive
                  ? noopPointerHandler
                  : handlePointerMove
          }
          handleOverlayPointerUp={replayState.armed ? noopPointerHandler : futureCandlesHandlers ? futureCandlesHandlers.onPointerUp : placementActive ? noopPointerHandler : handleOverlayPointerUp}
          handleOverlayClick={replayState.armed ? replayState.handleClick(zoomedXScale) : futureCandlesHandlers ? futureCandlesHandlers.onClick : placementActive ? noopPointerHandler : handleFuturePlotClick}
          /* Routed away like the other three while placing. The tap-to-stage / tap-to-confirm
              rhythm lands inside the browser's own double-tap window, so dblclick fires on every
              placement. For every tool but one that is harmless (the handler returns early while a
              tool is active) — but elbowArrow finalizes and clears the tool, which nulls activeTool
              and wipes the staged marker mid-placement. */
          handleOverlayDoubleClick={placementActive ? noopPointerHandler : handleFuturePlotDoubleClick}
          yAxisWheelRef={yAxisWheelRef}
          yAxisDrag={yAxisDrag}
          resetYAxis={resetYAxis}
          xAxisWheelRef={xAxisWheelRef}
          xAxisDrag={xAxisDrag}
          resetX={resetX}
          visibleDrawings={visibleDrawings}
          hoveredDrawingId={hoveredDrawingId}
          indexForDate={indexForDate}
          pixelYForDrawing={pixelYForDrawing}
          paneFrame={paneFrame}
          handleAxisHandlePointerDown={handleAxisHandlePointerDown}
          handleAxisHandlePointerMove={handleAxisHandlePointerMove}
          handleAxisHandlePointerUp={handleAxisHandlePointerUp}
          handleEndpointPointerDown={handleEndpointPointerDown}
          handleEndpointPointerMove={handleEndpointPointerMove}
          handleEndpointPointerUp={handleEndpointPointerUp}
          measurePoints={measurePoints}
          onClearMeasure={clearMeasurement}
          selectedDrawingIds={selectedDrawingIds}
          selectionBox={selectionBox}
          handleMeasureHandlePointerDown={handleMeasureHandlePointerDown}
          handleMeasureHandlePointerMove={handleMeasureHandlePointerMove}
          handleMeasureHandlePointerUp={handleMeasureHandlePointerUp}
          eventStacks={eventStacks}
          dFmt={dFmt}
          setEventModalOpen={setEventModalOpen}
          setActiveEventStack={setActiveEventStack}
          textEntry={{ entry: textEntry, setEntry: setTextEntry, onCommit: commitTextEntry, onCancel: cancelTextEntry }}
          editingCell={{ entry: editingCell, setEntry: setEditingCell, onCommit: commitCellEntry, onCancel: cancelCellEntry }}
          hoverY={effectiveHoverY}
          addPriceLine={addPriceLine}
          hoverVolumeY={hoverVolumeY}
          addVolumeLine={addVolumeLine}
          hoverIndicatorPaneId={hoverIndicatorPaneId}
          hoverIndicatorPaneY={hoverIndicatorPaneY}
          addIndicatorPaneLine={addIndicatorPaneLine}
          paneScaleAndOffset={paneScaleAndOffset}
          hovered={effectiveHovered}
          hoverIndex={effectiveHoverIndex}
          crosshairIndex={crosshairIndex}
          crosshairDate={crosshairDate}
          addDateLine={addDateLine}
          livePrice={livePrice}
          data={data}
          clampToPriceAxis={clampToPriceAxis}
          now={now}
          activeEventStack={activeEventStack}
          eventModalOpen={eventModalOpen}
          renderEventPreview={renderEventPreview}
          onEventOpen={onEventOpen}
        />
        {rangeAskEnabled && askRange !== null && (
          <RangeAskOverlay
            range={askRange}
            onRangeChange={setAskRange}
            onClose={closeAskRange}
            onAsk={askAboutRange}
            data={data}
            indexForDate={indexForDate}
            zoomedXScale={zoomedXScale}
            left={dims.margin.left}
            top={dims.margin.top}
            width={dims.boundedWidth}
            height={plotBoundedHeight}
            formatDate={dFmt}
            maxIndex={lastClosedCandleIndex(data, lastCandleOpen)}
            length={askLength}
            onLengthChange={changeAskLength}
          />
        )}
        <FutureCandlesOverlay
          active={futureCandlesTool && activeTool === "futureCandles"}
          left={dims.margin.left}
          top={dims.margin.top}
          width={dims.boundedWidth}
          priceHeight={priceHeight}
          preview={futureCandlesActive ? futureCandles.preview : null}
          count={futureCandles.committedCount}
          disabled={replayState.armed || replayState.active}
          formatPrice={pFmt}
          randomized={futureCandles.settings.randomness > 0 || futureCandles.settings.wickPct > 0 || futureCandles.settings.volumeVariationPct > 0}
          onOpenSettings={() => setFutureCandlesSettingsOpen(true)}
          onReroll={futureCandles.reroll}
          onRemoveLast={futureCandles.removeLast}
          onClear={futureCandles.clear}
          onClose={() => handleToolClick("futureCandles")}
        />
        {futureCandles.selection && !futureSegmentEditOpen && (
          <FutureCandlesSelectionBar
            x={dims.margin.left + (zoomedXScale(futureCandles.selection.start) + zoomedXScale(futureCandles.selection.end + 1)) / 2}
            y={dims.margin.top + Math.max(44, Math.min(priceHeight, zoomedPriceScale(futureCandles.selection.high) - 10))}
            plotLeft={dims.margin.left}
            plotWidth={dims.boundedWidth}
            count={futureCandles.selection.count}
            totalPct={futureCandles.selection.totalPct}
            close={futureCandles.selection.close}
            formatPrice={pFmt}
            onEdit={() => setFutureSegmentEditOpen(true)}
            onReroll={() => futureCandles.regenerateSelected({ newDraw: true })}
            onDelete={futureCandles.deleteSelected}
            onClose={() => futureCandles.select(null)}
          />
        )}
        <FutureCandlesSegmentModal
          open={futureSegmentEditOpen && futureCandles.selection !== null}
          onClose={() => setFutureSegmentEditOpen(false)}
          count={futureCandles.selection?.count ?? 1}
          maxCount={Math.min(MAX_FUTURE_CANDLES_PER_SEGMENT, MAX_FUTURE_CANDLES_PER_SYMBOL - futureCandles.committedCount + (futureCandles.selection?.count ?? 0))}
          open0={futureCandles.selection?.open ?? 1}
          target={futureCandles.selection?.close ?? 1}
          settings={futureCandles.segmentSettings(futureCandles.selection?.index ?? 0)}
          formatPrice={pFmt}
          onChange={(change) => futureCandles.regenerateSelected(change)}
          onDelete={() => {
            // La séance de modification se termine d'abord (son étape d'annulation), puis la suppression a la sienne.
            futureCandles.endEdit();
            setFutureSegmentEditOpen(false);
            futureCandles.deleteSelected();
          }}
        />
        <FutureCandlesSettingsModal
          open={futureCandlesSettingsOpen}
          onClose={() => setFutureCandlesSettingsOpen(false)}
          settings={futureCandles.settings}
          onChange={futureCandles.setSettings}
          onReroll={futureCandles.reroll}
          count={futureCandles.committedCount}
          onClear={futureCandles.clear}
        />
        <CustomToolbarsLayer {...customToolbars.layerProps} plotWidth={dims.boundedWidth} plotLeft={dims.margin.left} plotBottom={dims.margin.bottom} />
        {showFloatingToolbar && (
          <FloatingDrawingToolbar
            style={floatingToolbarStyle}
            orientation={floatingToolbarOrientation}
            toolbarRef={floatingToolbarRef}
            startDrag={startFloatingToolbarDrag}
            showStyleControls={showToolbarStyleControls}
            color={toolbarColor}
            textColor={toolbarTextColor}
            strokeWidth={toolbarStrokeWidth}
            onColorChange={(color) => updateDrawingOrDefaultStyle({ color })}
            onTextColorChange={(textColor) => updateDrawingOrDefaultStyle({ textColor })}
            onStrokeWidthChange={(strokeWidth) => updateDrawingOrDefaultStyle({ strokeWidth })}
            // Style du trait (plein, tirets, pointillés) : sur le dessin sélectionné seulement.
            {...(() => {
              const sel = selectedDrawingId ? drawings.find((d) => d.id === selectedDrawingId) : undefined;
              if (!sel) return {};
              const current = sel.lineStyle ?? (sel.dashed ? "dashed" : "solid");
              return {
                lineStyle: current === "dashdot" ? "dashed" : current,
                onLineStyleChange: (lineStyle: "solid" | "dashed" | "dotted") => commitDrawings(drawings.map((d) => (d.id === sel.id ? { ...d, lineStyle } : d))),
                // Canal : marge d'erreur sur ses bords (bouton + % à sa droite).
                ...(CHANNEL_MARGIN_TYPES.has(sel.lineType ?? "")
                  ? {
                      channelMargin: { enabled: sel.channelMargin === true, pct: clampChannelMarginPct(sel.channelMarginPct) },
                      onChannelMarginChange: (patch: { enabled?: boolean; pct?: number }) =>
                        commitDrawings(
                          drawings.map((d) =>
                            d.id === sel.id
                              ? { ...d, ...(patch.enabled !== undefined ? { channelMargin: patch.enabled } : {}), channelMarginPct: patch.pct ?? clampChannelMarginPct(d.channelMarginPct) }
                              : d
                          )
                        ),
                    }
                  : {}),
              };
            })()}
            onOpenAlert={() => alertFlow.openFor(alertTarget)} hasAlert={alertFlow.selectedDrawingHasAlert}
            // Only with a drawing actually selected — the toolbar also shows for an armed tool
            // with nothing drawn yet, where there is nothing to delete. Same commit path the
            // Delete key takes (see useDrawingState), and the selection is cleared with it so the
            // toolbar doesn't linger over a drawing that no longer exists.
            angleLock={angleLock}
            onToggleAngleLock={() => setAngleLock((v) => !v)}
            timeframeLabel={(() => {
              const sel = drawings.find((d) => d.id === selectedDrawingId);
              return sel?.timeframe ? { text: drawingTimeframeLabel(sel.timeframe), shown: !sel.timeframeLabelHidden } : undefined;
            })()}
            styles={(() => {
              const sel = drawings.find((d) => d.id === selectedDrawingId) ?? null;
              const tool = sel ? toolKeyOf(sel) : activeTool;
              if (!tool) return undefined;
              // Dessin sélectionné : le style enregistré qu'il porte vraiment (même apparence), pas le style actif de
              // l'outil (celui des prochains tracés) ; aucun ne correspond : « Personnalisé ».
              const selStyle = sel ? styleOf(sel) : null;
              const matched = selStyle ? drawingStyles.presetsFor(tool).find((p) => sameStyle(p.style, selStyle)) : undefined;
              return {
                presets: drawingStyles.presetsFor(tool).map((p) => ({ id: p.id, name: p.name })),
                activeId: sel ? (matched?.id ?? null) : drawingStyles.activeFor(tool),
                ...(sel && !matched ? { customLabel: uiText("Personnalisé", "Custom", "Personalizado") } : {}),
                toolLabel: sel ? drawingToolMeta(sel).label : undefined,
                canSave: sel !== null,
                onSelect: (id: string | null) => {
                  const style = drawingStyles.select(tool, id);
                  if (sel) commitDrawings(drawings.map((d) => (d.id === sel.id ? withStyle(d, style) : d)));
                  // Le style choisi devient le dernier de l'outil ; « Défaut » l'oublie.
                  if (style) lastDrawingStyles.remember(tool, style);
                  else lastDrawingStyles.reset(tool);
                },
                onSave: (name: string) => {
                  if (sel) drawingStyles.saveNew(tool, name, styleOf(sel));
                },
                onOverwrite: (id: string) => {
                  if (sel) drawingStyles.overwrite(id, styleOf(sel));
                },
                onRename: drawingStyles.rename,
                onDelete: drawingStyles.remove,
              };
            })()}
            onToggleTimeframeLabel={() =>
              commitDrawings(drawings.map((d) => (d.id === selectedDrawingId ? { ...d, timeframeLabelHidden: !d.timeframeLabelHidden } : d)))
            }
            timeframeChoice={(() => {
              const sel = drawings.find((d) => d.id === selectedDrawingId);
              const options = (timeframes ?? []).flatMap((entry) => (isTimeframeGroup(entry) ? entry.options : [entry]));
              if (!timeframeMove || !sel?.timeframe || options.length < 2) return undefined;
              return {
                options,
                value: sel.timeframe,
                // Le dessin (ses points en date et prix ne bougent pas) appartient désormais à l'autre unité : son
                // étiquette et l'option « propre à l'unité » suivent. S'il disparaît de l'unité affichée (propre à son
                // unité, ou dessins des autres unités masqués), le graphique passe sur la nouvelle unité pour le garder
                // sous les yeux.
                onChange: (value: string) => {
                  commitDrawings(drawings.map((d) => (d.id === selectedDrawingId ? { ...d, timeframe: value } : d)));
                  if ((sel.timeframeOnly || timeframeScoped) && value !== timeframe && onTimeframeChange) onTimeframeChange(value);
                },
              };
            })()}
            timeframeOnly={drawings.find((d) => d.id === selectedDrawingId)?.timeframeOnly ?? false}
            onToggleTimeframeOnly={() =>
              commitDrawings(drawings.map((d) => (d.id === selectedDrawingId ? { ...d, timeframeOnly: !d.timeframeOnly } : d)))
            }
            deviationOn={drawings.find((d) => d.id === selectedDrawingId)?.deviationOn ?? false}
            onToggleDeviation={(() => {
              const sel = drawings.find((d) => d.id === selectedDrawingId);
              if (!sel || !supportsDeviation(sel)) return undefined;
              return () =>
                commitDrawings(
                  drawings.map((d) =>
                    d.id === selectedDrawingId ? { ...d, deviationOn: !d.deviationOn, deviation: d.deviation ?? defaultDeviation(d) } : d
                  )
                );
            })()}
            onOpenSettings={(() => {
              const sel = drawings.find((d) => d.id === selectedDrawingId);
              if (!sel) return undefined;
              return () => {
                setEditingId(sel.id);
                setDraft(sel);
              };
            })()}
            locked={drawings.find((d) => d.id === selectedDrawingId)?.locked ?? false}
            onToggleLock={
              selectedDrawingId !== null
                ? () => commitDrawings(drawings.map((d) => (d.id === selectedDrawingId ? { ...d, locked: !d.locked } : d)))
                : undefined
            }
            onDelete={
              selectedDrawingId !== null
                ? () => {
                    commitDrawings(drawings.filter((d) => d.id !== selectedDrawingId));
                    setSelectedDrawingId(null);
                  }
                : undefined
            }
            patternTags={(() => {
              const sel = drawings.find((d) => d.id === selectedDrawingId);
              if (!sel || !hasPatternTags(sel)) return undefined;
              const shown = patternTagsShown(sel);
              return {
                shown,
                onToggle: () => commitDrawings(drawings.map((d) => (d.id === sel.id ? withPatternTags(d, !shown) : d))),
              };
            })()}
            collapsed={floatingToolbarCollapsed}
            onCollapsedChange={setFloatingToolbarCollapsed}
          />
        )}
      </div>
      )}
      </div>
      {rightColumnProps && <ChartSidePaneColumn {...rightColumnProps} />}
      </div>
      <ChartStrategyHost
        panelProps={strategyPanelProps}
        scriptName={openStrategy?.name}
        view={strategyView}
        setView={setStrategyView}
        detachedWindow={detachedStrategyWindow}
        setDetachedWindow={setDetachedStrategyWindow}
        onRequestDetach={detachStrategyPanel}
        themeSource={mainRef.current?.closest(".lq-root") as HTMLElement | null}
      />

      {isMobileRail && !seasonalityOpen && toolsRail}

      <DaySeparatorsModal open={daySeparatorsSettingsOpen} onClose={() => setDaySeparatorsSettingsOpen(false)} settings={daySeparators} onChange={setDaySeparators} />
      {/* Mobile, outil de dessin armé : le zoom et le défilement dans le temps sont coupés (le doigt place les points).
          Sans repère visible, on pouvait croire le graphique bloqué ; la bannière le dit et permet d'en sortir. */}
      {placementActive && activeTool && (
        <div className="lq-chart__placement-banner" role="status">
          <span>
            <strong>{toolMetaForType(activeTool).label}</strong>
            {mobilePlacement.marker
              ? uiText(
                  " : glissez pour ajuster, touchez le graphique pour valider",
                  ": drag to adjust, tap the chart to confirm",
                  ": deslice para ajustar, toque el gráfico para validar",
                )
              : uiText(" : touchez le graphique pour placer le point, ou glissez pour l'ajuster", ": tap the chart to place the point, or drag to adjust it", ": toque el gráfico para colocar el punto, o deslice para ajustarlo")}
          </span>
          {mobilePlacement.marker && (
            <button type="button" className="lq-chart__placement-cancel lq-chart__placement-confirm" onClick={() => mobilePlacement.confirm()}>
              {uiText("Valider", "Confirm", "Validar")}
            </button>
          )}
          <button type="button" className="lq-chart__placement-cancel" onClick={() => cancelDrawingTool()}>
            {uiText("Annuler", "Cancel", "Cancelar")}
          </button>
        </div>
      )}
      {captureToast !== null && (
        <div className="lq-chart__capture-toast" role="status">
          {captureToast}
        </div>
      )}
      <ShortcutsModal open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
      {contextMenu !== null && (
        <ChartContextMenu
          x={contextMenu.menuX}
          y={contextMenu.menuY}
          bounds={contextMenu.bounds}
          onClose={() => setContextMenu(null)}
          items={contextMenuItems}
          onTargetChange={setMenuTarget}
        />
      )}

      {/* Own positioned ancestor is .lq-chart__main (sits outside .lq-chart__plot, which would
          otherwise confine it to the plot area alone) — "fills the whole chart" means
          header+plot together, same footprint as the native fullscreen overlay; not the side
          panel too, which isn't part of what this event happened on. Closing it also clears
          activeEventStack so the popover doesn't reappear once the replacing modal is dismissed. */}
      {eventModalOpen && activeEventStack && (
        <ChartEventTooltip
          events={activeEventStack.events}
          mode="modal"
          formatDate={dFmt}
          onClose={() => {
            setEventModalOpen(false);
            setActiveEventStack(null);
          }}
        />
      )}

      <ScriptRunnerHost
        scripts={scriptingState.scripts} data={data} indicators={indicators} fundamentals={fundamentals} barDepth={barDepth}
        symbol={symbol} quantData={quantData}
        ai={aiSend ? { send: aiSend, serverTools: ai?.serverTools ?? [] } : null}
        // Replay's own cutoff, so a script replays with the chart instead of always computing over
        // the whole history. The replay mask (drawReplayMask.ts) only *hides* what sits past the
        // cutoff on the main plot's canvas — enough for a series laid out along time, but not for
        // output whose shape is derived from the bars themselves (a profile), nor for a docked
        // column, which paints on a canvas of its own that the mask never covers.
        runUpToIndex={replayState.active ? replayState.cutoffIndex : null}
        lastCandleOpen={lastCandleOpen} availableTimeframes={flattenTimeframeValues(timeframes)}
        onOutput={(id, output) => {
          scriptingState.reportRunOutput(id, output);
          onScriptRunOutput?.(id, output);
        }}
        // Une alerte levée sur une bougie future (ou la bougie réelle fusionnée avec la projection) ne part pas : ce n'est
        // qu'un scénario.
        onAlert={onScriptAlert && projection.from !== null ? (event) => (event.barIndex < projection.from! ? onScriptAlert(event) : undefined) : onScriptAlert}
      />

      {objectTreeOpen && (
        <ObjectTreeModal
          open
          onClose={() => setObjectTreeOpen(false)}
          zones={buildObjectTreeZones()}
          onReorderItems={(_zoneId, orderedIds) => reorderLegendIndicators(orderedIds)}
          onReorderPanes={(orderedIds) => reorderPanesRef.current(orderedIds)}
        />
      )}

      <SketchHelpModal open={sketchHelpOpen} onClose={() => setSketchHelpOpen(false)} />
      <StableChartModals
        {...correlationSetup}
        draft={draft}
        setDraft={setDraft}
        editModalTab={editModalTab}
        setEditModalTab={setEditModalTab}
        closeEditModal={closeEditModal}
        saveEditModal={saveEditModal}
        deleteEditingDrawing={deleteEditingDrawing}
        duplicateEditingDrawing={duplicateEditingDrawing}
        valueAxisLabel={valueAxisLabel}
        defaultColor={defaultDrawingColor}
        defaultUpColor={upColorOverride ?? themeCandleColors.up}
        defaultDownColor={downColorOverride ?? themeCandleColors.down}
        drawingStyles={drawingStyles}
        codeViewer={codeViewer}
        closeIndicatorPicker={() => setSymbolSearchOpen(false)}
        indicatorTabEnabled={showIndicators || searchTab === "indicators"}
        searchTab={searchTab}
        onSearchTabChange={setSearchTab}
        infoKind={infoKind} setInfoKind={setInfoKind}
        infoTool={infoTool} setInfoTool={setInfoTool}
        showVolume={showVolume}
        setVolumePaneState={setVolumePaneState}
        addIndicator={addIndicator}
        customIndicators={customIndicators} addCustomIndicator={addCustomIndicator} symbolIsEquity={symbolIsEquity}
        communityIndicators={communityIndicators}
        hiddenIndicatorKinds={hiddenIndicatorKinds}
        addCommunityScript={scripts !== undefined ? scriptingState.addCommunityScript : undefined}
        scripts={scriptingState.scripts} toggleScriptEnabled={scriptingState.toggleScriptEnabled}
        scriptPlacements={scriptPlacements}
        runningScriptIds={scriptingState.runningScriptIds}
        onEditScript={onEditScript} onCreateScript={onCreateScript} onDeleteScript={onDeleteScript}
        onCreateStrategyFromIndicator={onCreateStrategyFromIndicator}
        favoriteIndicatorIds={favoriteIndicatorIds}
        recentIndicatorIds={recentIndicatorIds}
        onIndicatorUsed={onIndicatorUsed}
        toggleFavoriteIndicator={toggleFavoriteIndicator}
        setScriptParamValue={scriptingState.setScriptParamValue}
        indicatorsManagerOpen={indicatorsManagerOpen}
        setIndicatorsManagerOpen={setIndicatorsManagerOpen}
        indicators={indicators} commitIndicators={commitIndicators}
        ownPaneIndicators={ownPaneIndicators}
        futureSegments={futureSegmentList}
        onFutureSegmentSettings={(index: number) => {
          setIndicatorsManagerOpen(false);
          futureCandles.select(index);
          setFutureSegmentEditOpen(true);
        }}
        onFutureSegmentDelete={futureCandles.deleteAt}
        onFutureSegmentsClear={futureCandles.clear}
        volumeVisible={volumeVisible}
        visibleDrawings={visibleDrawings}
        setEditingId={setEditingId}
        commitDrawings={commitDrawings}
        drawings={drawings}
        openIndicatorSettings={openIndicatorSettings}
        removeIndicator={removeIndicator}
        editingIndicatorId={editingIndicatorId}
        indicatorDraft={indicatorDraft}
        setIndicatorDraft={setIndicatorDraft}
        updateIndicatorStyleRules={updateIndicatorStyleRules}
        indicatorTemplates={indicatorTemplates.templates}
        saveIndicatorTemplate={indicatorPresets ? indicatorTemplates.save : undefined}
        deleteIndicatorTemplate={indicatorPresets ? indicatorTemplates.remove : undefined}
        closeIndicatorSettings={closeIndicatorSettings}
        deleteEditingIndicator={deleteEditingIndicator}
        saveIndicatorSettings={saveIndicatorSettings}
        pickerTargetPane={indicatorPickerOpen ? pickerTargetPane : null}
        addOnPane={addIndicatorOnPane}
        settingsOpen={settingsOpen} setSettingsOpen={setSettingsOpen} settingsPage={settingsPage} settingsExit={settingsExit}
        volumeOverlay={volumeOverlay} setVolumeOverlay={setVolumeOverlay}
        priceSettingsOpen={priceSettingsOpen} setPriceSettingsOpen={setPriceSettingsOpen}
        watermark={watermark} setWatermark={setWatermark} watermarkAvailable={Boolean(symbol)}
        {...(customWatermarkSettings ? { customWatermark, setCustomWatermark, onPositionCustomWatermark: () => setCustomWatermarkPositioning(true) } : {})}
        timeframeLabelOf={drawingTimeframeLabel}
        symbolInfoHidden={symbolInfoHidden} setSymbolInfoHidden={setSymbolInfoHidden}
        candleColorRules={candleColorRules} setCandleColorRules={setCandleColorRules}
        showCandleColorRules={showCandleColorRules} candleRuleIndicators={combinedIndicators}
        showAreaFills={showAreaFills}
        showPaneOverlay={showPaneOverlay}
        chartStyle={chartStyle} setChartStyle={setChartStyle}
        styleTemplates={styleTemplates} setStyleTemplates={setStyleTemplates}
        advancedAppearance={advancedAppearance} fontSizeSettings={fontSizeSettings} livePrice={livePrice}
        mobileLayout={isNarrowLayout} layoutOverride={layoutOverride} setLayoutOverride={setLayoutOverride}
        chartDisplayMode={chartDisplayMode} setChartDisplayMode={setChartDisplayMode} onChartDisplayModeChange={onChartDisplayModeChange}
        closePulseVisible={closePulseVisible} setClosePulseVisible={setClosePulseVisible}
        upColorOverride={upColorOverride} setUpColorOverride={setUpColorOverride}
        downColorOverride={downColorOverride}
        setDownColorOverride={setDownColorOverride}
        yAutoScalingState={yAutoScalingState}
        setYAutoScalingState={(on: boolean) => {
          setYAutoScalingState(on);
          // Activé : repart tout de suite sur les bougies visibles, même après un réglage à la main.
          resetYAxis();
        }}
        onYAutoScalingChange={onYAutoScalingChange}
        priceScaleMode={priceScaleMode}
        setPriceScaleMode={setPriceScaleMode}
        futureZoneVisible={futureZoneVisible} setFutureZoneVisible={setFutureZoneVisible}
        pastZoneVisible={pastZoneVisible} setPastZoneVisible={setPastZoneVisible}
        eventKinds={eventKinds}
        hiddenEventKinds={hiddenEventKinds}
        setHiddenEventKinds={setHiddenEventKinds}
        volumeSettingsOpen={volumeSettingsOpen}
        setVolumeSettingsOpen={setVolumeSettingsOpen}
        volumeUpColorOverride={volumeUpColorOverride}
        setVolumeUpColorOverride={setVolumeUpColorOverride}
        volumeDownColorOverride={volumeDownColorOverride}
        setVolumeDownColorOverride={setVolumeDownColorOverride}
        symbolSearchOpen={symbolSearchOpen}
        setSymbolSearchOpen={setSymbolSearchOpen}
        symbolSearchMode={symbolSearchMode}
        {...(aiInSearch && ai
          ? {
              ai: {
                onAsk: (text: string) => void assistant.ask(text),
                busy: assistant.busy,
                panel: (
                  <AiPanel
                    open
                    onClose={() => setSymbolSearchOpen(false)}
                    chart={aiChart}
                    send={aiSend ?? null}
                    symbols={ai.symbols ?? []}
                    assistant={assistant}
                    draft={aiDraft}
                    onDraftChange={setAiDraft}
                    chrome="bare"
                    embedded
                  />
                ),
              },
            }
          : {})}
        symbolSearchQuery={symbolSearchQuery}
        setSymbolSearchQuery={setSymbolSearchQuery}
        symbolSearchCategory={symbolSearchCategory}
        setSymbolSearchCategory={setSymbolSearchCategory}
        symbolSearchResults={symbolSearchResults}
        symbolSearchPending={symbolSearchPending}
        symbolLists={symbolLists}
        recentSymbols={recentSymbols}
        onAddToSymbolList={onAddToSymbolList}
        onRemoveFromSymbolList={onRemoveFromSymbolList}
        onCreateSymbolList={onCreateSymbolList}
        favoriteSymbolIds={favoriteSymbolIds}
        toggleFavoriteSymbol={toggleFavoriteSymbol}
        onSymbolSelect={onSymbolSelect}
        onAddSymbolOverlay={onAddSymbolOverlay}
        symbolOverlays={symbolOverlays}
        addingOverlaySymbols={addingOverlaySymbols}
        handleAddSymbolOverlay={handleAddSymbolOverlay}
        removeSymbolOverlay={removeSymbolOverlay}
        replaceOverlay={symbolSearchReplaceId ? (symbolOverlays.find((d) => d.id === symbolSearchReplaceId) ?? null) : null}
        handleReplaceSymbolOverlay={handleReplaceSymbolOverlay}
        symbol={symbol} timeframe={timeframe}
        {...alertFlow.modalProps}
        overlayIndicators={overlayIndicators} paneIndicators={ownPaneIndicators} indicatorLabel={indicatorLabel}
        soundOptions={alertSoundOptions} onCreate={onCreateAlert} onPlaySound={onPlaySound ?? playAlertSound} onSave={onUpdateAlert} onDeleteAlert={onDeleteAlert}
        phoneNotification={alertPhoneNotification}
      />
      </div>

      {sidePanel && sidePanelState.open && (
        <ChartSidePanel panelRef={sidePanelState.panelRef} widthPx={sidePanelState.widthPx} startResize={sidePanelState.startResize}>
          {sidePanel}
        </ChartSidePanel>
      )}

      {/* Outside `.lq-chart__main`, beside the docked side panel: the assistant is a column of the
          chart row, so flexbox hands the plot whatever width is left and every measurement
          downstream picks up the narrower box for free — the same arrangement `sidePanel` uses. */}
      {ai && (() => {
        const aiHost = (
        <AiHost
          panelProps={{
            open: aiOpen,
            onClose: () => setAiOpen(false),
            chart: aiChart,
            send: aiSend ?? null,
            symbols: ai.symbols ?? [],
            assistant,
            draft: aiDraft,
            onDraftChange: setAiDraft,
          }}
          view={aiView}
          setView={setAiView}
          detachedWindow={detachedAiWindow}
          setDetachedWindow={setDetachedAiWindow}
          onRequestDetach={detachAiPanel}
          themeSource={mainRef.current?.closest(".lq-root") as HTMLElement | null}
          // Dans un espace de travail sur ordinateur (aiPortalTarget), jamais le volet mobile : une fenêtre étroite (deux
          // côte à côte, l'assistant ouvert) faisait basculer l'assistant hors de sa colonne, qui se vidait, rendait leur
          // largeur aux fenêtres… et l'affichage oscillait.
          mobile={isNarrowLayout && !aiPortalTarget}
        />
        );
        return aiPortalTarget && aiView === "docked" ? createPortal(aiHost, aiPortalTarget) : aiHost;
      })()}
      </IndicatorHelpProvider>
      </ChartStyleDefaultsContext.Provider>
      </ThemedColorContext.Provider>
    </div>
  );
}
