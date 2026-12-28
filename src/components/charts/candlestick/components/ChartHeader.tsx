import type { ChartHeaderAction } from "../interfaces/ChartHeaderAction.interface";
import { createPortal } from "react-dom";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject, type Dispatch, type SetStateAction } from "react";
import { Popover } from "../../../forms/Popover";
import { InertialScroller, isNotchedWheel, wheelDeltaPx } from "../../../primitives/inertialScroll";
import {
  ChevronDownIcon,
  StarIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ActivityIcon,
  CalendarIcon,
  MaximizeIcon,
  MinimizeIcon,
  LinkIcon,
  PlayIcon,
  PauseIcon,
  PrevTrackIcon,
  CloseIcon,
  SearchIcon,
  CameraIcon,
  VisibleRangeIcon,
  SettingsIcon,
} from "../../../icons";
import type { ChartDisplayMode } from "../interfaces/ChartDisplayMode.interface";
import type { TimeframeEntry } from "../interfaces/TimeframeEntry.interface";
import type { ChartTemplate, ChartTemplateMenuSection } from "../interfaces/ChartTemplate.interface";
import { CHART_DISPLAY_MODES, type ChartDisplayModeDef } from "../chartModes";
import { isTimeframeGroup } from "../timeframes";
import type { TimeframeOption } from "../interfaces/TimeframeOption.interface";

function flattenTimeframeOptions(entries: TimeframeEntry[] | undefined): TimeframeOption[] {
  return (entries ?? []).flatMap((e) => (isTimeframeGroup(e) ? e.options : [e]));
}
import { barRangeLabels as defaultBarRangeLabels, type BarRangeLabels, type BarRangeOption, type BarRangeValue } from "../hooks/useBarRangeSelection";
import { TemplateControls, type TemplateControlsHandle } from "./TemplateControls";
import { TimeframeSheet, useTimeframeSheetMedia } from "./TimeframeSheet";
import { uiText } from "../uiText";
import { Toggle } from "../../../primitives/Toggle";
import { getIndicatorLanguage } from "../indicatorLanguage";

export interface ChartHeaderProps {
  /** App-defined top-bar buttons (see `ChartHeaderAction`). */
  headerActions?: ChartHeaderAction[];
  /** Variation du jour (points et %), en grand au bout de la barre ; la même que la légende. */
  dayChangeText?: string;
  dayChangeUp?: boolean;
  /** Cours actuel (dernière clôture), à gauche de la variation du jour, même format que la légende. */
  dayPriceText?: string;
  /** Ouverture du jour, au-dessus du cours actuel (« O » / « C » sur deux lignes). */
  dayOpenText?: string;
  /** Cours actuel au-dessus (true) ou en dessous (false) de l'ouverture du jour : couleur de la ligne « C ». */
  dayAboveOpen?: boolean;
  /** Bouton du symbole affiché, en tête de la barre : son nom, et un clic ouvre la recherche pour en
   *  changer (catégories et listes de l'utilisateur). Absent sans `onSymbolSelect`. Ajouter un symbole
   *  de comparaison passe par le menu du clic droit sur le graphique. */
  /** Valeurs simples (pas un objet) : l'en-tête est mémorisé (`stableMemo`), un objet neuf à chaque
   *  rendu du graphique le redessinerait à chaque mouvement de la souris. */
  symbolButtonLabel?: string;
  onSymbolButtonClick?: () => void;
  timeframes: TimeframeEntry[] | undefined;
  timeframe: string | undefined;
  onTimeframeChange: ((value: string) => void) | undefined;
  /** Unités de temps favorites : un bouton chacune dans l'en-tête, à côté de la flèche qui ouvre la liste complète
   *  (une étoile par unité dans la liste les ajoute ou les retire). Absent : l'ancien bouton unique. */
  favoriteTimeframes?: string[];
  /** Couleur du texte de chaque unité favorite d'après l'état du marché (voir `marketStateTone`). */
  timeframeTones?: Record<string, "up" | "down" | "neutral">;
  onToggleFavoriteTimeframe?: (value: string) => void;
  tfOpen: boolean;
  setTfOpen: Dispatch<SetStateAction<boolean>>;
  tfAnchorRef: RefObject<HTMLButtonElement>;
  currentTimeframeLabel: string | null;
  /** Libellé court de l'unité de temps fourni par l'application (`TimeframeOption.shortLabel`). */
  currentTimeframeShortLabel?: string | null;
  barRangeOptions: BarRangeOption[];
  /** Libellés de la liste « Zone visible » (titre, « Custom », plages) dans la langue en cours. Absent : français. */
  barRangeLabels?: BarRangeLabels;
  selectedRange: BarRangeValue | null;
  rangeOpen: boolean;
  setRangeOpen: Dispatch<SetStateAction<boolean>>;
  rangeAnchorRef: RefObject<HTMLButtonElement>;
  applyRange: (range: BarRangeValue) => void;
  displayModeAnchorRef: RefObject<HTMLButtonElement>;
  displayModeOpen: boolean;
  setDisplayModeOpen: Dispatch<SetStateAction<boolean>>;
  currentModeEntry: ChartDisplayModeDef;
  chartDisplayMode: ChartDisplayMode;
  setChartDisplayMode: (mode: ChartDisplayMode) => void;
  onChartDisplayModeChange: ((mode: ChartDisplayMode) => void) | undefined;
  /** Ouvre les paramètres système sur l'onglet Bougies, sous-onglet du type donné (roue dentée du menu). */
  onOpenChartTypeSettings?: (mode: ChartDisplayMode) => void;
  /** Interrupteurs du menu des types (bougie creuse, aire sous la courbe) : leur état et leur bascule. */
  chartTypeSwitches?: Partial<Record<ChartDisplayMode, { label: string; checked: boolean; onToggle: () => void }>>;
  showIndicators: boolean;
  /** Ouvre la fenêtre de recherche sur l'onglet « Indicateurs ». */
  openIndicatorPicker: () => void;
  seasonality: boolean;
  setSeasonalityOpen: (open: boolean) => void;
  replay: boolean;
  replayArmed: boolean;
  replayActive: boolean;
  replayPlaying: boolean;
  replaySpeed: number;
  replaySpeedOpen: boolean;
  setReplaySpeedOpen: Dispatch<SetStateAction<boolean>>;
  replaySpeedAnchorRef: RefObject<HTMLButtonElement>;
  onReplayTriggerClick: () => void;
  onReplayTogglePlay: () => void;
  onReplaySpeedChange: (speed: number) => void;
  onReplayQuit: () => void;
  /** The user panned or zoomed away during a replay, so the view no longer follows the cutoff:
   *  shows « Suivre », which hands it back (see useZoomAndScales' replay auto-follow). */
  replayFollowSuspended?: boolean;
  onReplayFollow?: () => void;
  /** Starts the replay at a random past instant (no cursor placed by hand: no anchoring bias). */
  onReplayRandom: () => void;
  /** The replay cutoff as an `<input type="date">` value, and the bounds of the data behind it —
   *  see `toDayInputValue`. Empty while no cutoff is set. */
  replayDateValue: string;
  replayDateMin: string;
  replayDateMax: string;
  /** Fires with the raw `yyyy-mm-dd` the picker produced; resolving it to a candle is the caller's
   *  job (see `candleIndexForDay`), which is also the only place `data` itself is in scope. */
  onReplayDateChange: (value: string) => void;
  fullscreenToggle: boolean;
  toggleFullscreen: () => void;
  isFullscreen: boolean;
  sidePanel: boolean;
  sidePanelOpen: boolean;
  onToggleSidePanel: () => void;
  showTemplates: boolean;
  /** Téléphone : les boutons des modèles sont masqués (commandes dans le menu contextuel, via `templateControlsRef`) et
   *  l'ouverture, le cours et la variation du jour restent dans cet en-tête. */
  phone?: boolean;
  templateControlsRef?: RefObject<TemplateControlsHandle | null>;
  /** Voir `CandlestickChartProps.templateMenuSections`. */
  templateMenuSections?: ChartTemplateMenuSection[];
  templates: ChartTemplate[];
  activeTemplateId: string | null;
  startupTemplateId: string | null;
  onToggleStartupTemplate: (id: string) => void;
  templatesDirty: boolean;
  onSaveTemplate: (name?: string) => void;
  onSaveTemplateAs: (name: string) => void;
  /** Remplace le contenu d'un modèle existant (voir `useChartTemplates.overwriteTemplate`). */
  onOverwriteTemplate: (id: string) => void;
  onLoadTemplate: (id: string) => void;
  onDeleteTemplate: (id: string) => void;
  linkable: boolean;
  isLinked: boolean;
  onLinkClick: (() => void) | undefined;
  /** Bouton appareil photo : capture du graphique (télécharger, copier, ouvrir). Absent sans lui. */
  onCapture?: (action: ChartCaptureAction) => void;
}

export type ChartCaptureAction = "download" | "copy" | "open";

/** Entrées du menu de capture, dans la langue de l'interface. */
const captureActions = (): { action: ChartCaptureAction; label: string }[] => [
  { action: "download", label: uiText("Télécharger l'image", "Download image", "Descargar la imagen") },
  { action: "copy", label: uiText("Copier l'image", "Copy image", "Copiar la imagen") },
  { action: "open", label: uiText("Ouvrir l'image dans un nouvel onglet", "Open image in a new tab", "Abrir la imagen en una pestaña nueva") },
];

/** Libellé accessible du bouton « Ajouter un indicateur » de l'en-tête, dans la langue de l'interface (repris par
 *  les sélecteurs de la visite guidée). */
export const addIndicatorButtonLabel = (): string => uiText("Ajouter un indicateur", "Add indicator", "Añadir un indicador");

/** The chart's main (non-seasonality) header: timeframe picker, display-mode picker, "add
 *  indicator" button, the seasonality-mode entry point, and the fullscreen toggle — everything
 *  gated by `showHeader && !seasonalityOpen` in CandlestickChart itself. Purely presentational;
 *  every interaction is a callback prop. ("Réinitialiser le zoom" and "Écran divisé" both used to
 *  live here too — moved to ToolsRail's own rail and ChartWorkspace's own side-rail respectively,
 *  see each of those for why.) */
export function ChartHeader({
  dayChangeText,
  dayChangeUp,
  dayPriceText,
  dayOpenText,
  dayAboveOpen,
  headerActions,
  symbolButtonLabel,
  onSymbolButtonClick,
  timeframes,
  timeframe,
  onTimeframeChange,
  favoriteTimeframes,
  timeframeTones,
  onToggleFavoriteTimeframe,
  tfOpen,
  setTfOpen,
  tfAnchorRef,
  currentTimeframeLabel,
  currentTimeframeShortLabel,
  barRangeOptions,
  barRangeLabels,
  selectedRange,
  rangeOpen,
  setRangeOpen,
  rangeAnchorRef,
  applyRange,
  displayModeAnchorRef,
  displayModeOpen,
  setDisplayModeOpen,
  currentModeEntry,
  chartDisplayMode,
  setChartDisplayMode,
  onChartDisplayModeChange,
  onOpenChartTypeSettings,
  chartTypeSwitches,
  showIndicators,
  openIndicatorPicker,
  seasonality,
  setSeasonalityOpen,
  replay,
  replayArmed,
  replayActive,
  replayPlaying,
  replaySpeed,
  replaySpeedOpen,
  setReplaySpeedOpen,
  replaySpeedAnchorRef,
  onReplayTriggerClick,
  onReplayTogglePlay,
  onReplaySpeedChange,
  onReplayQuit,
  replayFollowSuspended = false,
  onReplayFollow,
  onReplayRandom,
  replayDateValue,
  replayDateMin,
  replayDateMax,
  onReplayDateChange,
  fullscreenToggle,
  toggleFullscreen,
  isFullscreen,
  sidePanel,
  sidePanelOpen,
  onToggleSidePanel,
  showTemplates,
  phone = false,
  templateControlsRef,
  templateMenuSections,
  templates,
  activeTemplateId,
  startupTemplateId,
  onToggleStartupTemplate,
  templatesDirty,
  onSaveTemplate,
  onSaveTemplateAs,
  onOverwriteTemplate,
  onLoadTemplate,
  onDeleteTemplate,
  linkable,
  isLinked,
  onLinkClick,
  onCapture,
}: ChartHeaderProps) {
  // Bouton « Zone visible - 1J » : titre et plage choisie dans la langue en cours.
  const rangeLabels = barRangeLabels ?? defaultBarRangeLabels();
  const rangeTriggerLabel = `${rangeLabels.title} - ${selectedRange ? rangeLabels[selectedRange] : rangeLabels.custom}`;
  // Entrées de l'application dans la liste du dossier (voir `CandlestickChartProps.templateMenuSections`).
  const hasTemplateMenu = !!templateMenuSections?.some((s) => s.items.length > 0);
  // Menu de l'appareil photo, comme sur TradingView : télécharger, copier, ou ouvrir la capture.
  const [captureMenuOpen, setCaptureMenuOpen] = useState(false);
  const captureAnchorRef = useRef<HTMLButtonElement>(null);
  // Menu du bouton « Replay » : choisir le point de départ sur le graphique, ou partir d'un instant tiré au hasard.
  const [replayMenuOpen, setReplayMenuOpen] = useState(false);
  const replayMenuAnchorRef = useRef<HTMLButtonElement>(null);
  const { headerRef, compact } = useCompactHeader();
  // Téléphone au doigt : la liste des unités de temps s'ouvre en feuille depuis le bas, de grandes cases qu'un appui
  // choisit toujours ; seulement les unités, sans favoris ni étoiles. Ordinateur : inchangé.
  const coarsePhone = useTimeframeSheetMedia();
  const tfSheet = phone && coarsePhone;
  const closeTf = useCallback(() => setTfOpen(() => false), [setTfOpen]);
  // « Replay » de la fenêtre active va dans la barre du haut de l'espace de travail (emplacement
  // `.lq-ws-top__replay-slot`), à gauche des alertes ; sans barre du haut il reste dans l'en-tête.
  // Téléphone : l'ouverture, le cours et la variation du jour de la fenêtre active vont au bout de la rangée des onglets
  // (emplacement `.lq-chart-workspace__mobile-quote`, ChartWorkspace), l'en-tête étant trop étroit pour les montrer.
  const [replaySlot, setReplaySlot] = useState<{ el: HTMLElement | null; active: boolean; quoteEl: HTMLElement | null }>({ el: null, active: false, quoteEl: null });
  const replaySlotRef = useRef(replaySlot);
  replaySlotRef.current = replaySlot;
  useEffect(() => {
    const header = headerRef.current;
    const ws = header?.closest(".lq-chart-workspace");
    if (!header || !ws) return;
    const update = () => {
      const el = ws.querySelector<HTMLElement>(".lq-ws-top__replay-slot");
      const quoteEl = ws.querySelector<HTMLElement>(".lq-chart-workspace__mobile-quote");
      const anyActive = ws.querySelector(".lq-chart-workspace__panel--active");
      const active = !anyActive || !!header.closest(".lq-chart-workspace__panel--active, .lq-chart-workspace__header-dock");
      // Comparé avant d’appeler le setter (voir le même observateur dans CandlestickChart) : il se déclenche à chaque
      // image d’un glisser.
      const p = replaySlotRef.current;
      if (p.el === el && p.active === active && p.quoteEl === quoteEl) return;
      replaySlotRef.current = { el, active, quoteEl };
      setReplaySlot(replaySlotRef.current);
    };
    update();
    const mo = new MutationObserver(update);
    mo.observe(ws, { subtree: true, attributes: true, attributeFilter: ["class"], childList: true });
    return () => mo.disconnect();
  }, []);
  const toReplaySlot = (node: ReactNode): ReactNode =>
    replaySlot.el ? (replaySlot.active ? createPortal(<div className="lq-ws-top__replay">{node}</div>, replaySlot.el) : null) : node;

  return (
    <div ref={headerRef} className={["lq-chart__header", compact && "lq-chart__header--compact", phone && "lq-chart__header--phone"].filter(Boolean).join(" ")}>
      {onSymbolButtonClick && symbolButtonLabel !== undefined && (
        <button
          type="button"
          className="lq-chart__timeframe-trigger lq-chart__symbol-trigger"
          onClick={onSymbolButtonClick}
          aria-label={uiText(
            `Symbole affiché : ${symbolButtonLabel}. Changer de symbole`,
            `Displayed symbol: ${symbolButtonLabel}. Change symbol`,
            `Símbolo mostrado: ${symbolButtonLabel}. Cambiar de símbolo`,
          )}
          title={uiText(
            "Changer de symbole (le clic droit sur le graphique ajoute un symbole de comparaison)",
            "Change symbol (right-click on the chart adds a comparison symbol)",
            "Cambiar de símbolo (el clic derecho en el gráfico añade un símbolo de comparación)",
          )}
        >
          <SearchIcon size={14} />
          <span className="lq-chart__timeframe-trigger-label">{symbolButtonLabel}</span>
          <ChevronDownIcon size={12} />
        </button>
      )}
      {timeframes && timeframes.length > 0 && (
        <>
          {/* Téléphone au doigt (`tfSheet`) : pas de raccourcis des unités favorites à côté du bouton, seulement le
              bouton de l'unité affichée qui ouvre la feuille (demande utilisateur). Ordinateur : inchangé. */}
          {favoriteTimeframes && !compact && !tfSheet ? (
            <div className="lq-chart__tf-group" role="group" aria-label={uiText("Unités de temps", "Timeframes", "Temporalidades")}>
              {flattenTimeframeOptions(timeframes)
                .filter((o) => favoriteTimeframes.includes(o.value) || o.value === timeframe)
                .map((o) => (
                  <button
                    key={o.value}
                    type="button"
                    className={["lq-chart__tf-quick", o.value === timeframe && "lq-chart__tf-quick--active", timeframeTones?.[o.value] === "up" && "lq-chart__tf-quick--up", timeframeTones?.[o.value] === "down" && "lq-chart__tf-quick--down"].filter(Boolean).join(" ")}
                    aria-pressed={o.value === timeframe}
                    title={o.label}
                    onClick={() => onTimeframeChange?.(o.value)}
                  >
                    {o.shortLabel ?? shortTimeframeLabel(o.label)}
                  </button>
                ))}
              <button
                ref={tfAnchorRef}
                type="button"
                className={["lq-chart__tf-more", tfOpen && "lq-chart__tf-more--open"].filter(Boolean).join(" ")}
                onClick={() => setTfOpen((o) => !o)}
                aria-label={uiText("Toutes les unités de temps", "All timeframes", "Todas las temporalidades")}
                aria-expanded={tfOpen}
                title={uiText("Toutes les unités de temps", "All timeframes", "Todas las temporalidades")}
              >
                <ChevronDownIcon size={12} />
              </button>
            </div>
          ) : (
            <button ref={tfAnchorRef} type="button" className="lq-chart__timeframe-trigger" onClick={() => setTfOpen((o) => !o)}>
              <span className="lq-chart__timeframe-trigger-label" title={compact ? (currentTimeframeLabel ?? undefined) : undefined}>
                {compact && currentTimeframeLabel ? (currentTimeframeShortLabel ?? shortTimeframeLabel(currentTimeframeLabel)) : (currentTimeframeLabel ?? uiText("Intervalle", "Interval", "Intervalo"))}
              </span>
              <ChevronDownIcon size={12} />
            </button>
          )}
          {tfSheet && (
            <TimeframeSheet
              open={tfOpen}
              onClose={closeTf}
              groups={timeframes.map((entry) => ({
                label: isTimeframeGroup(entry) ? entry.group : undefined,
                options: (isTimeframeGroup(entry) ? entry.options : [entry]).map((o) => ({ value: o.value, label: o.label, short: o.shortLabel ?? shortTimeframeLabel(o.label) })),
              }))}
              current={timeframe}
              onSelect={(v) => onTimeframeChange?.(v)}
            />
          )}
          <Popover open={tfOpen && !tfSheet} onClose={() => setTfOpen(() => false)} anchorRef={tfAnchorRef} placement="bottom">
            <div className={["lq-chart__timeframe-menu", favoriteTimeframes && "lq-chart__tf-menu"].filter(Boolean).join(" ")}>
              {timeframes.map((entry) => {
                const options = isTimeframeGroup(entry) ? entry.options : [entry];
                const cells = options.map((opt) => {
                  const fav = favoriteTimeframes?.includes(opt.value) ?? false;
                  if (!favoriteTimeframes) {
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        className={["lq-chart__timeframe-option", opt.value === timeframe && "lq-chart__timeframe-option--selected"].filter(Boolean).join(" ")}
                        onClick={() => {
                          onTimeframeChange?.(opt.value);
                          setTfOpen(() => false);
                        }}
                      >
                        {opt.label}
                      </button>
                    );
                  }
                  return (
                    <div key={opt.value} className={["lq-chart__tf-cell", opt.value === timeframe && "lq-chart__tf-cell--selected"].filter(Boolean).join(" ")}>
                      <button
                        type="button"
                        className="lq-chart__tf-cell-button"
                        title={opt.label}
                        onClick={() => {
                          onTimeframeChange?.(opt.value);
                          setTfOpen(() => false);
                        }}
                      >
                        {opt.shortLabel ?? shortTimeframeLabel(opt.label)}
                      </button>
                      {onToggleFavoriteTimeframe && (
                        <button
                          type="button"
                          className={["lq-chart__tf-star", fav && "lq-chart__tf-star--on"].filter(Boolean).join(" ")}
                          aria-pressed={fav}
                          aria-label={fav ? uiText(`Retirer ${opt.label} des favoris`, `Remove ${opt.label} from favorites`, `Quitar ${opt.label} de favoritos`) : uiText(`Ajouter ${opt.label} aux favoris`, `Add ${opt.label} to favorites`, `Añadir ${opt.label} a favoritos`)}
                          onClick={() => onToggleFavoriteTimeframe(opt.value)}
                        >
                          <StarIcon size={10} />
                        </button>
                      )}
                    </div>
                  );
                });
                if (!isTimeframeGroup(entry)) return favoriteTimeframes ? <div key={entry.value} className="lq-chart__tf-grid">{cells}</div> : cells;
                return (
                  <div key={entry.group} className="lq-chart__timeframe-group">
                    <div className="lq-chart__timeframe-group-label">{entry.group}</div>
                    {favoriteTimeframes ? <div className="lq-chart__tf-grid">{cells}</div> : cells}
                  </div>
                );
              })}
            </div>
          </Popover>
          <button
            ref={rangeAnchorRef}
            type="button"
            className="lq-chart__timeframe-trigger"
            onClick={() => setRangeOpen((o) => !o)}
            aria-label={rangeTriggerLabel}
            title={compact || !selectedRange ? rangeTriggerLabel : undefined}
          >
            {/* Zone personnalisée : l'icône seule (le libellé complet en infobulle), plus compact. */}
            {compact || !selectedRange ? <VisibleRangeIcon size={15} /> : <span className="lq-chart__timeframe-trigger-label">{rangeTriggerLabel}</span>}
            <ChevronDownIcon size={12} />
          </button>
          <Popover open={rangeOpen} onClose={() => setRangeOpen(() => false)} anchorRef={rangeAnchorRef} placement="bottom">
            <div className="lq-chart__timeframe-menu">
              {barRangeOptions.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  className={["lq-chart__timeframe-option", opt.value === selectedRange && "lq-chart__timeframe-option--selected"]
                    .filter(Boolean)
                    .join(" ")}
                  onClick={() => applyRange(opt.value)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </Popover>
        </>
      )}
      {/* No dedicated prop gates this (unlike `showIndicators`/`drawingTools`) — it rides on
          `showHeader` same as zoomable/fullscreenToggle, so it's on by default and only
          disappears in the edge case where a caller has already opted out of every other
          header feature too. */}
      <button
        ref={displayModeAnchorRef}
        type="button"
        className="lq-chart__icon-button"
        onClick={() => setDisplayModeOpen((o) => !o)}
        aria-label={uiText("Mode d'affichage", "Chart type", "Tipo de gráfico")}
        title={uiText("Mode d'affichage", "Chart type", "Tipo de gráfico")}
      >
        <currentModeEntry.icon size={14} />
      </button>
      <Popover open={displayModeOpen} onClose={() => setDisplayModeOpen(() => false)} anchorRef={displayModeAnchorRef} placement="bottom">
        <div className="lq-chart__display-mode-menu">
          {CHART_DISPLAY_MODES.map((entry) => (
            <div key={entry.mode} className={["lq-chart__display-mode-row", entry.mode === chartDisplayMode && "lq-chart__display-mode-row--selected"].filter(Boolean).join(" ")}>
              <button
                type="button"
                className={["lq-chart__display-mode-option", entry.mode === chartDisplayMode && "lq-chart__display-mode-option--selected"]
                  .filter(Boolean)
                  .join(" ")}
                onClick={() => {
                  setChartDisplayMode(entry.mode);
                  onChartDisplayModeChange?.(entry.mode);
                  setDisplayModeOpen(() => false);
                }}
              >
                <entry.icon size={15} />
                {entry.label}
              </button>
              {chartTypeSwitches?.[entry.mode] && (
                <span className="lq-chart__display-mode-switch" title={chartTypeSwitches[entry.mode]!.label}>
                  {/* Libellé court à côté de l'interrupteur : « Pleine / Creuse » pour les bougies, « Stats » pour Heikin Ashi,
                      Renko et Line Break (bandeau des séries), « Aire » pour les lignes. */}
                  <span className="lq-chart__display-mode-switch-label" aria-hidden="true">
                    {entry.mode === "candle"
                      ? chartTypeSwitches[entry.mode]!.checked
                        ? uiText("Creuse", "Hollow", "Hueca")
                        : uiText("Pleine", "Filled", "Llena")
                      : entry.mode === "heikinAshi" || entry.mode === "renko" || entry.mode === "lineBreak"
                        ? "Stats"
                        : uiText("Aire", "Area", "Área")}
                  </span>
                  <Toggle
                    className="lq-toggle--compact"
                    checked={chartTypeSwitches[entry.mode]!.checked}
                    onChange={() => {
                      chartTypeSwitches[entry.mode]!.onToggle();
                      if (entry.mode !== chartDisplayMode) {
                        setChartDisplayMode(entry.mode);
                        onChartDisplayModeChange?.(entry.mode);
                      }
                    }}
                    ariaLabel={`${entry.label} : ${chartTypeSwitches[entry.mode]!.label}`}
                  />
                </span>
              )}
              {onOpenChartTypeSettings && (
                <button
                  type="button"
                  className="lq-chart__display-mode-settings"
                  aria-label={uiText(`Paramètres : ${entry.label}`, `Settings: ${entry.label}`, `Ajustes: ${entry.label}`)}
                  title={uiText("Paramètres", "Settings", "Ajustes")}
                  onClick={(e) => {
                    e.stopPropagation();
                    setDisplayModeOpen(() => false);
                    onOpenChartTypeSettings(entry.mode);
                  }}
                >
                  <SettingsIcon size={13} />
                </button>
              )}
            </div>
          ))}
        </div>
      </Popover>
      {/* Saisonnalité : juste à droite du type de graphique (« Mode d'affichage »). */}
      {seasonality && (
        <button
          type="button"
          className="lq-chart__icon-button"
          onClick={() => setSeasonalityOpen(true)}
          aria-label={uiText("Saisonnalité", "Seasonality", "Estacionalidad")}
          title={uiText(
            "Saisonnalité : performance moyenne par période, agrégée sur l'historique",
            "Seasonality: average performance per period, aggregated over the history",
            "Estacionalidad: rendimiento medio por periodo, agregado sobre el histórico",
          )}
        >
          <CalendarIcon size={14} />
        </button>
      )}
      {/* Emplacement du menu « Disposition des fenêtres » de l'espace de travail, juste après le type de graphique. */}
      <span className="lq-chart__layout-slot" />
      {showIndicators && (
        <button
          type="button"
          className={["lq-chart__icon-button", !compact && "lq-chart__indicators-button"].filter(Boolean).join(" ")}
          onClick={() => openIndicatorPicker()}
          aria-label={addIndicatorButtonLabel()}
        >
          {!compact && <span>{uiText("Indicateurs", "Indicators", "Indicadores")}</span>}
          <ActivityIcon size={14} />
        </button>
      )}
      {/* "Replay" — arms bar-replay mode (see useReplayState.ts's own doc): moving the pointer
          over the chart dims everything to its right, a click freezes that as the cutoff and
          replaces this trigger with Lecture/Pause/Vitesse/Quitter le replay below. Clicking again
          while still choosing (replayArmed) cancels back to idle instead of committing — same
          "click the active one again to back out" convention as everywhere else in this header. */}
      {replay && toReplaySlot(<>{
        (replayActive ? (
          <>
            <button
              type="button"
              className="lq-chart__icon-button"
              onClick={onReplayTogglePlay}
              aria-label={replayPlaying ? uiText("Pause", "Pause", "Pausa") : uiText("Lecture", "Play", "Reproducir")}
              title={replayPlaying ? uiText("Pause", "Pause", "Pausa") : uiText("Lecture", "Play", "Reproducir")}
            >
              {replayPlaying ? <PauseIcon size={14} /> : <PlayIcon size={14} />}
            </button>
            {replayFollowSuspended && onReplayFollow && (
              <button
                type="button"
                className="lq-chart__timeframe-trigger"
                onClick={onReplayFollow}
                aria-label={uiText("Suivre la lecture", "Follow playback", "Seguir la reproducción")}
                title={uiText(
                  "Revenir sur la dernière bougie révélée et la suivre pendant la lecture",
                  "Go back to the last revealed candle and follow it during playback",
                  "Volver a la última vela revelada y seguirla durante la reproducción",
                )}
              >
                <span className="lq-chart__timeframe-trigger-label">{uiText("Suivre", "Follow", "Seguir")}</span>
              </button>
            )}
            <button
              ref={replaySpeedAnchorRef}
              type="button"
              className="lq-chart__timeframe-trigger"
              onClick={() => setReplaySpeedOpen((o) => !o)}
              aria-label={uiText("Vitesse de lecture", "Playback speed", "Velocidad de reproducción")}
            >
              <span className="lq-chart__timeframe-trigger-label">{replaySpeed}×</span>
              <ChevronDownIcon size={12} />
            </button>
            <Popover open={replaySpeedOpen} onClose={() => setReplaySpeedOpen(false)} anchorRef={replaySpeedAnchorRef} placement="bottom">
              <div className="lq-chart__timeframe-menu">
                {[1, 2, 5, 10, 15, 20, 30, 40, 50, 75, 100].map((s) => (
                  <button
                    key={s}
                    type="button"
                    className={["lq-chart__timeframe-option", s === replaySpeed && "lq-chart__timeframe-option--selected"]
                      .filter(Boolean)
                      .join(" ")}
                    onClick={() => {
                      onReplaySpeedChange(s);
                      setReplaySpeedOpen(false);
                    }}
                  >
                    {s}×
                  </button>
                ))}
              </div>
            </Popover>
            {/* Jump straight to a day instead of clicking for it on the chart or waiting for
                playback to reach it. Native `<input type="date">` rather than a hand-rolled
                calendar: it brings the platform's own picker — which on a phone is the OS wheel,
                by far the best date entry available there — plus keyboard entry and locale-correct
                formatting, none of which would be worth rebuilding here. `min`/`max` bound it to
                the data actually loaded, so the picker can't offer a day the chart has no candle
                for. A day inside those bounds but without its own candle (a weekend, a holiday)
                resolves backwards to the last session before it — see `candleIndexForDay`. */}
            <input
              type="date"
              className="lq-chart__replay-date"
              value={replayDateValue}
              min={replayDateMin}
              max={replayDateMax}
              onChange={(e) => onReplayDateChange(e.target.value)}
              aria-label={uiText("Date du replay", "Replay date", "Fecha del replay")}
              title={uiText("Aller à une date précise", "Go to a specific date", "Ir a una fecha precisa")}
            />
            <button type="button" className="lq-chart__icon-button" onClick={onReplayQuit} aria-label={uiText("Quitter le replay", "Exit replay", "Salir del replay")} title={uiText("Quitter le replay", "Exit replay", "Salir del replay")}>
              <CloseIcon size={14} />
            </button>
          </>
        ) : (
          <>
            {/* Au repos, « Replay » ouvre ses options (point de départ choisi sur le graphique, ou tiré au hasard) ;
                pendant le choix du point, il l'annule comme avant. */}
            <button
              ref={replayMenuAnchorRef}
              type="button"
              className={["lq-chart__icon-button", replayArmed && "lq-chart__replay-trigger--armed", replayMenuOpen && !replayArmed && "lq-chart__icon-button--active"].filter(Boolean).join(" ")}
              onClick={() => (replayArmed ? onReplayTriggerClick() : setReplayMenuOpen((o) => !o))}
              aria-label="Replay"
              aria-haspopup={replayArmed ? undefined : "menu"}
              aria-expanded={replayArmed ? undefined : replayMenuOpen}
              title={
                replayArmed
                  ? uiText(
                      "Cliquez sur la chart pour choisir le point de départ (ou ici pour annuler)",
                      "Click on the chart to choose the starting point (or here to cancel)",
                      "Haga clic en el gráfico para elegir el punto de partida (o aquí para cancelar)",
                    )
                  : "Replay"
              }
            >
              <PrevTrackIcon size={16} />
            </button>
            <Popover open={replayMenuOpen && !replayArmed} onClose={() => setReplayMenuOpen(false)} anchorRef={replayMenuAnchorRef} placement="bottom">
              <div className="lq-chart__timeframe-menu" role="menu">
                <button
                  type="button"
                  role="menuitem"
                  className="lq-chart__timeframe-option lq-chart__replay-option"
                  onClick={() => {
                    setReplayMenuOpen(false);
                    onReplayTriggerClick();
                  }}
                >
                  <PrevTrackIcon size={14} />
                  <span>
                    {uiText("Choisir le point de départ", "Choose the starting point", "Elegir el punto de partida")}
                    <small>{uiText("Cliquez ensuite sur le graphique", "Then click on the chart", "Luego haga clic en el gráfico")}</small>
                  </span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className="lq-chart__timeframe-option lq-chart__replay-option"
                  title={uiText(
                    "Démarrer le replay à un instant tiré au hasard dans le passé (sans choisir le point soi-même : pas de biais)",
                    "Start the replay at a random point in the past (without choosing it yourself: no bias)",
                    "Iniciar el replay en un instante aleatorio del pasado (sin elegirlo uno mismo: sin sesgo)",
                  )}
                  onClick={() => {
                    setReplayMenuOpen(false);
                    onReplayRandom();
                  }}
                >
                  <svg width={14} height={14} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.4} aria-hidden="true">
                    <rect x={2} y={2} width={12} height={12} rx={2.5} />
                    <circle cx={5.5} cy={5.5} r={0.9} fill="currentColor" stroke="none" />
                    <circle cx={10.5} cy={10.5} r={0.9} fill="currentColor" stroke="none" />
                    <circle cx={10.5} cy={5.5} r={0.9} fill="currentColor" stroke="none" />
                    <circle cx={5.5} cy={10.5} r={0.9} fill="currentColor" stroke="none" />
                    <circle cx={8} cy={8} r={0.9} fill="currentColor" stroke="none" />
                  </svg>
                  <span>
                    {uiText("Au hasard", "Random", "Al azar")}
                    <small>{uiText("Un instant du passé tiré au hasard, sans biais", "A random point in the past, no bias", "Un instante del pasado al azar, sin sesgo")}</small>
                  </span>
                </button>
              </div>
            </Popover>
          </>
        ))}</>)}
      {fullscreenToggle && (
        <button
          type="button"
          className="lq-chart__icon-button"
          onClick={toggleFullscreen}
          aria-label={
            isFullscreen
              ? uiText("Revenir aux fenêtres", "Back to all windows", "Volver a las ventanas")
              : uiText("Focus fenêtre active", "Focus active window", "Foco en la ventana activa")
          }
          title={
            isFullscreen
              ? uiText("Revenir aux fenêtres (Échap)", "Back to all windows (Esc)", "Volver a las ventanas (Esc)")
              : uiText("Focus fenêtre active", "Focus active window", "Foco en la ventana activa")
          }
        >
          {isFullscreen ? <MinimizeIcon size={14} /> : <MaximizeIcon size={14} />}
        </button>
      )}
      {/* Shown whenever the caller passed `sidePanel` content at all, regardless of its current
          open/collapsed state — same reasoning the volume pane's own collapse toggle stays
          reachable from its still-visible header strip once collapsed: a button that could hide
          itself along with the thing it opens would leave no way back. Chevron direction points
          toward how the panel would move if toggled (right = collapse toward/off the edge, left =
          it's already collapsed, clicking brings it back open). */}
      {headerActions && headerActions.length > 0 && (
        <div className="lq-chart__header-actions" role="group" aria-label={uiText("Actions de l'application", "App actions", "Acciones de la aplicación")}>
          {headerActions.map((a) => (
            <button
              key={a.id}
              type="button"
              className={[
                "lq-chart__icon-button",
                "lq-chart__header-action",
                a.active && "lq-chart__icon-button--active",
                a.busy && "lq-chart__header-action--busy",
              ]
                .filter(Boolean)
                .join(" ")}
              onClick={a.onClick}
              disabled={a.disabled}
              aria-pressed={a.active ?? false}
              aria-busy={a.busy ?? false}
              title={a.title ?? a.label}
            >
              {a.icon}
              <span>{a.label}</span>
            </button>
          ))}
        </div>
      )}
      {sidePanel && (
        <button
          type="button"
          className="lq-chart__icon-button"
          onClick={onToggleSidePanel}
          aria-label={
            sidePanelOpen
              ? uiText("Réduire le panneau latéral", "Collapse side panel", "Contraer el panel lateral")
              : uiText("Ouvrir le panneau latéral", "Open side panel", "Abrir el panel lateral")
          }
        >
          {sidePanelOpen ? <ChevronRightIcon size={14} /> : <ChevronLeftIcon size={14} />}
        </button>
      )}
      {/* `margin-left: auto` lives on this one wrapper, not the individual pieces inside it — see
          .lq-chart__header-right's own CSS comment — so the link button and TemplateControls
          land flush together at the bar's far right edge instead of each fighting the other for
          the same leftover space. */}
      {dayPriceText && dayChangeText && (
        <span className="lq-chart__day-price" title={uiText("Ouverture du jour et cours actuel", "Day open and current price", "Apertura del día y precio actual")}>
          {dayOpenText && (
            <span className="lq-chart__day-price-row">
              <span className="lq-chart__day-price-k">O</span>
              {dayOpenText}
            </span>
          )}
          <span className={["lq-chart__day-price-row", dayAboveOpen === undefined ? "" : dayAboveOpen ? "lq-chart__day-price-row--up" : "lq-chart__day-price-row--down"].join(" ").trim()}>
            <span className="lq-chart__day-price-k">C</span>
            {dayPriceText}
          </span>
        </span>
      )}
      {dayChangeText && (
        <span
          className={["lq-chart__day-change", dayChangeUp ? "lq-chart__day-change--up" : "lq-chart__day-change--down"].join(" ")}
          title={uiText("Variation du jour", "Day change", "Variación del día")}
        >
          {dayChangeText}
        </span>
      )}
      {(linkable || showTemplates || hasTemplateMenu || onCapture) && (
        <div className="lq-chart__header-right">
          {onCapture && (
            <>
              <button
                ref={captureAnchorRef}
                type="button"
                className={["lq-chart__icon-button", captureMenuOpen && "lq-chart__icon-button--active"].filter(Boolean).join(" ")}
                onClick={() => setCaptureMenuOpen((o) => !o)}
                aria-label={uiText("Capturer le graphique", "Capture chart", "Capturar el gráfico")}
                aria-haspopup="menu"
                aria-expanded={captureMenuOpen}
                title={uiText("Capturer le graphique", "Capture chart", "Capturar el gráfico")}
              >
                <CameraIcon size={14} />
              </button>
              <Popover open={captureMenuOpen} onClose={() => setCaptureMenuOpen(false)} anchorRef={captureAnchorRef} placement="bottom">
                <div className="lq-chart__timeframe-menu" role="menu">
                  {captureActions().map(({ action, label }) => (
                    <button
                      key={action}
                      type="button"
                      role="menuitem"
                      className="lq-chart__timeframe-option"
                      onClick={() => {
                        setCaptureMenuOpen(false);
                        onCapture(action);
                      }}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </Popover>
            </>
          )}
          {linkable && (
            <button
              type="button"
              className={["lq-chart__icon-button", isLinked && "lq-chart__icon-button--active"].filter(Boolean).join(" ")}
              onClick={onLinkClick}
              aria-label={linkLabel(isLinked)}
              aria-pressed={isLinked}
              title={linkLabel(isLinked)}
            >
              <LinkIcon size={14} />
            </button>
          )}
          {(showTemplates || hasTemplateMenu) && (
            <TemplateControls
              showSaved={showTemplates}
              hideButtons={phone}
              controlRef={templateControlsRef}
              menuSections={templateMenuSections}
              templates={templates}
              activeTemplateId={activeTemplateId}
              startupTemplateId={startupTemplateId}
              onToggleStartupTemplate={onToggleStartupTemplate}
              isDirty={templatesDirty}
              onSave={onSaveTemplate}
              onSaveAs={onSaveTemplateAs}
              onOverwrite={onOverwriteTemplate}
              onLoad={onLoadTemplate}
              onDelete={onDeleteTemplate}
            />
          )}
        </div>
      )}
    </div>
  );
}

/** Libellé du bouton de liaison des graphiques, dans la langue de l'interface. */
function linkLabel(isLinked: boolean): string {
  return isLinked
    ? uiText("Graphiques liés (gérer les groupes)", "Linked charts (manage groups)", "Gráficos vinculados (gestionar los grupos)")
    : uiText("Lier ce graphique à d'autres", "Link this chart to others", "Vincular este gráfico a otros");
}

/** Libellé court d'une unité de temps pour l'en-tête compact : « 5 minutes » → « 5mn », « 4 heures » → « 4H »,
 *  « 1 jour » → « 1J », « 1 semaine » → « 1S », « 1 mois » → « 1M », « 1 an » → « 1A ». */
export function shortTimeframeLabel(text: string): string {
  const m = /^(\d+)\s*([a-zA-Zéû]+)/.exec(text.trim());
  if (!m) return text;
  const unit = m[2]!.toLowerCase();
  // Anglais : « 1D », « 1W », « 1Y » ; espagnol : « 1D », « 1S », « 1A ».
  const lang = getIndicatorLanguage();
  const day = lang === "fr" ? "J" : "D";
  const week = lang === "en" ? "W" : "S";
  const year = lang === "en" ? "Y" : "A";
  const short = unit.startsWith("mi")
    ? "mn"
    : unit.startsWith("h")
      ? "H"
      : unit.startsWith("j") || unit.startsWith("d")
        ? day
        : unit.startsWith("se") || unit.startsWith("w")
          ? week
          : unit.startsWith("mo") || unit.startsWith("mes")
            ? "M"
            : unit.startsWith("a") || unit.startsWith("y")
              ? year
              : unit.slice(0, 2);
  return `${m[1]}${short}`;
}

/** En-tête compact : passe en mode court (unité de temps abrégée, « Zone visible » et « Replay » en icônes) dès que
 *  ses boutons débordent de sa largeur, et revient au mode complet quand la largeur retrouve celle qu'il lui fallait
 *  (mesurée au moment du débordement : pas d'aller-retour à la frontière). */
function useCompactHeader() {
  const headerRef = useRef<HTMLDivElement>(null);
  const [compact, setCompact] = useState(false);
  const fullWidthRef = useRef(0);
  useLayoutEffect(() => {
    const el = headerRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const check = () => {
      if (!compact) {
        if (el.scrollWidth > el.clientWidth + 1) {
          fullWidthRef.current = el.scrollWidth;
          setCompact(true);
        }
      } else if (el.clientWidth >= fullWidthRef.current) {
        setCompact(false);
      }
    };
    check();
    const ro = new ResizeObserver(check);
    ro.observe(el);
    return () => ro.disconnect();
  }, [compact]);
  useHeaderDragScroll(headerRef);
  return { headerRef, compact };
}

/** Distance (px) avant qu'un appui sur l'en-tête devienne un glisser : en dessous, un clic reste un clic. */
const HEADER_DRAG_THRESHOLD = 5;

/** En-tête plus large que la fenêtre (même compact) : il défile horizontalement en le glissant à la souris (n'importe
 *  où, boutons compris : le clic qui termine un glisser est avalé), et à la molette, avec l'inertie du graphique
 *  (`InertialScroller` : lancée au relâchement, crans de molette animés). Le doigt le fait déjà nativement
 *  (overflow-x: auto), avec l'inertie du système. Rien ne change tant que tout tient. */
function useHeaderDragScroll(headerRef: RefObject<HTMLDivElement>) {
  useLayoutEffect(() => {
    const el = headerRef.current;
    if (!el) return;
    const overflowing = () => el.scrollWidth > el.clientWidth + 1;
    const scroller = new InertialScroller(el, () => ({ x: overflowing(), y: false }));
    const markScrollable = () => {
      el.classList.toggle("lq-chart__header--scrollable", overflowing());
      el.classList.toggle("lq-chart__header--at-end", el.scrollLeft + el.clientWidth >= el.scrollWidth - 1);
    };
    markScrollable();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(markScrollable) : null;
    ro?.observe(el);
    let suppressClick = false;
    const onPointerDown = (e: PointerEvent) => {
      // Appui qui arrête un en-tête encore lancé : il l'arrête, sans ouvrir le bouton dessous.
      if (scroller.pressed()) {
        suppressClick = true;
        const release = () => {
          window.removeEventListener("pointerup", release, true);
          window.removeEventListener("pointercancel", release, true);
          window.setTimeout(() => {
            suppressClick = false;
          }, 0);
        };
        window.addEventListener("pointerup", release, true);
        window.addEventListener("pointercancel", release, true);
      }
      if (e.pointerType !== "mouse" || e.button !== 0 || !overflowing()) return;
      const startX = e.clientX;
      let dragging = false;
      const onMove = (ev: PointerEvent) => {
        const dx = ev.clientX - startX;
        if (!dragging) {
          if (Math.abs(dx) < HEADER_DRAG_THRESHOLD) return;
          dragging = true;
          el.classList.add("lq-chart__header--dragging");
          scroller.beginDrag(startX, e.clientY);
        }
        ev.preventDefault();
        scroller.drag(ev.clientX, e.clientY);
      };
      const onUp = (ev: PointerEvent) => {
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        window.removeEventListener("pointercancel", onUp);
        if (dragging) {
          el.classList.remove("lq-chart__header--dragging");
          if (ev.type === "pointerup") scroller.endDrag();
          else scroller.stop();
          suppressClick = true;
          window.setTimeout(() => {
            suppressClick = false;
          }, 0);
        }
      };
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
      window.addEventListener("pointercancel", onUp);
    };
    const onClickCapture = (e: MouseEvent) => {
      if (!suppressClick) return;
      e.preventDefault();
      e.stopPropagation();
    };
    // Molette verticale : défilement horizontal de l'en-tête (seulement s'il déborde, sinon la page garde la molette).
    const onWheel = (e: WheelEvent) => {
      if (!overflowing() || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      e.preventDefault();
      scroller.wheel(wheelDeltaPx(e.deltaY, e.deltaMode, el.clientWidth), 0, isNotchedWheel(e));
    };
    el.addEventListener("scroll", markScrollable, { passive: true });
    el.addEventListener("pointerdown", onPointerDown);
    el.addEventListener("click", onClickCapture, true);
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      scroller.destroy();
      ro?.disconnect();
      el.removeEventListener("scroll", markScrollable);
      el.removeEventListener("pointerdown", onPointerDown);
      el.removeEventListener("click", onClickCapture, true);
      el.removeEventListener("wheel", onWheel);
    };
  }, [headerRef]);
}
