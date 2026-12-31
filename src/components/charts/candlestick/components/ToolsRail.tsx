import type { ChartRailToggle } from "../interfaces/CandlestickChartProps.interface";
import { Fragment, useRef, useState } from "react";
import type { ChartCustomTool } from "../interfaces/ChartCustomTool.interface";
import type { RefObject, Dispatch, SetStateAction } from "react";
import { Popover } from "../../../forms/Popover";
import { Checkbox } from "../../../forms/Checkbox";
import { ChevronRightIcon, MagnetIcon, EyeIcon, EyeOffIcon, TimeframeLayersIcon, DaySeparatorsIcon, LockIcon, BellIcon, LayersIcon, ZoomInIcon, ZoomOutIcon, InfoIcon, GaugeIcon, MaximizeIcon, MinimizeIcon, RangeAskIcon, TagIcon, TagOffIcon } from "../../../icons";
import { ToolCategorySheet } from "./ToolCategorySheet";
import { RailScrollThumb } from "./RailScrollThumb";
import { EmojiPicker } from "./EmojiPicker";
import type { DrawingToolType } from "../interfaces/DrawingToolType.interface";
import { DRAWING_TOOL_CATEGORIES, DRAWING_TOOL_SUBGROUP_LABELS } from "../drawingCatalog";
import { drawingToolSummary } from "../drawingDescriptions";
import { capitalize } from "../formatting";
import { TOOLS_RAIL_HEIGHT_MOBILE } from "../constants";
import { SparkleIcon } from "../../../icons";
import { uiText } from "../uiText";

export interface ToolsRailProps {
  drawingTools: boolean;
  /** `margin.bottom` is read only by the horizontal rail, to place the continuation of the plot's
   *  own date-axis line beside it — see `railStyle` below. */
  dims: { width: number; margin: { left: number; bottom: number } };
  plotHeight: number;
  /** Bottom-docked horizontal row (narrow/mobile layout — see MOBILE_LAYOUT_BREAKPOINT) instead of
   *  the default left-docked vertical column. Mostly a layout switch — same buttons, same
   *  toggles, same state — with one real behavioural difference: a category's tools are picked
   *  from a bottom sheet (ToolCategorySheet) opened by the category button itself, instead of a
   *  Popover opened by a corner chevron that a thumb can't hit. The chevrons are hidden, the
   *  buttons lose their borders and gaps, and `openToolMenu` drives the sheet rather than the
   *  Popover — see .lq-chart__tools-rail--horizontal in charts-shared.css for the styling half. */
  horizontal: boolean;
  selectedToolByCategory: Record<string, DrawingToolType>;
  openToolMenu: string | null;
  setOpenToolMenu: Dispatch<SetStateAction<string | null>>;
  activeTool: DrawingToolType | null;
  handleToolClick: (tool: DrawingToolType) => void;
  handleSelectToolType: (type: DrawingToolType) => void;
  /** App-defined tools (see ChartCustomTool), rendered after the drawing categories. */
  customTools?: ChartCustomTool[];
  activeCustomToolId?: string | null;
  onCustomToolClick?: (id: string) => void;
  menuAnchorRefFor: (categoryId: string) => RefObject<HTMLButtonElement>;
  magnetActive: boolean;
  setMagnetActive: Dispatch<SetStateAction<boolean>>;
  drawingsHidden: boolean;
  /** Option « propres à l'unité de temps » (bouton absent sans `onToggleTimeframeScoped`). */
  timeframeScoped?: boolean;
  onToggleTimeframeScoped?: () => void;
  /** « Masquer les libellés » des indicateurs et des dessins (bouton absent sans `onToggleLabelsHidden`), juste
   *  au-dessus de l'affichage par unité de temps. */
  labelsHidden?: boolean;
  onToggleLabelsHidden?: () => void;
  /** Séparateurs de jours : allumés, la bascule (clic) et leurs réglages (clic droit). Absents : pas de bouton. */
  daySeparatorsEnabled?: boolean;
  onToggleDaySeparators?: () => void;
  onOpenDaySeparatorsSettings?: () => void;
  setDrawingsHidden: Dispatch<SetStateAction<boolean>>;
  drawingsLocked: boolean;
  setDrawingsLocked: Dispatch<SetStateAction<boolean>>;
  zoomable: boolean;
  isZoomed: boolean;
  resetZoom: () => void;
  eventKinds: string[];
  hiddenEventKinds: Set<string>;
  setHiddenEventKinds: Dispatch<SetStateAction<Set<string>>>;
  indicatorsManagerOpen: boolean;
  setIndicatorsManagerOpen: Dispatch<SetStateAction<boolean>>;
  /** The Market State readout's own toggle (see `MarketStatePanel`) — the panel that reduces every
   *  indicator currently on the chart to five 0-100 scores plus a long-side signal. Lives on this
   *  rail rather than in the header because it is read *against* the chart, like the drawing
   *  toggles beside it, not chosen once like a timeframe. */
  marketStateOpen: boolean;
  /** Undefined when the chart has no assistant configured (see `CandlestickChartProps.ai`) — the
   *  button then does not render at all, rather than opening a panel that could never answer. */
  aiOpen: boolean | undefined;
  setAiOpen: ((open: boolean) => void) | undefined;
  /** Outil « Interroger l'IA sur une zone » (voir `CandlestickChartProps.rangeAsk`) : bouton absent sans lui. */
  rangeAsk?: boolean;
  /** Voir `CandlestickChartProps.railToggles`. */
  railToggles?: ChartRailToggle[];
  /** Voir `CandlestickChartProps.railBottomToggles`. */
  railBottomToggles?: ChartRailToggle[];
  setMarketStateOpen: Dispatch<SetStateAction<boolean>>;
  onOpenToolInfo: (tool: DrawingToolType) => void;
  /** See `CandlestickChartProps.workspaceFullscreen`. */
  workspaceFullscreen?: boolean;
  /** Only on the horizontal (mobile) row inside a workspace — see
   *  `CandlestickChartProps.onToggleWorkspaceFullscreen`. Undefined: no button. */
  onToggleWorkspaceFullscreen?: () => void;
  /** Outil « Émojis » : émojis récents (le plus récent en tête), émoji armé, et le choix d'un émoji dans le
   *  sélecteur (qui arme l'outil : le prochain clic sur le graphique le pose). */
  recentEmojis?: readonly string[];
  activeEmoji?: string | null;
  onPickEmoji?: (emoji: string) => void;
  /** Outil « Bougies futures » (catégorie Projections). Défaut true ; false le retire du rail et de sa feuille. */
  futureCandlesTool?: boolean;
  /** « Dessiner à main levée » (prop `sketchDrawing` du graphique) : ouvre sa fenêtre d'aide, depuis le bas du menu
   *  « Lignes ». Absent : pas d'entrée. */
  onOpenSketchHelp?: () => void;
}

/** The drawing-tools rail (`drawingTools` prop), left-docked and vertical by default or
 *  bottom-docked and horizontal when `horizontal` is set (see CandlestickChart's own
 *  isMobileRail/MOBILE_LAYOUT_BREAKPOINT — too narrow to stack every button in a left column): one
 *  button + chevron + flyout menu per tool category (see DRAWING_TOOL_CATEGORIES — Lignes/
 *  Fibonacci/Figures chartistes/Projections/Mesure, each menu headed by its own category name and,
 *  for the tall "Lignes" one, further broken into smaller visual clusters by a thin divider
 *  wherever DrawingToolDef.subgroup changes), then a separator and the persistent aimant/
 *  hide-drawings/lock-drawings/event-visibility toggles, then the "Dessins et indicateurs"
 *  manager button pinned to the rail's own trailing edge. In horizontal mode the row doesn't try
 *  to fit every button — it scrolls, native touch drag included (`.lq-chart__tools-rail--
 *  horizontal`'s own doc in charts-shared.css), the same overflow-x pattern `.lq-chart__header`
 *  already uses for its own narrow-viewport row. Purely presentational — every interaction is a
 *  callback prop from
 *  `useDrawingState`/`useChartEvents`. */
/** How long the pointer has to rest on a tool before it is taken as a question. Long enough that
 *  crossing the rail says nothing, short enough that deliberately pausing does not feel like
 *  waiting — the range every desktop toolbar has settled on. */
const TOOL_HINT_DELAY_MS = 600;

export function ToolsRail({
  drawingTools,
  dims,
  plotHeight,
  horizontal,
  selectedToolByCategory,
  openToolMenu,
  setOpenToolMenu,
  activeTool,
  handleToolClick,
  handleSelectToolType,
  customTools,
  activeCustomToolId,
  onCustomToolClick,
  menuAnchorRefFor,
  magnetActive,
  setMagnetActive,
  drawingsHidden,
  setDrawingsHidden,
  timeframeScoped = false,
  onToggleTimeframeScoped,
  labelsHidden = false,
  onToggleLabelsHidden,
  daySeparatorsEnabled = false,
  onToggleDaySeparators,
  onOpenDaySeparatorsSettings,
  drawingsLocked,
  setDrawingsLocked,
  zoomable,
  isZoomed,
  resetZoom,
  eventKinds,
  hiddenEventKinds,
  setHiddenEventKinds,
  indicatorsManagerOpen,
  setIndicatorsManagerOpen,
  marketStateOpen,
  aiOpen,
  setAiOpen,
  rangeAsk = false,
  railToggles,
  railBottomToggles,
  setMarketStateOpen,
  onOpenToolInfo,
  workspaceFullscreen = false,
  onToggleWorkspaceFullscreen,
  recentEmojis = [],
  activeEmoji = null,
  onPickEmoji,
  futureCandlesTool = true,
  onOpenSketchHelp,
}: ToolsRailProps) {
  // Catégories du rail, sans « Bougies futures » quand l'application ne le propose pas.
  const railCategories = futureCandlesTool
    ? DRAWING_TOOL_CATEGORIES
    : DRAWING_TOOL_CATEGORIES.map((c) => (c.tools.some((t) => t.type === "futureCandles") ? { id: c.id, label: c.label, tools: c.tools.filter((t) => t.type !== "futureCandles") } : c));
  // Which trailing button carries the auto margin that pins the trailing group apart from the
  // tools: only the first one may, or two auto margins would split the free space between them.
  // Le premier bouton du groupe du bas porte la marge qui pousse tout le groupe en bas du rail ; le réglage
  // « par unité de temps », quand il existe, ouvre ce groupe (son trait de séparation porte alors la marge).
  const trailingLead = onToggleLabelsHidden ? "labels" : onToggleTimeframeScoped ? "scope" : onToggleWorkspaceFullscreen ? "fullscreen" : railBottomToggles?.length ? "app" : eventKinds.length > 0 ? "events" : "layers";
  const [eventsMenuOpen, setEventsMenuOpen] = useState(false);

  /** The tool the pointer has been resting on, and where its button is.
   *
   *  A delay, not an immediate tooltip: a pointer crossing a column of eight buttons on its way
   *  somewhere else is not asking about any of them, and a box appearing under it each time would
   *  be noise in the path of every gesture. Resting is the question. */
  const [hint, setHint] = useState<{ tool: DrawingToolType; label: string; top: number; left: number; side: "right" | "top" } | null>(null);
  const hintTimer = useRef<number | null>(null);

  function cancelHint() {
    if (hintTimer.current !== null) window.clearTimeout(hintTimer.current);
    hintTimer.current = null;
    setHint(null);
  }

  function armHint(tool: DrawingToolType, label: string, event: React.PointerEvent<HTMLElement>) {
    // Touch has no hover, and a finger resting on a button is usually a press being decided.
    if (event.pointerType !== "mouse") return;
    const box = event.currentTarget.getBoundingClientRect();
    if (hintTimer.current !== null) window.clearTimeout(hintTimer.current);
    hintTimer.current = window.setTimeout(() => {
      // Beside the button on the vertical rail, above it on the horizontal one — in both cases on
      // the side the rail is not, so the box never covers the rest of the column it belongs to.
      setHint(
        horizontal
          ? { tool, label, top: box.top - 8, left: box.left + box.width / 2, side: "top" }
          : { tool, label, top: box.top + box.height / 2, left: box.right + 8, side: "right" }
      );
    }, TOOL_HINT_DELAY_MS);
  }
  const eventsMenuAnchorRef = useRef<HTMLButtonElement>(null);
  const emojiAnchorRef = useRef<HTMLButtonElement>(null);

  // Avant le retour anticipé : un hook doit être appelé à chaque rendu, dans le même ordre.
  const itemsRef = useRef<HTMLDivElement>(null);

  if (!drawingTools) return null;
  const railStyle = horizontal
    ? {
        // No `width` here on purpose — `.lq-chart__tools-rail--horizontal` takes `width: 100%` of
        // `.lq-chart__plot-column`, its own parent, instead. `dims.width` is that column measured
        // through a ResizeObserver, so it trails the real width by a frame and by whatever
        // rounding the observer reports; a rail a few pixels short of its parent clips its own
        // last button against the scroll container's right edge, which is exactly what it did.
        // The layout engine resolves a percentage against the live box with no round-trip at all.
        height: TOOLS_RAIL_HEIGHT_MOBILE,
        // How far above this rail's own top edge the plot's date-axis line sits: everything of the
        // bottom margin that isn't the rail itself (CandlestickChart's own resolvedMargin folds
        // TOOLS_RAIL_HEIGHT_MOBILE into that margin). Handed to CSS as a custom property because
        // the rule that continues both of those lines past the plot — see
        // `.lq-chart__tools-rail--horizontal::before/::after` — has no other way to know it: the
        // caller can override `margin` freely, so there's no constant to hardcode.
        ["--lq-rail-axis-gap" as string]: `${Math.max(0, dims.margin.bottom - TOOLS_RAIL_HEIGHT_MOBILE)}px`,
      }
    : { width: dims.margin.left, height: plotHeight };
  // The bottom sheet and the vertical rail's flyout menus are the same `openToolMenu` state read
  // two ways — only one of the two ever renders, so a category id in there can't mean both at
  // once. Null on the vertical rail regardless of what's open there, which is what keeps the
  // sheet from mounting on top of a Popover showing the very same list.
  // « Émojis » n'a pas de feuille : son bouton ouvre le sélecteur (Popover) dans les deux dispositions.
  const sheetCategory = horizontal ? (railCategories.find((c) => c.id === openToolMenu && c.id !== "emoji") ?? null) : null;
  return (
    <div
      className={["lq-chart__tools-rail", horizontal && "lq-chart__tools-rail--horizontal"].filter(Boolean).join(" ")}
      style={railStyle}
    >
      <div className="lq-chart__tools-rail-items" ref={itemsRef}>
        {/* One group per category (Lignes/Fibonacci/Vagues d'Elliott) — each button
            represents whichever of its own tools was picked last (defaulting to the
            first). The chevron is invisible until its own group (button or chevron) is
            hovered — see .lq-chart__tool-chevron in charts-shared.css. Picking a tool from
            a category's menu both changes what its button represents *and* activates it
            immediately (see handleSelectToolType) — clicking the button itself afterward
            just toggles that same tool on/off, same as any other tool selection. */}
        {/* "measure" is filtered out here — rendered separately below the separator instead
            (see its own button further down), grouped with the persistent modifier toggles
            rather than the drawing-tool categories, since it doesn't add a drawing to the chart
            the way every other category does. */}
        {railCategories.filter((category) => category.id !== "measure").map((category) => {
          const selectedType = selectedToolByCategory[category.id] ?? category.tools[0].type;
          const selectedInCategory = category.tools.find((t) => t.type === selectedType) ?? category.tools[0];
          const CategoryIcon = selectedInCategory.icon;
          const menuOpen = openToolMenu === category.id;
          if (category.id === "emoji") {
            // Juste sous « Texte et notes » : le bouton ouvre le sélecteur d'émojis ; choisir un émoji arme l'outil
            // (voir onPickEmoji). Outil déjà armé : un clic le désarme, comme tout autre outil.
            if (!onPickEmoji) return null;
            const emojiActive = activeTool === "emoji";
            return (
              <div key={category.id} className="lq-chart__tool-group">
                <button
                  ref={emojiAnchorRef}
                  type="button"
                  className={["lq-chart__icon-button", (emojiActive || menuOpen) && "lq-chart__icon-button--active"].filter(Boolean).join(" ")}
                  onClick={() => {
                    cancelHint();
                    if (emojiActive) handleToolClick("emoji");
                    else setOpenToolMenu((o) => (o === "emoji" ? null : "emoji"));
                  }}
                  onPointerEnter={(e) => armHint("emoji", selectedInCategory.label, e)}
                  onPointerLeave={cancelHint}
                  aria-label={emojiActive && activeEmoji ? `${selectedInCategory.label} — ${activeEmoji}` : selectedInCategory.label}
                  aria-pressed={emojiActive}
                  aria-haspopup="dialog"
                  aria-expanded={menuOpen}
                >
                  <CategoryIcon size={14} />
                </button>
                <Popover open={menuOpen} onClose={() => setOpenToolMenu(null)} anchorRef={emojiAnchorRef} placement="bottom">
                  <EmojiPicker recent={recentEmojis} selected={emojiActive ? activeEmoji : null} onPick={onPickEmoji} />
                </Popover>
              </div>
            );
          }
          return (
            <Fragment key={category.id}>
              <div className={["lq-chart__tool-group", menuOpen && "lq-chart__tool-group--open"].filter(Boolean).join(" ")}>
              {/* Two different jobs behind one button, by layout. Vertical rail: it *is* the tool
                  — click activates whatever the category currently represents, and the chevron
                  beside it is what leads to the rest. Horizontal (mobile) rail: there is no
                  chevron to lead anywhere (hidden, see .lq-chart__tools-rail--horizontal's own
                  rules), so the button opens the category's own sheet instead and picking from
                  that list is what activates a tool. A category that only ever holds one tool
                  keeps the direct behaviour on both — a one-row sheet asks for a second tap to
                  reach the only answer it has. */}
              <button
                type="button"
                className={["lq-chart__icon-button", (activeTool === selectedInCategory.type || menuOpen) && "lq-chart__icon-button--active", "lq-chart__tool-main"]
                  .filter(Boolean)
                  .join(" ")}
                onClick={() => {
                  cancelHint();
                  if (horizontal && category.tools.length > 1) setOpenToolMenu(category.id);
                  else handleToolClick(selectedInCategory.type);
                }}
                onPointerEnter={(e) => armHint(selectedInCategory.type, selectedInCategory.label, e)}
                onPointerLeave={cancelHint}
                aria-label={selectedInCategory.label}
                aria-pressed={activeTool === selectedInCategory.type}
              >
                <CategoryIcon size={14} />
              </button>
              {/* Only worth a dropdown once there's actually something to pick between —
                  a single-tool category (e.g. "Mesure" today) has nowhere else for the
                  chevron to lead, so it stays off entirely instead of opening an empty-ish
                  one-item menu. Adding a 2nd tool to that category later makes this
                  reappear on its own, no extra wiring needed.
                  Off entirely on the horizontal rail: a 12px corner badge is not a tap target,
                  and the same `openToolMenu` state drives ToolCategorySheet down below instead
                  — one menu per category either way, just anchored to the screen's bottom edge
                  rather than to this button. */}
              {!horizontal && category.tools.length > 1 && (
                <>
                  <button
                    ref={menuAnchorRefFor(category.id)}
                    type="button"
                    className={["lq-chart__tool-chevron", "lq-chart__tool-chevron--side", menuOpen && "lq-chart__tool-chevron--visible"].filter(Boolean).join(" ")}
                    onClick={() => {
                      cancelHint();
                      setOpenToolMenu((o) => (o === category.id ? null : category.id));
                    }}
                    // Survol prolongé : le nom de l'outil sélectionné, comme sur le bouton lui-même.
                    onPointerEnter={(e) => armHint(selectedInCategory.type, selectedInCategory.label, e)}
                    onPointerLeave={cancelHint}
                    aria-label={`${uiText("Autres outils", "More tools", "Más herramientas")} — ${category.label}`}
                  >
                    <ChevronRightIcon size={9} />
                  </button>
                  <Popover
                    open={menuOpen}
                    onClose={() => setOpenToolMenu(null)}
                    anchorRef={menuAnchorRefFor(category.id)}
                    placement="bottom"
                  >
                    <div className="lq-chart__tool-menu">
                      <div className="lq-chart__tool-menu-header">{category.label}</div>
                      {category.tools.map((opt, i) => {
                        const OptionIcon = opt.icon;
                        // A divider wherever `subgroup` changes from the previous tool — only
                        // ever true within a category that actually tags its own tools with one
                        // (just "lines" today, see DrawingToolDef.subgroup's own doc); every
                        // other category's tools are all `subgroup: undefined`, so this never
                        // fires for them.
                        const previousSubgroup = i > 0 ? category.tools[i - 1].subgroup : undefined;
                        const showDivider = i > 0 && opt.subgroup !== previousSubgroup;
                        return (
                          <Fragment key={opt.type}>
                            {showDivider && <div className="lq-chart__tool-menu-divider" aria-hidden="true" />}
                            {showDivider && opt.subgroup && DRAWING_TOOL_SUBGROUP_LABELS[opt.subgroup] && (
                              <div className="lq-chart__tool-menu-section">{DRAWING_TOOL_SUBGROUP_LABELS[opt.subgroup]}</div>
                            )}
                            <div className="lq-chart__tool-menu-row">
                              <button
                                type="button"
                                className={["lq-chart__tool-menu-option", opt.type === selectedType && "lq-chart__tool-menu-option--selected"]
                                  .filter(Boolean)
                                  .join(" ")}
                                onClick={() => handleSelectToolType(opt.type)}
                              >
                                <OptionIcon size={14} />
                                {opt.label}
                              </button>
                              <button
                                type="button"
                                className="lq-chart__pane-header-action"
                                onClick={() => onOpenToolInfo(opt.type)}
                                aria-label={`${uiText("À propos de", "About", "Acerca de")} ${opt.label}`}
                              >
                                <InfoIcon size={13} />
                              </button>
                            </div>
                          </Fragment>
                        );
                      })}
                      {category.id === "lines" && onOpenSketchHelp && (
                        <>
                          <div className="lq-chart__tool-menu-divider" aria-hidden="true" />
                          <button
                            type="button"
                            className="lq-chart__tool-menu-option"
                            onClick={() => {
                              setOpenToolMenu(null);
                              onOpenSketchHelp();
                            }}
                          >
                            <InfoIcon size={14} />
                            {uiText("Dessiner à main levée…", "Freehand drawing…", "Dibujar a mano alzada…")}
                          </button>
                        </>
                      )}
                    </div>
                  </Popover>
                </>
              )}
              </div>
              {category.id === "textNotes" &&
                railToggles?.map((tg) => (
                  <button
                    key={tg.id}
                    type="button"
                    className={["lq-chart__icon-button", tg.active && "lq-chart__icon-button--active"].filter(Boolean).join(" ")}
                    onClick={tg.onToggle}
                    aria-pressed={tg.active}
                    aria-label={tg.label}
                    title={tg.label}
                  >
                    {tg.icon}
                  </button>
                ))}
            </Fragment>
          );
        })}
        {/* Marks the boundary between the drawing-tool category buttons above (Lignes/Fibonacci/
            Figures chartistes/Projections/Mesure) and the persistent modifier toggles below —
            unconditional (always sits right here) rather than tied to whichever category happens
            to render last, so it can't silently disappear if the category list itself changes. */}
        {customTools && customTools.length > 0 && (
          <>
            <div className="lq-chart__tool-separator" aria-hidden="true" />
            {customTools.map((tool) => (
              <button
                key={tool.id}
                type="button"
                className={["lq-chart__icon-button", "lq-chart__custom-tool", activeCustomToolId === tool.id && "lq-chart__icon-button--active"].filter(Boolean).join(" ")}
                onClick={() => onCustomToolClick?.(tool.id)}
                aria-label={tool.label}
                aria-pressed={activeCustomToolId === tool.id}
                title={tool.description ? `${tool.label} — ${tool.description}` : tool.label}
              >
                {tool.icon}
              </button>
            ))}
          </>
        )}
        <div className="lq-chart__tool-separator" aria-hidden="true" />
        {/* « Interroger l'IA sur une zone » : deux clics bornent une zone, puis une infobulle propose des questions à
            l'IA sur ce qui s'y est passé. Juste avant la Mesure, l'autre outil qui lit une portion du graphique. */}
        {rangeAsk && (
          <button
            type="button"
            // Bordure aux couleurs de l'IA, comme le bouton de l'assistant : c'est un outil d'IA.
            className={["lq-chart__icon-button lq-chart__ai-button", activeTool === "rangeAsk" && "lq-chart__icon-button--active"].filter(Boolean).join(" ")}
            onClick={() => handleToolClick("rangeAsk")}
            aria-label={uiText("Interroger l'IA sur une zone", "Ask the AI about a range", "Preguntar a la IA sobre una zona")}
            aria-pressed={activeTool === "rangeAsk"}
            title={uiText("Interroger l'IA sur une zone : cliquer au début puis à la fin de la zone", "Ask the AI about a range: click at the start, then at the end of the range", "Preguntar a la IA sobre una zona: haz clic al inicio y luego al final de la zona")}
          >
            <RangeAskIcon size={14} />
          </button>
        )}
        {/* Séparateurs de jours, juste sous « Interroger l'IA sur une zone » : clic pour les afficher, clic droit pour leurs
            réglages (placement du nom du jour, couleurs, style des traits, opacité). */}
        {onToggleDaySeparators && (
          <button
            type="button"
            className={["lq-chart__icon-button", daySeparatorsEnabled && "lq-chart__icon-button--active"].filter(Boolean).join(" ")}
            onClick={onToggleDaySeparators}
            onContextMenu={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onOpenDaySeparatorsSettings?.();
            }}
            aria-pressed={daySeparatorsEnabled}
            aria-label={uiText("Séparateurs de jours", "Day separators", "Separadores de días")}
            title={uiText("Séparateurs de jours (clic droit : réglages)", "Day separators (right-click: settings)", "Separadores de días (clic derecho: ajustes)")}
          >
            <DaySeparatorsIcon size={14} />
          </button>
        )}
        {/* Moved out of the drawing-tool categories above (see the filter on that map) — doesn't
            add a drawing to the chart the way every other category does, which reads closer to a
            utility tool like the magnet right below it than a "drawing" pick. Still driven by
            the same handleToolClick/activeTool as any other tool, just its own plain button
            instead of a DRAWING_TOOL_CATEGORIES map entry, since it's guaranteed single-tool
            (no chevron/flyout ever applies to it). */}
        {(() => {
          const measureTool = DRAWING_TOOL_CATEGORIES.find((c) => c.id === "measure")!.tools[0];
          const MeasureToolIcon = measureTool.icon;
          return (
            <div className="lq-chart__tool-group">
              <button
                type="button"
                className={["lq-chart__icon-button", activeTool === "measure" && "lq-chart__icon-button--active"].filter(Boolean).join(" ")}
                onClick={() => handleToolClick("measure")}
                aria-label={measureTool.label}
                title={uiText("Mesurer (Maj + clic)", "Measure (Shift + click)", "Medir (Mayús + clic)")}
                aria-pressed={activeTool === "measure"}
              >
                <MeasureToolIcon size={14} />
              </button>
              {/* No chevron/popover for this one (guaranteed single-tool, see this block's own
                  doc above) — reuses the chevron's own corner-badge positioning/hover-reveal
                  (see .lq-chart__tool-chevron) rather than a plain adjacent button, which would
                  just flow as its own extra icon in the rail's narrow single-column layout
                  instead of overlaying the button it belongs to. */}
              <button
                type="button"
                className="lq-chart__tool-chevron"
                onClick={() => onOpenToolInfo("measure")}
                aria-label={`${uiText("À propos de", "About", "Acerca de")} ${measureTool.label}`}
              >
                <InfoIcon size={8} />
              </button>
            </div>
          );
        })()}
        {/* A persistent modifier, not a tool of its own — stays on across tool switches
            (see toDataPoint/magnetSnapPrice) until toggled off again, so it lives outside
            DRAWING_TOOL_CATEGORIES' button+chevron+menu pattern as a plain toggle. */}
        <button
          type="button"
          className={["lq-chart__icon-button", magnetActive && "lq-chart__icon-button--active"].filter(Boolean).join(" ")}
          onClick={() => setMagnetActive((a) => !a)}
          aria-label={uiText("Aimant", "Magnet", "Imán")}
          aria-pressed={magnetActive}
          title={uiText("Aimant : accroche les nouveaux points au prix (O/H/L/C) le plus proche", "Magnet: snaps new points to the nearest price (O/H/L/C)", "Imán: ajusta los nuevos puntos al precio (O/H/L/C) más cercano")}
        >
          <MagnetIcon size={14} />
        </button>
        {/* Les bascules d'affichage des dessins (œil, cadenas) séparées de l'aimant, qui agit sur le tracé. */}
        <div className="lq-chart__tool-separator" aria-hidden="true" />
        {/* Hides every drawing without deleting any of them — same eye/eye-off convention
            the indicator legend already uses for a single indicator, applied here to all
            of `drawings` at once. */}
        <button
          type="button"
          className={["lq-chart__icon-button", drawingsHidden && "lq-chart__icon-button--active"].filter(Boolean).join(" ")}
          onClick={() => setDrawingsHidden((h) => !h)}
          aria-label={drawingsHidden ? uiText("Afficher les dessins", "Show drawings", "Mostrar los dibujos") : uiText("Masquer les dessins", "Hide drawings", "Ocultar los dibujos")}
          aria-pressed={drawingsHidden}
          title={uiText("Masquer/afficher tous les dessins", "Hide/show all drawings", "Ocultar/mostrar todos los dibujos")}
        >
          {drawingsHidden ? <EyeOffIcon size={14} /> : <EyeIcon size={14} />}
        </button>
        {/* Blocks dragging (body, endpoints, and axis handles all check this before
            starting) without touching selectability — hover, Delete, and double-click to
            edit all keep working on a locked drawing, only click-and-drag is refused. */}
        <button
          type="button"
          className={["lq-chart__icon-button", drawingsLocked && "lq-chart__icon-button--active"].filter(Boolean).join(" ")}
          onClick={() => setDrawingsLocked((l) => !l)}
          aria-label={drawingsLocked ? uiText("Déverrouiller les dessins", "Unlock drawings", "Desbloquear los dibujos") : uiText("Verrouiller les dessins", "Lock drawings", "Bloquear los dibujos")}
          aria-pressed={drawingsLocked}
          title={uiText("Verrouiller/déverrouiller le déplacement des dessins", "Lock/unlock moving drawings", "Bloquear/desbloquear el movimiento de los dibujos")}
        >
          <LockIcon size={14} />
        </button>
        {/* Moved out of the topbar (see ChartHeader.tsx's own git history) so every zoom-related
            control lives in one place — this rail, right below the lock toggle — instead of
            split between here and there. "+" sits above "-" (the order the user actually wants
            them in), not the other way the two were first added in. */}
        {/* "Zoom in on this rectangle" — same click-click placement as the rectangle drawing tool
            (see useDrawingInteractions' own "zoomIn" branch), except the 2nd click zooms with an
            animated transition instead of leaving a drawing behind, and deselects the tool right
            after (same auto-deselect "measure" already does, for the same reason: its own result
            isn't a persistent drawing to keep editing). */}
        {zoomable && (
          <button
            type="button"
            className={["lq-chart__icon-button", activeTool === "zoomIn" && "lq-chart__icon-button--active"].filter(Boolean).join(" ")}
            onClick={() => handleToolClick("zoomIn")}
            aria-label={uiText("Zoomer sur une zone", "Zoom into a range", "Ampliar una zona")}
            aria-pressed={activeTool === "zoomIn"}
            title={uiText("Zoomer sur une zone : cliquer deux fois pour délimiter un rectangle", "Zoom into a range: click twice to draw a rectangle", "Ampliar una zona: haz clic dos veces para delimitar un rectángulo")}
          >
            <ZoomInIcon size={14} />
          </button>
        )}
        {/* Same `zoomable && isZoomed` gate it always had: nothing to reset back to its own
            default range while already at that range, or while zoom/pan themselves are off
            entirely — this is also exactly the "only appears once a zoom has actually happened"
            behavior asked for, already true before this reorder and unchanged by it. */}
        {zoomable && isZoomed && (
          <button type="button" className="lq-chart__icon-button" onClick={resetZoom} aria-label={uiText("Réinitialiser le zoom", "Reset zoom", "Restablecer el zoom")} title={uiText("Réinitialiser le zoom", "Reset zoom", "Restablecer el zoom")}>
            <ZoomOutIcon size={14} />
          </button>
        )}
        {/* Per-kind event-marker visibility (Earnings/News/Dividend/Update/…, whatever kinds are
            actually present in `events` — see eventKinds) — a quick toolbar dropdown for the same
            toggles the "Paramètres du graphique" modal also exposes, all shown by default. A
            distinct icon from the hide-drawings eye above, so the two aren't confused for the
            same toggle. Pinned to the rail's own bottom edge (see
            .lq-chart__tools-rail-bottom-button), alongside "Dessins et indicateurs" right below
            it, rather than living inline with the magnet/hide/lock toggles above. */}
        {/* Dessins et indicateurs propres à l'unité de temps : chacun n'apparaît que sur l'unité où il
            a été ajouté (rien n'est supprimé, revenir sur l'unité le remontre). En tête du groupe du bas,
            au-dessus d'un trait qui le sépare des autres : c'est un réglage d'affichage, pas un outil de dessin. */}
        {/* Libellés des indicateurs et des dessins : un graphique plus lisible d'un clic (courbes et dessins restent). */}
        {onToggleLabelsHidden && (
          <button
            type="button"
            className={["lq-chart__icon-button", trailingLead === "labels" && "lq-chart__tools-rail-bottom-button", labelsHidden && "lq-chart__icon-button--active"].filter(Boolean).join(" ")}
            onClick={onToggleLabelsHidden}
            aria-label={uiText("Masquer les libellés des indicateurs et des dessins", "Hide indicator and drawing labels", "Ocultar las etiquetas de indicadores y dibujos")}
            aria-pressed={labelsHidden}
            title={
              labelsHidden
                ? uiText("Libellés masqués : cliquer pour réafficher les étiquettes des indicateurs et des dessins", "Labels hidden: click to show indicator and drawing labels again", "Etiquetas ocultas: clic para volver a mostrarlas")
                : uiText("Masquer les libellés des indicateurs et des dessins (graphique plus lisible)", "Hide indicator and drawing labels (cleaner chart)", "Ocultar las etiquetas de indicadores y dibujos (gráfico más legible)")
            }
          >
            {labelsHidden ? <TagOffIcon size={14} /> : <TagIcon size={14} />}
          </button>
        )}
        {onToggleTimeframeScoped && (
          <>
            <button
              type="button"
              className={["lq-chart__icon-button", trailingLead === "scope" && "lq-chart__tools-rail-bottom-button", timeframeScoped && "lq-chart__icon-button--active"].filter(Boolean).join(" ")}
              onClick={onToggleTimeframeScoped}
              aria-label={uiText("Masquer les dessins et indicateurs des autres unités de temps", "Hide drawings and indicators from other timeframes", "Ocultar los dibujos e indicadores de otras temporalidades")}
              aria-pressed={timeframeScoped}
              title={
                timeframeScoped
                  ? uiText("Affichage par unité de temps : activé (chaque dessin et indicateur sur les prix n'apparaît que sur l'unité où il a été ajouté ; les panneaux restent affichés)", "Per-timeframe display: on (each drawing and price indicator only appears on the timeframe it was added on; panes stay visible)", "Visualización por temporalidad: activada (cada dibujo e indicador sobre el precio solo aparece en la temporalidad donde se añadió; los paneles siguen visibles)")
                  : uiText("Affichage par unité de temps : désactivé (dessins et indicateurs visibles sur chaque unité)", "Per-timeframe display: off (drawings and indicators visible on every timeframe)", "Visualización por temporalidad: desactivada (dibujos e indicadores visibles en cada temporalidad)")
              }
            >
              <TimeframeLayersIcon size={14} />
            </button>
            <div className="lq-chart__tool-separator" aria-hidden="true" />
          </>
        )}
        {/* The workspace's own fullscreen, on the mobile row only (the side rail that holds it
            elsewhere is hidden there) — first of the trailing group, same action and state as the
            side rail's button. */}
        {onToggleWorkspaceFullscreen && (
          <button
            type="button"
            className={["lq-chart__icon-button", trailingLead === "fullscreen" && "lq-chart__tools-rail-bottom-button"].filter(Boolean).join(" ")}
            onClick={onToggleWorkspaceFullscreen}
            aria-label={workspaceFullscreen ? uiText("Quitter le plein écran de l'espace de travail", "Exit workspace full screen", "Salir de la pantalla completa del espacio de trabajo") : uiText("Plein écran de l'espace de travail", "Workspace full screen", "Pantalla completa del espacio de trabajo")}
            aria-pressed={workspaceFullscreen}
            title={workspaceFullscreen ? uiText("Quitter le plein écran de l'espace de travail", "Exit workspace full screen", "Salir de la pantalla completa del espacio de trabajo") : uiText("Plein écran de l'espace de travail", "Workspace full screen", "Pantalla completa del espacio de trabajo")}
          >
            {workspaceFullscreen ? <MinimizeIcon size={14} /> : <MaximizeIcon size={14} />}
          </button>
        )}
        {/* Boutons de l'application (ex. « Historique ») : en bas du rail, juste au-dessus de la cloche des évènements. */}
        {railBottomToggles?.map((tg, i) => (
          <button
            key={tg.id}
            type="button"
            className={["lq-chart__icon-button", i === 0 && trailingLead === "app" && "lq-chart__tools-rail-bottom-button", tg.active && "lq-chart__icon-button--active"].filter(Boolean).join(" ")}
            onClick={tg.onToggle}
            aria-pressed={tg.active}
            aria-label={tg.label}
            title={tg.label}
          >
            {tg.icon}
          </button>
        ))}
        {eventKinds.length > 0 && (
          <>
            <button
              ref={eventsMenuAnchorRef}
              type="button"
              className={["lq-chart__icon-button", trailingLead === "events" && "lq-chart__tools-rail-bottom-button", eventsMenuOpen && "lq-chart__icon-button--active"]
                .filter(Boolean)
                .join(" ")}
              onClick={() => setEventsMenuOpen((o) => !o)}
              aria-label={uiText("Visibilité des évènements", "Event visibility", "Visibilidad de los eventos")}
              aria-pressed={eventsMenuOpen}
              title={uiText("Afficher/masquer les évènements par type", "Show/hide events by type", "Mostrar/ocultar los eventos por tipo")}
            >
              <BellIcon size={14} />
            </button>
            <Popover open={eventsMenuOpen} onClose={() => setEventsMenuOpen(false)} anchorRef={eventsMenuAnchorRef} placement="bottom">
              <div className="lq-chart__events-menu">
                {eventKinds.map((kind) => (
                  <Checkbox
                    key={kind}
                    checked={!hiddenEventKinds.has(kind)}
                    onChange={() =>
                      setHiddenEventKinds((prev) => {
                        const next = new Set(prev);
                        if (next.has(kind)) next.delete(kind);
                        else next.add(kind);
                        return next;
                      })
                    }
                    label={capitalize(kind)}
                  />
                ))}
              </div>
            </Popover>
          </>
        )}
        {/* Opens a flat, grouped list of every drawing and indicator currently on the chart
            (overlay and own-pane alike) with a settings/delete action per row, instead of having
            to hunt each one down on the chart itself (hovering a legend entry, or a collapsed
            pane that hides its own actions). Shown whenever the rail itself is (drawingTools)
            regardless of showIndicators — even drawings-only usage benefits from a single place
            to see and clear everything drawn. Only needs the bottom-pin class itself when the
            events button right above it isn't rendered (no event kinds present) — otherwise
            that button's own auto margin already pushes both of them down together. */}
        <button
          type="button"
          className={[
            "lq-chart__icon-button",
            trailingLead === "layers" && "lq-chart__tools-rail-bottom-button",
            indicatorsManagerOpen && "lq-chart__icon-button--active",
          ]
            .filter(Boolean)
            .join(" ")}
          onClick={() => setIndicatorsManagerOpen((o) => !o)}
          aria-label={uiText("Dessins et indicateurs", "Drawings and indicators", "Dibujos e indicadores")}
          aria-pressed={indicatorsManagerOpen}
          title={uiText("Voir et gérer tous les dessins et indicateurs actifs", "View and manage all active drawings and indicators", "Ver y gestionar todos los dibujos e indicadores activos")}
        >
          <LayersIcon size={14} />
        </button>
        {/* Directly under "Dessins et indicateurs", which is the button it is the counterpart of:
            that one lists everything on the chart, this one reads it. */}
        <button
          type="button"
          className={["lq-chart__icon-button", marketStateOpen && "lq-chart__icon-button--active"].filter(Boolean).join(" ")}
          onClick={() => setMarketStateOpen((o) => !o)}
          aria-label={uiText("État du marché", "Market state", "Estado del mercado")}
          aria-pressed={marketStateOpen}
          title={uiText("Résumer les indicateurs affichés en cinq scores et un signal", "Sum up the displayed indicators in five scores and a signal", "Resumir los indicadores mostrados en cinco puntuaciones y una señal")}
        >
          <GaugeIcon size={14} />
        </button>
        {/* Last in the rail, and only when an assistant is actually wired up. Beside the readouts
            rather than beside the drawing tools: like them, it reads the chart and reports on it —
            it just happens to be able to act on it too. */}
        {setAiOpen !== undefined && (
          <button
            type="button"
            className={["lq-chart__icon-button lq-chart__ai-button", aiOpen && "lq-chart__icon-button--active"].filter(Boolean).join(" ")}
            onClick={() => setAiOpen(!aiOpen)}
            aria-label="Assistant"
            aria-pressed={aiOpen === true}
            title={uiText("Poser une question sur ce graphique, ou lui demander d'agir dessus", "Ask a question about this chart, or ask it to act on it", "Hacer una pregunta sobre este gráfico, o pedirle que actúe sobre él")}
          >
            <SparkleIcon size={13} />
          </button>
        )}
      </div>
      {!horizontal && <RailScrollThumb scrollerRef={itemsRef} />}
      {/* One sheet for the whole rail, not one per category — it renders whichever category
          `openToolMenu` names (see sheetCategory above), so there's never more than one on screen
          and the exit animation of the one leaving isn't racing a sibling's entrance. */}
      <ToolCategorySheet
        category={sheetCategory}
        selectedType={sheetCategory ? (selectedToolByCategory[sheetCategory.id] ?? sheetCategory.tools[0].type) : undefined}
        onSelect={handleSelectToolType}
        onClose={() => setOpenToolMenu(null)}
        // Closes the sheet on its way out, unlike the desktop menu which stays put behind the
        // info modal: this sheet's own overlay sits at z-index 2050, above Modal's 2000, so
        // leaving it up would bury the very modal the tap just asked for.
        onOpenToolInfo={(type) => {
          setOpenToolMenu(null);
          onOpenToolInfo(type);
        }}
        onOpenSketchHelp={
          onOpenSketchHelp
            ? () => {
                setOpenToolMenu(null);
                onOpenSketchHelp();
              }
            : undefined
        }
      />
      {/* What that tool is, in the first sentence its own explanation opens with. Fixed-positioned
          against the viewport rather than absolute inside the rail: the rail is inside the chart's
          own clipped plot area, and a box anchored in it would be cut off at the very edge it has
          to sit beside. Never takes the pointer — this answers a question, it is not somewhere to
          go, and a box that could be hovered would flicker as the pointer crossed into it. */}
      {hint !== null && (
        <div
          className={`lq-chart__tool-hint lq-chart__tool-hint--${hint.side}`}
          style={{ top: hint.top, left: hint.left }}
          role="tooltip"
        >
          <span className="lq-chart__tool-hint-title">{hint.label}</span>
          {drawingToolSummary(hint.tool) !== null && <span className="lq-chart__tool-hint-text">{drawingToolSummary(hint.tool)}</span>}
        </div>
      )}
    </div>
  );
}
