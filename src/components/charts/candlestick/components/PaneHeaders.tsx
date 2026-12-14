import "./IndicatorLegendHandle.css";
import type { IndicatorInfoTarget } from "../interfaces/IndicatorInfoTarget.interface";
import { IndicatorHelpButton } from "./IndicatorHelp";
import { IndicatorLegendMenu, LEGEND_ICON, useIndicatorInfoAction } from "./ChartLegend";
import { defaultIndicatorColor } from "../indicatorCatalog";
import { volumeLabel } from "../indicatorLanguage";
import { scriptIdFromIndicatorId, infoTargetFor } from "../scripting/scriptOutputToCustomIndicatorDef";
import type { Dispatch, SetStateAction } from "react";
import type * as React from "react";
import { ChevronDownIcon, ChevronUpIcon, ChevronLeftIcon, ChevronRightIcon, SettingsIcon, TrashIcon, GripIcon, InfoIcon, MaximizeIcon, MinimizeIcon, CodeIcon, EyeOffIcon, AlarmClockIcon } from "../../../icons";
import type { Candle } from "../interfaces/Candle.interface";
import type { Indicator } from "../interfaces/Indicator.interface";
import type { IndicatorValue } from "../interfaces/IndicatorValue.interface";
import { paneValueFormatter } from "../indicatorCatalog";
import { formatCompactNumber } from "../formatting";
import { mainValue } from "../attachedIndicators";
import { UNAVAILABLE_FOR_SYMBOL, unavailableForSymbol } from "../equityOnly";
import type { IndicatorBand } from "../interfaces/IndicatorBand.interface";
import { uiText } from "../uiText";
import { isMtfInertiaPoint } from "../mtfInertia";
import { MtfInertiaLegend } from "./MtfInertiaLegend";

/** Bouton d'action d'un en-tête de panneau d'indicateur, à la taille de ceux de la légende du graphique. */
const PANE_ACTION = "lq-chart__pane-header-action lq-chart__pane-header-action--legend";

export interface PaneHeadersProps {
  volumeVisible: boolean;
  dims: { margin: { top: number; left: number; right: number }; boundedWidth: number };
  priceHeight: number;
  volumeTop: number;
  volumeCollapsed: boolean;
  draggingPaneId: string | null;
  setDraggingPaneId: Dispatch<SetStateAction<string | null>>;
  startPaneResize: (paneKey: string, e: React.PointerEvent) => void;
  SUB_PANE_COLLAPSED_HEIGHT: number;
  hoverVolumeY: number | null;
  setVolumePaneState: Dispatch<SetStateAction<"expanded" | "collapsed" | "hidden">>;
  setVolumeSettingsOpen: (open: boolean) => void;
  data: Candle[];
  hoverIndex: number | null;
  vFmt: (value: number) => string;
  ownPaneIndicators: Indicator[];
  indicatorPaneTops: number[];
  commitIndicators: (indicators: Indicator[]) => void;
  indicators: Indicator[];
  indicatorLabel: (indicator: Indicator) => string;
  openIndicatorSettings: (id: string) => void;
  removeIndicator: (id: string) => void;
  indicatorValues: { indicator: Indicator; values: (IndicatorValue | null)[] }[];
  /** Same "how it works" info modal the indicator picker's own info icon opens (see
   *  IndicatorModals) — "volume" for the volume pane's own header, an indicator's own `kind`
   *  for every other pane here. */
  onOpenIndicatorInfo: (target: IndicatorInfoTarget) => void;
  /** Which pane (an indicator's own id, or "volume") currently owns the entire plot — see
   *  usePaneLayout's own togglePaneFullscreen doc. null the rest of the time, in which case
   *  every pane here still renders normally, just with an extra button to claim it. */
  fullscreenPaneId: string | null;
  onTogglePaneFullscreen: (paneId: string) => void;
  /** Opens the script editor to whichever script produced a given indicator (see the "</>" button
   *  below) — `undefined` on a standalone chart (no editor to open), see
   *  `CandlestickChartProps.onEditScript`'s own doc. */
  onEditScript?: (scriptId: string) => void;
  /** Masque / réaffiche la légende d'un panneau d'indicateur (`Indicator.legendHidden`). */
  onTogglePaneLegend?: (id: string) => void;
  /** Légende du panneau Volume masquée, et la bascule. */
  volumeLegendHidden?: boolean;
  onToggleVolumeLegend?: () => void;
  /** Liste des indicateurs posés sur un panneau repliée (chevron), par panneau (« volume » ou l'id de l'indicateur du
   *  panneau), et la bascule. Gardé avec la disposition des panneaux. */
  legendCollapsed?: Record<string, boolean>;
  onToggleLegendCollapsed?: (paneId: string) => void;
  /** Voir `CandlestickChartProps.symbolIsEquity` : false, un indicateur réservé aux actions dit « Indisponible pour ce
   *  symbole » au lieu de sa valeur. */
  symbolIsEquity?: boolean;
  /** Mêmes actions que la ligne d'un indicateur de la légende (ChartLegend) : masquer, voir le code, alertes. */
  toggleIndicatorHidden?: (id: string) => void;
  hasIndicatorCode?: (indicator: Indicator) => boolean;
  onOpenIndicatorCode?: (indicator: Indicator) => void;
  alertedIndicatorIds?: ReadonlySet<string>;
  onOpenIndicatorAlert?: (indicator: Indicator) => void;
  /** « Object tree » du menu « … » : l'arborescence des objets du graphique (ObjectTreeModal). Absent : pas d'entrée. */
  onOpenObjectTree?: () => void;
}

/** Header strip for the volume pane, then one more per "own"-pane indicator (RSI/CHOP/MACD) —
 *  each a fixed-height row pinned to the top of its pane (whether expanded or collapsed, hence
 *  sharing SUB_PANE_COLLAPSED_HEIGHT: when collapsed the pane *is* this row, when expanded it's
 *  just the top slice of it), with drag-to-reorder, collapse/expand, a live value readout, and
 *  settings/remove actions. Purely presentational; every interaction is a callback prop. */
export function PaneHeaders({
  volumeVisible,
  dims,
  priceHeight,
  volumeTop,
  volumeCollapsed,
  draggingPaneId,
  setDraggingPaneId,
  startPaneResize,
  SUB_PANE_COLLAPSED_HEIGHT,
  hoverVolumeY,
  setVolumePaneState,
  setVolumeSettingsOpen,
  data,
  hoverIndex,
  vFmt,
  ownPaneIndicators,
  indicatorPaneTops,
  commitIndicators,
  indicators,
  indicatorLabel,
  openIndicatorSettings,
  removeIndicator,
  indicatorValues,
  onOpenIndicatorInfo,
  fullscreenPaneId,
  onTogglePaneFullscreen,
  onEditScript,
  onTogglePaneLegend,
  volumeLegendHidden = false,
  onToggleVolumeLegend,
  legendCollapsed,
  onToggleLegendCollapsed,
  symbolIsEquity,
  toggleIndicatorHidden,
  hasIndicatorCode,
  onOpenIndicatorCode,
  alertedIndicatorIds,
  onOpenIndicatorAlert,
  onOpenObjectTree,
}: PaneHeadersProps) {
  const infoAction = useIndicatorInfoAction(onOpenIndicatorInfo);
  /** Légende masquée : à la place du nom, de la valeur et des actions, une poignée discrète qui la réaffiche. */
  const legendHandle = (label: string, onShow: (() => void) | undefined) => (
    <button
      type="button"
      className="lq-chart__pane-legend-handle"
      onClick={onShow}
      aria-label={uiText(`Afficher la légende du ${label}`, `Show ${label} legend`, `Mostrar la leyenda de ${label}`)}
      title={uiText(`Légende du ${label} masquée — cliquer pour l'afficher`, `${label} legend hidden — click to show it`, `Leyenda de ${label} oculta — haga clic para mostrarla`)}
    >
      <EyeOffIcon size={11} />
    </button>
  );
  /** Moyennes posées sur un panneau (clic droit) : leur nom, leur valeur au survol ; un clic ouvre leurs réglages, la
   *  croix les retire. Pour les panneaux d'indicateur comme pour le volume. */
  const attachedLegend = (sourceId: string) => {
    const list = indicators.filter((attached) => attached.sourceId === sourceId);
    if (list.length === 0) return null;
    const collapsed = legendCollapsed?.[sourceId] === true;
    // Replier la liste du panneau (comme celle des prix) : un chevron après elle ; repliée, « ˅ N » la redéplie.
    const fold = onToggleLegendCollapsed && (
      <button
        type="button"
        className={["lq-chart__indicator-legend-fold", "lq-chart__pane-legend-fold", collapsed && "lq-chart__indicator-legend-fold--folded"].filter(Boolean).join(" ")}
        onClick={() => onToggleLegendCollapsed(sourceId)}
        aria-expanded={!collapsed}
        aria-label={collapsed ? uiText(`Déplier la liste des indicateurs du panneau (${list.length})`, `Expand the pane's indicator list (${list.length})`, `Desplegar la lista de indicadores del panel (${list.length})`) : uiText("Replier la liste des indicateurs du panneau", "Collapse the pane's indicator list", "Plegar la lista de indicadores del panel")}
        title={collapsed ? list.map((a) => indicatorLabel(a)).join(" · ") : uiText("Replier la liste des indicateurs du panneau", "Collapse the pane's indicator list", "Plegar la lista de indicadores del panel")}
        data-pane-legend-fold={sourceId}
      >
        {collapsed ? <ChevronRightIcon size={16} /> : <ChevronLeftIcon size={16} />}
        {/* Replié (de lui-même dès deux indicateurs posés, ou à la main) : « 3+ » (leur nombre), leurs noms au survol. */}
        {collapsed && <span>{`${list.length}+`}</span>}
      </button>
    );
    if (collapsed && fold) return fold;
    return [
      ...list.map((attached) => {
                  const values = indicatorValues.find((v) => v.indicator.id === attached.id)?.values;
                  const value = values?.[hoverIndex !== null ? hoverIndex : data.length - 1];
                  const color = attached.color ?? defaultIndicatorColor(indicators.indexOf(attached));
                  const main = mainValue(value);
                  const band = value && typeof value === "object" && "upper" in value && "lower" in value ? (value as IndicatorBand) : null;
                  const fmt = paneValueFormatter(attached) ?? (sourceId === "volume" ? vFmt : formatCompactNumber);
                  return (
                    <span key={attached.id} className={["lq-chart__pane-attached", attached.hidden && "lq-chart__pane-attached--hidden"].filter(Boolean).join(" ")}>
                      <span className="lq-chart__pane-attached-swatch" style={{ backgroundColor: color }} aria-hidden="true" />
                      <button type="button" className="lq-chart__pane-attached-label" onClick={() => openIndicatorSettings(attached.id)} title={uiText("Réglages", "Settings", "Ajustes")}>
                        {indicatorLabel(attached)}
                      </button>
                      {/* Des bandes (Bollinger posé) : la médiane, et les trois valeurs au survol. */}
                      {typeof main === "number" && (
                        <span
                          className="lq-chart__pane-attached-value"
                          title={band ? uiText(`haute ${fmt(band.upper)} · médiane ${fmt(band.middle)} · basse ${fmt(band.lower)}`, `upper ${fmt(band.upper)} · middle ${fmt(band.middle)} · lower ${fmt(band.lower)}`, `superior ${fmt(band.upper)} · media ${fmt(band.middle)} · inferior ${fmt(band.lower)}`) : undefined}
                        >
                          {fmt(main)}
                        </span>
                      )}
                      <button
                        type="button"
                        className="lq-chart__pane-attached-remove"
                        onClick={() => removeIndicator(attached.id)}
                        aria-label={`${uiText("Retirer", "Remove", "Quitar")} ${indicatorLabel(attached)}`}
                        title={uiText("Retirer", "Remove", "Quitar")}
                      >
                        ×
                      </button>
                    </span>
                  );
                }),
      fold ? <span key="fold">{fold}</span> : null,
    ];
  };

  return (
    <>
      {/* Name always visible; the remove/collapse actions only reveal on hover of the pane itself
          (hoverVolumeY, already tracked by handlePointerMove — reused here instead of a CSS
          :hover, since the hoverable zone is the whole pane, much bigger than this row).
          pointer-events: none on the row itself so it never blocks the zoom/pan overlay or
          drawing-tool clicks underneath — same pattern as .lq-chart__indicator-legend. Also
          hidden outright whenever some *other* pane is fullscreened — unlike an indicator's own
          header (filtered out upstream by ownPaneIndicators itself, see usePaneLayout), volume's
          header renders straight off `volumeVisible` alone, which fullscreening something else
          doesn't change, so it needs this same check spelled out here explicitly. */}
      {volumeVisible && (fullscreenPaneId === null || fullscreenPaneId === "volume") && (
        <div
          className={[
            "lq-chart__pane-header",
            volumeCollapsed && "lq-chart__pane-header--collapsed",
            draggingPaneId === "volume" && "lq-chart__pane-header--dragging",
          ]
            .filter(Boolean)
            .join(" ")}
          style={{ top: dims.margin.top + priceHeight + volumeTop, left: dims.margin.left, width: volumeCollapsed ? dims.boundedWidth + dims.margin.right : dims.boundedWidth, height: SUB_PANE_COLLAPSED_HEIGHT }}
        >
          {/* Drag-to-resize: a thin strip straddling the divider above this pane, only while
              expanded (collapsed panes are a fixed height, nothing to resize) and not
              fullscreened (a fullscreened pane's height is forced to the entire plot regardless
              of paneHeightFractions, so dragging this would silently do nothing). */}
          {!volumeCollapsed && fullscreenPaneId !== "volume" && (
            <div
              className="lq-chart__pane-resize-handle"
              onPointerDown={(e) => startPaneResize("volume", e)}
              aria-hidden="true"
            >
              <span className="lq-chart__pane-resize-grip" aria-hidden="true" />
            </div>
          )}
          <div className="lq-chart__pane-header-primary">
            {/* Same drag-to-reorder grip as every indicator pane's own header — volume is just
                another entry in the same unified order now (see `allPanesOrder`/
                `volumePaneOrder`), not a pane fixed permanently under price. */}
            <button
              type="button"
              className="lq-chart__pane-drag-handle"
              onPointerDown={(e) => {
                e.stopPropagation();
                e.preventDefault();
                setDraggingPaneId("volume");
              }}
              aria-label={uiText("Réordonner Volume", "Reorder Volume", "Reordenar Volumen")}
              title={uiText("Glisser pour réordonner les panneaux", "Drag to reorder panes", "Arrastrar para reordenar los paneles")}
            >
              <GripIcon size={12} />
            </button>
            {volumeLegendHidden && !volumeCollapsed ? (
              legendHandle(volumeLabel(), onToggleVolumeLegend)
            ) : (
            <>
            {/* The collapse/expand chevron sits right after the grip, before the name — a
                "twisty" convention, and no longer pushed to the pane's far right edge via
                space-between: that placement read as detached from the row it actually
                controlled. Always visible collapsed (it's the only way back to expanded);
                hover-revealed alongside the other actions otherwise, same as before. */}
            <div
              className={["lq-chart__pane-header-actions", (volumeCollapsed || hoverVolumeY !== null) && "lq-chart__pane-header-actions--visible"]
                .filter(Boolean)
                .join(" ")}
            >
              {volumeCollapsed ? (
                <button
                  type="button"
                  className="lq-chart__pane-header-action"
                  onClick={() => setVolumePaneState("expanded")}
                  aria-label={uiText("Agrandir le panneau Volume", "Expand Volume pane", "Ampliar el panel de Volumen")}
                >
                  <ChevronUpIcon size={12} />
                </button>
              ) : (
                <button
                  type="button"
                  className="lq-chart__pane-header-action"
                  onClick={() => setVolumePaneState("collapsed")}
                  aria-label={uiText("Réduire le panneau Volume", "Collapse Volume pane", "Reducir el panel de Volumen")}
                >
                  <ChevronDownIcon size={12} />
                </button>
              )}
            </div>
            {/* The header itself is pointer-events: none (see .lq-chart__pane-header-label's
                own CSS) so double-clicking has to target the label specifically, not the
                header div as a whole. Collapsed: expands. Expanded: opens the volume settings
                modal, matching every other pane's double-click-on-name convention. */}
            <span
              className="lq-chart__pane-header-label"
              onDoubleClick={() => (volumeCollapsed ? setVolumePaneState("expanded") : setVolumeSettingsOpen(true))}
            >
              {volumeLabel()}
            </span>
            {/* The volume equivalent of the price pane's own OHLC readout — the hovered
                candle's volume, falling back to the most recent one, same convention. Colored
                by that candle's own up/down direction, matching the bars themselves. */}
            {!volumeCollapsed &&
              data.length > 0 &&
              (() => {
                const candle = data[hoverIndex !== null ? hoverIndex : data.length - 1];
                const up = candle.close >= candle.open;
                return (
                  <span className={["lq-chart__symbol-info-ohlc", up ? "lq-chart__symbol-info-ohlc--up" : "lq-chart__symbol-info-ohlc--down"].join(" ")}>
                    {vFmt(candle.volume ?? 0)}
                  </span>
                );
              })()}
            {!volumeCollapsed && attachedLegend("volume")}
            {!volumeCollapsed && (
              <div
                className={[
                  "lq-chart__pane-header-actions",
                  (hoverVolumeY !== null || fullscreenPaneId === "volume") && "lq-chart__pane-header-actions--visible",
                ]
                  .filter(Boolean)
                  .join(" ")}
              >
                <button
                  type="button"
                  className="lq-chart__pane-header-action"
                  onClick={() => onOpenIndicatorInfo("volume")}
                  aria-label={uiText("À propos de Volume", "About Volume", "Acerca de Volumen")}
                >
                  <InfoIcon size={11} />
                </button>
                <button
                  type="button"
                  className="lq-chart__pane-header-action"
                  onClick={() => setVolumeSettingsOpen(true)}
                  aria-label={uiText("Paramètres du panneau Volume", "Volume pane settings", "Configuración del panel de Volumen")}
                >
                  <SettingsIcon size={11} />
                </button>
                <button
                  type="button"
                  className="lq-chart__pane-header-action"
                  onClick={() => setVolumePaneState("hidden")}
                  aria-label={uiText("Supprimer le panneau Volume", "Remove Volume pane", "Eliminar el panel de Volumen")}
                >
                  <TrashIcon size={12} />
                </button>
                <button
                  type="button"
                  className="lq-chart__pane-header-action"
                  onClick={() => onTogglePaneFullscreen("volume")}
                  aria-label={fullscreenPaneId === "volume" ? uiText("Quitter le plein écran du panneau Volume", "Exit Volume pane fullscreen", "Salir de pantalla completa del panel de Volumen") : uiText("Plein écran du panneau Volume", "Volume pane fullscreen", "Pantalla completa del panel de Volumen")}
                >
                  {fullscreenPaneId === "volume" ? <MinimizeIcon size={11} /> : <MaximizeIcon size={11} />}
                </button>
              </div>
            )}
            </>
            )}
          </div>
        </div>
      )}
      {/* One header per "own"-pane indicator (RSI/CHOP/MACD), same strip as volume's above —
          actions stay at a constant reduced opacity instead of hover-revealed (there's no
          existing hover-tracking state covering these panes' own screen area the way
          hoverVolumeY already did for volume, and building one just for this would be a lot of
          plumbing for a cosmetic difference). Gear opens the same settings modal price-overlay
          indicators use (period, or MACD's fast/slow/signal) — double-clicking the label does
          the same, matching that same legend's convention. */}
      {ownPaneIndicators.map((ind, idx) => (
        <div
          key={ind.id}
          className={[
            "lq-chart__pane-header",
            "lq-chart__pane-header--always-visible",
            ind.paneCollapsed && "lq-chart__pane-header--collapsed",
            draggingPaneId === ind.id && "lq-chart__pane-header--dragging",
          ]
            .filter(Boolean)
            .join(" ")}
          style={{
            top: dims.margin.top + priceHeight + indicatorPaneTops[idx],
            left: dims.margin.left,
            // Replié, la ligne de titre est tout le panneau : elle va jusqu'au bord droit, sous l'axe des prix compris.
            width: ind.paneCollapsed ? dims.boundedWidth + dims.margin.right : dims.boundedWidth,
            height: SUB_PANE_COLLAPSED_HEIGHT,
          }}
        >
          {!ind.paneCollapsed && (
            <div
              className="lq-chart__pane-resize-handle"
              onPointerDown={(e) => startPaneResize(ind.id, e)}
              aria-hidden="true"
            >
              <span className="lq-chart__pane-resize-grip" aria-hidden="true" />
            </div>
          )}
          <div className="lq-chart__pane-header-primary">
            <button
              type="button"
              className="lq-chart__pane-drag-handle"
              onPointerDown={(e) => {
                e.stopPropagation();
                e.preventDefault();
                setDraggingPaneId(ind.id);
              }}
              aria-label={`${uiText("Réordonner", "Reorder", "Reordenar")} ${indicatorLabel(ind)}`}
              title={uiText("Glisser pour réordonner les panneaux", "Drag to reorder panes", "Arrastrar para reordenar los paneles")}
            >
              <GripIcon size={12} />
            </button>
            {ind.legendHidden && !ind.paneCollapsed ? (
              legendHandle(indicatorLabel(ind), onTogglePaneLegend && (() => onTogglePaneLegend(ind.id)))
            ) : (
            <>
            {/* Collapse/expand chevron, right after the grip handle — a "twisty" convention,
                no longer pushed to the pane's far right edge via space-between. */}
            {ind.paneCollapsed ? (
              <button
                type="button"
                className="lq-chart__pane-header-action"
                onClick={() => commitIndicators(indicators.map((i) => (i.id === ind.id ? { ...i, paneCollapsed: false } : i)))}
                aria-label={uiText(`Agrandir le panneau ${indicatorLabel(ind)}`, `Expand ${indicatorLabel(ind)} pane`, `Ampliar el panel ${indicatorLabel(ind)}`)}
              >
                <ChevronUpIcon size={12} />
              </button>
            ) : (
              <button
                type="button"
                className="lq-chart__pane-header-action"
                onClick={() => commitIndicators(indicators.map((i) => (i.id === ind.id ? { ...i, paneCollapsed: true } : i)))}
                aria-label={uiText(`Réduire le panneau ${indicatorLabel(ind)}`, `Collapse ${indicatorLabel(ind)} pane`, `Reducir el panel ${indicatorLabel(ind)}`)}
              >
                <ChevronDownIcon size={12} />
              </button>
            )}
            {/* The header itself is pointer-events: none (see .lq-chart__pane-header-label's
                own CSS) so double-clicking has to target the label specifically. Collapsed:
                expands the pane instead of opening its settings — there's no gear button
                visible to double-click toward while collapsed anyway (see below), so this is
                the only way to reach it short of the chevron. Expanded: same settings shortcut
                as before, matching the indicator legend's own double-click convention. */}
            <span
              className="lq-chart__pane-header-label"
              onDoubleClick={() =>
                ind.paneCollapsed
                  ? commitIndicators(indicators.map((i) => (i.id === ind.id ? { ...i, paneCollapsed: false } : i)))
                  : openIndicatorSettings(ind.id)
              }
            >
              {indicatorLabel(ind)}
            </span>
            {/* The RSI/CHOP/MACD equivalent of the price pane's own OHLC readout — this
                indicator's own value(s) at the hovered candle, falling back to the most
                recent one, same convention. MACD shows all three of its own series since none
                of them alone represents "the" value the way a single RSI/CHOP number does. */}
            {!ind.paneCollapsed &&
              data.length > 0 &&
              (() => {
                // Un fondamental resté sur un indice (layout, modèle) : rien de tracé, et la raison ici.
                if (unavailableForSymbol(ind, symbolIsEquity)) return <span className="lq-chart__symbol-info-ohlc lq-chart__indicator-unavailable">{UNAVAILABLE_FOR_SYMBOL}</span>;
                const entry = indicatorValues.find((v) => v.indicator.id === ind.id);
                const value = entry?.values[hoverIndex !== null ? hoverIndex : data.length - 1];
                if (value === null || value === undefined) return null;
                // « Inertie multi-UT » : sa propre légende, une bulle d'aide par valeur.
                if (isMtfInertiaPoint(value)) return <MtfInertiaLegend indicator={ind} point={value} />;
                return (
                  <span className="lq-chart__symbol-info-ohlc">
                    {typeof value === "number"
                      ? (paneValueFormatter(ind) ?? formatCompactNumber)(value)
                      : "macd" in value
                        ? `MACD ${formatCompactNumber(value.macd)} · Signal ${value.signal !== null ? formatCompactNumber(value.signal) : "–"} · Hist ${
                            value.histogram !== null ? formatCompactNumber(value.histogram) : "–"
                          }`
                        : "adx" in value
                          ? `ADX ${formatCompactNumber(value.adx)} · +DI ${formatCompactNumber(value.plusDI)} · -DI ${formatCompactNumber(value.minusDI)}`
                          : "multi" in value
                            ? // A `plot.pane` with 2+ of its own series — one compact "label value"
                              // per series, in the same declared order as `multiSeries`, same spirit
                              // as MACD's own fixed "MACD x.xx · Signal x.xx" readout just above but
                              // generalized to the script's own series names instead of fixed ones.
                              (ind.customData?.multiSeries ?? [])
                                .map((entry) => {
                                  const sub = value.multi[entry.key];
                                  if (sub === null) return null;
                                  const text = typeof sub === "number" ? (paneValueFormatter(ind) ?? formatCompactNumber)(sub) : `${formatCompactNumber(sub.upper)}/${formatCompactNumber(sub.lower)}`;
                                  return `${entry.label} ${text}`;
                                })
                                .filter((s): s is string => s !== null)
                                .join(" · ")
                            : null}
                  </span>
                );
              })()}
            {/* Moyennes posées sur ce panneau (clic droit) : leur nom, leur valeur au survol ; un clic ouvre leurs
                réglages, la croix les retire. */}
            {!ind.paneCollapsed && attachedLegend(ind.id)}
            {(
              // Mêmes boutons, même taille et même ordre que la ligne d'un indicateur de la légende du graphique
              // (ChartLegend) : code, aide, corbeille, puis « … » (alerte, masquer, supprimer, paramètres,
              // informations). Le plein écran du panneau, propre aux panneaux, ferme la marche.
              <div className="lq-chart__pane-header-actions lq-chart__pane-header-actions--visible">
                {alertedIndicatorIds?.has(ind.id) && onOpenIndicatorAlert && (
                  <button
                    type="button"
                    className={`${PANE_ACTION} lq-chart__indicator-legend-action--alert-active`}
                    onClick={() => onOpenIndicatorAlert(ind)}
                    aria-pressed
                    aria-label={`${uiText("Alertes sur", "Alerts on", "Alertas en")} ${indicatorLabel(ind)}`}
                  >
                    <AlarmClockIcon size={LEGEND_ICON} />
                  </button>
                )}
                {(() => {
                  // « Voir le code » (comme la légende) ; à défaut, pour un indicateur produit par un script, le
                  // raccourci vers ce script dans l'éditeur.
                  if (onOpenIndicatorCode && hasIndicatorCode?.(ind)) {
                    return (
                      <button type="button" className={PANE_ACTION} onClick={() => onOpenIndicatorCode(ind)} aria-label={uiText(`Voir le code de ${indicatorLabel(ind)}`, `View ${indicatorLabel(ind)} code`, `Ver el código de ${indicatorLabel(ind)}`)} title={uiText("Voir le code", "View code", "Ver el código")}>
                        <CodeIcon size={LEGEND_ICON} />
                      </button>
                    );
                  }
                  const scriptId = onEditScript ? scriptIdFromIndicatorId(ind.customData?.id) : null;
                  if (!onEditScript || !scriptId) return null;
                  return (
                    <button type="button" className={PANE_ACTION} onClick={() => onEditScript(scriptId)} aria-label={uiText(`Modifier le script de ${indicatorLabel(ind)}`, `Edit ${indicatorLabel(ind)} script`, `Editar el script de ${indicatorLabel(ind)}`)} title={uiText("Modifier le script", "Edit script", "Editar el script")}>
                      <CodeIcon size={LEGEND_ICON} />
                    </button>
                  );
                })()}
                {!ind.customData && <IndicatorHelpButton kind={ind.kind} className={PANE_ACTION} />}
                <button type="button" className={PANE_ACTION} onClick={() => removeIndicator(ind.id)} aria-label={`${uiText("Supprimer", "Remove", "Eliminar")} ${indicatorLabel(ind)}`} title={uiText("Supprimer", "Remove", "Eliminar")}>
                  <TrashIcon size={LEGEND_ICON} />
                </button>
                <IndicatorLegendMenu
                  className={PANE_ACTION}
                  label={indicatorLabel(ind)}
                  canAlert={Boolean(onOpenIndicatorAlert) && ind.customData?.draw !== "zones" && ind.customData?.draw !== "boxes"}
                  hasAlert={alertedIndicatorIds?.has(ind.id) ?? false}
                  hidden={ind.hidden === true}
                  onAlert={() => onOpenIndicatorAlert?.(ind)}
                  onToggleHidden={() => toggleIndicatorHidden?.(ind.id)}
                  onRemove={() => removeIndicator(ind.id)}
                  onSettings={() => openIndicatorSettings(ind.id)}
                  onInfo={infoAction(ind, () => infoTargetFor(ind))}
                  onObjectTree={onOpenObjectTree}
                  paneCollapsed={ind.paneCollapsed === true}
                  onTogglePaneCollapsed={() => commitIndicators(indicators.map((i) => (i.id === ind.id ? { ...i, paneCollapsed: !ind.paneCollapsed } : i)))}
                />
                <button
                  type="button"
                  className={PANE_ACTION}
                  // Replié : le plein écran le déplie d'abord (un panneau replié n'a que sa ligne de titre).
                  onClick={() => {
                    if (ind.paneCollapsed) commitIndicators(indicators.map((i) => (i.id === ind.id ? { ...i, paneCollapsed: false } : i)));
                    onTogglePaneFullscreen(ind.id);
                  }}
                  aria-label={
                    fullscreenPaneId === ind.id
                      ? uiText(`Quitter le plein écran de ${indicatorLabel(ind)}`, `Exit ${indicatorLabel(ind)} fullscreen`, `Salir de pantalla completa de ${indicatorLabel(ind)}`)
                      : uiText(`Plein écran de ${indicatorLabel(ind)}`, `${indicatorLabel(ind)} fullscreen`, `Pantalla completa de ${indicatorLabel(ind)}`)
                  }
                  title={fullscreenPaneId === ind.id ? uiText("Quitter le plein écran", "Exit fullscreen", "Salir de pantalla completa") : uiText("Plein écran du panneau", "Pane fullscreen", "Pantalla completa del panel")}
                >
                  {fullscreenPaneId === ind.id ? <MinimizeIcon size={LEGEND_ICON} /> : <MaximizeIcon size={LEGEND_ICON} />}
                </button>
              </div>
            )}
            </>
            )}
          </div>
        </div>
      ))}
    </>
  );
}
