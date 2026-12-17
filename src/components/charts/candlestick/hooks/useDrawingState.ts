import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Candle } from "../interfaces/Candle.interface";
import type { TrendLineDrawing, OverlayDataPoint } from "../interfaces/TrendLineDrawing.interface";
import type { DataPoint } from "../interfaces/DataPoint.interface";
import type { TextEntryState } from "../interfaces/TextEntryState.interface";
import type { EditingCellState } from "../interfaces/EditingCellState.interface";
import type { DrawingToolType } from "../interfaces/DrawingToolType.interface";
import type { SymbolSearchResult } from "../interfaces/SymbolSearchResult.interface";
import { DRAWING_TOOL_CATEGORIES, categoryOfTool } from "../drawingCatalog";
import { EMPTY_DRAWINGS, DEFAULT_DRAWING_COLOR } from "../constants";
import { toolKeyOf, withStyle, type DrawingStyle } from "../drawingStylePresets";
import { defaultIndicatorColor } from "../indicatorCatalog";
import { offsetDrawingUp } from "../drawingGeometry";
import { withRecentEmoji } from "../emojiCatalog";
import { editedStyles, useLastDrawingStyles, withRememberedStyle, type DrawingStylesByTool } from "./useLastDrawingStyles";

export interface UseDrawingStateArgs {
  data: Candle[];
  defaultDrawings: TrendLineDrawing[] | undefined;
  onDrawingsChange: ((drawings: TrendLineDrawing[]) => void) | undefined;
  /** Unité de temps affichée : posée sur chaque nouveau dessin (voir `TrendLineDrawing.timeframe`). */
  timeframe?: string;
  /** Option « propres à l'unité de temps » : seuls les dessins de `timeframe` (et ceux sans unité) sont montrés. */
  timeframeScoped?: boolean;
  /** Style enregistré actif d'un outil (« types de lignes ») : appliqué à chaque nouveau dessin de cet outil. */
  styleForNew?: (tool: string) => DrawingStyle | null;
  /** Derniers styles utilisés par outil, de départ (voir `useLastDrawingStyles`) : ils passent devant `styleForNew`. */
  defaultDrawingStyles?: DrawingStylesByTool;
  onDrawingStylesChange?: (styles: DrawingStylesByTool) => void;
  onAddSymbolOverlay:
    | ((result: SymbolSearchResult) => OverlayDataPoint[] | Promise<OverlayDataPoint[]>)
    | undefined;
  /** Appelé à chaque nouvelle étape d'annulation des dessins : le graphique tient l'ordre des étapes de Ctrl+Z
   *  entre les dessins et la disposition des indicateurs. */
  onUndoStep?: () => void;
  /** Outil « Émojis » : récents de départ (le plus récent en tête), repris quand leur contenu change (réglages
   *  chargés après coup), et l'avis de chaque nouvelle liste — l'hôte les garde (par compte), jamais le kit. */
  recentEmojis?: readonly string[];
  onRecentEmojisChange?: (emojis: string[]) => void;
}

/** Changes closer together than this (ms) form one undo step — a drag commits on every frame. */
const UNDO_COALESCE_MS = 400;
/** Undo steps kept per chart. */
const UNDO_LIMIT = 100;

/** Premier numéro libre pour `drawing-N` : un de plus que le plus grand déjà pris par les dessins chargés. */
function nextDrawingIndex(list: TrendLineDrawing[]): number {
  let next = 0;
  for (const d of list) {
    const m = /^drawing-(\d+)$/.exec(d.id);
    if (m) next = Math.max(next, Number(m[1]) + 1);
  }
  return next;
}

/** Every drawing (trend lines, shapes, symbol-comparison overlays…) — state, tool selection,
 *  CRUD, and the small keyboard shortcuts (Escape to cancel/finalize, Delete to remove the
 *  hovered one) that act on them. Pointer-driven placement/dragging lives in
 *  `useDrawingInteractions` instead (it needs the zoom/pane scales this hook doesn't), which takes
 *  this hook's full return value as its own input. */
export function useDrawingState({ data, defaultDrawings, onDrawingsChange, onAddSymbolOverlay, timeframe, timeframeScoped = false, styleForNew, defaultDrawingStyles, onDrawingStylesChange, onUndoStep, recentEmojis: recentEmojisProp, onRecentEmojisChange }: UseDrawingStateArgs) {
  const onUndoStepRef = useRef(onUndoStep);
  onUndoStepRef.current = onUndoStep;
  const styleForNewRef = useRef(styleForNew);
  styleForNewRef.current = styleForNew;
  // Dernier style de chaque outil : retenu à chaque changement d'apparence d'un dessin, repris par le
  // prochain dessin du même outil (avant le style enregistré actif).
  const lastDrawingStyles = useLastDrawingStyles({ defaultDrawingStyles, onDrawingStylesChange });
  const rememberLastStyle = lastDrawingStyles.remember;
  // Lu au moment du tracé (pas à la création du callback) : un changement d'unité de temps ne
  // recrée pas commitDrawings, dont l'identité stable compte pour les écouteurs clavier.
  const timeframeRef = useRef(timeframe);
  timeframeRef.current = timeframe;
  /** Les dessins absents de `prev` (donc tout juste tracés) reçoivent l'unité de temps courante. */
  const stampTimeframe = (prev: TrendLineDrawing[], next: TrendLineDrawing[]): TrendLineDrawing[] => {
    const tf = timeframeRef.current;
    const known = new Set(prev.map((d) => d.id));
    // Un dessin tout juste tracé (pas une copie, qui garde son unité de temps et son style) : le
    // style enregistré actif de son outil, puis l'unité de temps courante.
    return next.map((d) => {
      if (known.has(d.id) || d.timeframe || d.lineType === "symbolOverlay") return d;
      const last = lastDrawingStyles.styleFor(toolKeyOf(d));
      const style = last ? null : (styleForNewRef.current?.(toolKeyOf(d)) ?? null);
      const styled = last ? withRememberedStyle(d, last) : style ? withStyle(d, style) : d;
      return tf ? { ...styled, timeframe: tf } : styled;
    });
  };
  const [drawings, setDrawings] = useState<TrendLineDrawing[]>(defaultDrawings ?? []);
  // Kept in sync every render *and* on every commit — handleAddSymbolOverlay's own async
  // resolution reads this instead of the plain `drawings` closure variable specifically so two
  // concurrent adds (see its own doc) each commit against whatever's *actually* latest at the
  // moment they resolve, not a stale pre-fetch snapshot shared by every in-flight call that
  // started around the same time. Updating it inside `commitDrawings` extends that to anything
  // committing twice *within one tick*, before a render can refresh it — the assistant running
  // several tool calls in one pass, where the second would otherwise throw away the first.
  const drawingsRef = useRef(drawings);
  drawingsRef.current = drawings;

  // Undo / redo (Ctrl+Z, Ctrl+Y or Ctrl+Shift+Z — see CandlestickChart's keydown effect): every
  // change to `drawings` goes through `emitDrawings`, which keeps the list as it stood *before* the
  // change. A drag commits on every pointermove, so changes arriving less than UNDO_COALESCE_MS
  // after the previous one are folded into the same step — one Ctrl+Z puts a dragged line back
  // where the drag started, not one frame earlier. A fresh change clears the redo stack, as in any
  // editor. Refs, not state: nothing here is ever read during render.
  const undoStack = useRef<TrendLineDrawing[][]>([]);
  const redoStack = useRef<TrendLineDrawing[][]>([]);
  const lastChangeAt = useRef(0);
  const emitDrawings = useCallback(
    (next: TrendLineDrawing[]) => {
      const now = Date.now();
      if (now - lastChangeAt.current > UNDO_COALESCE_MS) {
        undoStack.current.push(drawingsRef.current);
        if (undoStack.current.length > UNDO_LIMIT) undoStack.current.shift();
        onUndoStepRef.current?.();
      }
      lastChangeAt.current = now;
      redoStack.current = [];
      drawingsRef.current = next;
      setDrawings(next);
      onDrawingsChange?.(next);
    },
    [onDrawingsChange]
  );
  /** Restores the previous list; false when there's nothing left to undo. */
  const undoDrawings = useCallback(() => {
    const prev = undoStack.current.pop();
    if (!prev) return false;
    redoStack.current.push(drawingsRef.current);
    // The next change after an undo always starts its own step.
    lastChangeAt.current = 0;
    drawingsRef.current = prev;
    setDrawings(prev);
    onDrawingsChange?.(prev);
    return true;
  }, [onDrawingsChange]);
  /** Re-applies the last undone change; false when there's nothing to redo. */
  const redoDrawings = useCallback(() => {
    const next = redoStack.current.pop();
    if (!next) return false;
    undoStack.current.push(drawingsRef.current);
    lastChangeAt.current = 0;
    drawingsRef.current = next;
    setDrawings(next);
    onDrawingsChange?.(next);
    return true;
  }, [onDrawingsChange]);
  const [activeTool, setActiveTool] = useState<DrawingToolType | null>(null);
  // Outil « Émojis » : l'émoji que le prochain clic posera (choisi dans le sélecteur), et les récents.
  const [activeEmoji, setActiveEmoji] = useState<string | null>(null);
  const [recentEmojis, setRecentEmojis] = useState<string[]>(() => [...(recentEmojisProp ?? [])]);
  const recentEmojisKey = (recentEmojisProp ?? []).join(" ");
  useEffect(() => {
    if (recentEmojisProp) setRecentEmojis([...recentEmojisProp]);
    // Le contenu seul compte : un tableau neuf au même contenu (rendu de l'hôte) ne remet rien à zéro.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recentEmojisKey]);
  // Which tool each category's own rail button currently represents — stays selected across
  // draws, independent of whether drawing is actually active right now, and independent of the
  // other categories' own selection. Changed via that category's own flyout menu, which (unlike
  // the button itself) also activates the tool immediately — see handleSelectToolType.
  const [selectedToolByCategory, setSelectedToolByCategory] = useState<Record<string, DrawingToolType>>(() =>
    Object.fromEntries(DRAWING_TOOL_CATEGORIES.map((c) => [c.id, c.tools[0].type]))
  );
  // Which category's dropdown is open, if any — at most one at a time.
  const [openToolMenu, setOpenToolMenu] = useState<string | null>(null);
  // Which drawing tool's own "how this works" info modal is open (see DRAWING_TOOL_DESCRIPTIONS
  // and DrawingToolInfoModal) — the tool-picker equivalent of usePaneLayout's own `infoKind` for
  // indicators, living here instead for the same reason: squarely part of this hook's own
  // tool-related state cluster.
  const [infoTool, setInfoTool] = useState<DrawingToolType | null>(null);
  const [pendingPoint, setPendingPoint] = useState<DataPoint | null>(null);
  const [previewPoint, setPreviewPoint] = useState<DataPoint | null>(null);
  // "channel"'s second point (fixing line 1), set between the tool's 2nd and 3rd clicks — plain
  // pendingPoint/previewPoint alone are enough for every 2-point tool's flow, channel needs a
  // 3rd click. Every *other* multi-point tool (fibonacciExtension/elliottCorrection/
  // elliottImpulse) also passes through this same 2nd-point stage before collecting the rest
  // into pendingExtraPoints below — they don't diverge from channel until after it.
  const [pendingSecondPoint, setPendingSecondPoint] = useState<DataPoint | null>(null);
  // 3rd point onward for tools needing more than two (see MULTI_POINT_TOOLS) — irrelevant to
  // channel, which computes channelOffset from its 3rd click directly instead of collecting it
  // here.
  const [pendingExtraPoints, setPendingExtraPoints] = useState<DataPoint[]>([]);
  // When on, every new point placed by any drawing tool (via toDataPoint) snaps to whichever of
  // the nearest candle's open/high/low/close is closest — a persistent modifier rather than a
  // tool of its own, so it stays on across tool switches until toggled off again.
  const [magnetActive, setMagnetActive] = useState(false);
  // Hides every drawing (canvas render, hover/hit-testing, handles, axis badges) without
  // touching `drawings` itself — toggling it back off brings everything back exactly as it
  // was, unlike deleting. See `visibleDrawings` below, the single point every drawing-reading
  // codepath was switched to read from instead of `drawings` directly.
  const [drawingsHidden, setDrawingsHidden] = useState(false);
  // Blocks *starting* a body/endpoint/axis-handle drag (handleOverlayPointerDown/
  // handleEndpointPointerDown/handleAxisHandlePointerDown all bail out early while this is on)
  // — hover, the delete key, and double-click-to-edit are all untouched, so a locked drawing
  // stays selectable/deletable/editable, just not draggable.
  const [drawingsLocked, setDrawingsLocked] = useState(false);
  // Every codepath that reads drawn shapes for rendering, hit-testing, or handles reads this
  // instead of `drawings` directly — hiding never mutates `drawings` itself (toggling back on
  // restores everything exactly as it was), it just makes that read empty in the meantime.
  // Option « propres à l'unité de temps » : un dessin tracé sur une autre unité est gardé mais pas
  // montré ; les comparaisons de symboles et les dessins sans unité (plus anciens) restent partout.
  const scopedDrawings = useMemo(
    // Masqués hors de leur unité de temps : tous quand le réglage général est allumé, sinon ceux réglés un par un.
    () =>
      timeframe
        ? drawings.filter((d) => !d.timeframe || d.timeframe === timeframe || d.lineType === "symbolOverlay" || (!timeframeScoped && !d.timeframeOnly))
        : drawings,
    [drawings, timeframeScoped, timeframe],
  );
  const visibleDrawings = drawingsHidden ? EMPTY_DRAWINGS : scopedDrawings;
  // The measure tool's own last completed 2-click measurement (not a `drawings` entry — it's
  // ephemeral, cleared on Escape/tool switch instead of persisted). `pendingPoint`/`previewPoint`
  // still drive its live 1st-click-to-cursor preview, same as every other 2-point tool.
  const [measurePoints, setMeasurePoints] = useState<{ p1: DataPoint; p2: DataPoint } | null>(null);
  // Vrai quand la mesure en cours (ou affichée) vient du raccourci Maj + clic, comme dans TradingView :
  // elle disparaît alors au clic suivant, ailleurs que sur ses poignées. La mesure faite avec l'outil
  // armé depuis la barre garde son comportement : elle reste jusqu'à Échap ou une nouvelle mesure.
  const quickMeasureRef = useRef(false);
  // Panneau du dessin en cours de pose ("price", "volume" ou l'id d'un indicateur, voir paneDrawings.ts) : retenu au
  // premier point par useDrawingInteractions, remis aux prix quand l'outil se désarme.
  const placementAxisRef = useRef("price");
  // The brush tool's current in-progress stroke, for live preview only — the committed drawing
  // (on pointer up) is built from brushPointsRef below, not from this state, so a stroke can be
  // sampled at pointermove speed without every sample racing a stale closure over React state.
  const [brushPreview, setBrushPreview] = useState<DataPoint[] | null>(null);
  const brushPointsRef = useRef<DataPoint[]>([]);
  const brushDrawingRef = useRef(false);
  const [hoveredDrawingId, setHoveredDrawingId] = useState<string | null>(null);
  const [hoverY, setHoverY] = useState<number | null>(null);
  const [hoverVolumeY, setHoverVolumeY] = useState<number | null>(null);
  // Same idea as hoverVolumeY, generalized to whichever "own"-pane indicator (RSI/CHOP/MACD/
  // fundamentals) is currently hovered — id of that pane plus the pixel Y relative to *its own*
  // top (not the plot's), matching hoverVolumeY's own local-coordinate convention (the canvas
  // crosshair/badge for a given pane always reads relative to that pane's own top). Only one can
  // be hovered at a time, hence a single pair rather than one per indicator.
  const [hoverIndicatorPaneId, setHoverIndicatorPaneId] = useState<string | null>(null);
  const [hoverIndicatorPaneY, setHoverIndicatorPaneY] = useState<number | null>(null);
  // "text"/"comment"/"note"/"priceNote" only: a live on-canvas entry in progress, not yet a
  // `drawings` entry — set by their own click branch(es) in useDrawingInteractions, rendered as an
  // actual HTML input (ChartCanvasOverlay can't put an editable text cursor inside a <canvas>)
  // positioned at `point`. commitTextEntry (blur) turns it into a real drawing if non-empty,
  // cancelTextEntry (Escape) discards it — see each one's own doc below, and TextEntryState's own
  // for what `point`/`anchorPoint` each become.
  const [textEntry, setTextEntry] = useState<TextEntryState | null>(null);
  // "table" only: a live inline edit for one existing cell — see EditingCellState's own doc.
  const [editingCell, setEditingCell] = useState<EditingCellState | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<TrendLineDrawing | null>(null);
  const [editModalTab, setEditModalTab] = useState<"coords" | "text" | "style">("coords");
  // Set by a plain click (no drag) on an existing drawing, with no tool active — see
  // useDrawingInteractions' own handleOverlayPointerUp, the one place this gets set. Distinct from
  // hoveredDrawingId (proximity-only, clears the moment the pointer leaves) and editingId (only
  // reachable via double-click, opens the full DrawingEditModal) — this is what
  // FloatingDrawingToolbar reads to know which drawing's own color/stroke it's currently showing.
  const [selectedDrawingId, setSelectedDrawingIdOnly] = useState<string | null>(null);
  // Sélection multiple (Ctrl + glisser un rectangle, Ctrl + clic sur un dessin) : au moins deux dessins, ou la
  // sélection en cours pendant le glisser. Exclusive de selectedDrawingId (un seul dessin, avec sa barre flottante) :
  // une sélection d'un seul dessin redevient une sélection simple (voir setDrawingSelection). Toute sélection simple
  // (clic, Échap, dessin tout juste posé…) la vide.
  const [selectedDrawingIds, setSelectedDrawingIds] = useState<string[]>([]);
  const setSelectedDrawingId = useCallback((id: string | null) => {
    setSelectedDrawingIdOnly(id);
    setSelectedDrawingIds((prev) => (prev.length === 0 ? prev : []));
  }, []);
  /** Remplace toute la sélection de dessins. Un seul dessin devient la sélection simple (poignées et barre
   *  flottante), sauf `live` (pendant le glisser du rectangle : rien n'apparaît ni ne disparaît avant le relâché). */
  const setDrawingSelection = useCallback((ids: string[], live = false) => {
    if (ids.length === 1 && !live) {
      setSelectedDrawingIdOnly(ids[0]);
      setSelectedDrawingIds([]);
    } else {
      setSelectedDrawingIdOnly(null);
      setSelectedDrawingIds(ids);
    }
    if (ids.length > 0) setSelectedIndicatorId(null);
  }, []);
  // The indicator counterpart of selectedDrawingId, set by a plain click on an indicator's own
  // line (see useDrawingInteractions' own handleOverlayPointerUp). Kept separate rather than
  // folded into one "selection" union because the two are read by entirely different consumers —
  // the floating toolbar only ever edits a drawing — but they are mutually exclusive in practice,
  // which the click handler enforces by clearing whichever one it did not just set.
  const [selectedIndicatorId, setSelectedIndicatorId] = useState<string | null>(null);
  // The style newly-placed drawings are created with — FloatingDrawingToolbar edits this directly
  // whenever a tool is active but nothing's selected yet (there's no drawing of its own to attach
  // a style to before it exists); every commitDrawings([...drawings, {...}]) call site in
  // useDrawingInteractions that builds a brand new drawing spreads this in.
  const [defaultDrawingStyle, setDefaultDrawingStyle] = useState<{ color: string; textColor?: string; strokeWidth: number }>({
    color: DEFAULT_DRAWING_COLOR,
    strokeWidth: 1.5,
  });
  // Tickers whose "+" is currently awaiting onAddSymbolOverlay — a Set (not one at a time) since
  // there's no reason comparing against AAPL should block also comparing against GOOGL while its
  // own fetch is still in flight. Purely for each row's own spinner; not read anywhere that
  // affects the chart itself.
  const [addingOverlaySymbols, setAddingOverlaySymbols] = useState<Set<string>>(new Set());
  // pointIndex: 0 = x1/y1, 1 = x2/y2, 2+ = extraPoints[pointIndex - 2] — see allPointsOf.
  const dragEndpointRef = useRef<{ id: string; pointIndex: number } | null>(null);
  const dragAxisRef = useRef<{ id: string } | null>(null);
  // Which of the measure tool's two completed points (not a `drawings` entry, see measurePoints
  // above) is currently being dragged — same generic pointer-capture pattern as dragEndpointRef,
  // just keyed by "p1"/"p2" instead of a drawing id + pointIndex since there's only ever one.
  const dragMeasureRef = useRef<"p1" | "p2" | null>(null);
  // Set while dragging the measurement's whole body (pointer down inside its rectangle, not on
  // either handle) — moves p1/p2 together by the same pixel delta, same "orig" + startClientX/Y
  // replay pattern as dragLineRef below, just for measurePoints instead of a `drawings` entry.
  const dragMeasureBodyRef = useRef<{ startClientX: number; startClientY: number; orig: { p1: DataPoint; p2: DataPoint } } | null>(null);
  // Kept up to date on every pointermove (see useDrawingInteractions' own handlePointerMove),
  // same "set *before* the drag-starting pointerdown, not during it" timing hoveredDrawingIdRef
  // already relies on — useZoomAndScales' own d3-zoom filter checks this the same way, since a
  // native listener attached to the same element fires before this file's React handler could
  // set anything from inside that same pointerdown.
  const measureBodyHoveredRef = useRef(false);
  // Repart après les ids des dessins chargés (defaultDrawings), pas de 0 : à chaque montage (page
  // rechargée), le premier dessin tracé reprenait l'id d'un dessin déjà là. Deux dessins de même id :
  // le clic sélectionnait l'autre (ou rien s'il était verrouillé), et le nouveau ne recevait ni son
  // unité de temps ni son style enregistré (stampTimeframe le croyait déjà connu).
  const [firstDrawingIndex] = useState(() => nextDrawingIndex(defaultDrawings ?? []));
  const drawingIdRef = useRef(firstDrawingIndex);

  // Mirrors hoveredDrawingId so useD3Zoom's filter (a plain callback, run outside React) can
  // read it synchronously at pointerdown time, without re-attaching the zoom behavior on
  // every hover change.
  const hoveredDrawingIdRef = useRef<string | null>(null);
  function updateHoveredDrawingId(id: string | null) {
    hoveredDrawingIdRef.current = id;
    setHoveredDrawingId(id);
  }

  // Set while dragging a whole drawing (pointer down directly on its body, not an endpoint).
  const dragLineRef = useRef<{ id: string; startClientX: number; startClientY: number; orig: TrendLineDrawing } | null>(null);

  // True while dragging the plot body to pan the price axis vertically, independent of
  // d3-zoom's own horizontal pan (see handleOverlayPointerDown) — only used to have
  // handlePointerMove skip its hover-detection work while this drag is live.
  const isPanningYRef = useRef(false);

  // useCallback (not a plain function like most of this file's own helpers) specifically because
  // it's a dependency of the copy/paste keydown effect below — without a stable identity, that
  // effect would tear down and re-add its own `window` listener on every render of this hook
  // (crosshair hover, zoom/pan… none of which this function's own behavior actually depends on),
  // not just when `onDrawingsChange` itself changes.
  const commitDrawings = useCallback(
    (nextRaw: TrendLineDrawing[]) => {
      const prev = drawingsRef.current;
      const next = stampTimeframe(prev, nextRaw);
      for (const { tool, style } of editedStyles(prev, next)) rememberLastStyle(tool, style);
      emitDrawings(next);
      // Un dessin tout juste posé (un seul nouveau : tracé, texte validé, copie collée) est aussitôt
      // sélectionné : ses poignées et sa barre flottante apparaissent sans recliquer dessus.
      const known = new Set(prev.map((d) => d.id));
      const created = next.filter((d) => !known.has(d.id) && d.lineType !== "symbolOverlay");
      if (created.length === 1) {
        setSelectedDrawingId(created[0].id);
        setSelectedIndicatorId(null);
      }
    },
    [emitDrawings, rememberLastStyle, setSelectedDrawingId]
  );

  /** The list as it stands right now — what a caller building `next` from the current drawings
   *  should read instead of the `drawings` its own render closed over. */
  const currentDrawings = useCallback(() => drawingsRef.current, []);

  function removeSymbolOverlay(ticker: string) {
    commitDrawings(drawings.filter((d) => !(d.lineType === "symbolOverlay" && d.overlaySymbol === ticker)));
  }

  // Awaits `onAddSymbolOverlay` (a plain return is fine too — Promise.resolve passes it straight
  // through) rather than expecting the caller to push a new drawing in themselves: `drawings` has
  // no controlled counterpart to `defaultDrawings` (same as every other collection in this file),
  // so an async fetch has no way to land its result other than the chart committing it once the
  // promise settles. `addingOverlaySymbols` exists purely for each row's own spinner — never read
  // for anything that affects rendering the overlay itself.
  //
  // Reads `drawingsRef.current` (not the plain `drawings` closure variable) once the await below
  // resolves — two concurrent adds (the doc on `addingOverlaySymbols` explicitly says this is
  // supported: AAPL's own in-flight fetch shouldn't block also adding GOOGL) otherwise both close
  // over the *same* pre-fetch `drawings` snapshot, so whichever resolves second would commit
  // `[...thatStaleSnapshot, its own overlay]` and silently wipe out whatever the first one already
  // added.
  async function handleAddSymbolOverlay(result: SymbolSearchResult) {
    if (!onAddSymbolOverlay || addingOverlaySymbols.has(result.ticker)) return;
    setAddingOverlaySymbols((prev) => new Set(prev).add(result.ticker));
    try {
      const overlayData = await onAddSymbolOverlay(result);
      if (!overlayData || overlayData.length === 0) return;
      const sorted = [...overlayData].sort((a, b) => a.date.getTime() - b.date.getTime());
      const first = sorted[0];
      const last = sorted[sorted.length - 1];
      const latest = drawingsRef.current;
      commitDrawings([
        ...latest,
        {
          id: `drawing-${drawingIdRef.current++}`,
          // Unused for this lineType (see its own doc comment) — just needs *some* value.
          x1: first.date,
          y1: first.value,
          x2: last.date,
          y2: last.value,
          lineType: "symbolOverlay",
          overlaySymbol: result.ticker,
          overlaySymbolName: result.name,
          overlayData: sorted,
          color: defaultIndicatorColor(latest.filter((d) => d.lineType === "symbolOverlay").length),
        },
      ]);
    } finally {
      setAddingOverlaySymbols((prev) => {
        const next = new Set(prev);
        next.delete(result.ticker);
        return next;
      });
    }
  }

  /**
   * Remplace le symbole d'une comparaison par un autre (clic sur son nom dans la légende) : même
   * dessin (même id, couleur, mode d'affichage, couleurs des bougies, visibilité), nouvelles données.
   * Même chargement que l'ajout (onAddSymbolOverlay, indicateur de chargement par symbole) ; sans
   * données, rien ne change.
   */
  async function handleReplaceSymbolOverlay(drawingId: string, result: SymbolSearchResult) {
    if (!onAddSymbolOverlay || addingOverlaySymbols.has(result.ticker)) return;
    setAddingOverlaySymbols((prev) => new Set(prev).add(result.ticker));
    try {
      const overlayData = await onAddSymbolOverlay(result);
      if (!overlayData || overlayData.length === 0) return;
      const sorted = [...overlayData].sort((a, b) => a.date.getTime() - b.date.getTime());
      const first = sorted[0];
      const last = sorted[sorted.length - 1];
      commitDrawings(
        drawingsRef.current.map((d) =>
          d.id === drawingId && d.lineType === "symbolOverlay"
            ? { ...d, x1: first.date, y1: first.value, x2: last.date, y2: last.value, overlaySymbol: result.ticker, overlaySymbolName: result.name, overlayData: sorted }
            : d,
        ),
      );
    } finally {
      setAddingOverlaySymbols((prev) => {
        const next = new Set(prev);
        next.delete(result.ticker);
        return next;
      });
    }
  }

  function cancelDrawingTool() {
    setActiveTool(null);
    setPendingPoint(null);
    setPreviewPoint(null);
    setPendingSecondPoint(null);
    setPendingExtraPoints([]);
    setMeasurePoints(null);
    quickMeasureRef.current = false;
    placementAxisRef.current = "price";
  }

  // Commits the in-progress "elbowArrow" polyline as a real drawing if it has enough points (≥2)
  // to be a line at all — a no-op otherwise (including for every other tool, which never has
  // pendingExtraPoints to speak of). Doesn't clear the in-progress state itself; every call site
  // below follows it with cancelDrawingTool() to fully exit the tool, same as Escape always has —
  // this only ever adds a *second* way to reach that same finalize-then-exit sequence (re-picking
  // the tool from the rail, or double-clicking/double-tapping the plot while it's active) beside
  // Escape, for the one tool with no fixed point count of its own to reach on its own.
  // useCallback for the same reason commitDrawings above is one — it's a dependency of the
  // Escape/Enter keydown effect below (and of useDrawingInteractions' own double-click handler,
  // which receives it via this hook's return value), so a stable identity keeps that effect from
  // re-subscribing its `window` listener on every unrelated render.
  const finalizeElbowArrow = useCallback(() => {
    if (!(activeTool === "elbowArrow" && pendingPoint && pendingExtraPoints.length >= 1)) return;
    const points = [pendingPoint, ...pendingExtraPoints];
    const next: TrendLineDrawing[] = [
      ...drawings,
      {
        id: `drawing-${drawingIdRef.current++}`,
        ...defaultDrawingStyle,
        x1: points[0].x,
        y1: points[0].y,
        x2: points[1].x,
        y2: points[1].y,
        lineType: "elbowArrow",
        extraPoints: points.slice(2),
        // Posée dans un panneau : elle y reste (voir paneDrawings.ts).
        ...(placementAxisRef.current !== "price" ? { valueAxis: placementAxisRef.current } : {}),
      },
    ];
    // commitDrawings : l'unité de temps courante et le dernier style de l'outil, comme tout nouveau dessin.
    commitDrawings(next);
  }, [activeTool, pendingPoint, pendingExtraPoints, drawings, defaultDrawingStyle, commitDrawings]);

  function handleToolClick(tool: DrawingToolType) {
    // Picking any tool (including re-picking "text"/"comment" itself) while a previous live
    // entry is still open flushes it first — same "clicking away" commit as blur, just reached
    // through the rail instead of the plot, so a still-open box never gets silently orphaned.
    commitTextEntry();
    commitCellEntry();
    if (activeTool === tool) {
      // A no-op for every tool except an in-progress elbowArrow with ≥2 points — re-tapping its
      // own rail button is the touch-friendly equivalent of pressing Escape to finish it (see
      // finalizeElbowArrow's own doc), rather than discarding it the way toggling any other tool
      // off does.
      finalizeElbowArrow();
      cancelDrawingTool();
    } else {
      setActiveTool(tool);
      setPendingPoint(null);
      setPreviewPoint(null);
      setPendingSecondPoint(null);
      setPendingExtraPoints([]);
      setMeasurePoints(null);
      quickMeasureRef.current = false;
      setSelectedDrawingId(null);
    }
  }

  // Picking a tool from a category's flyout menu both changes what that category's own rail
  // button represents *and* activates it immediately, ready to draw — unlike clicking the
  // button itself to toggle the already-represented tool on/off, there's no extra confirmation
  // click needed here since picking a specific tool from the menu is already a deliberate choice.
  function handleSelectToolType(type: DrawingToolType) {
    commitTextEntry();
    commitCellEntry();
    setSelectedToolByCategory((prev) => ({ ...prev, [categoryOfTool(type).id]: type }));
    setOpenToolMenu(null);
    setActiveTool(type);
    setPendingPoint(null);
    setPreviewPoint(null);
    setPendingSecondPoint(null);
    setPendingExtraPoints([]);
    setMeasurePoints(null);
    quickMeasureRef.current = false;
    setSelectedDrawingId(null);
    setSelectedIndicatorId(null);
  }

  /** Choix d'un émoji dans le sélecteur : il passe en tête des récents (remis à l'hôte) et arme l'outil « Émojis »,
   *  le prochain clic sur le graphique le pose (voir placeDrawingOnClick). */
  function pickEmoji(emoji: string) {
    const nextRecent = withRecentEmoji(recentEmojis, emoji);
    setRecentEmojis(nextRecent);
    onRecentEmojisChange?.(nextRecent);
    setActiveEmoji(emoji);
    handleSelectToolType("emoji");
  }

  useEffect(() => {
    // Also armed while only a completed measurement lingers (activeTool already back to null by
    // then, see the "measure" branch of handleOverlayClick) or a drawing is selected (see
    // selectedDrawingId above) so Escape can still dismiss either — every other tool only needs
    // this while still active, since none of them outlive their own deselection the way a
    // finished measurement or a selection does.
    if (!activeTool && !measurePoints && !selectedDrawingId && selectedDrawingIds.length === 0 && !selectedIndicatorId) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key !== "Escape" && e.key !== "Enter") return;
      // "elbowArrow" is the one tool Escape *finalizes* instead of discarding — it has no fixed
      // point count to reach on its own (see handleOverlayClick), so this used to be the only way
      // it ever completed (re-picking its own rail tool, double-clicking/double-tapping the plot,
      // or now Enter too, all also reach finalizeElbowArrow — see its own doc). Enter is a no-op
      // for every other tool/measurement (finalizeElbowArrow itself already guards on
      // activeTool === "elbowArrow"), so it only needs excluding from cancelDrawingTool() below —
      // that one action *does* apply generically (Escape's own original behavior), which an
      // Enter press has no business triggering for anything other than elbowArrow.
      finalizeElbowArrow();
      if (e.key === "Escape" || activeTool === "elbowArrow") cancelDrawingTool();
      if (e.key === "Escape") {
        setSelectedDrawingId(null);
        setSelectedIndicatorId(null);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeTool, pendingPoint, pendingExtraPoints, drawings, onDrawingsChange, measurePoints, finalizeElbowArrow, selectedDrawingId, selectedDrawingIds, selectedIndicatorId, setSelectedDrawingId]);

  // Deletes whichever drawing is currently hovered (there's no separate "select" state — hover
  // already tracks the one line the user is pointing at, same thing a click-to-select would give
  // here) when Delete/Backspace is pressed — skipped while the edit modal is open (its own
  // "Supprimer" button is the deliberate action there) or while a text input has focus (typing a
  // label in the Texte tab shouldn't delete the drawing out from under it).
  // Une sélection multiple passe devant le survol : Suppr retire tous ses dessins d'un coup, en une seule étape
  // d'annulation (un seul emitDrawings).
  useEffect(() => {
    const multiple = selectedDrawingIds;
    const targetId = hoveredDrawingId ?? selectedDrawingId;
    if ((!targetId && multiple.length === 0) || editingId) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key !== "Delete" && e.key !== "Backspace") return;
      const active = document.activeElement;
      const isEditableFocused = active instanceof HTMLElement && (active.tagName === "INPUT" || active.tagName === "TEXTAREA" || active.isContentEditable);
      if (isEditableFocused) return;
      e.preventDefault();
      if (multiple.length > 0) {
        const gone = new Set(multiple);
        emitDrawings(drawings.filter((d) => !gone.has(d.id)));
        if (hoveredDrawingIdRef.current && gone.has(hoveredDrawingIdRef.current)) updateHoveredDrawingId(null);
        setSelectedDrawingId(null);
        return;
      }
      emitDrawings(drawings.filter((d) => d.id !== targetId));
      // Le ref aussi (pas seulement l'état) : le filtre de d3-zoom le lit, et un id resté là bloquait le
      // déplacement dans le temps.
      updateHoveredDrawingId(null);
      // Le dessin supprimé n'est plus sélectionné : sa barre flottante disparaît avec lui.
      if (selectedDrawingId === targetId) setSelectedDrawingId(null);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [hoveredDrawingId, selectedDrawingId, selectedDrawingIds, editingId, drawings, emitDrawings, setSelectedDrawingId]);

  // Un dessin qui disparaît (Suppr, menu du clic droit, barre flottante, fenêtre de paramètres, effacement par
  // l'assistant…) ne reste ni survolé ni sélectionné : sinon sa barre flottante restait affichée, et son id
  // survolé bloquait le déplacement de la vue dans le temps.
  // Seulement les ids qui étaient dans `drawings` et n'y sont plus : un dessin venu d'ailleurs (script, symbole
  // superposé) n'y a jamais été, et reste sélectionnable.
  const previousDrawingIdsRef = useRef<Set<string>>(new Set(drawings.map((d) => d.id)));
  useEffect(() => {
    const ids = new Set(drawings.map((d) => d.id));
    // L'ensemble précédent est capturé ici : `gone` est aussi appelé plus tard, dans la mise à jour de la sélection
    // multiple, quand la ref contient déjà le nouvel ensemble.
    const previousIds = previousDrawingIdsRef.current;
    const gone = (id: string | null) => id !== null && previousIds.has(id) && !ids.has(id);
    previousDrawingIdsRef.current = ids;
    if (gone(hoveredDrawingIdRef.current)) updateHoveredDrawingId(null);
    if (gone(selectedDrawingId)) setSelectedDrawingId(null);
    setSelectedDrawingIds((prev) => (prev.some(gone) ? prev.filter((id) => !gone(id)) : prev));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drawings]);

  /** Efface la mesure affichée : le chemin de Suppr, et celui de la croix « Supprimer la mesure » posée au coin de
   *  son encart (ChartCanvasOverlay), seule sortie au doigt sur un téléphone, qui n'a pas de touche Suppr. */
  function clearMeasurement() {
    setMeasurePoints(null);
    quickMeasureRef.current = false;
    measureBodyHoveredRef.current = false;
    dragMeasureRef.current = null;
    dragMeasureBodyRef.current = null;
  }

  // Delete/Backspace also removes the measure tool's measurement — it isn't a `drawings` entry, so
  // the handler above never saw it and only Escape or switching tools could clear it. A hovered
  // drawing still wins (that handler deletes it; this one stands down), and a measurement still
  // being placed (first point down, tool active) is cancelled the same way Escape would.
  useEffect(() => {
    const placingMeasure = activeTool === "measure" && pendingPoint !== null;
    if ((!measurePoints && !placingMeasure) || editingId) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key !== "Delete" && e.key !== "Backspace") return;
      const active = document.activeElement;
      const isEditableFocused = active instanceof HTMLElement && (active.tagName === "INPUT" || active.tagName === "TEXTAREA" || active.isContentEditable);
      if (isEditableFocused || hoveredDrawingIdRef.current) return;
      e.preventDefault();
      clearMeasurement();
      if (placingMeasure) cancelDrawingTool();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [measurePoints, activeTool, pendingPoint, editingId]);

  // Ctrl/Cmd+C over a hovered drawing copies it (copiedDrawingRef, not state — never read during
  // render, same reasoning usePaneLayout's own copiedIndicatorRef isn't); Ctrl/Cmd+V pastes a
  // duplicate (new id, everything else — geometry, style, text — unchanged) appended to
  // `drawings`, nudged up slightly (see offsetDrawingUp) so it doesn't land perfectly invisible on
  // top of its source. Mirrors indicators' own Ctrl+C/Ctrl+V exactly otherwise (see usePaneLayout),
  // just keyed off `hoveredDrawingId` instead of `hoveredIndicatorId` — the two never fire
  // together since a legend entry and a canvas drawing can't both be hovered at once, so both
  // hooks' own `window` listeners coexist without stepping on each other.
  const copiedDrawingRef = useRef<TrendLineDrawing | null>(null);
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (!(e.ctrlKey || e.metaKey)) return;
      const key = e.key.toLowerCase();
      if (key !== "c" && key !== "v") return;
      const active = document.activeElement;
      const isEditableFocused = active instanceof HTMLElement && (active.tagName === "INPUT" || active.tagName === "TEXTAREA" || active.isContentEditable);
      if (isEditableFocused) return;
      if (key === "c") {
        if (!hoveredDrawingId) return;
        const drawing = drawings.find((d) => d.id === hoveredDrawingId);
        if (drawing) copiedDrawingRef.current = drawing;
        return;
      }
      if (!copiedDrawingRef.current) return;
      e.preventDefault();
      commitDrawings([...drawings, { ...offsetDrawingUp(copiedDrawingRef.current), id: `drawing-${drawingIdRef.current++}` }]);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [hoveredDrawingId, drawings, commitDrawings, copiedDrawingRef, drawingIdRef]);

  // Snaps a raw price to whichever of the nearest candle's open/high/low/close sits closest —
  // the magnet toggle's whole effect, applied wherever a new point gets placed (see toDataPoint).
  // No-op when the magnet is off, so every call site stays correct without its own branch.
  function magnetSnapPrice(rawIndex: number, rawY: number): number {
    if (!magnetActive || data.length === 0) return rawY;
    const idx = Math.min(data.length - 1, Math.max(0, Math.round(rawIndex - 0.5)));
    const candle = data[idx];
    const candidates = [candle.open, candle.high, candle.low, candle.close];
    return candidates.reduce((closest, v) => (Math.abs(v - rawY) < Math.abs(closest - rawY) ? v : closest), candidates[0]);
  }

  // Blurring the live textarea (see textEntry above) — a blank/whitespace-only entry is
  // discarded rather than committed as an empty drawing, same "clicking away with nothing typed
  // just cancels" behavior as leaving the edit modal's own Texte field blank already has, just
  // reachable without ever opening that modal at all.
  function commitTextEntry() {
    if (textEntry && textEntry.value.trim()) {
      const anchor = textEntry.anchorPoint ?? textEntry.point;
      commitDrawings([
        ...drawings,
        {
          id: `drawing-${drawingIdRef.current++}`,
          ...defaultDrawingStyle,
          x1: anchor.x,
          y1: anchor.y,
          x2: textEntry.point.x,
          y2: textEntry.point.y,
          lineType: textEntry.tool,
          text: textEntry.value,
          // Left-aligned always; vertically, "text" grows downward from its own point ("bottom")
          // while "note"/"priceNote" grow upward ("top", drawDrawingText's own default — "comment"
          // ignores both, its bubble always sitting above its anchor a fixed way regardless, see
          // drawTextAndComment.ts) — matching each one's own live input, which grows the same
          // direction (see ChartCanvasOverlay's own textEntry transform), so the committed render
          // starts exactly where the input sat instead of jumping to the opposite side once it
          // unmounts.
          textHorizontalAlign: "left",
          textVerticalAlign: textEntry.tool === "text" ? "bottom" : "top",
          // Saisie ouverte dans un panneau : le texte y reste.
          ...(textEntry.valueAxis && textEntry.valueAxis !== "price" ? { valueAxis: textEntry.valueAxis } : {}),
        },
      ]);
    }
    setTextEntry(null);
  }

  function cancelTextEntry() {
    setTextEntry(null);
  }

  // Blurring a table's own live cell input (see editingCell above) — unlike commitTextEntry, an
  // empty value still commits (clearing the cell) since there's no whole drawing here to discard,
  // just one cell of an already-existing "table".
  function commitCellEntry() {
    if (editingCell) {
      const dr = drawings.find((d) => d.id === editingCell.drawingId);
      if (dr) {
        const cells = [...(dr.tableCells ?? [])];
        while (cells.length <= editingCell.cellIndex) cells.push("");
        cells[editingCell.cellIndex] = editingCell.value;
        commitDrawings(drawings.map((d) => (d.id === editingCell.drawingId ? { ...d, tableCells: cells } : d)));
      }
    }
    setEditingCell(null);
  }

  function cancelCellEntry() {
    setEditingCell(null);
  }

  function closeEditModal() {
    setEditingId(null);
    setDraft(null);
  }

  function saveEditModal() {
    if (!editingId || !draft) return;
    commitDrawings(drawings.map((d) => (d.id === editingId ? draft : d)));
    closeEditModal();
  }

  function deleteEditingDrawing() {
    if (!editingId) return;
    commitDrawings(drawings.filter((d) => d.id !== editingId));
    closeEditModal();
  }

  // Touch's own equivalent of Ctrl/Cmd+C→Ctrl/Cmd+V above — there's no keyboard on a touch
  // device to reach that with, but the edit modal (opened via double-tap, see
  // handleOverlayDoubleClick) is already touch-reachable, so its own footer is where this lives
  // instead. Same offsetDrawingUp nudge as the keyboard path, so a duplicate never lands
  // perfectly invisible on top of its source.
  function duplicateEditingDrawing() {
    if (!editingId || !draft) return;
    commitDrawings([...drawings, { ...offsetDrawingUp(draft), id: `drawing-${drawingIdRef.current++}` }]);
    closeEditModal();
  }

  return {
    drawings,
    setDrawings,
    undoDrawings,
    redoDrawings,
    activeTool,
    setActiveTool,
    selectedToolByCategory,
    setSelectedToolByCategory,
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
    visibleDrawings,
    measurePoints,
    setMeasurePoints,
    clearMeasurement,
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
    textEntry,
    setTextEntry,
    commitTextEntry,
    cancelTextEntry,
    editingCell,
    setEditingCell,
    commitCellEntry,
    cancelCellEntry,
    editingId,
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
    dragMeasureRef,
    dragMeasureBodyRef,
    measureBodyHoveredRef,
    drawingIdRef,
    hoveredDrawingIdRef,
    updateHoveredDrawingId,
    dragLineRef,
    isPanningYRef,
    commitDrawings,
    lastDrawingStyles,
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
  };
}
