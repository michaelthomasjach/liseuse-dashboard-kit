import { useLayoutEffect, useRef, useState } from "react";
import type { CSSProperties, RefObject } from "react";
import { Popover } from "../../../forms/Popover";
import { ColorPicker } from "../../../forms/ColorPicker";
import { clampChannelMarginPct } from "../channelMargin";
import { DrawingStylesMenu, type DrawingStylesMenuProps } from "./DrawingStylesMenu";
import {
  GripIcon,
  PencilIcon,
  TextIcon,
  HorizontalLineIcon,
  AlarmClockIcon,
  TimeframeLayersIcon,
  TrashIcon,
  LockIcon,
  UnlockIcon,
  TagIcon,
  TagOffIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronUpIcon,
  ChevronDownIcon,
} from "../../../icons";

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
  onToggleTimeframeLabel?: () => void;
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
  angleLock,
  onToggleAngleLock,
  timeframeLabel,
  timeframeOnly,
  onToggleTimeframeOnly,
  onToggleTimeframeLabel,
  styles,
  patternTags,
  collapsed: collapsedProp,
  onCollapsedChange,
}: FloatingDrawingToolbarProps) {
  const [strokeMenuOpen, setStrokeMenuOpen] = useState(false);
  const [lineStyleMenuOpen, setLineStyleMenuOpen] = useState(false);
  const lineStyleButtonRef = useRef<HTMLButtonElement>(null);
  const [collapsedState, setCollapsedState] = useState(false);
  const collapsed = onCollapsedChange ? (collapsedProp ?? false) : collapsedState;
  const toggleCollapsed = () => {
    if (onCollapsedChange) onCollapsedChange(!collapsed);
    else setCollapsedState(!collapsed);
  };
  // Accrochée à gauche ou à droite : boutons carrés, libellés abrégés (le texte complet reste dans l'infobulle).
  const compact = orientation === "vertical";
  const strokeButtonRef = useRef<HTMLButtonElement>(null);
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
      <button type="button" className="lq-chart__floating-toolbar-grip" onPointerDown={startDrag} aria-label="Déplacer la barre d'outils" title="Glisser pour déplacer">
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
            title="Couleur du trait"
            aria-label="Couleur du trait"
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
            title="Couleur du texte"
            aria-label="Couleur du texte"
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
            aria-label="Épaisseur du trait"
            aria-pressed={strokeMenuOpen}
            title={`Épaisseur du trait : ${strokeWidth}px`}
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
          {lineStyle && onLineStyleChange && (
            <>
              <button
                ref={lineStyleButtonRef}
                type="button"
                className="lq-chart__icon-button"
                onClick={() => setLineStyleMenuOpen((o) => !o)}
                aria-label="Style du trait"
                aria-pressed={lineStyleMenuOpen}
                title={`Style du trait : ${LINE_STYLE_LABELS[lineStyle]}`}
              >
                <LineStylePreview style={lineStyle} />
              </button>
              <Popover open={lineStyleMenuOpen} onClose={() => setLineStyleMenuOpen(false)} anchorRef={lineStyleButtonRef} placement="bottom">
                <div className="lq-chart__tool-menu" role="menu" aria-label="Style du trait">
                  {LINE_STYLE_OPTIONS.map((s) => (
                    <button
                      key={s}
                      type="button"
                      role="menuitemradio"
                      aria-checked={s === lineStyle}
                      className={["lq-chart__tool-menu-option", s === lineStyle && "lq-chart__tool-menu-option--selected"].filter(Boolean).join(" ")}
                      onClick={() => {
                        onLineStyleChange(s);
                        setLineStyleMenuOpen(false);
                      }}
                    >
                      <LineStylePreview style={s} />
                      {LINE_STYLE_LABELS[s]}
                    </button>
                  ))}
                </div>
              </Popover>
            </>
          )}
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
          aria-label={angleLock ? "Débloquer l'angle du tracé" : "Bloquer l'angle du tracé à 0°, 45° ou 90°"}
          title={angleLock ? "Angle libre (le verrou est actif : 0°, 45°, 90°)" : "Bloquer l'angle à 0°, 45° ou 90° (comme Maj maintenue)"}
        >
          45°
        </button>
      )}
      {timeframeLabel && onToggleTimeframeLabel && (
        <button
          type="button"
          className={["lq-chart__icon-button", "lq-chart__floating-toolbar-text", timeframeLabel.shown && "lq-chart__icon-button--active"].filter(Boolean).join(" ")}
          onClick={onToggleTimeframeLabel}
          aria-pressed={timeframeLabel.shown}
          aria-label={timeframeLabel.shown ? `Masquer l'étiquette « ${timeframeLabel.text} »` : `Afficher l'étiquette « ${timeframeLabel.text} »`}
          title={timeframeLabel.shown ? `Tracé en ${timeframeLabel.text} — masquer l'étiquette` : `Tracé en ${timeframeLabel.text} — afficher l'étiquette`}
        >
          {compact ? shortTimeframe(timeframeLabel.text) : timeframeLabel.text}
        </button>
      )}
      {/* Juste après l'étiquette de son unité : ce dessin n'apparaît que sur elle. */}
      {/* Tags indicatifs de la figure (étiquettes des points, probabilités, objectif théorique) : un seul interrupteur. */}
      {patternTags && (
        <button
          type="button"
          className={["lq-chart__icon-button", patternTags.shown && "lq-chart__icon-button--active"].filter(Boolean).join(" ")}
          onClick={patternTags.onToggle}
          aria-pressed={patternTags.shown}
          aria-label={patternTags.shown ? "Masquer les tags de la figure" : "Afficher les tags de la figure"}
          title={patternTags.shown ? "Masquer les tags (étiquettes des points, probabilités, objectif)" : "Afficher les tags (étiquettes des points, probabilités, objectif)"}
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
          aria-label={timeframeOnly ? `Afficher sur toutes les unités de temps` : `Masquer sur les autres unités de temps que ${timeframeLabel.text}`}
          title={timeframeOnly ? `Visible seulement en ${timeframeLabel.text} — afficher partout` : `Masquer sur les autres unités de temps que ${timeframeLabel.text}`}
        >
          <TimeframeLayersIcon size={14} />
        </button>
      )}
      <button
        type="button"
        className={["lq-chart__icon-button", hasAlert && "lq-chart__icon-button--active"].filter(Boolean).join(" ")}
        onClick={onOpenAlert}
        aria-pressed={hasAlert}
        aria-label={hasAlert ? "Alertes sur ce dessin" : "Créer une alerte"}
        title={hasAlert ? "Alertes sur ce dessin" : "Créer une alerte"}
      >
        <AlarmClockIcon size={14} />
      </button>
      {/* Last, and after its own divider: destructive, so kept apart from the styling controls it
          would otherwise sit among, and at the far end where a thumb reaching for the bell won't
          land on it by a few pixels. Same action the Delete key already performs on a hovered
          drawing — this is that action for a finger, which has no Delete key. */}
      {onToggleLock && (
        <>
          <span className="lq-chart__floating-toolbar-divider" aria-hidden="true" />
          <button
            type="button"
            className={["lq-chart__icon-button", locked && "lq-chart__icon-button--active"].filter(Boolean).join(" ")}
            onClick={onToggleLock}
            aria-pressed={locked ?? false}
            aria-label={locked ? "Déverrouiller ce dessin" : "Verrouiller ce dessin"}
            title={locked ? "Déverrouiller ce dessin (il pourra de nouveau être déplacé)" : "Verrouiller ce dessin (il ne pourra plus être déplacé par erreur)"}
          >
            {locked ? <LockIcon size={14} /> : <UnlockIcon size={14} />}
          </button>
        </>
      )}
      {onDelete && (
        <>
          <span className="lq-chart__floating-toolbar-divider" aria-hidden="true" />
          <button type="button" className="lq-chart__icon-button" onClick={onDelete} aria-label="Supprimer ce dessin" title="Supprimer ce dessin">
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
        aria-label={collapsed ? "Déplier la barre d'outils" : "Replier la barre d'outils"}
        title={collapsed ? "Déplier la barre d'outils" : "Replier la barre d'outils"}
      >
        {compact ? (collapsed ? <ChevronDownIcon size={14} /> : <ChevronUpIcon size={14} />) : collapsed ? <ChevronRightIcon size={14} /> : <ChevronLeftIcon size={14} />}
      </button>
    </div>
  );
}

/** Styles de trait proposés par la barre d'un dessin. */
export type DrawingLineStyle = "solid" | "dashed" | "dotted";
const LINE_STYLE_OPTIONS: DrawingLineStyle[] = ["solid", "dashed", "dotted"];
const LINE_STYLE_LABELS: Record<DrawingLineStyle, string> = { solid: "Trait plein", dashed: "Tirets", dotted: "Pointillés rapprochés" };
const LINE_STYLE_DASH: Record<DrawingLineStyle, string | undefined> = { solid: undefined, dashed: "5 3", dotted: "1.5 2" };

/** Aperçu d'un style de trait : un segment de 22 px. */
function LineStylePreview({ style }: { style: DrawingLineStyle }) {
  return (
    <svg width="22" height="10" viewBox="0 0 22 10" aria-hidden="true">
      <line x1="1" y1="5" x2="21" y2="5" stroke="currentColor" strokeWidth="2" strokeDasharray={LINE_STYLE_DASH[style]} strokeLinecap={style === "dotted" ? "round" : "butt"} />
    </svg>
  );
}

/** Marge d'erreur d'un canal dans la barre du dessin : un bouton l'allume ou l'éteint ; allumée, une petite case à sa
 *  droite règle sa largeur en % du prix (validée à chaque saisie valable, bornée à la sortie du champ). */
function ChannelMarginControl({ enabled, pct, onChange }: { enabled: boolean; pct: number; onChange: (patch: { enabled?: boolean; pct?: number }) => void }) {
  const [text, setText] = useState(String(pct).replace(".", ","));
  const [focused, setFocused] = useState(false);
  const shown = focused ? text : String(pct).replace(".", ",");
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
        aria-label={enabled ? "Masquer la marge d'erreur du canal" : "Afficher la marge d'erreur du canal"}
        title={enabled ? `Marge d'erreur : ± ${String(pct).replace(".", ",")} % du prix (cliquer pour la masquer)` : "Marge d'erreur sur les bords du canal"}
      >
        <ChannelMarginIcon />
      </button>
      {enabled && (
        <label className="lq-chart__channel-margin-field" title="Marge d'erreur, en % du prix du bord">
          <span className="lq-chart__channel-margin-sign" aria-hidden="true">±</span>
          <input
            type="text"
            inputMode="decimal"
            className="lq-chart__channel-margin-input"
            aria-label="Marge d'erreur du canal, en % du prix"
            value={shown}
            onFocus={(e) => {
              setText(String(pct).replace(".", ","));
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
                setText(String(next).replace(".", ","));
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
