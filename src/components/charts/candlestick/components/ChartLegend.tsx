import { UNAVAILABLE_FOR_SYMBOL, unavailableForSymbol } from "../equityOnly";
import { isPriceOverlay } from "../attachedIndicators";
import "./IndicatorLegendHandle.css";
import type { IndicatorInfoTarget } from "../interfaces/IndicatorInfoTarget.interface";
import { IndicatorHelpButton, useOpenIndicatorHelp } from "./IndicatorHelp";
import { hasIndicatorHelp } from "../indicatorHelp";
import { scriptIdFromIndicatorId, infoTargetFor } from "../scripting/scriptOutputToCustomIndicatorDef";
import type { Dispatch, MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent, ReactNode, SetStateAction } from "react";
import { useLegendIndicatorDrag } from "../hooks/useLegendIndicatorDrag";
import { useMemo, useRef, useState } from "react";
import { Popover } from "../../../forms/Popover";
import { StarIcon, ActivityIcon, CodeIcon, CopyIcon, EyeIcon, EyeOffIcon, TrashIcon, SettingsIcon, AlarmClockIcon, ChevronUpIcon, ChevronDownIcon, CursorArrowIcon, MoreHorizontalIcon, InfoIcon, LayersIcon, MaximizeIcon, MinimizeIcon, TagIcon } from "../../../icons";
import type { Candle } from "../interfaces/Candle.interface";
import type { Indicator } from "../interfaces/Indicator.interface";
import type { ChartStyleSettings } from "../chartStyle";
import type { OverlayDataPoint, TrendLineDrawing } from "../interfaces/TrendLineDrawing.interface";
import { CHART_DISPLAY_MODES, type ChartDisplayModeDef } from "../chartModes";
import { volumeLabel } from "../indicatorLanguage";
import { uiLocale, uiText } from "../uiText";
import { instrumentPriceDecimals, priceFormatterFor } from "../instrumentPrecision";
import { Modal } from "../../../primitives/Modal";

/** A comparison overlay's own quote at `at` (the hovered candle, else the last one): its last point
 *  on or before that date — the overlay keeps its own trading hours, so an exact date match is the
 *  exception, not the rule — and the move from the point before it, in the overlay's *own* price
 *  units, not the rebased ones the plot uses. Null when the overlay's history starts after `at`.
 *  `series` must be sorted by date (see `sortedOverlaySeries` in ChartLegend). */
function overlayQuoteAt(series: OverlayDataPoint[], at: Date) {
  const t = at.getTime();
  let lo = 0;
  let hi = series.length - 1;
  let found = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (series[mid].date.getTime() <= t) {
      found = mid;
      lo = mid + 1;
    } else hi = mid - 1;
  }
  if (found < 0) return null;
  const point = series[found];
  const prevClose = found > 0 ? series[found - 1].value : (point.open ?? point.value);
  const delta = point.value - prevClose;
  const deltaPct = prevClose !== 0 ? (delta / prevClose) * 100 : 0;
  const hasOHLC = point.open !== undefined && point.high !== undefined && point.low !== undefined;
  return { point, hasOHLC, delta, deltaPct, sign: delta >= 0 ? "+" : "" };
}

/** Un clic sur la ligne d'un indicateur la sélectionne, sauf sur l'un de ses boutons (œil, code, aide, corbeille, menu
 *  « … » et ses entrées) : ceux-là gardent leur propre action. */
export function legendClickSelects(target: Pick<Element, "closest"> | null): boolean {
  return !target?.closest(".lq-chart__indicator-legend-actions, button, [role='menu'], [role='menuitem']");
}

export interface ChartLegendProps {
  /** Menu « … » et plein écran au bout de la ligne du symbole (panneau des prix). Absent : ni l'un ni l'autre. */
  priceMenu?: PricePaneMenuProps;
  /** Réglages « Ligne d'état » des paramètres (symbole, description, OHLC, variation, volume, valeurs et titres des
   *  indicateurs). Absent : la légende d'avant ces réglages. */
  statusLine?: ChartStyleSettings;
  /** Formate le volume de la ligne d'état (`legendVolume`). */
  vFmt?: (value: number) => string;
  /** Valeur(s) d'un indicateur à la bougie de la légende, pour `legendIndicatorValues`. */
  indicatorLegendValue?: (indicator: Indicator) => string | null;
  /** Voir `CandlestickChartProps.symbolIsEquity` : false, un indicateur réservé aux actions dit « Indisponible pour ce
   *  symbole » à la place de sa valeur. */
  symbolIsEquity?: boolean;
  dims: { margin: { top: number; left: number } };
  /** The price plot's own height, which caps how tall the indicator list may grow (see
   *  `.lq-chart__indicator-legend`). */
  priceHeight: number;
  symbol: string | undefined;
  symbolSearch: boolean;
  /** Voir `CandlestickChartProps.onSymbolClick` : le nom devient un bouton qui appelle l'hôte. */
  onSymbolClick?: () => void;
  /** Voir `CandlestickChartProps.symbolClickActive`. */
  symbolClickActive: boolean;
  setSymbolSearchOpen: (open: boolean) => void;
  setSettingsOpen: (open: boolean) => void;
  currentModeEntry: ChartDisplayModeDef;
  /** Absent : graphique sans bougies (`emptyLabel`), la ligne n'affiche alors ni OHLC ni variation. */
  ohlcCandle: Candle | undefined;
  ohlcDelta: number;
  ohlcDeltaPct: number;
  ohlcSign: string;
  /** Narrow/phone layout (see CandlestickChart's own `isNarrowLayout`). Splits this header in two:
   *  `SYMBOLE · <type>` on the first line, the quote on a second one below it — and that quote
   *  drops to close + change + percent, since O/H/L/C plus all three of those never fitted on a
   *  phone's width and simply ran off the edge of the plot. */
  mobile: boolean;
  pFmt: (value: number) => string;
  showIndicators: boolean;
  overlayIndicators: Indicator[];
  /** Glisser-déposer d'une ligne d'indicateur dans la liste : l'ordre voulu (ids des lignes, de haut en bas). Absent :
   *  pas de glisser. Seules les lignes de `reorderableIndicatorIds` se déplacent. */
  onReorderIndicators?: (orderedIds: string[]) => void;
  reorderableIndicatorIds?: ReadonlySet<string>;
  /** Liste des indicateurs repliée (chevron « ‹ » sous la liste) : il ne reste qu'un bouton « › N » qui la redéplie ; le
   *  symbole et l'OHLC restent. Contrôlé par le graphique, qui le garde avec la disposition des panneaux. Absent : la
   *  légende le tient elle-même. */
  legendCollapsed?: boolean;
  onToggleLegendCollapsed?: () => void;
  /** Volume affiché sur le graphique des prix : sa ligne dans la légende (nom, valeur, masquer, paramètres, retirer). */
  volumeOverlay?: { value: string | null; hidden: boolean; toggleHidden: () => void; openSettings: () => void; remove: () => void };
  indicators: Indicator[];
  defaultIndicatorColor: (index: number) => string;
  openIndicatorSettings: (id: string) => void;
  setHoveredIndicatorId: Dispatch<SetStateAction<string | null>>;
  /** Which indicator is hovered right now, from *either* surface — this legend, or the line itself
   *  on the plot (see `useDrawingInteractions`' own `onHoveredIndicatorChange`). One piece of state
   *  for one fact, so pointing at a curve and pointing at its name light up the same row. */
  /** Ligne symbole · type · OHLC masquée (clic droit « Masquer ces informations »). */
  symbolInfoHidden?: boolean;
  /** Unité de temps affichée, en court (« 1h »), à côté du nom du symbole. */
  timeframeLabel?: string | null;
  /** Étoile au survol de la ligne du symbole : l'ajoute à (ou le retire de) la liste des favoris. */
  symbolFavorite?: { on: boolean; toggle: () => void };
  /** Œil au survol de la ligne du symbole : masque ou affiche tous les indicateurs du graphique. */
  indicatorsVisibility?: { allHidden: boolean; toggle: () => void };
  hoveredIndicatorId: string | null;
  /** L'indicateur sélectionné sur le graphique (clic sur l'une de ses lignes, ou sur son nom ici) : sa ligne de légende
   *  est mise en évidence (fond teinté de sa couleur, pastille). */
  selectedIndicatorId?: string | null;
  /** Clic sur le nom (ou une zone neutre) de la ligne d'un indicateur : le sélectionne sur le graphique, comme un clic
   *  sur sa courbe. Les boutons de la ligne (œil, code, aide, corbeille, menu) gardent leur action. Absent : rien. */
  onSelectIndicator?: (id: string) => void;
  indicatorLabel: (indicator: Indicator) => string;
  toggleIndicatorHidden: (id: string) => void;
  /** Change des réglages d'un indicateur depuis son menu « … » (bascules rapides, ex. étiquettes du Supertrend). Absent : pas de bascule. */
  patchIndicator?: (id: string, patch: Partial<Indicator>) => void;
  /** Réaffiche la légende d'un indicateur masquée par le menu contextuel (`Indicator.legendHidden`). */
  onToggleIndicatorLegend?: (id: string) => void;
  removeIndicator: (id: string) => void;
  /** « Copier » du menu « … » d'un indicateur : le met de côté, Ctrl/Cmd+V en colle une copie (comme Ctrl/Cmd+C au
   *  survol de sa ligne). Absent : pas d'entrée « Copier ». */
  copyIndicator?: (id: string) => void;
  /** Indicator ids that currently have at least one alert (see `useAlertFlow`) — drives the
   *  bell's active state so it stays visible even while the row isn't hovered, same
   *  "icon next to it once an alert exists" treatment the drawing toolbar's own bell gets. */
  alertedIndicatorIds: Set<string>;
  onOpenIndicatorAlert: (indicator: Indicator) => void;
  /** Opens the same "how it works" info modal the indicator picker's own info icon already
   *  does (see IndicatorModals) — this row's own equivalent for an indicator that's already
   *  active, so its explanation stays one click away without going back through the picker. */
  onOpenIndicatorInfo: (target: IndicatorInfoTarget) => void;
  /** Opens the source behind this indicator — its own script for a scripted one, the script that
   *  would reproduce it for a built-in. */
  onOpenIndicatorCode: (indicator: Indicator) => void;
  /** Whether there is any source to show. A kind that detects its own structure by looking at bars
   *  on both sides of a pivot has none, and gets no button rather than one that opens nothing. */
  hasIndicatorCode: (indicator: Indicator) => boolean;
  /** Scripts currently declaring `@strategy`. Their legend rows get a tester toggle — the only way
   *  back once its panel has been closed, and the reason closing it is safe to do. */
  strategyScriptIds: string[];
  /** Which strategy's tester is showing, so its own row can read as pressed. */
  openStrategyId: string | null;
  onToggleStrategyPanel: (scriptId: string) => void;
  symbolOverlays: TrendLineDrawing[];
  drawings: TrendLineDrawing[];
  commitDrawings: (drawings: TrendLineDrawing[]) => void;
  drawingLabel: (drawing: TrendLineDrawing) => string;
  setHoveredDrawingId: Dispatch<SetStateAction<string | null>>;
  setEditingId: Dispatch<SetStateAction<string | null>>;
  setDraft: Dispatch<SetStateAction<TrendLineDrawing | null>>;
  setEditModalTab: (tab: "coords" | "text" | "style") => void;
  removeSymbolOverlay: (ticker: string) => void;
  /** « Object tree » du menu « … » d'un indicateur : ouvre l'arborescence des objets du graphique (ObjectTreeModal).
   *  Absent : pas d'entrée. */
  onOpenObjectTree?: () => void;
  /** Clic sur le nom d'un symbole comparé : recherche d'un autre symbole pour le remplacer (absent : nom
   *  non cliquable, l'application ne fournit pas de données à comparer). */
  onReplaceOverlaySymbol?: (drawingId: string) => void;
}

/** Symbol/chart-type label + live OHLC readout, then the indicator legend right below it — one
 *  shared top-left column instead of two independently-positioned corners, so neither has to
 *  guess the other's height to avoid overlapping it. Under `mobile` the first of those two is
 *  itself two lines, and its readout shrinks to a close/change/percent quote — see that prop's
 *  own doc. Purely presentational; every interaction is a callback prop. */
export function ChartLegend({
  dims,
  priceHeight,
  symbol,
  symbolSearch,
  onSymbolClick,
  symbolClickActive,
  setSymbolSearchOpen,
  setSettingsOpen: _setSettingsOpen,
  currentModeEntry: _currentModeEntry,
  ohlcCandle,
  ohlcDelta,
  ohlcDeltaPct,
  ohlcSign,
  mobile,
  pFmt,
  showIndicators,
  overlayIndicators,
  legendCollapsed,
  onToggleLegendCollapsed,
  volumeOverlay,
  indicators,
  defaultIndicatorColor,
  openIndicatorSettings,
  setHoveredIndicatorId,
  symbolInfoHidden = false,
  timeframeLabel,
  symbolFavorite,
  indicatorsVisibility,
  statusLine,
  vFmt,
  indicatorLegendValue,
  symbolIsEquity,
  hoveredIndicatorId,
  selectedIndicatorId = null,
  onSelectIndicator,
  indicatorLabel,
  toggleIndicatorHidden,
  patchIndicator,
  onToggleIndicatorLegend,
  removeIndicator,
  copyIndicator,
  alertedIndicatorIds,
  onOpenIndicatorAlert,
  onOpenIndicatorCode,
  hasIndicatorCode,
  strategyScriptIds,
  openStrategyId,
  onToggleStrategyPanel,
  symbolOverlays,
  drawings,
  commitDrawings,
  drawingLabel,
  setHoveredDrawingId,
  setEditingId,
  setDraft,
  setEditModalTab,
  removeSymbolOverlay,
  onReplaceOverlaySymbol,
  onOpenIndicatorInfo,
  onReorderIndicators,
  reorderableIndicatorIds,
  onOpenObjectTree,
  priceMenu,
}: ChartLegendProps) {
  const infoAction = useIndicatorInfoAction(onOpenIndicatorInfo);
  // Glisser-déposer des lignes d'indicateurs, comme les symboles de la liste de surveillance : la ligne saisie suit le
  // pointeur (au-delà de quelques pixels : un simple clic reste un clic), un trait montre où elle tombera, l'ordre ne
  // change qu'au relâchement.
  const legendDrag = useLegendIndicatorDrag(
    overlayIndicators.filter((ind) => reorderableIndicatorIds?.has(ind.id) ?? false).map((ind) => ind.id),
    onReorderIndicators,
  );
  const lineModeEntry = CHART_DISPLAY_MODES.find((m) => m.mode === "line")!;
  // Symbole comparé dont la fenêtre « Mode d'affichage » est ouverte (clic sur son mode dans la légende).
  const [modeFor, setModeFor] = useState<string | null>(null);
  const modeDrawing = modeFor ? symbolOverlays.find((d) => d.id === modeFor) : undefined;
  const modeHasOHLC = (modeDrawing?.overlayData?.length ?? 0) > 0 && modeDrawing!.overlayData!.every((p) => p.open !== undefined && p.high !== undefined && p.low !== undefined);
  // Liste repliée : tenue par le graphique quand il la fournit (gardée avec la disposition), sinon ici.
  const [ownFolded, setOwnFolded] = useState(false);
  const legendFolded = legendCollapsed ?? ownFolded;
  const toggleLegendFolded = onToggleLegendCollapsed ?? (() => setOwnFolded((folded) => !folded));
  // Compared symbols first, indicators after: a symbol is a series of its own, on the same footing
  // as the main one right above, and an indicator added afterwards must not end up between them.
  const legendNames = [...(volumeOverlay ? [volumeLabel()] : []), ...symbolOverlays.map((dr) => drawingLabel(dr)), ...overlayIndicators.map((ind) => indicatorLabel(ind))];
  // Each overlay's series sorted once per change of the overlays, not on every hover move.
  const sortedOverlaySeries = useMemo(
    () => new Map(symbolOverlays.map((dr) => [dr.id, [...(dr.overlayData ?? [])].sort((a, b) => a.date.getTime() - b.date.getTime())])),
    [symbolOverlays],
  );
  const legendEntryCount = legendNames.length;
  // Ligne d'état : chaque partie masquable (réglages « Ligne d'état »), par défaut comme avant.
  const showSymbol = statusLine?.legendSymbol !== false;

  const showOhlc = statusLine?.legendOhlc !== false;
  const showChange = statusLine?.legendChange !== false;
  const showVolume = statusLine?.legendVolume === true && typeof ohlcCandle?.volume === "number";
  const showIndicatorValues = statusLine?.legendIndicatorValues === true && indicatorLegendValue !== undefined;
  const showIndicatorTitles = statusLine?.legendIndicatorTitles !== false;
  return (
    <div
      className={["lq-chart__plot-topleft", priceMenu?.collapsed && "lq-chart__plot-topleft--price-collapsed"].filter(Boolean).join(" ")}
      // `--lq-chart-price-height` is what caps the indicator list at half the plot (see
      // .lq-chart__indicator-legend) — passed as a custom property rather than an inline
      // max-height so the "half" lives in the stylesheet with the rest of the rule.
      style={{ top: dims.margin.top + 6, left: dims.margin.left + 6, ["--lq-chart-price-height" as string]: `${priceHeight}px` }}
    >
      <div className={["lq-chart__symbol-info", mobile && "lq-chart__symbol-info--stacked"].filter(Boolean).join(" ")} hidden={symbolInfoHidden}>
        {/* Its own hoverable zone (background on hover) only once `symbolSearch` opts in —
            otherwise `symbol` still renders, just as inert text, same as before this
            existed. Double-click only (not single), matching the chart-type label right
            next to it — deliberately NOT also wired to onClick: Modal's own overlay closes
            on click, covering the full viewport once open, so a single click that opened it
            would leave the *second* click of the same double-click gesture landing on that
            overlay instead of this button, closing the modal again immediately. */}
        {/* An host that picks the symbol itself (`onSymbolClick`, see ChartWorkspace) comes first:
            a single click is enough here, since what it opens is not a modal whose overlay would
            catch the second click of a double-click (see just below) — a double-click is two
            clicks, both harmless. The double-click itself stops here, so it never reaches the
            plot underneath. The cursor icon only shows on hover, focus, or while pressed. */}
        {symbol && showSymbol &&
          (onSymbolClick ? (
            <button
              type="button"
              className={[
                "lq-chart__symbol-info-name",
                "lq-chart__symbol-info-name--clickable",
                "lq-chart__symbol-info-name--pick",
                symbolClickActive && "lq-chart__symbol-info-name--active",
              ]
                .filter(Boolean)
                .join(" ")}
              onClick={onSymbolClick}
              onDoubleClick={(e) => e.stopPropagation()}
              aria-label={uiText(`Changer le symbole de cette fenêtre (${symbol})`, `Change this window's symbol (${symbol})`, `Cambiar el símbolo de esta ventana (${symbol})`)}
              title={uiText("Changer le symbole de cette fenêtre", "Change this window's symbol", "Cambiar el símbolo de esta ventana")}
            >
              <span>{symbol}</span>
              <CursorArrowIcon size={11} className="lq-chart__symbol-info-pick-icon" aria-hidden="true" />
            </button>
          ) : symbolSearch ? (
            <button
              type="button"
              className="lq-chart__symbol-info-name lq-chart__symbol-info-name--clickable"
              onDoubleClick={() => setSymbolSearchOpen(true)}
              aria-label={uiText("Rechercher un symbole", "Search for a symbol", "Buscar un símbolo")}
              title={uiText("Double-clic : rechercher un symbole", "Double-click: search for a symbol", "Doble clic: buscar un símbolo")}
            >
              {symbol}
            </button>
          ) : (
            <span className="lq-chart__symbol-info-name">{symbol}</span>
          ))}
        {timeframeLabel && showSymbol && <span className="lq-chart__symbol-info-tf">{timeframeLabel}</span>}
        {/* Au survol de la ligne : favori, affichage des indicateurs, puis le menu du panneau des prix. */}
        {(symbolFavorite || indicatorsVisibility || priceMenu) && (
          <span className="lq-chart__symbol-info-actions">
            {symbolFavorite && symbol && (
              <button
                type="button"
                className={["lq-chart__symbol-info-action", symbolFavorite.on && "lq-chart__symbol-info-action--on"].filter(Boolean).join(" ")}
                onClick={symbolFavorite.toggle}
                aria-pressed={symbolFavorite.on}
                aria-label={symbolFavorite.on ? uiText(`Retirer ${symbol} des favoris`, `Remove ${symbol} from favorites`, `Quitar ${symbol} de favoritos`) : uiText(`Ajouter ${symbol} aux favoris`, `Add ${symbol} to favorites`, `Añadir ${symbol} a favoritos`)}
                title={symbolFavorite.on ? uiText("Retirer des favoris", "Remove from favorites", "Quitar de favoritos") : uiText("Ajouter aux favoris", "Add to favorites", "Añadir a favoritos")}
              >
                <StarIcon size={13} />
              </button>
            )}
            {indicatorsVisibility && (
              <button
                type="button"
                className="lq-chart__symbol-info-action"
                onClick={indicatorsVisibility.toggle}
                aria-pressed={indicatorsVisibility.allHidden}
                aria-label={indicatorsVisibility.allHidden ? uiText("Afficher les indicateurs", "Show indicators", "Mostrar indicadores") : uiText("Masquer les indicateurs", "Hide indicators", "Ocultar indicadores")}
                title={indicatorsVisibility.allHidden ? uiText("Afficher les indicateurs", "Show indicators", "Mostrar indicadores") : uiText("Masquer les indicateurs", "Hide indicators", "Ocultar indicadores")}
              >
                {indicatorsVisibility.allHidden ? <EyeOffIcon size={13} /> : <EyeIcon size={13} />}
              </button>
            )}
            {priceMenu && <PricePaneActions {...priceMenu} label={symbol ?? uiText("Prix", "Price", "Precio")} />}
          </span>
        )}
        {/* Same element, same up/down colour and same tabular figures either way — only how much
            of the candle it spells out changes. The `--stacked` modifier on the row above is what
            actually breaks the line (a full-width flex basis, see charts-shared.css); this span
            stays a plain sibling of the symbol and the mode label rather than moving into a
            wrapper of its own, so nothing about the desktop row's own baseline alignment shifts. */}
        {ohlcCandle && (
        <span className={["lq-chart__symbol-info-ohlc", ohlcDelta >= 0 ? "lq-chart__symbol-info-ohlc--up" : "lq-chart__symbol-info-ohlc--down"].join(" ")}>
          {mobile ? (
            <>
              {showOhlc && <>{pFmt(ohlcCandle.close)} </>}
              {showChange && (
                <span className="lq-chart__ohlc-change">
                  {ohlcSign}
                  {pFmt(ohlcDelta)} ({ohlcSign}
                  {ohlcDeltaPct.toFixed(2)}%)
                </span>
              )}
            </>
          ) : (
            <>
              {showOhlc && (
                <>
                  <span className="lq-chart__ohlc-k">O</span> {pFmt(ohlcCandle.open)} <span className="lq-chart__ohlc-k">H</span> {pFmt(ohlcCandle.high)}{" "}
                  <span className="lq-chart__ohlc-k">L</span> {pFmt(ohlcCandle.low)} <span className="lq-chart__ohlc-k">C</span> {pFmt(ohlcCandle.close)}{" "}
                </>
              )}
              {showChange && (
                <span className="lq-chart__ohlc-change">
                  {ohlcSign}
                  {pFmt(ohlcDelta)} ({ohlcSign}
                  {ohlcDeltaPct.toFixed(2)}%)
                </span>
              )}
            </>
          )}
          {showVolume && <> V {(vFmt ?? String)(ohlcCandle.volume!)}</>}
        </span>
        )}
      </div>
      {/* Price-overlay indicators (SMA/EMA/WMA/VWAP/Bollinger) only — "own"-pane ones
          (RSI/CHOP/MACD) already get their own pane header with the same
          gear/trash/collapse actions, and don't belong on top of the price section they're
          not even plotted on. Filtering unconditionally on `indicators` here used to list
          every indicator regardless of `pane`, which put RSI/CHOP/MACD's labels in this
          corner overlapping the OHLC readout above them — and made their "eye" button here a
          silent no-op, since an own-pane indicator's visibility reads `paneCollapsed`, not
          `hidden` (see `Indicator.hidden`'s own doc comment). */}
      {!priceMenu?.collapsed && ((showIndicators && overlayIndicators.length > 0) || symbolOverlays.length > 0 || volumeOverlay) && (
      <>
      <div className={["lq-chart__indicator-legend", legendFolded && "lq-chart__indicator-legend--folded"].filter(Boolean).join(" ")}>
        {/* Symbol-comparison overlays (see onAddSymbolOverlay) — same legend, same hover-
            revealed eye/trash/gear actions as a price-overlay indicator's own entry above,
            but wired to the drawing this one actually is: the gear/double-click open its
            edit modal (Style tab only, see there), the eye toggles its own `hidden` field,
            the trash removes it from `drawings` directly (no confirmation round-trip through
            the app needed, unlike adding one — removing never needs new data). Hovering it
            also sets `hoveredDrawingId`, the same state a mouse actually over its line on the
            canvas would — so the line highlights while its legend entry is hovered, and
            Suppr/Retour arrière removes it from here too, exactly like hovering the line
            itself would. */}
        {symbolOverlays.map((dr) => {
          const quote = ohlcCandle ? overlayQuoteAt(sortedOverlaySeries.get(dr.id) ?? [], ohlcCandle.date) : null;
          // Cours du symbole comparé à sa propre précision (EUR/USD 1,0612 à côté d'une action à 2 décimales).
          const oFmt = priceFormatterFor(instrumentPriceDecimals({ symbol: dr.overlaySymbol ?? dr.overlaySymbolName, price: quote?.point.value }), uiLocale());
          const overlayModeEntry = CHART_DISPLAY_MODES.find((m) => m.mode === (dr.overlayDisplayMode ?? "line")) ?? lineModeEntry;
          return (
          <div
            key={dr.id}
            className="lq-chart__indicator-legend-item"
            style={{ color: dr.color ?? defaultIndicatorColor(symbolOverlays.indexOf(dr)) }}
            onDoubleClick={() => {
              setEditingId(dr.id);
              setDraft(dr);
              setEditModalTab("style");
            }}
            onMouseEnter={() => setHoveredDrawingId(dr.id)}
            onMouseLeave={() => setHoveredDrawingId((id) => (id === dr.id ? null : id))}
          >
            {/* Same readout as the main symbol's row above — name · display mode · O H L C and the
                move from the previous point, in the overlay's own prices, up/down coloured — so a
                compared symbol reads as a second quote, not as an indicator. The name keeps the
                overlay's own colour: it is what ties the row to its line on the plot. */}
            <span
              className={["lq-chart__indicator-legend-label", "lq-chart__overlay-legend-quote", dr.hidden && "lq-chart__indicator-legend-label--hidden"].filter(Boolean).join(" ")}
            >
              {/* Nom : un clic ouvre la recherche pour remplacer ce symbole ; mode : un clic ouvre le choix du
                  mode d'affichage. Un double-clic ne remonte pas à la ligne (il ouvrirait aussi ses
                  paramètres par-dessus). */}
              {onReplaceOverlaySymbol ? (
                <button
                  type="button"
                  className="lq-chart__symbol-info-name lq-chart__symbol-info-name--clickable lq-chart__overlay-legend-name"
                  onClick={(e) => {
                    e.stopPropagation();
                    onReplaceOverlaySymbol(dr.id);
                  }}
                  onDoubleClick={(e) => e.stopPropagation()}
                  title={uiText(`Remplacer ${drawingLabel(dr)} par un autre symbole`, `Replace ${drawingLabel(dr)} with another symbol`, `Reemplazar ${drawingLabel(dr)} por otro símbolo`)}
                >
                  {drawingLabel(dr)}
                </button>
              ) : (
                <span className="lq-chart__symbol-info-name lq-chart__overlay-legend-name">{drawingLabel(dr)}</span>
              )}
              <span className="lq-chart__symbol-info-sep">·</span>
              <button
                type="button"
                className="lq-chart__symbol-info-name lq-chart__symbol-info-name--clickable"
                onClick={(e) => {
                  e.stopPropagation();
                  setModeFor(dr.id);
                }}
                onDoubleClick={(e) => e.stopPropagation()}
                title={uiText("Changer le mode d'affichage", "Change chart type", "Cambiar el tipo de gráfico")}
              >
                {(quote?.hasOHLC ? overlayModeEntry : lineModeEntry).label}
              </button>
              {quote && (
                <span className={["lq-chart__symbol-info-ohlc", quote.delta >= 0 ? "lq-chart__symbol-info-ohlc--up" : "lq-chart__symbol-info-ohlc--down"].join(" ")}>
                  {quote.hasOHLC && !mobile && (
                    <>
                      O {oFmt(quote.point.open!)} H {oFmt(quote.point.high!)} L {oFmt(quote.point.low!)} C{" "}
                    </>
                  )}
                  {oFmt(quote.point.value)} {quote.sign}
                  {oFmt(quote.delta)} ({quote.sign}
                  {quote.deltaPct.toFixed(2)}%)
                </span>
              )}
            </span>
            <div className="lq-chart__indicator-legend-actions">
              <button
                type="button"
                className="lq-chart__indicator-legend-action"
                onClick={() => commitDrawings(drawings.map((d) => (d.id === dr.id ? { ...d, hidden: !d.hidden } : d)))}
                aria-label={dr.hidden ? `${uiText("Afficher", "Show", "Mostrar")} ${drawingLabel(dr)}` : `${uiText("Masquer", "Hide", "Ocultar")} ${drawingLabel(dr)}`}
              >
                {dr.hidden ? <EyeOffIcon size={11} /> : <EyeIcon size={11} />}
              </button>
              <button
                type="button"
                className="lq-chart__indicator-legend-action"
                onClick={() => removeSymbolOverlay(dr.overlaySymbol ?? "")}
                aria-label={`${uiText("Supprimer", "Remove", "Eliminar")} ${drawingLabel(dr)}`}
              >
                <TrashIcon size={11} />
              </button>
              <button
                type="button"
                className="lq-chart__indicator-legend-action"
                onClick={() => {
                  setEditingId(dr.id);
                  setDraft(dr);
                  setEditModalTab("style");
                }}
                aria-label={uiText(`Paramètres ${drawingLabel(dr)}`, `${drawingLabel(dr)} settings`, `Configuración de ${drawingLabel(dr)}`)}
              >
                <SettingsIcon size={11} />
              </button>
            </div>
          </div>
          );
        })}
        {/* Volume affiché sur le graphique des prix : une ligne comme celle d'un indicateur, toujours avec sa valeur. */}
        {volumeOverlay && (
          <div
            className="lq-chart__indicator-legend-item lq-chart__indicator-legend-item--volume"
            onDoubleClick={volumeOverlay.openSettings}
            data-legend-volume=""
          >
            <span className={["lq-chart__indicator-legend-label", volumeOverlay.hidden && "lq-chart__indicator-legend-label--hidden"].filter(Boolean).join(" ")}>
              {volumeLabel()}
              {volumeOverlay.value && <span className="lq-chart__indicator-legend-value"> {volumeOverlay.value}</span>}
            </span>
            <div className="lq-chart__indicator-legend-actions">
              <button type="button" className="lq-chart__indicator-legend-action" onClick={volumeOverlay.toggleHidden} aria-label={volumeOverlay.hidden ? uiText("Afficher Volume", "Show Volume", "Mostrar Volumen") : uiText("Masquer Volume", "Hide Volume", "Ocultar Volumen")}>
                {volumeOverlay.hidden ? <EyeOffIcon size={11} /> : <EyeIcon size={11} />}
              </button>
              <button type="button" className="lq-chart__indicator-legend-action" onClick={volumeOverlay.remove} aria-label={uiText("Supprimer Volume", "Remove Volume", "Eliminar Volumen")}>
                <TrashIcon size={11} />
              </button>
              <button type="button" className="lq-chart__indicator-legend-action" onClick={volumeOverlay.openSettings} aria-label={uiText("Paramètres Volume", "Volume settings", "Configuración del volumen")}>
                <SettingsIcon size={11} />
              </button>
            </div>
          </div>
        )}
        {overlayIndicators.map((indicator) => {
          // The *full* indicators array's own index, not this filtered map's — the canvas
          // draw effect cycles defaultIndicatorColor off that same full-array position (see
          // visibleIndicators.forEach a bit further up), so this has to match it exactly or
          // an indicator's legend swatch and its actual line would disagree on its color the
          // moment an own-pane indicator (filtered out of this list) sits before it.
          const i = indicators.indexOf(indicator);
          // Légende masquée (menu contextuel) : un simple repère de sa couleur, qui la réaffiche.
          if (indicator.legendHidden) {
            return (
              <button
                key={indicator.id}
                type="button"
                className="lq-chart__indicator-legend-handle"
                style={{ color: indicator.color ?? defaultIndicatorColor(i) }}
                onClick={() => onToggleIndicatorLegend?.(indicator.id)}
                onMouseEnter={() => setHoveredIndicatorId(indicator.id)}
                onMouseLeave={() => setHoveredIndicatorId((id) => (id === indicator.id ? null : id))}
                aria-label={uiText(`Afficher la légende du ${indicatorLabel(indicator)}`, `Show ${indicatorLabel(indicator)} legend`, `Mostrar la leyenda de ${indicatorLabel(indicator)}`)}
                title={uiText(
                  `Légende du ${indicatorLabel(indicator)} masquée — cliquer pour l'afficher`,
                  `${indicatorLabel(indicator)} legend hidden — click to show it`,
                  `Leyenda de ${indicatorLabel(indicator)} oculta — haga clic para mostrarla`,
                )}
              >
                <EyeOffIcon size={11} />
              </button>
            );
          }
          const reorderable = legendDrag.enabled && (reorderableIndicatorIds?.has(indicator.id) ?? false);
          const dragged = legendDrag.draggingId === indicator.id;
          return (
          <div
            key={indicator.id}
            className={[
              "lq-chart__indicator-legend-item",
              hoveredIndicatorId === indicator.id && "lq-chart__indicator-legend-item--hovered",
              selectedIndicatorId === indicator.id && "lq-chart__indicator-legend-item--selected",
              reorderable && "lq-chart__indicator-legend-item--reorderable",
              dragged && "lq-chart__indicator-legend-item--dragging",
              legendDrag.dropBeforeId === indicator.id && "lq-chart__indicator-legend-item--drop-before",
              legendDrag.dropAfterId === indicator.id && "lq-chart__indicator-legend-item--drop-after",
            ]
              .filter(Boolean)
              .join(" ")}
            style={{ color: indicator.color ?? defaultIndicatorColor(i), ...(dragged ? { transform: `translateY(${legendDrag.offsetY}px)` } : {}) }}
            {...(reorderable
              ? {
                  "data-legend-indicator-id": indicator.id,
                  onPointerDown: (e: ReactPointerEvent<HTMLDivElement>) => legendDrag.start(indicator.id, e),
                  onClickCapture: (e: ReactMouseEvent) => {
                    if (legendDrag.suppressClickRef.current) e.stopPropagation();
                  },
                  title: uiText("Glisser pour réordonner · double-clic : paramètres", "Drag to reorder · double-click: settings", "Arrastrar para reordenar · doble clic: configuración"),
                }
              : {})}
            {...(selectedIndicatorId === indicator.id ? { "aria-current": true } : {})}
            // Clic sur le nom ou une zone neutre : sélectionne l'indicateur sur le graphique. Un clic sur l'un des
            // boutons de la ligne (ou dans son menu) garde sa propre action ; la fin d'un glisser est déjà écartée
            // plus haut (onClickCapture).
            onClick={(e: ReactMouseEvent) => {
              // `contains` : un clic dans une fenêtre ouverte depuis la ligne (rendue en portail) remonte ici par l'arbre React.
              if (onSelectIndicator && e.currentTarget.contains(e.target as Node) && legendClickSelects(e.target as Element | null)) onSelectIndicator(indicator.id);
            }}
            onDoubleClick={() => openIndicatorSettings(indicator.id)}
            onMouseEnter={() => setHoveredIndicatorId(indicator.id)}
            onMouseLeave={() => setHoveredIndicatorId((id) => (id === indicator.id ? null : id))}
          >
            <span
              className={["lq-chart__indicator-legend-label", indicator.hidden && "lq-chart__indicator-legend-label--hidden"]
                .filter(Boolean)
                .join(" ")}
            >
              {selectedIndicatorId === indicator.id && <span className="lq-chart__indicator-legend-selected-dot" aria-hidden="true" />}
              {showIndicatorTitles && indicatorLabel(indicator)}
              {/* « Vol. jour ATR » : ATR et SMA toujours lisibles ici, ses lignes ne les écrivent qu'en étiquettes. */}
              {unavailableForSymbol(indicator, symbolIsEquity) ? (
                <span className="lq-chart__indicator-legend-value lq-chart__indicator-unavailable">{showIndicatorTitles ? " " : ""}{UNAVAILABLE_FOR_SYMBOL}</span>
              ) : (showIndicatorValues || ((isPriceOverlay(indicator) || indicator.kind === "expectedVolatility" || indicator.kind === "supertrendStrategy" || indicator.kind === "maRibbon") && indicatorLegendValue)) && (() => {
                const value = indicatorLegendValue!(indicator);
                return value ? <span className="lq-chart__indicator-legend-value">{showIndicatorTitles ? " " : ""}{value}</span> : null;
              })()}
            </span>
            {/* Invisibles tant que la ligne n'est pas survolée (voir charts-shared.css), dans l'ordre : œil, code,
                aide, testeur de stratégie, corbeille, puis « … » qui ouvre le menu (alerte, copier, afficher,
                supprimer, paramètres). La cloche reste visible, seule, quand l'indicateur a une alerte. */}
            <div className="lq-chart__indicator-legend-actions">
              {alertedIndicatorIds.has(indicator.id) && (
                <button
                  type="button"
                  className="lq-chart__indicator-legend-action lq-chart__indicator-legend-action--alert-active"
                  onClick={() => onOpenIndicatorAlert(indicator)}
                  aria-pressed
                  aria-label={`${uiText("Alertes sur", "Alerts on", "Alertas en")} ${indicatorLabel(indicator)}`}
                >
                  <AlarmClockIcon size={LEGEND_ICON} />
                </button>
              )}
              <button
                type="button"
                className="lq-chart__indicator-legend-action"
                onClick={() => toggleIndicatorHidden(indicator.id)}
                aria-label={indicator.hidden ? `${uiText("Afficher", "Show", "Mostrar")} ${indicatorLabel(indicator)}` : `${uiText("Masquer", "Hide", "Ocultar")} ${indicatorLabel(indicator)}`}
                title={indicator.hidden ? uiText("Afficher", "Show", "Mostrar") : uiText("Masquer", "Hide", "Ocultar")}
              >
                {indicator.hidden ? <EyeOffIcon size={LEGEND_ICON} /> : <EyeIcon size={LEGEND_ICON} />}
              </button>
              {hasIndicatorCode(indicator) && (
                <button
                  type="button"
                  className="lq-chart__indicator-legend-action"
                  onClick={() => onOpenIndicatorCode(indicator)}
                  aria-label={uiText(`Voir le code de ${indicatorLabel(indicator)}`, `View ${indicatorLabel(indicator)} code`, `Ver el código de ${indicatorLabel(indicator)}`)}
                  title={uiText("Voir le code", "View code", "Ver el código")}
                >
                  <CodeIcon size={LEGEND_ICON} />
                </button>
              )}
              {!indicator.customData && <IndicatorHelpButton kind={indicator.kind} className="lq-chart__indicator-legend-action" />}
              {/* Only on a row that came from a @strategy script — every other indicator has no
                  tester to show. */}
              {(() => {
                const scriptId = scriptIdFromIndicatorId(indicator.customData?.id);
                if (scriptId === null || !strategyScriptIds.includes(scriptId)) return null;
                const open = openStrategyId === scriptId;
                return (
                  <button
                    type="button"
                    className="lq-chart__indicator-legend-action"
                    onClick={() => onToggleStrategyPanel(scriptId)}
                    aria-pressed={open}
                    aria-label={uiText(
                      `${open ? "Fermer" : "Ouvrir"} le testeur de stratégie de ${indicatorLabel(indicator)}`,
                      `${open ? "Close" : "Open"} ${indicatorLabel(indicator)} strategy tester`,
                      `${open ? "Cerrar" : "Abrir"} el probador de estrategia de ${indicatorLabel(indicator)}`,
                    )}
                  >
                    <ActivityIcon size={LEGEND_ICON} />
                  </button>
                );
              })()}
              <button
                type="button"
                className="lq-chart__indicator-legend-action"
                onClick={() => removeIndicator(indicator.id)}
                aria-label={`${uiText("Supprimer", "Remove", "Eliminar")} ${indicatorLabel(indicator)}`}
                title={uiText("Supprimer", "Remove", "Eliminar")}
              >
                <TrashIcon size={LEGEND_ICON} />
              </button>
              <IndicatorLegendMenu
                label={indicatorLabel(indicator)}
                // Pas d'alerte sur un indicateur de zones : il n'a pas de valeur à franchir.
                canAlert={indicator.customData?.draw !== "zones" && indicator.customData?.draw !== "boxes"}
                hasAlert={alertedIndicatorIds.has(indicator.id)}
                hidden={indicator.hidden === true}
                onAlert={() => onOpenIndicatorAlert(indicator)}
                onCopy={copyIndicator ? () => copyIndicator(indicator.id) : undefined}
                onToggleHidden={() => toggleIndicatorHidden(indicator.id)}
                quickToggles={indicatorQuickToggles(indicator, patchIndicator)}
                onRemove={() => removeIndicator(indicator.id)}
                onSettings={() => openIndicatorSettings(indicator.id)}
                onInfo={infoAction(indicator, () => infoTargetFor(indicator))}
                onObjectTree={onOpenObjectTree}
              />
            </div>
          </div>
          );
        })}
      </div>
      {/* Replier la liste, comme sur les plateformes de marché : un chevron discret sous elle ; repliée, un bouton
          « ˅ N » (le nombre de lignes masquées) la redéplie. Le symbole et l'OHLC, au-dessus, restent. */}
      {legendEntryCount > 0 && (
        <button
          type="button"
          className={["lq-chart__indicator-legend-fold", legendFolded && "lq-chart__indicator-legend-fold--folded"].filter(Boolean).join(" ")}
          onClick={toggleLegendFolded}
          aria-expanded={!legendFolded}
          aria-label={
            legendFolded
              ? uiText(`Déplier la liste des indicateurs (${legendEntryCount})`, `Expand indicator list (${legendEntryCount})`, `Desplegar la lista de indicadores (${legendEntryCount})`)
              : uiText("Replier la liste des indicateurs", "Collapse indicator list", "Plegar la lista de indicadores")
          }
          title={legendFolded ? legendNames.join(" · ") : uiText("Replier la liste des indicateurs", "Collapse indicator list", "Plegar la lista de indicadores")}
          data-legend-fold=""
        >
          {/* Liste verticale : « ^ » la replie vers le haut, « ⌄ N » la redéplie (les panneaux, en ligne, gardent ‹ / ›). */}
          {legendFolded ? <ChevronDownIcon size={16} /> : <ChevronUpIcon size={16} />}
          {legendFolded && <span>{`${legendEntryCount}+`}</span>}
        </button>
      )}
      </>
      )}
      {/* Mode d'affichage d'un symbole comparé : mêmes options et même présentation que celui de la série
          principale (paramètres du graphique). Sans cours d'ouverture, plus haut et plus bas, seule la
          ligne de clôture peut être tracée. Un clic en dehors de la fenêtre la ferme. */}
      {modeDrawing && (
        <Modal open onClose={() => setModeFor(null)} title={`${uiText("Mode d'affichage", "Chart type", "Tipo de gráfico")} — ${drawingLabel(modeDrawing)}`} footer={null}>
          <div className="lq-chart__display-mode-menu">
            {CHART_DISPLAY_MODES.map((entry) => {
              const current = (modeDrawing.overlayDisplayMode ?? "line") === entry.mode;
              const disabled = entry.mode !== "line" && !modeHasOHLC;
              return (
                <button
                  key={entry.mode}
                  type="button"
                  className={["lq-chart__display-mode-option", current && "lq-chart__display-mode-option--selected"].filter(Boolean).join(" ")}
                  aria-pressed={current}
                  disabled={disabled}
                  title={disabled ? closeOnlyHint() : undefined}
                  onClick={() => {
                    commitDrawings(drawings.map((d) => (d.id === modeDrawing.id ? { ...d, overlayDisplayMode: entry.mode } : d)));
                    setModeFor(null);
                  }}
                >
                  <entry.icon size={15} />
                  {entry.label}
                </button>
              );
            })}
          </div>
          {!modeHasOHLC && <p className="lq-chart__settings-hint">{closeOnlyHint()}.</p>}
        </Modal>
      )}
    </div>
  );
}

/** Taille des icônes d'action d'une ligne d'indicateur de la légende (et des en-têtes de panneaux, voir PaneHeaders). */
export const LEGEND_ICON = 14;

/** Action « Informations » d'un indicateur : sa page d'aide (comme le « ? ») pour un indicateur intégré qui en a une,
 *  sinon la fenêtre « À propos » (script, indicateur personnalisé). */
export function useIndicatorInfoAction(onOpenIndicatorInfo: ((target: IndicatorInfoTarget) => void) | undefined) {
  const openHelp = useOpenIndicatorHelp();
  return (indicator: Indicator, target: () => IndicatorInfoTarget): (() => void) | undefined => {
    if (!indicator.customData && openHelp && hasIndicatorHelp(indicator.kind)) return () => openHelp(indicator.kind);
    return onOpenIndicatorInfo ? () => onOpenIndicatorInfo(target()) : undefined;
  };
}

export interface IndicatorQuickToggle {
  key: string;
  icon: ReactNode;
  label: string;
  onToggle: () => void;
}

/** Bascules rapides du menu « … » d'un indicateur : les étiquettes Achat / Vente du Supertrend (même réglage que sa
 *  fenêtre de paramètres, enregistré avec l'indicateur). */
export function indicatorQuickToggles(indicator: Indicator, patchIndicator?: (id: string, patch: Partial<Indicator>) => void): IndicatorQuickToggle[] | undefined {
  if (!patchIndicator) return undefined;
  if (indicator.kind === "supertrend" || indicator.kind === "supertrendStrategy") {
    const on = indicator.supertrendShowLabels ?? true;
    return [
      {
        key: "st-labels",
        icon: <TagIcon size={14} />,
        label: on
          ? uiText("Masquer les étiquettes Achat / Vente", "Hide Buy / Sell labels", "Ocultar las etiquetas Compra / Venta")
          : uiText("Afficher les étiquettes Achat / Vente", "Show Buy / Sell labels", "Mostrar las etiquetas Compra / Venta"),
        onToggle: () => patchIndicator(indicator.id, { supertrendShowLabels: !on }),
      },
    ];
  }
  return undefined;
}

/** Le bouton « … » d'une ligne d'indicateur et son menu : alerte, copier, afficher ou masquer, supprimer, paramètres,
 *  informations, « Object tree » (arborescence des objets du graphique, pour les réordonner). Aussi dans l'en-tête d'un panneau d'indicateur (PaneHeaders). */
export function IndicatorLegendMenu({
  label,
  canAlert,
  hasAlert,
  hidden,
  onAlert,
  onCopy,
  onToggleHidden,
  onRemove,
  onSettings,
  onInfo,
  onObjectTree,
  paneCollapsed,
  onTogglePaneCollapsed,
  quickToggles,
  className = "lq-chart__indicator-legend-action",
}: {
  /** Bascules rapides propres à l'indicateur (voir indicatorQuickToggles), sous « Masquer ». */
  quickToggles?: IndicatorQuickToggle[];
  label: string;
  canAlert: boolean;
  hasAlert: boolean;
  hidden: boolean;
  onAlert: () => void;
  onCopy?: () => void;
  onToggleHidden: () => void;
  onRemove: () => void;
  onSettings: () => void;
  /** « Informations » : la page d'aide de l'indicateur (voir useIndicatorInfoAction). Absent : pas d'entrée. */
  onInfo?: () => void;
  /** « Object tree » : l'arborescence des objets du graphique (ObjectTreeModal). Absent : pas d'entrée. */
  onObjectTree?: () => void;
  /** Panneau de l'indicateur replié : l'entrée « Replier le panneau » devient « Déplier le panneau ». */
  paneCollapsed?: boolean;
  /** Replier / déplier le panneau (comme le chevron de sa ligne de titre). Absent : pas d'entrée. */
  onTogglePaneCollapsed?: () => void;
  /** Classe du bouton « … » : celle des boutons voisins. */
  className?: string;
}) {
  const anchorRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const run = (action: () => void) => () => {
    setOpen(false);
    action();
  };
  const item = (key: string, icon: ReactNode, text: string, action: () => void, hint?: string, title?: string) => (
    <button key={key} type="button" role="menuitem" className="lq-chart__indicator-legend-menu-item" onClick={run(action)} title={title}>
      {icon}
      <span className="lq-chart__indicator-legend-menu-text">{text}</span>
      {hint && <span className="lq-chart__indicator-legend-menu-hint">{hint}</span>}
    </button>
  );
  return (
    <>
      <button
        ref={anchorRef}
        type="button"
        className={[className, open && "lq-chart__indicator-legend-action--open"].filter(Boolean).join(" ")}
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={uiText(`Plus d'options pour ${label}`, `More options for ${label}`, `Más opciones para ${label}`)}
        title={uiText("Plus d'options", "More options", "Más opciones")}
      >
        <MoreHorizontalIcon size={LEGEND_ICON} />
      </button>
      <Popover open={open} onClose={() => setOpen(false)} anchorRef={anchorRef} placement="bottom" initialFocus>
        <div className="lq-chart__indicator-legend-menu" role="menu" aria-label={uiText(`Options de ${label}`, `${label} options`, `Opciones de ${label}`)}>
          {canAlert && item("alert", <AlarmClockIcon size={14} />, hasAlert ? `${uiText("Alertes sur", "Alerts on", "Alertas en")} ${label}` : `${uiText("Ajouter une alerte sur", "Add alert on", "Añadir una alerta en")} ${label}`, onAlert)}
          {onCopy && item("copy", <CopyIcon size={14} />, uiText("Copier", "Copy", "Copiar"), onCopy, uiText("Ctrl+V pour coller", "Ctrl+V to paste", "Ctrl+V para pegar"))}
          {item("toggle", hidden ? <EyeIcon size={14} /> : <EyeOffIcon size={14} />, hidden ? uiText("Afficher", "Show", "Mostrar") : uiText("Masquer", "Hide", "Ocultar"), onToggleHidden)}
          {quickToggles?.map((t) => item(t.key, t.icon, t.label, t.onToggle))}
          {onTogglePaneCollapsed &&
            item("collapse", paneCollapsed ? <ChevronUpIcon size={14} /> : <ChevronDownIcon size={14} />, paneCollapsed ? uiText("Déplier le panneau", "Expand pane", "Desplegar el panel") : uiText("Replier le panneau", "Collapse pane", "Plegar el panel"), onTogglePaneCollapsed)}
          {item("remove", <TrashIcon size={14} />, uiText("Supprimer", "Remove", "Eliminar"), onRemove)}
          {item("settings", <SettingsIcon size={14} />, uiText("Paramètres", "Settings", "Configuración"), onSettings)}
          {onInfo && item("info", <InfoIcon size={14} />, uiText("Informations", "Information", "Información"), onInfo)}
          {onObjectTree &&
            item("object-tree", <LayersIcon size={14} />, "Object tree", onObjectTree, uiText("Arborescence", "Object tree", "Árbol de objetos"), uiText("Arborescence des objets du graphique : les réordonner, les masquer, les régler", "Chart object tree: reorder, hide and configure them", "Árbol de objetos del gráfico: reordenarlos, ocultarlos, configurarlos"))}
        </div>
      </Popover>
    </>
  );
}

/** Menu « … » et plein écran du panneau des prix (bout de la ligne du symbole), comme ceux d'un panneau d'indicateur. */
export interface PricePaneMenuProps {
  /** Panneau des prix replié : l'entrée devient « Déplier le panneau des prix ». */
  collapsed: boolean;
  /** Repli possible (un panneau du bas déplié prendrait la place). Faux et déplié : pas d'entrée « Replier ». */
  canCollapse: boolean;
  onToggleCollapsed: () => void;
  /** Prix masqués : l'entrée devient « Afficher les prix ». */
  hidden: boolean;
  onToggleHidden: () => void;
  onSettings: () => void;
  /** Alerte sur le prix. Absent : pas d'entrée (l'application ne gère pas d'alertes). */
  onAlert?: () => void;
  hasAlert?: boolean;
  onObjectTree?: () => void;
  fullscreen: boolean;
  onToggleFullscreen: () => void;
}

function PricePaneActions({ label, collapsed, canCollapse, onToggleCollapsed, hidden, onToggleHidden, onSettings, onAlert, hasAlert, onObjectTree, fullscreen, onToggleFullscreen }: PricePaneMenuProps & { label: string }) {
  const anchorRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const run = (action: () => void) => () => {
    setOpen(false);
    action();
  };
  const item = (key: string, icon: ReactNode, text: string, action: () => void, hint?: string) => (
    <button key={key} type="button" role="menuitem" className="lq-chart__indicator-legend-menu-item" onClick={run(action)}>
      {icon}
      <span className="lq-chart__indicator-legend-menu-text">{text}</span>
      {hint && <span className="lq-chart__indicator-legend-menu-hint">{hint}</span>}
    </button>
  );
  return (
    <span className="lq-chart__price-pane-actions">
      <button
        ref={anchorRef}
        type="button"
        className={["lq-chart__indicator-legend-action", open && "lq-chart__indicator-legend-action--open"].filter(Boolean).join(" ")}
        onClick={() => setOpen((o) => !o)}
        onDoubleClick={(e) => e.stopPropagation()}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={uiText(`Plus d'options pour ${label}`, `More options for ${label}`, `Más opciones para ${label}`)}
        title={uiText("Plus d'options", "More options", "Más opciones")}
      >
        <MoreHorizontalIcon size={LEGEND_ICON} />
      </button>
      <button
        type="button"
        className="lq-chart__indicator-legend-action"
        onClick={onToggleFullscreen}
        onDoubleClick={(e) => e.stopPropagation()}
        aria-label={fullscreen ? uiText(`Quitter le plein écran de ${label}`, `Exit ${label} fullscreen`, `Salir de pantalla completa de ${label}`) : uiText(`Plein écran de ${label}`, `${label} fullscreen`, `Pantalla completa de ${label}`)}
        title={fullscreen ? uiText("Quitter le plein écran", "Exit fullscreen", "Salir de pantalla completa") : uiText("Plein écran du panneau", "Pane fullscreen", "Pantalla completa del panel")}
      >
        {fullscreen ? <MinimizeIcon size={LEGEND_ICON} /> : <MaximizeIcon size={LEGEND_ICON} />}
      </button>
      <Popover open={open} onClose={() => setOpen(false)} anchorRef={anchorRef} placement="bottom" initialFocus>
        <div className="lq-chart__indicator-legend-menu" role="menu" aria-label={uiText(`Options de ${label}`, `${label} options`, `Opciones de ${label}`)}>
          {onAlert && item("alert", <AlarmClockIcon size={14} />, hasAlert ? `${uiText("Alertes sur", "Alerts on", "Alertas en")} ${label}` : `${uiText("Ajouter une alerte sur", "Add alert on", "Añadir una alerta en")} ${label}`, onAlert)}
          {item("toggle", hidden ? <EyeIcon size={14} /> : <EyeOffIcon size={14} />, hidden ? uiText("Afficher les prix", "Show prices", "Mostrar los precios") : uiText("Masquer les prix", "Hide prices", "Ocultar los precios"), onToggleHidden)}
          {(collapsed || canCollapse) &&
            item("collapse", collapsed ? <ChevronUpIcon size={14} /> : <ChevronDownIcon size={14} />, collapsed ? uiText("Déplier le panneau", "Expand pane", "Desplegar el panel") : uiText("Replier le panneau", "Collapse pane", "Plegar el panel"), onToggleCollapsed)}
          {item("settings", <SettingsIcon size={14} />, uiText("Paramètres", "Settings", "Configuración"), onSettings)}
          {onObjectTree && item("object-tree", <LayersIcon size={14} />, "Object tree", onObjectTree, uiText("Arborescence", "Object tree", "Árbol de objetos"))}
        </div>
      </Popover>
    </span>
  );
}

/** Symbole comparé sans cours d'ouverture, plus haut et plus bas : seule la ligne de clôture peut être tracée. */
function closeOnlyHint(): string {
  return uiText(
    "Ce symbole n'a que des cours de clôture : seule la ligne de clôture peut être tracée",
    "This symbol only has closing prices: only the close line can be drawn",
    "Este símbolo solo tiene precios de cierre: solo se puede trazar la línea de cierre",
  );
}
