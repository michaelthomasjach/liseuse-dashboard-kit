import { useLayoutEffect, useRef, useState } from "react";
import type { CSSProperties, RefObject } from "react";
import { Popover } from "../../../forms/Popover";
import { ColorPicker } from "../../../forms/ColorPicker";
import { clampChannelMarginPct } from "../channelMargin";
import { LineStylePicker, type DrawingLineStyle } from "./LineStrokePickers";
import { DrawingStylesMenu, type DrawingStylesMenuProps } from "./DrawingStylesMenu";
import {
  GripIcon,
  PencilIcon,
  TextIcon,
  HorizontalLineIcon,
  AlarmClockIcon,
  TimeframeLayersIcon,
  TrashIcon,
  SettingsIcon,
  LockIcon,
  UnlockIcon,
  TagIcon,
  TagOffIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronUpIcon,
  ChevronDownIcon,
} from "../../../icons";
import { uiText } from "../uiText";

const STROKE_WIDTH_OPTIONS = [1, 2, 3, 4];
/** Le surligneur se règle en traits larges (le seul dessin dont le trait dépasse 4 px). */
const HIGHLIGHTER_WIDTH_OPTIONS = [8, 12, 16, 24];

/** Unité de temps abrégée pour un bouton carré (barre verticale) : « 1 jour » → « 1J », « 4 heures » → « 4H »,
 *  « 15 minutes » → « 15m », « 1 semaine » → « 1S », « 1 mois » → « 1M », « 1 an » → « 1A ». */
function shortTimeframe(text: string): string {
  const m = /^(\d+)\s*([a-zA-Zéû]+)/.exec(text.trim());
  if (!m) return text.slice(0, 3);
  const unit = m[2].toLowerCase();
  const short = unit.startsWith("min") ? "m" : unit.startsWith("h") ? "H" : unit.startsWith("j") || unit.startsWith("d") ? "J" : unit.startsWith("s") || unit.startsWith("w") ? "S" : unit.startsWith("mo") ? "M" : unit.startsWith("a") || unit.startsWith("y") ? "A" : unit.slice(0, 1).toUpperCase();
  return `${m[1]}${short}`;
}

/**
 * Replier / déplier le bloc des boutons en animant sa largeur (sa hauteur quand la barre est verticale) : la taille
 * réelle du bloc est mesurée, son contenu figé à cette taille le temps de l'animation (ses boutons ne repassent pas à
 * la ligne pendant qu'il se referme), puis tout est rendu au CSS. Sans animation (`prefers-reduced-motion`), d'un coup.
 */
function useCollapseAnimation(
  bodyRef: RefObject<HTMLDivElement>,
  innerRef: RefObject<HTMLDivElement>,
  collapsed: boolean,
  vertical: boolean
) {
  const first = useRef(true);
  useLayoutEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const body = bodyRef.current;
    const inner = innerRef.current;
    if (!body || !inner) return;
    const prop = vertical ? "maxHeight" : "maxWidth";
    const innerProp = vertical ? "height" : "width";
    const size = (el: HTMLElement) => (vertical ? el.getBoundingClientRect().height : el.getBoundingClientRect().width);
    const done = () => {
      body.style[prop] = "";
      inner.style[innerProp] = "";
      inner.style.flexWrap = "";
    };
    const reduce = typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      done();
      return;
    }
    // Taille dépliée : celle du bloc sans limite (la classe « repliée » est déjà posée quand on replie).
    inner.style.flexWrap = "wrap";
    body.style[prop] = "none";
    const open = size(body);
    inner.style[innerProp] = `${size(inner)}px`;
    body.style[prop] = `${collapsed ? open : 0}px`;
    void body.offsetWidth;
    body.style[prop] = `${collapsed ? 0 : open}px`;
    const cssProp = vertical ? "max-height" : "max-width";
    const onEnd = (e: TransitionEvent) => {
      if (e.target !== body || e.propertyName !== cssProp) return;
      body.removeEventListener("transitionend", onEnd);
      done();
    };
    body.addEventListener("transitionend", onEnd);
    return () => body.removeEventListener("transitionend", onEnd);
  }, [collapsed, vertical, bodyRef, innerRef]);
}

export interface FloatingDrawingToolbarProps {
  /** Placement dans le graphique (left/top, ou le bord qui la tient quand elle est accrochée). */
  style: CSSProperties;
  /** Verticale quand elle est accrochée au bord gauche ou droit du graphique. */
  orientation?: "horizontal" | "vertical";
  toolbarRef: RefObject<HTMLDivElement>;
  startDrag: (e: React.PointerEvent) => void;
  /** false for the two tools with no persistent styled drawing of their own (measure/zoomIn) —
   *  the pencil/text/stroke-width sections simply don't apply to them, only the grip and bell do. */
  showStyleControls: boolean;
  color: string;
  textColor: string;
  strokeWidth: number;
  /** Épaisseurs proposées ; par défaut 1 à 4 px. */
  strokeWidthOptions?: number[];
  onColorChange: (color: string) => void;
  onTextColorChange: (color: string) => void;
  onStrokeWidthChange: (width: number) => void;
  /** Style du trait du dessin sélectionné (plein, tirets, pointillés). Absent : pas de bouton de style. */
  lineStyle?: DrawingLineStyle;
  onLineStyleChange?: (style: DrawingLineStyle) => void;
  /** Canal sélectionné : sa marge d'erreur (bande de tolérance sur les bords). Absent : pas de bouton. */
  channelMargin?: { enabled: boolean; pct: number };
  onChannelMarginChange?: (patch: { enabled?: boolean; pct?: number }) => void;
  onOpenAlert: () => void;
  /** Whether the current target (the selected drawing) already has at least one alert — shows
   *  the bell in its active state (see `.lq-chart__icon-button--active`) so it's clear at a
   *  glance the moment a drawing carrying one is selected, not just while hovering the bell. */
  hasAlert: boolean;
  /** Removes the selected drawing. Absent while the toolbar is up for an *armed tool* rather than
   *  a selected drawing — there is nothing to delete yet, and a trash button that did nothing
   *  would be worse than none — so the button renders only when this is passed. */
  onDelete?: () => void;
  /** The selected drawing is locked (can't be dragged by its body or its handles). */
  locked?: boolean;
  /** Locks / unlocks the selected drawing. Like `onDelete`, only passed while a drawing is selected. */
  onToggleLock?: () => void;
  /** Ouvre la fenêtre de réglages du dessin sélectionné (« Modifier la ligne »…) ; absent : pas de bouton. */
  onOpenSettings?: () => void;
  /** Verrou d'angle (0°, 45°, 90°) pour tracer et déplacer les points — l'équivalent de Maj, pour le
   *  doigt qui n'a pas de touche Maj. Le bouton n'apparaît que si `onToggleAngleLock` est passé. */
  angleLock?: boolean;
  onToggleAngleLock?: () => void;
  /** Étiquette d'unité de temps du dessin sélectionné (« 1 semaine ») et si elle est affichée ;
   *  absente si le dessin n'en a pas. */
  timeframeLabel?: { text: string; shown: boolean };
  /** Dessin visible seulement sur son unité de temps, et la bascule (absente : pas de bouton). */
  timeframeOnly?: boolean;
  onToggleTimeframeOnly?: () => void;
  /** « Déviation » de la ligne sélectionnée (zone à ± un écart de prix) et sa bascule (absente : pas de bouton). */
  deviationOn?: boolean;
  onToggleDeviation?: () => void;
  onToggleTimeframeLabel?: () => void;
  /** Unités de temps où le dessin peut être reporté (celles du graphique) et la bascule : le bouton de l'étiquette ouvre
   *  alors une liste (l'unité du dessin cochée, puis « Afficher l'étiquette »). Absent : le bouton bascule l'étiquette. */
  timeframeChoice?: { options: { value: string; label: string }[]; value: string; onChange: (value: string) => void };
  /** Styles enregistrés de l'outil (« types de lignes ») : menu « Style » de la barre. */
  styles?: DrawingStylesMenuProps;
  /** Interrupteur « Tags » : affiche ou masque d'un coup les tags indicatifs de la figure sélectionnée (étiquettes des
   *  points, probabilités, objectif théorique ; voir `patternTags.ts`). Absent : le dessin n'en porte pas, pas de bouton. */
  patternTags?: { shown: boolean; onToggle: () => void };
  /** Barre repliée sur sa poignée et le bouton replier / déplier. Contrôlée quand `onCollapsedChange` est passé (le
   *  graphique garde l'état d'une sélection à l'autre) ; sinon l'état vit dans le composant. */
  collapsed?: boolean;
  onCollapsedChange?: (collapsed: boolean) => void;
}

/** The small floating, draggable toolbar that appears the moment a drawing tool becomes active or
 *  an existing drawing is selected (see CandlestickChart's own selectedDrawingId/activeTool
 *  wiring) — a drag grip, line-color and text-color swatches, a stroke-width picker, and a bell
 *  that opens the alert-creation modal. Purely presentational, same as ToolsRail/PaneHeaders:
 *  every value and every change handler is a prop, the caller decides whether it's editing the
 *  selected drawing's own fields or the *next* drawing's default style. */
export function FloatingDrawingToolbar({
  style,
  orientation = "horizontal",
  toolbarRef,
  startDrag,
  showStyleControls,
  color,
  textColor,
  strokeWidth,
  strokeWidthOptions = strokeWidth > 4 ? HIGHLIGHTER_WIDTH_OPTIONS : STROKE_WIDTH_OPTIONS,
  onColorChange,
  onTextColorChange,
  onStrokeWidthChange,
  lineStyle,
  onLineStyleChange,
  channelMargin,
  onChannelMarginChange,
  onOpenAlert,
  hasAlert,
  onDelete,
  locked,
  onToggleLock,
  onOpenSettings,
  angleLock,
  onToggleAngleLock,
  timeframeLabel,
  timeframeOnly,
  onToggleTimeframeOnly,
  deviationOn,
  onToggleDeviation,
  onToggleTimeframeLabel,
  timeframeChoice,
  styles,
  patternTags,
  collapsed: collapsedProp,
  onCollapsedChange,
}: FloatingDrawingToolbarProps) {
  const [strokeMenuOpen, setStrokeMenuOpen] = useState(false);
  const [collapsedState, setCollapsedState] = useState(false);
  const collapsed = onCollapsedChange ? (collapsedProp ?? false) : collapsedState;
  const toggleCollapsed = () => {
    if (onCollapsedChange) onCollapsedChange(!collapsed);
    else setCollapsedState(!collapsed);
  };
  // Accrochée à gauche ou à droite : boutons carrés, libellés abrégés (le texte complet reste dans l'infobulle).
  const compact = orientation === "vertical";
  const strokeButtonRef = useRef<HTMLButtonElement>(null);
  const [timeframeMenuOpen, setTimeframeMenuOpen] = useState(false);
  const timeframeButtonRef = useRef<HTMLButtonElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  useCollapseAnimation(bodyRef, innerRef, collapsed, compact);

  return (
    // Le fond de la barre se prend aussi pour la déplacer (au doigt, la petite poignée est difficile à viser).
    <div
      ref={toolbarRef}
      className={[
        "lq-chart__floating-toolbar",
        orientation === "vertical" && "lq-chart__floating-toolbar--vertical",
        collapsed && "lq-chart__floating-toolbar--collapsed",
      ]
        .filter(Boolean)
        .join(" ")}
      style={style}
      onPointerDown={startDrag}
    >
      {/* 6 dots across 2 columns (GripIcon), at reduced opacity until hovered — press-and-hold
          drags the whole toolbar via useFloatingToolbarPosition.startDrag. */}
      <button type="button" className="lq-chart__floating-toolbar-grip" onPointerDown={startDrag} aria-label={uiText("Déplacer la barre d'outils", "Move the toolbar", "Mover la barra de herramientas")} title={uiText("Glisser pour déplacer", "Drag to move", "Arrastra para mover")}>
        <GripIcon size={14} />
      </button>
      {/* Tout sauf la poignée : replié, ce bloc se referme en largeur (hauteur à la verticale) avec un fondu. */}
      <div ref={bodyRef} className="lq-chart__floating-toolbar-body" aria-hidden={collapsed || undefined} {...(collapsed ? { inert: "" } : {})}>
      <div ref={innerRef} className="lq-chart__floating-toolbar-body-inner">
      {showStyleControls && (
        <>
          <div className="lq-chart__floating-toolbar-divider" aria-hidden="true" />
          {/* L'icône et, dessous, une fine barre de la couleur courante : le tout ouvre le sélecteur de couleur du kit
              (palette, récentes, jeux de couleurs, opacité). */}
          <ColorPicker
            className="lq-chart__floating-toolbar-swatch"
            swatchClassName="lq-chart__floating-toolbar-color-bar"
            title={uiText("Couleur du trait", "Line color", "Color de la línea")}
            aria-label={uiText("Couleur du trait", "Line color", "Color de la línea")}
            value={color}
            onChange={onColorChange}
            thickness={strokeWidth}
            onThicknessChange={onStrokeWidthChange}
          >
            <PencilIcon size={14} />
          </ColorPicker>
          <ColorPicker
            className="lq-chart__floating-toolbar-swatch"
            swatchClassName="lq-chart__floating-toolbar-color-bar"
            title={uiText("Couleur du texte", "Text color", "Color del texto")}
            aria-label={uiText("Couleur du texte", "Text color", "Color del texto")}
            value={textColor}
            onChange={onTextColorChange}
          >
            <TextIcon size={14} />
          </ColorPicker>
          <div className="lq-chart__floating-toolbar-divider" aria-hidden="true" />
          <button
            ref={strokeButtonRef}
            type="button"
            className="lq-chart__icon-button"
            onClick={() => setStrokeMenuOpen((o) => !o)}
            aria-label={uiText("Épaisseur du trait", "Line thickness", "Grosor de la línea")}
            aria-pressed={strokeMenuOpen}
            title={`${uiText("Épaisseur du trait :", "Line thickness:", "Grosor de la línea:")} ${strokeWidth}px`}
          >
            {compact ? <span>{strokeWidth}</span> : (
              <>
                <HorizontalLineIcon size={14} />
                <span>{strokeWidth}px</span>
              </>
            )}
          </button>
          <Popover open={strokeMenuOpen} onClose={() => setStrokeMenuOpen(false)} anchorRef={strokeButtonRef} placement="bottom">
            <div className="lq-chart__tool-menu">
              {strokeWidthOptions.map((w) => (
                <button
                  key={w}
                  type="button"
                  className={["lq-chart__tool-menu-option", w === strokeWidth && "lq-chart__tool-menu-option--selected"].filter(Boolean).join(" ")}
                  onClick={() => {
                    onStrokeWidthChange(w);
                    setStrokeMenuOpen(false);
                  }}
                >
                  {w}px
                </button>
              ))}
            </div>
          </Popover>
          {lineStyle && onLineStyleChange && <LineStylePicker value={lineStyle} onChange={onLineStyleChange} />}
          {channelMargin && onChannelMarginChange && (
            <ChannelMarginControl {...channelMargin} onChange={onChannelMarginChange} />
          )}
          <div className="lq-chart__floating-toolbar-divider" aria-hidden="true" />
        </>
      )}
      {styles && showStyleControls && <DrawingStylesMenu {...styles} compact={compact} />}
      {onToggleAngleLock && (
        <button
          type="button"
          className={["lq-chart__icon-button", "lq-chart__floating-toolbar-text", angleLock && "lq-chart__icon-button--active"].filter(Boolean).join(" ")}
          onClick={onToggleAngleLock}
          aria-pressed={angleLock ?? false}
          aria-label={angleLock ? uiText("Débloquer l'angle du tracé", "Unlock the line angle", "Desbloquear el ángulo del trazo") : uiText("Bloquer l'angle du tracé à 0°, 45° ou 90°", "Lock the line angle to 0°, 45° or 90°", "Bloquear el ángulo del trazo a 0°, 45° o 90°")}
          title={angleLock ? uiText("Angle libre (le verrou est actif : 0°, 45°, 90°)", "Free angle (the lock is on: 0°, 45°, 90°)", "Ángulo libre (el bloqueo está activo: 0°, 45°, 90°)") : uiText("Bloquer l'angle à 0°, 45° ou 90° (comme Maj maintenue)", "Lock the angle to 0°, 45° or 90° (like holding Shift)", "Bloquear el ángulo a 0°, 45° o 90° (como con Mayús pulsada)")}
        >
          45°
        </button>
      )}
      {timeframeLabel && onToggleTimeframeLabel && !timeframeChoice && (
        <button
          type="button"
          className={["lq-chart__icon-button", "lq-chart__floating-toolbar-text", timeframeLabel.shown && "lq-chart__icon-button--active"].filter(Boolean).join(" ")}
          onClick={onToggleTimeframeLabel}
          aria-pressed={timeframeLabel.shown}
          aria-label={timeframeLabel.shown ? uiText(`Masquer l'étiquette « ${timeframeLabel.text} »`, `Hide the “${timeframeLabel.text}” label`, `Ocultar la etiqueta «${timeframeLabel.text}»`) : uiText(`Afficher l'étiquette « ${timeframeLabel.text} »`, `Show the “${timeframeLabel.text}” label`, `Mostrar la etiqueta «${timeframeLabel.text}»`)}
          title={timeframeLabel.shown ? uiText(`Tracé en ${timeframeLabel.text} — masquer l'étiquette`, `Drawn on ${timeframeLabel.text} — hide the label`, `Trazado en ${timeframeLabel.text} — ocultar la etiqueta`) : uiText(`Tracé en ${timeframeLabel.text} — afficher l'étiquette`, `Drawn on ${timeframeLabel.text} — show the label`, `Trazado en ${timeframeLabel.text} — mostrar la etiqueta`)}
        >
          {compact ? shortTimeframe(timeframeLabel.text) : timeframeLabel.text}
        </button>
      )}
      {timeframeLabel && onToggleTimeframeLabel && timeframeChoice && (
        <>
          <button
            ref={timeframeButtonRef}
            type="button"
            className={["lq-chart__icon-button", "lq-chart__floating-toolbar-text", timeframeLabel.shown && "lq-chart__icon-button--active"].filter(Boolean).join(" ")}
            onClick={() => setTimeframeMenuOpen((o) => !o)}
            aria-haspopup="menu"
            aria-expanded={timeframeMenuOpen}
            aria-label={uiText(`Unité de temps du dessin : ${timeframeLabel.text}`, `Drawing timeframe: ${timeframeLabel.text}`, `Temporalidad del dibujo: ${timeframeLabel.text}`)}
            title={uiText(`Tracé en ${timeframeLabel.text} — le reporter sur une autre unité de temps`, `Drawn on ${timeframeLabel.text} — move it to another timeframe`, `Trazado en ${timeframeLabel.text} — pasarlo a otra temporalidad`)}
          >
            {compact ? shortTimeframe(timeframeLabel.text) : timeframeLabel.text}
            {!compact && <ChevronDownIcon size={12} />}
          </button>
          <Popover open={timeframeMenuOpen} onClose={() => setTimeframeMenuOpen(false)} anchorRef={timeframeButtonRef} placement="bottom">
            <div className="lq-chart__tool-menu lq-chart__timeframe-move-menu" role="menu">
              <div className="lq-chart__tool-menu-header">{uiText("Reporter le dessin sur", "Move the drawing to", "Pasar el dibujo a")}</div>
              {timeframeChoice.options.map((o) => (
                <button
                  key={o.value}
                  type="button"
                  role="menuitemradio"
                  aria-checked={o.value === timeframeChoice.value}
                  className={["lq-chart__tool-menu-option", o.value === timeframeChoice.value && "lq-chart__tool-menu-option--selected"].filter(Boolean).join(" ")}
                  onClick={() => {
                    if (o.value !== timeframeChoice.value) timeframeChoice.onChange(o.value);
                    setTimeframeMenuOpen(false);
                  }}
                >
                  {o.label}
                </button>
              ))}
              <div className="lq-chart__timeframe-move-gap" aria-hidden="true" />
              <button
                type="button"
                role="menuitemcheckbox"
                aria-checked={timeframeLabel.shown}
                className="lq-chart__tool-menu-option"
                onClick={() => {
                  onToggleTimeframeLabel();
                  setTimeframeMenuOpen(false);
                }}
              >
                {timeframeLabel.shown
                  ? uiText(`Masquer l'étiquette « ${timeframeLabel.text} »`, `Hide the “${timeframeLabel.text}” label`, `Ocultar la etiqueta «${timeframeLabel.text}»`)
                  : uiText(`Afficher l'étiquette « ${timeframeLabel.text} »`, `Show the “${timeframeLabel.text}” label`, `Mostrar la etiqueta «${timeframeLabel.text}»`)}
              </button>
            </div>
          </Popover>
        </>
      )}
      {/* Juste après l'étiquette de son unité : ce dessin n'apparaît que sur elle. */}
      {/* Tags indicatifs de la figure (étiquettes des points, probabilités, objectif théorique) : un seul interrupteur. */}
      {patternTags && (
        <button
          type="button"
          className={["lq-chart__icon-button", patternTags.shown && "lq-chart__icon-button--active"].filter(Boolean).join(" ")}
          onClick={patternTags.onToggle}
          aria-pressed={patternTags.shown}
          aria-label={patternTags.shown ? uiText("Masquer les tags de la figure", "Hide the pattern tags", "Ocultar las etiquetas del patrón") : uiText("Afficher les tags de la figure", "Show the pattern tags", "Mostrar las etiquetas del patrón")}
          title={patternTags.shown ? uiText("Masquer les tags (étiquettes des points, probabilités, objectif)", "Hide the tags (point labels, probabilities, target)", "Ocultar las etiquetas (puntos, probabilidades, objetivo)") : uiText("Afficher les tags (étiquettes des points, probabilités, objectif)", "Show the tags (point labels, probabilities, target)", "Mostrar las etiquetas (puntos, probabilidades, objetivo)")}
        >
          {patternTags.shown ? <TagIcon size={14} /> : <TagOffIcon size={14} />}
        </button>
      )}
      {timeframeLabel && onToggleTimeframeOnly && (
        <button
          type="button"
          className={["lq-chart__icon-button", timeframeOnly && "lq-chart__icon-button--active"].filter(Boolean).join(" ")}
          onClick={onToggleTimeframeOnly}
          aria-pressed={timeframeOnly ?? false}
          aria-label={timeframeOnly ? uiText("Afficher sur toutes les unités de temps", "Show on all timeframes", "Mostrar en todas las temporalidades") : uiText(`Masquer sur les autres unités de temps que ${timeframeLabel.text}`, `Hide on timeframes other than ${timeframeLabel.text}`, `Ocultar en las temporalidades distintas de ${timeframeLabel.text}`)}
          title={timeframeOnly ? uiText(`Visible seulement en ${timeframeLabel.text} — afficher partout`, `Only visible on ${timeframeLabel.text} — show everywhere`, `Visible solo en ${timeframeLabel.text} — mostrar en todas`) : uiText(`Masquer sur les autres unités de temps que ${timeframeLabel.text}`, `Hide on timeframes other than ${timeframeLabel.text}`, `Ocultar en las temporalidades distintas de ${timeframeLabel.text}`)}
        >
          <TimeframeLayersIcon size={14} />
        </button>
      )}
      {onToggleDeviation && (
        <button
          type="button"
          className={["lq-chart__icon-button", deviationOn && "lq-chart__icon-button--active"].filter(Boolean).join(" ")}
          onClick={onToggleDeviation}
          aria-pressed={deviationOn ?? false}
          aria-label={uiText("Déviation (zone autour de la ligne)", "Deviation (zone around the line)", "Desviación (zona alrededor de la línea)")}
          title={uiText("Déviation (zone autour de la ligne)", "Deviation (zone around the line)", "Desviación (zona alrededor de la línea)")}
        >
          <svg width={14} height={14} viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth={1.4} strokeLinecap="round" aria-hidden="true">
            <path d="M2 10.5 12 3.5" />
            <path d="M2 7.5 12 0.5" strokeDasharray="2 2" opacity={0.7} />
            <path d="M2 13.5 12 6.5" strokeDasharray="2 2" opacity={0.7} />
          </svg>
        </button>
      )}
      <button
        type="button"
        className={["lq-chart__icon-button", hasAlert && "lq-chart__icon-button--active"].filter(Boolean).join(" ")}
        onClick={onOpenAlert}
        aria-pressed={hasAlert}
        aria-label={hasAlert ? uiText("Alertes sur ce dessin", "Alerts on this drawing", "Alertas en este dibujo") : uiText("Créer une alerte", "Create an alert", "Crear una alerta")}
        title={hasAlert ? uiText("Alertes sur ce dessin", "Alerts on this drawing", "Alertas en este dibujo") : uiText("Créer une alerte", "Create an alert", "Crear una alerta")}
      >
        <AlarmClockIcon size={14} />
      </button>
      {/* Last, and after its own divider: destructive, so kept apart from the styling controls it
          would otherwise sit among, and at the far end where a thumb reaching for the bell won't
          land on it by a few pixels. Same action the Delete key already performs on a hovered
          drawing — this is that action for a finger, which has no Delete key. */}
      {onOpenSettings && (
        <button
          type="button"
          className="lq-chart__icon-button"
          onClick={onOpenSettings}
          aria-label={uiText("Paramètres du dessin", "Drawing settings", "Ajustes del dibujo")}
          title={uiText("Paramètres du dessin", "Drawing settings", "Ajustes del dibujo")}
        >
          <SettingsIcon size={14} />
        </button>
      )}
      {onToggleLock && (
        <>
          <span className="lq-chart__floating-toolbar-divider" aria-hidden="true" />
          <button
            type="button"
            className={["lq-chart__icon-button", locked && "lq-chart__icon-button--active"].filter(Boolean).join(" ")}
            onClick={onToggleLock}
            aria-pressed={locked ?? false}
            aria-label={locked ? uiText("Déverrouiller ce dessin", "Unlock this drawing", "Desbloquear este dibujo") : uiText("Verrouiller ce dessin", "Lock this drawing", "Bloquear este dibujo")}
            title={locked ? uiText("Déverrouiller ce dessin (il pourra de nouveau être déplacé)", "Unlock this drawing (it can be moved again)", "Desbloquear este dibujo (podrá volver a moverse)") : uiText("Verrouiller ce dessin (il ne pourra plus être déplacé par erreur)", "Lock this drawing (it can no longer be moved by mistake)", "Bloquear este dibujo (ya no podrá moverse por error)")}
          >
            {locked ? <LockIcon size={14} /> : <UnlockIcon size={14} />}
          </button>
        </>
      )}
      {onDelete && (
        <>
          <span className="lq-chart__floating-toolbar-divider" aria-hidden="true" />
          <button type="button" className="lq-chart__icon-button" onClick={onDelete} aria-label={uiText("Supprimer ce dessin", "Delete this drawing", "Eliminar este dibujo")} title={uiText("Supprimer ce dessin", "Delete this drawing", "Eliminar este dibujo")}>
            <TrashIcon size={14} />
          </button>
        </>
      )}
      </div>
      </div>
      {/* Replier / déplier : le chevron montre où va la barre (vers la poignée pour replier). */}
      <button
        type="button"
        className="lq-chart__icon-button lq-chart__floating-toolbar-collapse"
        onClick={toggleCollapsed}
        aria-expanded={!collapsed}
        aria-label={collapsed ? uiText("Déplier la barre d'outils", "Expand the toolbar", "Desplegar la barra de herramientas") : uiText("Replier la barre d'outils", "Collapse the toolbar", "Plegar la barra de herramientas")}
        title={collapsed ? uiText("Déplier la barre d'outils", "Expand the toolbar", "Desplegar la barra de herramientas") : uiText("Replier la barre d'outils", "Collapse the toolbar", "Plegar la barra de herramientas")}
      >
        {compact ? (collapsed ? <ChevronDownIcon size={14} /> : <ChevronUpIcon size={14} />) : collapsed ? <ChevronRightIcon size={14} /> : <ChevronLeftIcon size={14} />}
      </button>
    </div>
  );
}

export type { DrawingLineStyle };

/** Nombre décimal à la virgule en français et en espagnol, au point en anglais (la saisie accepte les deux). */
function decimal(n: number): string {
  return uiText(String(n).replace(".", ","), String(n), String(n).replace(".", ","));
}

/** Marge d'erreur d'un canal dans la barre du dessin : un bouton l'allume ou l'éteint ; allumée, une petite case à sa
 *  droite règle sa largeur en % du prix (validée à chaque saisie valable, bornée à la sortie du champ). */
function ChannelMarginControl({ enabled, pct, onChange }: { enabled: boolean; pct: number; onChange: (patch: { enabled?: boolean; pct?: number }) => void }) {
  const [text, setText] = useState(decimal(pct));
  const [focused, setFocused] = useState(false);
  const shown = focused ? text : decimal(pct);
  const commit = (raw: string) => {
    const v = Number(raw.replace(",", "."));
    if (raw.trim() !== "" && Number.isFinite(v) && v > 0) onChange({ pct: clampChannelMarginPct(v) });
  };
  return (
    <span className="lq-chart__channel-margin">
      <button
        type="button"
        className={["lq-chart__icon-button", enabled && "lq-chart__icon-button--active"].filter(Boolean).join(" ")}
        onClick={() => onChange({ enabled: !enabled })}
        aria-pressed={enabled}
        aria-label={enabled ? uiText("Masquer la marge d'erreur du canal", "Hide the channel error margin", "Ocultar el margen de error del canal") : uiText("Afficher la marge d'erreur du canal", "Show the channel error margin", "Mostrar el margen de error del canal")}
        title={enabled ? uiText(`Marge d'erreur : ± ${decimal(pct)} % du prix (cliquer pour la masquer)`, `Error margin: ± ${decimal(pct)}% of the price (click to hide it)`, `Margen de error: ± ${decimal(pct)} % del precio (haz clic para ocultarlo)`) : uiText("Marge d'erreur sur les bords du canal", "Error margin on the channel edges", "Margen de error en los bordes del canal")}
      >
        <ChannelMarginIcon />
      </button>
      {enabled && (
        <label className="lq-chart__channel-margin-field" title={uiText("Marge d'erreur, en % du prix du bord", "Error margin, as a % of the edge price", "Margen de error, en % del precio del borde")}>
          <span className="lq-chart__channel-margin-sign" aria-hidden="true">±</span>
          <input
            type="text"
            inputMode="decimal"
            className="lq-chart__channel-margin-input"
            aria-label={uiText("Marge d'erreur du canal, en % du prix", "Channel error margin, as a % of the price", "Margen de error del canal, en % del precio")}
            value={shown}
            onFocus={(e) => {
              setText(decimal(pct));
              setFocused(true);
              e.currentTarget.select();
            }}
            onChange={(e) => {
              setText(e.target.value);
              commit(e.target.value);
            }}
            onBlur={() => {
              setFocused(false);
              commit(text);
            }}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === "Enter") e.currentTarget.blur();
              if (e.key === "ArrowUp" || e.key === "ArrowDown") {
                e.preventDefault();
                const next = clampChannelMarginPct(pct + (e.key === "ArrowUp" ? 0.1 : -0.1));
                setText(decimal(next));
                onChange({ pct: next });
              }
            }}
          />
          <span className="lq-chart__channel-margin-unit" aria-hidden="true">%</span>
        </label>
      )}
    </span>
  );
}

/** Un bord de canal et sa bande de tolérance. */
function ChannelMarginIcon() {
  return (
    <svg width="16" height="14" viewBox="0 0 16 14" aria-hidden="true">
      <path d="M1 7 L15 1 L15 7 L1 13 Z" fill="currentColor" opacity="0.2" />
      <line x1="1" y1="7" x2="15" y2="1" stroke="currentColor" strokeWidth="1" strokeDasharray="1.5 2" />
      <line x1="1" y1="13" x2="15" y2="7" stroke="currentColor" strokeWidth="1" strokeDasharray="1.5 2" />
      <line x1="1" y1="10" x2="15" y2="4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}
