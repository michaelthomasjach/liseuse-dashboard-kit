import type { ChartHeaderAction } from "../interfaces/ChartHeaderAction.interface";
import { useLayoutEffect, useRef, useState, type RefObject, type Dispatch, type SetStateAction } from "react";
import { Popover } from "../../../forms/Popover";
import {
  ChevronDownIcon,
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
} from "../../../icons";
import type { ChartDisplayMode } from "../interfaces/ChartDisplayMode.interface";
import type { TimeframeEntry } from "../interfaces/TimeframeEntry.interface";
import type { ChartTemplate, ChartTemplateMenuSection } from "../interfaces/ChartTemplate.interface";
import { CHART_DISPLAY_MODES, type ChartDisplayModeDef } from "../chartModes";
import { isTimeframeGroup } from "../timeframes";
import { barRangeLabels as defaultBarRangeLabels, type BarRangeLabels, type BarRangeOption, type BarRangeValue } from "../hooks/useBarRangeSelection";
import { TemplateControls } from "./TemplateControls";

export interface ChartHeaderProps {
  /** App-defined top-bar buttons (see `ChartHeaderAction`). */
  headerActions?: ChartHeaderAction[];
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
  showIndicators: boolean;
  setIndicatorSearchQuery: (query: string) => void;
  setIndicatorPickerOpen: (open: boolean) => void;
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

const CAPTURE_ACTIONS: { action: ChartCaptureAction; label: string }[] = [
  { action: "download", label: "Télécharger l'image" },
  { action: "copy", label: "Copier l'image" },
  { action: "open", label: "Ouvrir l'image dans un nouvel onglet" },
];

/** The chart's main (non-seasonality) header: timeframe picker, display-mode picker, "add
 *  indicator" button, the seasonality-mode entry point, and the fullscreen toggle — everything
 *  gated by `showHeader && !seasonalityOpen` in CandlestickChart itself. Purely presentational;
 *  every interaction is a callback prop. ("Réinitialiser le zoom" and "Écran divisé" both used to
 *  live here too — moved to ToolsRail's own rail and ChartWorkspace's own side-rail respectively,
 *  see each of those for why.) */
export function ChartHeader({
  headerActions,
  symbolButtonLabel,
  onSymbolButtonClick,
  timeframes,
  timeframe,
  onTimeframeChange,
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
  showIndicators,
  setIndicatorSearchQuery,
  setIndicatorPickerOpen,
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
  return (
    <div ref={headerRef} className={["lq-chart__header", compact && "lq-chart__header--compact"].filter(Boolean).join(" ")}>
      {onSymbolButtonClick && symbolButtonLabel !== undefined && (
        <button
          type="button"
          className="lq-chart__timeframe-trigger lq-chart__symbol-trigger"
          onClick={onSymbolButtonClick}
          aria-label={`Symbole affiché : ${symbolButtonLabel}. Changer de symbole`}
          title="Changer de symbole (le clic droit sur le graphique ajoute un symbole de comparaison)"
        >
          <SearchIcon size={14} />
          <span className="lq-chart__timeframe-trigger-label">{symbolButtonLabel}</span>
          <ChevronDownIcon size={12} />
        </button>
      )}
      {timeframes && timeframes.length > 0 && (
        <>
          <button ref={tfAnchorRef} type="button" className="lq-chart__timeframe-trigger" onClick={() => setTfOpen((o) => !o)}>
            <span className="lq-chart__timeframe-trigger-label" title={compact ? (currentTimeframeLabel ?? undefined) : undefined}>
              {compact && currentTimeframeLabel ? (currentTimeframeShortLabel ?? shortTimeframeLabel(currentTimeframeLabel)) : (currentTimeframeLabel ?? "Intervalle")}
            </span>
            <ChevronDownIcon size={12} />
          </button>
          <Popover open={tfOpen} onClose={() => setTfOpen(() => false)} anchorRef={tfAnchorRef} placement="bottom">
            <div className="lq-chart__timeframe-menu">
              {timeframes.map((entry) =>
                isTimeframeGroup(entry) ? (
                  <div key={entry.group} className="lq-chart__timeframe-group">
                    <div className="lq-chart__timeframe-group-label">{entry.group}</div>
                    {entry.options.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        className={["lq-chart__timeframe-option", opt.value === timeframe && "lq-chart__timeframe-option--selected"]
                          .filter(Boolean)
                          .join(" ")}
                        onClick={() => {
                          onTimeframeChange?.(opt.value);
                          setTfOpen(() => false);
                        }}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                ) : (
                  <button
                    key={entry.value}
                    type="button"
                    className={["lq-chart__timeframe-option", entry.value === timeframe && "lq-chart__timeframe-option--selected"]
                      .filter(Boolean)
                      .join(" ")}
                    onClick={() => {
                      onTimeframeChange?.(entry.value);
                      setTfOpen(() => false);
                    }}
                  >
                    {entry.label}
                  </button>
                )
              )}
            </div>
          </Popover>
          <button
            ref={rangeAnchorRef}
            type="button"
            className="lq-chart__timeframe-trigger"
            onClick={() => setRangeOpen((o) => !o)}
            aria-label={rangeTriggerLabel}
            title={compact ? rangeTriggerLabel : undefined}
          >
            {compact ? <VisibleRangeIcon size={15} /> : <span className="lq-chart__timeframe-trigger-label">{rangeTriggerLabel}</span>}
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
        aria-label="Mode d'affichage"
        title="Mode d'affichage"
      >
        <currentModeEntry.icon size={14} />
      </button>
      <Popover open={displayModeOpen} onClose={() => setDisplayModeOpen(() => false)} anchorRef={displayModeAnchorRef} placement="bottom">
        <div className="lq-chart__display-mode-menu">
          {CHART_DISPLAY_MODES.map((entry) => (
            <button
              key={entry.mode}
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
          ))}
        </div>
      </Popover>
      {showIndicators && (
        <button
          type="button"
          className="lq-chart__icon-button"
          onClick={() => {
            setIndicatorSearchQuery("");
            setIndicatorPickerOpen(true);
          }}
          aria-label="Ajouter un indicateur"
        >
          <ActivityIcon size={14} />
        </button>
      )}
      {seasonality && (
        <button
          type="button"
          className="lq-chart__icon-button"
          onClick={() => setSeasonalityOpen(true)}
          aria-label="Saisonnalité"
          title="Saisonnalité : performance moyenne par période, agrégée sur l'historique"
        >
          <CalendarIcon size={14} />
        </button>
      )}
      {/* "Replay" — arms bar-replay mode (see useReplayState.ts's own doc): moving the pointer
          over the chart dims everything to its right, a click freezes that as the cutoff and
          replaces this trigger with Lecture/Pause/Vitesse/Quitter le replay below. Clicking again
          while still choosing (replayArmed) cancels back to idle instead of committing — same
          "click the active one again to back out" convention as everywhere else in this header. */}
      {replay &&
        (replayActive ? (
          <>
            <button
              type="button"
              className="lq-chart__icon-button"
              onClick={onReplayTogglePlay}
              aria-label={replayPlaying ? "Pause" : "Lecture"}
              title={replayPlaying ? "Pause" : "Lecture"}
            >
              {replayPlaying ? <PauseIcon size={14} /> : <PlayIcon size={14} />}
            </button>
            {replayFollowSuspended && onReplayFollow && (
              <button
                type="button"
                className="lq-chart__timeframe-trigger"
                onClick={onReplayFollow}
                aria-label="Suivre la lecture"
                title="Revenir sur la dernière bougie révélée et la suivre pendant la lecture"
              >
                <span className="lq-chart__timeframe-trigger-label">Suivre</span>
              </button>
            )}
            <button
              ref={replaySpeedAnchorRef}
              type="button"
              className="lq-chart__timeframe-trigger"
              onClick={() => setReplaySpeedOpen((o) => !o)}
              aria-label="Vitesse de lecture"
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
              aria-label="Date du replay"
              title="Aller à une date précise"
            />
            <button type="button" className="lq-chart__icon-button" onClick={onReplayQuit} aria-label="Quitter le replay" title="Quitter le replay">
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
              className={["lq-chart__timeframe-trigger", replayArmed && "lq-chart__replay-trigger--armed"].filter(Boolean).join(" ")}
              onClick={() => (replayArmed ? onReplayTriggerClick() : setReplayMenuOpen((o) => !o))}
              aria-label="Replay"
              aria-haspopup={replayArmed ? undefined : "menu"}
              aria-expanded={replayArmed ? undefined : replayMenuOpen}
              title={replayArmed ? "Cliquez sur la chart pour choisir le point de départ (ou ici pour annuler)" : "Rejouer l'historique bougie par bougie"}
            >
              <PrevTrackIcon size={14} />
              {!compact && <span className="lq-chart__timeframe-trigger-label">Replay</span>}
              {!replayArmed && <ChevronDownIcon size={12} />}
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
                    Choisir le point de départ
                    <small>Cliquez ensuite sur le graphique</small>
                  </span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className="lq-chart__timeframe-option lq-chart__replay-option"
                  title="Démarrer le replay à un instant tiré au hasard dans le passé (sans choisir le point soi-même : pas de biais)"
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
                    Au hasard
                    <small>Un instant du passé tiré au hasard, sans biais</small>
                  </span>
                </button>
              </div>
            </Popover>
          </>
        ))}
      {fullscreenToggle && (
        <button
          type="button"
          className="lq-chart__icon-button"
          onClick={toggleFullscreen}
          aria-label={isFullscreen ? "Quitter le focus fenêtre active" : "Focus fenêtre active"}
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
        <div className="lq-chart__header-actions" role="group" aria-label="Actions de l'application">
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
          aria-label={sidePanelOpen ? "Réduire le panneau latéral" : "Ouvrir le panneau latéral"}
        >
          {sidePanelOpen ? <ChevronRightIcon size={14} /> : <ChevronLeftIcon size={14} />}
        </button>
      )}
      {/* `margin-left: auto` lives on this one wrapper, not the individual pieces inside it — see
          .lq-chart__header-right's own CSS comment — so the link button and TemplateControls
          land flush together at the bar's far right edge instead of each fighting the other for
          the same leftover space. */}
      {(linkable || showTemplates || hasTemplateMenu || onCapture) && (
        <div className="lq-chart__header-right">
          {onCapture && (
            <>
              <button
                ref={captureAnchorRef}
                type="button"
                className={["lq-chart__icon-button", captureMenuOpen && "lq-chart__icon-button--active"].filter(Boolean).join(" ")}
                onClick={() => setCaptureMenuOpen((o) => !o)}
                aria-label="Capturer le graphique"
                aria-haspopup="menu"
                aria-expanded={captureMenuOpen}
                title="Capturer le graphique"
              >
                <CameraIcon size={14} />
              </button>
              <Popover open={captureMenuOpen} onClose={() => setCaptureMenuOpen(false)} anchorRef={captureAnchorRef} placement="bottom">
                <div className="lq-chart__timeframe-menu" role="menu">
                  {CAPTURE_ACTIONS.map(({ action, label }) => (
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
              aria-label={isLinked ? "Graphiques liés (gérer les groupes)" : "Lier ce graphique à d'autres"}
              aria-pressed={isLinked}
              title={isLinked ? "Graphiques liés (gérer les groupes)" : "Lier ce graphique à d'autres"}
            >
              <LinkIcon size={14} />
            </button>
          )}
          {(showTemplates || hasTemplateMenu) && (
            <TemplateControls
              showSaved={showTemplates}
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

/** Libellé court d'une unité de temps pour l'en-tête compact : « 5 minutes » → « 5mn », « 4 heures » → « 4H »,
 *  « 1 jour » → « 1J », « 1 semaine » → « 1S », « 1 mois » → « 1M », « 1 an » → « 1A ». */
export function shortTimeframeLabel(text: string): string {
  const m = /^(\d+)\s*([a-zA-Zéû]+)/.exec(text.trim());
  if (!m) return text;
  const unit = m[2]!.toLowerCase();
  const short = unit.startsWith("mi")
    ? "mn"
    : unit.startsWith("h")
      ? "H"
      : unit.startsWith("j") || unit.startsWith("d")
        ? "J"
        : unit.startsWith("se") || unit.startsWith("w")
          ? "S"
          : unit.startsWith("mo")
            ? "M"
            : unit.startsWith("a") || unit.startsWith("y")
              ? "A"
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
 *  où, boutons compris : le clic qui termine un glisser est avalé), et à la molette. Le doigt le fait déjà nativement
 *  (overflow-x: auto). Rien ne change tant que tout tient. */
function useHeaderDragScroll(headerRef: RefObject<HTMLDivElement>) {
  useLayoutEffect(() => {
    const el = headerRef.current;
    if (!el) return;
    const overflowing = () => el.scrollWidth > el.clientWidth + 1;
    const markScrollable = () => {
      el.classList.toggle("lq-chart__header--scrollable", overflowing());
      el.classList.toggle("lq-chart__header--at-end", el.scrollLeft + el.clientWidth >= el.scrollWidth - 1);
    };
    markScrollable();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(markScrollable) : null;
    ro?.observe(el);
    let suppressClick = false;
    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || e.button !== 0 || !overflowing()) return;
      const startX = e.clientX;
      const startLeft = el.scrollLeft;
      let dragging = false;
      const onMove = (ev: PointerEvent) => {
        const dx = ev.clientX - startX;
        if (!dragging) {
          if (Math.abs(dx) < HEADER_DRAG_THRESHOLD) return;
          dragging = true;
          el.classList.add("lq-chart__header--dragging");
        }
        ev.preventDefault();
        el.scrollLeft = startLeft - dx;
      };
      const onUp = () => {
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        window.removeEventListener("pointercancel", onUp);
        if (dragging) {
          el.classList.remove("lq-chart__header--dragging");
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
      el.scrollLeft += e.deltaY;
    };
    el.addEventListener("scroll", markScrollable, { passive: true });
    el.addEventListener("pointerdown", onPointerDown);
    el.addEventListener("click", onClickCapture, true);
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      ro?.disconnect();
      el.removeEventListener("scroll", markScrollable);
      el.removeEventListener("pointerdown", onPointerDown);
      el.removeEventListener("click", onClickCapture, true);
      el.removeEventListener("wheel", onWheel);
    };
  }, [headerRef]);
}
