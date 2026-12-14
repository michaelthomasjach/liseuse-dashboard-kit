import { useEffect, useRef, useState } from "react";
import * as d3 from "d3";
import type { ScaleLinear } from "d3";
import type { Candle } from "../interfaces/Candle.interface";
import type { Indicator } from "../interfaces/Indicator.interface";
import type { TrendLineDrawing } from "../interfaces/TrendLineDrawing.interface";
import type { DataPoint } from "../interfaces/DataPoint.interface";
import type { DrawingToolType } from "../interfaces/DrawingToolType.interface";
import type { TextEntryState } from "../interfaces/TextEntryState.interface";
import type { EditingCellState } from "../interfaces/EditingCellState.interface";
import { allPointsOf, round4, snapAngle, tableCellIndexAt } from "../drawingGeometry";
import { distanceToDrawing } from "../drawingHitTest";
import { clampInitialMoveAnchor, INITIAL_MOVE_HANDLE_INDEX } from "../patternContext";
import { drawingTouchesRect, selectionRectBetween, type SelectionRect } from "../drawingRectSelection";
import { distanceToIndicator } from "../indicatorHitTest";
import type { HitTestContext } from "../drawingHitTest";
import type { IndicatorValue } from "../interfaces/IndicatorValue.interface";
import { useAxisHandleDrag, type ChannelHandle } from "./useAxisHandleDrag";
import { PanVelocityTracker, startPanInertia, type PanInertiaHandle } from "../../internal/panInertia";
import { placeDrawingOnClick, type DrawingPlacementContext } from "./placeDrawingOnClick";
import { useSketchDrawing } from "./useSketchDrawing";
import { isDragMove, startsDrawPress } from "./drawPlacementGesture";
import { AXIS_SHAPE_MIRROR_HANDLE_INDEX, AXIS_SHAPE_TYPES, HIGHLIGHTER_WIDTH, thicknessOf, type Pt } from "../shapeGeometry";
import { DRAWING_HIT_DISTANCE, CLICK_DRAG_THRESHOLD, TABLE_DEFAULT_ROWS, TABLE_DEFAULT_COLS, TABLE_BORDER_HIT_MARGIN } from "../constants";
import { drawingAxis, snapToPaneValues, tagNewDrawings, toolDrawsOnPanes, usesPaneFrame, type PaneFrame } from "../paneDrawings";
import { indicatorAxisAnnotations } from "../axisAnnotations";

/** Distance verticale (px) qu'un glisser dans le corps du graphique doit parcourir — en restant
 *  surtout vertical — avant de prendre la main sur un axe Y encore en automatique. */
const Y_PAN_DEADZONE_PX = 24;

/** Plain mutable ref shape (matches what `useRef` in another hook already returns) — used instead
 *  of React's own `RefObject<T>` because that type's `current` is only ever mutable when the ref
 *  is declared with `useRef` in *this* file; a same-shaped object merely passed through as a
 *  parameter type would otherwise type-check as read-only. */
interface MutableRef<T> {
  current: T;
}

export interface UseDrawingInteractionsArgs {
  /** Double-clic sur la courbe d'un indicateur : ouvre ses paramètres, comme le double-clic sur un dessin. */
  openIndicatorSettings?: (id: string) => void;
  /** Double-clic sur une barre de volume : ouvre les paramètres du volume. */
  openVolumeSettings?: () => void;
  /** Tenu à jour au survol : vrai sur la courbe d'un indicateur ou une barre de volume, pour que d3-zoom laisse le
   *  double-clic à handleOverlayDoubleClick (voir useZoomAndScales). */
  dblClickTargetRef?: MutableRef<boolean>;
  data: Candle[];
  dims: { boundedWidth: number };
  plotBoundedHeight: number;
  priceHeight: number;
  volumeHeight: number;
  volumeTop: number;
  volumeVisible: boolean;
  volumeCollapsed: boolean;
  setHoverIndex: (v: number | null) => void;
  setHoverY: (v: number | null) => void;
  setHoverVolumeY: (v: number | null) => void;
  setHoverIndicatorPaneId: (v: string | null) => void;
  setHoverIndicatorPaneY: (v: number | null) => void;
  ownPaneIndicators: Indicator[];
  drawings: TrendLineDrawing[];
  commitDrawings: (next: TrendLineDrawing[]) => void;
  drawingIdRef: MutableRef<number>;
  /** The style every freshly-placed drawing below is created with — see useDrawingState's own
   *  doc, edited live by FloatingDrawingToolbar while a tool is active. */
  defaultDrawingStyle: { color: string; textColor?: string; strokeWidth: number };
  activeTool: DrawingToolType | null;
  setActiveTool: (v: DrawingToolType | null) => void;
  pendingPoint: DataPoint | null;
  setPendingPoint: (v: DataPoint | null) => void;
  setPreviewPoint: (v: DataPoint | null) => void;
  pendingSecondPoint: DataPoint | null;
  setPendingSecondPoint: (v: DataPoint | null) => void;
  pendingExtraPoints: DataPoint[];
  setPendingExtraPoints: (v: DataPoint[] | ((prev: DataPoint[]) => DataPoint[])) => void;
  measurePoints: { p1: DataPoint; p2: DataPoint } | null;
  setMeasurePoints: (v: { p1: DataPoint; p2: DataPoint } | null | ((prev: { p1: DataPoint; p2: DataPoint } | null) => { p1: DataPoint; p2: DataPoint } | null)) => void;
  /** Outil « Interroger l'IA sur une zone » : les deux dates cliquées (voir placeDrawingOnClick). */
  onRangePicked?: (a: Date, b: Date) => void;
  /** Mesure faite au raccourci Maj + clic (voir useDrawingState) : temporaire, effacée au clic suivant. */
  quickMeasureRef: MutableRef<boolean>;
  /** Raccourci « Maj + clic pour mesurer » disponible : outils de dessin affichés, aucun outil personnalisé armé. */
  measureShortcut: boolean;
  drawingsLocked: boolean;
  /** Verrou d'angle (bouton de la barre flottante, pour l'écran tactile) : comme Maj maintenue. */
  angleLock: boolean;
  visibleDrawings: TrendLineDrawing[];
  setBrushPreview: (v: DataPoint[] | null) => void;
  brushPointsRef: MutableRef<DataPoint[]>;
  brushDrawingRef: MutableRef<boolean>;
  hoveredDrawingId: string | null;
  hoveredDrawingIdRef: MutableRef<string | null>;
  updateHoveredDrawingId: (id: string | null) => void;
  setSelectedDrawingId: (id: string | null) => void;
  /** Sélection simple et multiple (voir useDrawingState) : Ctrl + glisser un rectangle, Ctrl + clic sur un dessin. */
  selectedDrawingId: string | null;
  selectedDrawingIds: string[];
  setDrawingSelection: (ids: string[], live?: boolean) => void;
  setEditingId: (id: string | null) => void;
  setDraft: (d: TrendLineDrawing | null) => void;
  setEditModalTab: (t: "coords" | "text" | "style") => void;
  dragEndpointRef: MutableRef<{ id: string; pointIndex: number } | null>;
  dragAxisRef: MutableRef<{ id: string } | null>;
  dragMeasureRef: MutableRef<"p1" | "p2" | null>;
  dragMeasureBodyRef: MutableRef<{ startClientX: number; startClientY: number; orig: { p1: DataPoint; p2: DataPoint } } | null>;
  measureBodyHoveredRef: MutableRef<boolean>;
  dragLineRef: MutableRef<{ id: string; startClientX: number; startClientY: number; orig: TrendLineDrawing } | null>;
  isPanningYRef: MutableRef<boolean>;
  cancelDrawingTool: () => void;
  finalizeElbowArrow: () => void;
  magnetSnapPrice: (rawIndex: number, rawY: number) => number;
  zoomRef: MutableRef<SVGRectElement | null>;
  zoomedXScale: ScaleLinear<number, number>;
  zoomedPriceScale: ScaleLinear<number, number>;
  indexForDate: (d: Date) => number;
  dateForIndex: (rawIndex: number) => Date;
  priceScale: ScaleLinear<number, number>;
  resetZoom: () => void;
  yTransform: d3.ZoomTransform;
  setYTransform: (t: d3.ZoomTransform) => void;
  setYManuallyAdjusted: (v: boolean) => void;
  zoomable: boolean;
  /** Voir CandlestickChartProps.panInertia : le glisser vertical du tracé continue sur sa lancée au relâchement. */
  panInertia?: boolean;
  paneScaleAndOffset: (valueAxis: string | undefined) => { scale: ScaleLinear<number, number>; offset: number };
  /** Cadre d'un panneau pour ses dessins (voir paneDrawings.ts) : null s'il n'existe pas ou n'accepte pas de dessin. */
  paneFrame?: (axis: string | undefined) => PaneFrame | null;
  /** Panneau sous le pointeur où un dessin peut être posé ; null sur un panneau sans axe de valeurs. */
  drawableAxisAtY?: (mouseY: number) => string | null;
  /** Panneau du dessin en cours de pose ("price" sinon), partagé avec useDrawingState (flèche coudée, remise à zéro). */
  placementAxisRef?: MutableRef<string>;
  /** Aimant allumé : dans un panneau, le point se cale sur la courbe la plus proche (voir magnetSnapPrice pour les prix). */
  magnetActive?: boolean;
  /** Every enabled indicator with its own computed series, so the hover pass can ask whether the
   *  pointer is on one of their lines. Same array the axis badges already receive. */
  indicatorValues: { indicator: Indicator; values: (IndicatorValue | null)[] }[];
  /** The last revealed bar — the replay cutoff when one is armed. An indicator is only
   *  hit-testable over bars that are actually on screen. */
  lastRevealedIndex: number;
  setSelectedIndicatorId: (id: string | null) => void;
  /** Fires when the indicator under the pointer changes — *only* when it changes, never on every
   *  move. The id itself is kept in a ref below so a pointer travelling across the plot costs no
   *  renders; this exists because the legend has to outline the row belonging to whatever line the
   *  pointer is on, and that is a piece of shared state, not a ref. A change happens when the
   *  pointer crosses onto or off a curve, which is rare enough to be free. */
  onHoveredIndicatorChange: (id: string | null) => void;
  pixelYForDrawing: (dr: TrendLineDrawing) => number;
  resolveValueAxisAtY: (mouseY: number) => string;
  /** A sub-pane's current vertical transform, and how to slide it — see usePaneLayout's panPaneY.
   *  Both are needed here because a vertical drag belongs to whichever pane it started in, not to
   *  the price. */
  getPaneYTransform: (paneId: string) => d3.ZoomTransform;
  panPaneY: (paneId: string, startTransform: d3.ZoomTransform, dy: number) => void;
  /** Vrai quand l'axe Y de ce panneau ("price", "volume" ou l'id d'un indicateur) est en mode
   *  automatique (il suit les données visibles en X). Un glisser dans le corps du graphique ne le
   *  fait alors passer en manuel que s'il est franchement vertical — voir Y_PAN_DEADZONE_PX. */
  isYAxisAuto: (paneId: string) => boolean;
  overlayProjections: { drawing: TrendLineDrawing; mainReference: number; points: { i: number; price: number }[] }[];
  /** The "zoomIn" tool's own math — see its own click-handling branch below. `xScale` is the base
   *  (unzoomed) index-domain scale (distinct from `zoomedXScale` above, already rescaled by
   *  whatever transform is currently applied) since the whole point is computing a *fresh*
   *  transform independent of the current one, same as `useZoomAndScales`' own
   *  `initialVisibleCandles` effect already does. */
  xScale: ScaleLinear<number, number>;
  maxXZoom: number;
  setXTransformAnimated: (t: d3.ZoomTransform, duration?: number) => void;
  setTextEntry: (v: TextEntryState | null) => void;
  /** Outil « Émojis » : l'émoji que le prochain clic pose (voir placeDrawingOnClick). */
  activeEmoji?: string | null;
  setEditingCell: (v: EditingCellState | null) => void;
  /** « Dessiner à main levée » (voir useSketchDrawing) : prop `sketchDrawing`, déjà coupée pendant le replay, l'outil
   *  « Bougies futures » ou un outil personnalisé armé. */
  sketchEnabled?: boolean;
  /** Partagé avec useZoomAndScales : vrai pendant un tracé à main levée, d3-zoom ne déplace plus la vue. */
  zoomSuspendedRef?: MutableRef<boolean>;
}

/** Every pointer-driven interaction with drawings: placing a new one (click-to-place tools,
 *  brush's drag-to-place), dragging an existing one (whole body, a single endpoint, the measure
 *  tool's handles, an axis-constrained line's single handle), and the crosshair/hover-detection
 *  that drives which one is currently "hovered" (this library's stand-in for selection). Takes
 *  `useDrawingState`'s full state plus the zoom/pane scales (`useZoomAndScales`/
 *  `useIndicatorPaneScales`) needed to convert between pixels and data — kept as its own hook,
 *  separate from `useDrawingState`, specifically because of that extra scale dependency: state
 *  alone doesn't need it, only interpreting where a pointer event lands does. */
export function useDrawingInteractions({
  openIndicatorSettings,
  openVolumeSettings,
  dblClickTargetRef,
  data,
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
  measurePoints,
  setMeasurePoints,
  onRangePicked,
  quickMeasureRef,
  measureShortcut,
  drawingsLocked,
  angleLock,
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
  dragMeasureRef,
  dragMeasureBodyRef,
  measureBodyHoveredRef,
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
  zoomable,
  panInertia = true,
  paneScaleAndOffset,
  paneFrame: paneFrameArg,
  drawableAxisAtY: drawableAxisAtYArg,
  placementAxisRef: placementAxisRefArg,
  magnetActive = false,
  indicatorValues,
  lastRevealedIndex,
  setSelectedIndicatorId,
  onHoveredIndicatorChange,
  pixelYForDrawing,
  resolveValueAxisAtY,
  getPaneYTransform,
  panPaneY,
  isYAxisAuto,
  overlayProjections,
  xScale,
  maxXZoom,
  setXTransformAnimated,
  setTextEntry,
  setEditingCell,
  activeEmoji,
  sketchEnabled = false,
  zoomSuspendedRef: zoomSuspendedRefArg,
}: UseDrawingInteractionsArgs) {
  const ownZoomSuspendedRef = useRef(false);
  const ownPlacementAxisRef = useRef("price");
  const placementAxisRef = placementAxisRefArg ?? ownPlacementAxisRef;
  const priceFrame: PaneFrame = { scale: zoomedPriceScale, offset: 0, height: priceHeight };
  /** Le cadre d'un panneau (prix par défaut, et quand le panneau a disparu). */
  function frameFor(axis: string): PaneFrame {
    if (axis === "price" || !paneFrameArg) return priceFrame;
    return paneFrameArg(axis) ?? priceFrame;
  }
  /** Le panneau où un dessin peut être posé sous ce point du tracé (null : panneau sans axe de valeurs). */
  function drawableAxisAt(mouseY: number): string | null {
    if (drawableAxisAtYArg) return drawableAxisAtYArg(mouseY);
    return "price";
  }
  /** Le panneau d'un dessin pour ses gestes : celui de son cadre, sinon les prix (horizontales et demi-droites de
   *  panneau gardent leur propre chemin, voir useAxisHandleDrag). */
  function gestureAxisOf(dr: TrendLineDrawing | undefined): string {
    return dr && usesPaneFrame(dr) ? drawingAxis(dr) : "price";
  }
  /** Le panneau du geste en cours : celui du dessin dont on tient une poignée, sinon celui du dessin en cours de pose. */
  function gestureAxis(): string {
    const endpoint = dragEndpointRef.current ?? dragAxisRef.current;
    if (endpoint) return gestureAxisOf(drawings.find((d) => d.id === endpoint.id));
    if (brushDrawingRef.current || (activeTool && toolDrawsOnPanes(activeTool))) return placementAxisRef.current;
    return "price";
  }
  /** Premier point d'un dessin : retient le panneau où il est posé. Faux sur un panneau sans axe de valeurs, où rien
   *  ne se pose. Un outil réservé aux prix (mesure, positions, figures…) garde les prix, comme avant. */
  function beginPlacement(clientY: number): boolean {
    if (!activeTool || !toolDrawsOnPanes(activeTool)) {
      placementAxisRef.current = "price";
      return true;
    }
    const rect = zoomRef.current?.getBoundingClientRect();
    const axis = drawableAxisAt(clientY - (rect?.top ?? 0));
    if (axis === null) return false;
    placementAxisRef.current = axis;
    return true;
  }
  /** Aimant dans un panneau : la valeur la plus proche des courbes du panneau (et de celles posées dessus) à la bougie
   *  visée, ou le volume de la bougie. */
  function paneMagnetSnap(axis: string, rawIndex: number, rawY: number, scale: ScaleLinear<number, number>): number {
    if (!magnetActive || data.length === 0) return rawY;
    const idx = Math.min(data.length - 1, Math.max(0, Math.round(rawIndex - 0.5)));
    const candidates: number[] = [];
    if (axis === "volume") {
      const v = data[idx].volume;
      if (typeof v === "number") candidates.push(v);
    } else {
      for (const { indicator, values } of indicatorValues) {
        if (indicator.id !== axis && indicator.sourceId !== axis) continue;
        const v = values[idx];
        if (v === null || v === undefined) continue;
        for (const line of indicatorAxisAnnotations(indicator, [v], 0, undefined).y) candidates.push(line.at);
      }
    }
    return snapToPaneValues(rawY, candidates, scale);
  }
  const zoomSuspendedRef = zoomSuspendedRefArg ?? ownZoomSuspendedRef;
  const sketch = useSketchDrawing({
    enabled: sketchEnabled,
    activeTool,
    data,
    dims,
    priceHeight,
    plotBoundedHeight,
    zoomedXScale,
    zoomedPriceScale,
    indexForDate,
    dateForIndex,
    drawings,
    visibleDrawings,
    commitDrawings,
    drawingIdRef,
    defaultDrawingStyle,
    selectedDrawingId,
    setSelectedDrawingId,
    drawingsLocked,
    pixelYForDrawing,
    overlayProjections,
    zoomSuspendedRef,
  });
  // See the hover pass in updateHoverState for why this is a ref and not state.
  const hoveredIndicatorIdRef = useRef<string | null>(null);
  // Pointeur sur une barre de volume (pour le double-clic, qui ouvre les paramètres du volume).
  const overVolumeBarRef = useRef(false);

  /** Runs the hover pass at most once per frame, on the most recent pointer position.
   *
   *  A pointer reports faster than the screen redraws — 120Hz and more on current hardware — and
   *  every one of those events used to run the whole pass: the crosshair, the nearest-drawing
   *  search over every visible drawing, and the nearest-line search over every indicator's own
   *  series. Positions in between are never seen by anyone, so that work was thrown away.
   *
   *  Measured before this: one frame in ten took two frame-times while moving the pointer over a
   *  chart carrying indicators, scripts and a strategy panel.
   *
   *  Coalescing costs at most one frame of latency on the crosshair, which is below what a hand
   *  can perceive and is what the screen imposes anyway. Drag and placement paths do *not* come
   *  through here — they return earlier in handlePointerMove — so nothing that needs to track the
   *  pointer exactly is delayed. */
  const pendingHoverRef = useRef<{ x: number; y: number; hitDistance: number } | null>(null);
  // Maj maintenue au dernier mouvement du pointeur : l'aperçu du tracé (calculé dans une image
  // d'animation, sans l'évènement) suit la même contrainte d'angle que le clic.
  const shiftHeldRef = useRef(false);
  // L'inertie du dernier glisser vertical du tracé (voir handleOverlayPointerDown), arrêtée par le suivant et au démontage.
  const yInertiaRef = useRef<PanInertiaHandle | null>(null);
  useEffect(() => () => yInertiaRef.current?.cancel(), []);
  // Appui sur un dessin verrouillé (tous les dessins, ou celui-là) : ni glisser ni pan de l'axe Y,
  // mais un simple clic le sélectionne quand même au relâché (handleOverlayPointerUp). Sans ça, rien
  // ne le sélectionnait jamais : plus de barre flottante, donc plus de cadenas pour le déverrouiller.
  const lockedPressRef = useRef<{ id: string; startClientX: number; startClientY: number } | null>(null);
  // Le glisser du corps d'un dessin n'a commencé qu'une fois CLICK_DRAG_THRESHOLD franchi : en
  // dessous, l'appui reste un clic (sélection au relâché), qui ne doit rien réécrire. Avant, le
  // moindre pixel de tremblement recalait les dates du dessin sur les bougies affichées : un dessin
  // tracé en 5 minutes et cliqué sur le graphique journalier sautait sur la bougie du jour suivant.
  const dragLineMovedRef = useRef(false);
  // Same click-or-drag split for a press on one of a drawing's point handles (ChartCanvasOverlay):
  // under CLICK_DRAG_THRESHOLD it selects the drawing and moves nothing. Before, a handle press
  // never selected anything, and the smallest jitter re-snapped the point onto the candles on
  // screen (a 5-minute ray's anchor jumped to a daily candle). Locked drawings get the click,
  // never the drag. useAxisHandleDrag does the same for single-handle drawings.
  const endpointPressRef = useRef<{ id: string; startClientX: number; startClientY: number; moved: boolean } | null>(null);
  const hoverFrameRef = useRef<number | null>(null);
  // Tracé par glisser-déposer : appui avec un outil armé et aucun point posé. Sous CLICK_DRAG_THRESHOLD,
  // l'appui reste un clic (mode clic-clic, inchangé) ; au-delà, le premier point est posé où l'appui a
  // commencé, l'aperçu suit le pointeur, et le relâchement pose le second point.
  const drawPressRef = useRef<{ startClientX: number; startClientY: number; dragging: boolean; first: DataPoint | null } | null>(null);
  // Le relâchement d'un glisser de tracé est suivi d'un `click` natif : il ne doit poser aucun point.
  const suppressClickRef = useRef(false);
  // Maj + appui dans le vide de la zone des prix, aucun outil armé : le premier point de la mesure est
  // posé à l'appui. Relâché sans avoir bougé, la mesure attend un second clic (avec ou sans Maj) ;
  // après un glisser, le relâchement la fixe.
  const quickPressRef = useRef<{ startClientX: number; startClientY: number; moved: boolean; first: DataPoint } | null>(null);
  // The plot's own element, as last seen by handlePointerMove — updateHoverState runs a frame later
  // (no event in hand) and sets the pointer cursor on it directly, without a re-render per move.
  const overlayElRef = useRef<SVGRectElement | null>(null);
  // Ctrl (⌘ sur Mac) + appui, aucun outil armé : sélecteur de dessins, calqué sur Maj + clic (mesure). Un glisser
  // trace un rectangle et sélectionne en direct chaque dessin qu'il touche ou englobe, ajouté à la sélection
  // d'avant l'appui (`base`) ; un simple clic sur un dessin l'ajoute à la sélection ou l'en retire.
  const selectPressRef = useRef<{ startClientX: number; startClientY: number; startX: number; startY: number; moved: boolean; base: string[]; hitId: string | null } | null>(null);
  // Doigts posés sur le graphique (geste tactile en cours) : dès le deuxième, le geste est un pincement (zoom, mené par
  // d3-zoom) et ce que le premier doigt avait commencé (déplacer un dessin, une poignée, la mesure, l'axe des prix,
  // une sélection) est annulé. `pinchingRef` reste vrai jusqu'au prochain geste.
  const touchTargetsRef = useRef<Map<number, Element>>(new Map());
  /** Appui du doigt pendant qu'un outil de dessin est armé : le point est posé au relâchement (voir
   *  handleOverlayPointerUp), sans attendre le `click` que les navigateurs mobiles n'envoient pas toujours. */
  const touchPlaceRef = useRef<{ startClientX: number; startClientY: number } | null>(null);
  const pinchingRef = useRef(false);
  // Le dessin tel qu'il était à l'appui sur une de ses poignées : rendu tel quel si un pincement prend le geste.
  const endpointOrigRef = useRef<TrendLineDrawing | null>(null);
  // Tactile : un doigt posé sur un dessin qui n'est pas sélectionné ne le prend pas. Le geste reste celui du graphique
  // (défilement, pincement) et seul un appui bref relâché sans bouger (un « tap ») sélectionne le dessin ; il ne se
  // déplace qu'ensuite, une fois sélectionné. Un doigt maintenu sur un dessin ne le sélectionne donc jamais.
  const tapSelectRef = useRef<{ id: string; startClientX: number; startClientY: number } | null>(null);
  // Le rectangle en cours, en pixels du graphique (dessiné par ChartCanvasOverlay).
  const [selectionBox, setSelectionBox] = useState<SelectionRect | null>(null);

  /** Un dessin que le sélecteur peut prendre : affiché (visibleDrawings), ni verrouillé ni comparaison de symbole. */
  function isSelectable(dr: TrendLineDrawing): boolean {
    return !drawingsLocked && !dr.locked && dr.lineType !== "symbolOverlay";
  }

  /** La sélection actuelle, simple ou multiple, réduite aux dessins encore sélectionnables. */
  function currentSelection(): string[] {
    const ids = selectedDrawingIds.length > 0 ? selectedDrawingIds : selectedDrawingId ? [selectedDrawingId] : [];
    return ids.filter((id) => visibleDrawings.some((d) => d.id === id && isSelectable(d)));
  }

  /** La base de l'appui, plus chaque dessin sélectionnable que le rectangle touche ou englobe. */
  function selectionWithin(rect: SelectionRect, base: string[]): string[] {
    const ctx: HitTestContext = { dims, plotBoundedHeight, priceHeight, zoomedXScale, zoomedPriceScale, indexForDate, pixelYForDrawing, overlayProjections, data, paneFrame: paneFrameArg ? (axis) => paneFrameArg(axis) : undefined };
    const hits = visibleDrawings.filter((d) => isSelectable(d) && !base.includes(d.id) && drawingTouchesRect(d, rect, ctx)).map((d) => d.id);
    return [...base, ...hits];
  }

  /** Ctrl + clic sur un dessin (son tracé ou une poignée) : l'ajoute à la sélection, ou l'en retire. */
  function toggleInSelection(id: string) {
    const dr = visibleDrawings.find((d) => d.id === id);
    if (!dr || !isSelectable(dr)) return;
    const base = currentSelection();
    setDrawingSelection(base.includes(id) ? base.filter((x) => x !== id) : [...base, id]);
  }

  function isSelectGesture(e: { ctrlKey: boolean; metaKey: boolean; pointerType: string; button: number }): boolean {
    return measureShortcut && !activeTool && (e.ctrlKey || e.metaKey) && e.pointerType !== "touch" && e.button === 0;
  }

  function scheduleHoverUpdate(x: number, y: number, hitDistance: number) {
    pendingHoverRef.current = { x, y, hitDistance };
    if (hoverFrameRef.current !== null) return;
    hoverFrameRef.current = requestAnimationFrame(() => {
      hoverFrameRef.current = null;
      const pending = pendingHoverRef.current;
      pendingHoverRef.current = null;
      if (pending) updateHoverState(pending.x, pending.y, pending.hitDistance);
    });
  }
  useEffect(
    () => () => {
      if (hoverFrameRef.current !== null) cancelAnimationFrame(hoverFrameRef.current);
    },
    []
  );
  // Tous les dessins verrouillés : les poignées ne déplacent plus rien, donc plus de curseur de
  // redimensionnement dessus (voir .lq-chart--drawings-locked dans charts-shared.css). Posé sur le
  // <svg> directement, comme le curseur du tracé (overlayElRef), sans prop de plus à faire descendre.
  useEffect(() => {
    zoomRef.current?.ownerSVGElement?.classList.toggle("lq-chart--drawings-locked", drawingsLocked);
  }, [drawingsLocked, zoomRef]);

  /** Point d'ancrage du segment en cours de tracé (le dernier point posé), pour la contrainte d'angle.
   *  Aucun pour le 3ᵉ clic d'un canal : il fixe un écart, pas une direction. */
  function placementAnchor(): DataPoint | null {
    if (!activeTool) return null;
    // Mesure au raccourci : Maj y est le raccourci lui-même, pas la contrainte d'angle.
    if (activeTool === "measure" && quickMeasureRef.current) return null;
    if ((activeTool === "channel" || activeTool === "disjointChannel") && pendingSecondPoint) return null;
    return pendingExtraPoints[pendingExtraPoints.length - 1] ?? pendingSecondPoint ?? pendingPoint ?? null;
  }

  /** Position du pointeur → point du graphique. Maj maintenue (ou verrou d'angle) avec une ancre :
   *  le segment est bloqué à 0°, 45° ou 90° (sans aimant, qui le décalerait de l'angle). */
  function toDataPoint(e: { clientX: number; clientY: number; shiftKey?: boolean }, anchor?: DataPoint | null): DataPoint {
    const rect = zoomRef.current!.getBoundingClientRect();
    const a = anchor === undefined ? placementAnchor() : anchor;
    // Dans un panneau (dessin posé ou tenu là) : son échelle et son haut à la place de ceux des prix.
    const axis = gestureAxis();
    const frame = frameFor(axis);
    if (a && (e.shiftKey || angleLock)) {
      const p = snapAngle(
        { x: zoomedXScale(indexForDate(a.x) + 0.5), y: frame.offset + frame.scale(a.y) },
        { x: e.clientX - rect.left, y: e.clientY - rect.top },
      );
      return { x: dateForIndex(zoomedXScale.invert(p.x)), y: round4(frame.scale.invert(p.y - frame.offset)) };
    }
    const rawIndex = zoomedXScale.invert(e.clientX - rect.left);
    const rawY = frame.scale.invert(e.clientY - rect.top - frame.offset);
    const snapped = frame === priceFrame ? magnetSnapPrice(rawIndex, rawY) : paneMagnetSnap(axis, rawIndex, rawY, frame.scale);
    return { x: dateForIndex(rawIndex), y: round4(snapped) };
  }

  /** Ce que la pose d'un point lit de l'état courant ; `overrides` pour un glisser, dont le relâchement
   *  arrive avant que React ait rendu le premier point posé. */
  function placeAt(e: React.MouseEvent<SVGRectElement>, overrides?: Partial<DrawingPlacementContext>) {
    // Premier point : le panneau sous le pointeur devient celui du dessin (rien sur un panneau sans axe de valeurs).
    const firstPoint = !!activeTool && !(overrides?.pendingPoint ?? pendingPoint) && !brushDrawingRef.current;
    if (firstPoint && !beginPlacement(e.clientY)) return;
    const axis = activeTool && toolDrawsOnPanes(activeTool) ? placementAxisRef.current : "price";
    placeDrawingOnClick(e, {
      data,
      dims,
      drawings,
      // Le dessin créé retient son panneau (voir paneDrawings.ts) ; sur les prix, rien ne change.
      commitDrawings: axis === "price" ? commitDrawings : (next) => commitDrawings(tagNewDrawings(drawings, next, axis)),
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
      setMeasurePoints,
      hoveredDrawingId,
      setSelectedDrawingId,
      cancelDrawingTool,
      zoomRef,
      indexForDate,
      dateForIndex,
      priceScale,
      setYManuallyAdjusted,
      paneScaleAndOffset,
      setSelectedIndicatorId,
      resolveValueAxisAtY,
      xScale,
      maxXZoom,
      setXTransformAnimated,
      // Texte, commentaire, note… posés dans un panneau : la saisie et le dessin qu'elle crée y restent.
      setTextEntry: axis === "price" ? setTextEntry : (v) => setTextEntry(v ? { ...v, valueAxis: axis } : v),
      activeEmoji,
      hoveredIndicatorIdRef,
      toDataPoint,
      onRangePicked,
      ...overrides,
    });
  }

  function handleOverlayClick(e: React.MouseEvent<SVGRectElement>) {
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      return;
    }
    placeAt(e);
  }

  function handleOverlayDoubleClick(e: React.MouseEvent<SVGRectElement>) {
    // A double-click/double-tap while drawing an in-progress elbowArrow finishes it — the same
    // touch-reachable finalize path re-tapping its own rail button now offers (see
    // finalizeElbowArrow's own doc); this one doesn't require switching tools first.
    if (activeTool === "elbowArrow") {
      finalizeElbowArrow();
      cancelDrawingTool();
      return;
    }
    if (activeTool) return;
    // Double-clicking a drawing edits it (existing behavior) — double-clicking empty plot space
    // resets the zoom instead, same gesture the axis strips already use for their own axis.
    if (!hoveredDrawingId) {
      // Sur la courbe d'un indicateur : ses paramètres, comme pour un dessin.
      const indicatorId = hoveredIndicatorIdRef.current;
      if (indicatorId && openIndicatorSettings) {
        openIndicatorSettings(indicatorId);
        return;
      }
      if (overVolumeBarRef.current && openVolumeSettings) {
        openVolumeSettings();
        return;
      }
      resetZoom();
      return;
    }
    const dr = drawings.find((d) => d.id === hoveredDrawingId);
    if (!dr) return;
    // "table" opens a live inline edit for whichever cell was double-clicked instead of the full
    // modal (a grid of strings has no single Texte-tab field for) — except within
    // TABLE_BORDER_HIT_MARGIN of its own outer edge, which reaches the full modal below instead
    // (its own Style tab is otherwise unreachable: cells tile the box edge to edge, so without
    // this margin no point inside it would ever miss every cell).
    if (dr.lineType === "table") {
      const rect = zoomRef.current!.getBoundingClientRect();
      const tableFrame = frameFor(gestureAxisOf(dr));
      const tx1 = zoomedXScale(indexForDate(dr.x1) + 0.5);
      const ty1 = tableFrame.offset + tableFrame.scale(dr.y1);
      const tx2 = zoomedXScale(indexForDate(dr.x2) + 0.5);
      const ty2 = tableFrame.offset + tableFrame.scale(dr.y2);
      const mouseX = e.clientX - rect.left;
      const mouseY = e.clientY - rect.top;
      const nearBorder =
        Math.abs(mouseX - Math.min(tx1, tx2)) < TABLE_BORDER_HIT_MARGIN ||
        Math.abs(mouseX - Math.max(tx1, tx2)) < TABLE_BORDER_HIT_MARGIN ||
        Math.abs(mouseY - Math.min(ty1, ty2)) < TABLE_BORDER_HIT_MARGIN ||
        Math.abs(mouseY - Math.max(ty1, ty2)) < TABLE_BORDER_HIT_MARGIN;
      if (!nearBorder) {
        const cellIndex = tableCellIndexAt(tx1, ty1, tx2, ty2, dr.tableRows ?? TABLE_DEFAULT_ROWS, dr.tableCols ?? TABLE_DEFAULT_COLS, mouseX, mouseY);
        if (cellIndex !== null) {
          setEditingCell({ drawingId: dr.id, cellIndex, value: dr.tableCells?.[cellIndex] ?? "" });
          return;
        }
      }
    }
    setEditingId(dr.id);
    setDraft(dr);
    // Coordonnées/Texte don't apply to a symbolOverlay (see the modal's own tab filtering) — Style
    // is the only tab it actually has.
    setEditModalTab(dr.lineType === "symbolOverlay" ? "style" : "coords");
  }
  function handleEndpointPointerDown(drawingId: string, pointIndex: number) {
    return (e: React.PointerEvent<SVGCircleElement>) => {
      // Still stops propagation while locked — otherwise the blocked click would bubble up to
      // the overlay underneath and start a whole-body drag instead, defeating the lock entirely.
      e.stopPropagation();
      if (trackTouch(e)) return;
      // Ctrl + clic sur une poignée : comme sur le tracé, le dessin entre dans la sélection ou en sort.
      if (isSelectGesture(e)) {
        toggleInSelection(drawingId);
        return;
      }
      e.currentTarget.setPointerCapture(e.pointerId);
      endpointPressRef.current = { id: drawingId, startClientX: e.clientX, startClientY: e.clientY, moved: false };
      if (drawingsLocked || drawings.find((d) => d.id === drawingId)?.locked) return;
      dragEndpointRef.current = { id: drawingId, pointIndex };
      endpointOrigRef.current = drawings.find((d) => d.id === drawingId) ?? null;
    };
  }

  /** A risk/reward box is one box, not two rectangles that happen to share an edge: dragging the
   *  target's date has to carry the stop's along with it, and the other way round. Only the
   *  *dates* are tied — the two prices stay independent, which is the whole point of the tool. */
  function syncPositionDates(d: TrendLineDrawing, pointIndex: number): TrendLineDrawing {
    if (d.lineType !== "longPosition" && d.lineType !== "shortPosition") return d;
    const stop = d.extraPoints?.[0];
    if (!stop) return d;
    // Whichever of the two was just dragged wins, and the other follows.
    if (pointIndex === 1) return { ...d, extraPoints: [{ ...stop, x: d.x2 }, ...(d.extraPoints ?? []).slice(1)] };
    if (pointIndex === 2) return { ...d, x2: stop.x };
    return d;
  }

  function handleEndpointPointerMove(e: React.PointerEvent<SVGCircleElement>) {
    if (pinchingRef.current) return;
    const press = endpointPressRef.current;
    if (press && !press.moved) {
      if (Math.hypot(e.clientX - press.startClientX, e.clientY - press.startClientY) < CLICK_DRAG_THRESHOLD) return;
      press.moved = true;
    }
    const drag = dragEndpointRef.current;
    if (!drag) return;
    // Ancre de la contrainte d'angle : le point voisin de celui qu'on déplace.
    const dragged = drawings.find((d) => d.id === drag.id);
    const pts = dragged ? allPointsOf(dragged) : [];
    // Poignée du point de départ du mouvement initial d'une figure (ETE, double / triple creux ou sommet) : le point
    // choisi remplace la détection automatique et reste avant le point 1 (voir patternContext.ts).
    if (drag.pointIndex === INITIAL_MOVE_HANDLE_INDEX) {
      const point = toDataPoint(e, null);
      commitDrawings(
        drawings.map((d) =>
          d.id === drag.id
            ? { ...d, initialMoveAnchor: clampInitialMoveAnchor({ time: point.x, price: point.y }, { x: d.x1, y: d.y1 }, indexForDate, dateForIndex) }
            : d
        )
      );
      return;
    }
    // Rectangle orientable, ellipse : les bouts de l'axe gardent l'épaisseur en pixels ; les deux poignées d'épaisseur
    // (2 et AXIS_SHAPE_MIRROR_HANDLE_INDEX, de part et d'autre de l'axe) ne changent que l'épaisseur.
    if (dragged && AXIS_SHAPE_TYPES.has(dragged.lineType ?? "")) {
      commitDrawings(drawings.map((d) => (d.id === drag.id ? dragAxisShape(d, drag.pointIndex, e) : d)));
      return;
    }
    const neighbour = drag.pointIndex === 0 ? pts[1] : pts[drag.pointIndex - 1];
    const point = toDataPoint(e, neighbour ?? null);
    commitDrawings(
      drawings.map((d) => {
        if (d.id !== drag.id) return d;
        if (drag.pointIndex === 0) return { ...d, x1: point.x, y1: point.y };
        if (drag.pointIndex === 1) return syncPositionDates({ ...d, x2: point.x, y2: point.y }, 1);
        const extraPoints = [...(d.extraPoints ?? [])];
        extraPoints[drag.pointIndex - 2] = point;
        return syncPositionDates({ ...d, extraPoints }, drag.pointIndex);
      })
    );
  }

  /** Pixels d'un point enregistré. */
  function toPx(p: { x: Date; y: number }): Pt {
    const frame = frameFor(gestureAxis());
    return { x: zoomedXScale(indexForDate(p.x) + 0.5), y: frame.offset + frame.scale(p.y) };
  }

  /** Point (date / prix) qui donne la demi-épaisseur `half` (pixels) à l'axe p1 → p2. Pris à la verticale de p1 (sa
   *  date exacte, sans arrondi à la bougie) quand l'axe est plutôt horizontal, sinon à l'horizontale de p1. */
  function thicknessDataPoint(p1: { x: Date; y: number }, p2: { x: Date; y: number }, half: number): { x: Date; y: number } {
    const a = toPx(p1);
    const b = toPx(p2);
    const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const ux = (b.x - a.x) / len;
    const uy = (b.y - a.y) / len;
    const frame = frameFor(gestureAxis());
    if (Math.abs(ux) >= 0.3) return { x: p1.x, y: round4(frame.scale.invert(a.y - half / Math.abs(ux) - frame.offset)) };
    return { x: dateForIndex(zoomedXScale.invert(a.x + half / Math.abs(uy))), y: p1.y };
  }

  /** Glisser d'une poignée d'un rectangle orientable ou d'une ellipse (voir shapeGeometry.ts). */
  function dragAxisShape(d: TrendLineDrawing, pointIndex: number, e: { clientX: number; clientY: number; shiftKey?: boolean }): TrendLineDrawing {
    const w = d.extraPoints?.[0];
    const p1 = { x: d.x1, y: d.y1 };
    const p2 = { x: d.x2, y: d.y2 };
    if (pointIndex === 2 || pointIndex === AXIS_SHAPE_MIRROR_HANDLE_INDEX) {
      const rect = zoomRef.current!.getBoundingClientRect();
      const half = thicknessOf(toPx(p1), toPx(p2), { x: e.clientX - rect.left, y: e.clientY - rect.top });
      return { ...d, extraPoints: [thicknessDataPoint(p1, p2, half), ...(d.extraPoints ?? []).slice(1)] };
    }
    const half = w ? thicknessOf(toPx(p1), toPx(p2), toPx(w)) : 0;
    const point = toDataPoint(e, pointIndex === 0 ? p2 : p1);
    const n1 = pointIndex === 0 ? point : p1;
    const n2 = pointIndex === 0 ? p2 : point;
    return { ...d, x1: n1.x, y1: n1.y, x2: n2.x, y2: n2.y, extraPoints: [thicknessDataPoint(n1, n2, half), ...(d.extraPoints ?? []).slice(1)] };
  }

  function handleEndpointPointerUp(e: React.PointerEvent<SVGCircleElement>) {
    const press = endpointPressRef.current;
    endpointPressRef.current = null;
    dragEndpointRef.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
    if (press && !press.moved) {
      setSelectedDrawingId(press.id);
      setSelectedIndicatorId(null);
    }
  }

  // Redefines one of the measure tool's two completed points by dragging its handle — same
  // pointer-capture-on-the-handle pattern as a drawing endpoint above, just writing to
  // measurePoints instead of `drawings` (a measurement was never one to begin with).
  function handleMeasureHandlePointerDown(point: "p1" | "p2") {
    return (e: React.PointerEvent<SVGCircleElement>) => {
      e.stopPropagation();
      if (trackTouch(e)) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      dragMeasureRef.current = point;
    };
  }

  function handleMeasureHandlePointerMove(e: React.PointerEvent<SVGCircleElement>) {
    const point = dragMeasureRef.current;
    if (!point) return;
    const next = toDataPoint(e);
    setMeasurePoints((mp) => (mp ? { ...mp, [point]: next } : mp));
  }

  function handleMeasureHandlePointerUp(e: React.PointerEvent<SVGCircleElement>) {
    dragMeasureRef.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
  }

  const { handleAxisHandlePointerDown: axisHandlePointerDown, handleAxisHandlePointerMove, handleAxisHandlePointerUp } = useAxisHandleDrag({
    drawings,
    commitDrawings,
    drawingsLocked,
    dragAxisRef,
    zoomRef,
    zoomedXScale,
    zoomedPriceScale,
    dateForIndex,
    paneScaleAndOffset,
    setSelectedDrawingId,
    setSelectedIndicatorId,
    // Canal posé dans un panneau : ses poignées propres travaillent sur l'échelle du panneau, sans l'aimant des prix.
    frameOfDrawing: (dr) => frameFor(gestureAxisOf(dr)),
    magnetSnapPrice,
    indexForDate,
    toDataPoint,
  });
  // Ctrl + clic sur la poignée unique d'un dessin (horizontale, verticale, demi-droite, marqueur…) ou sur
  // une poignée propre d'un canal (milieux, coins de la ligne 2) : sélection, pas glisser.
  function handleAxisHandlePointerDown(drawingId: string, channelHandle?: ChannelHandle) {
    const inner = axisHandlePointerDown(drawingId, channelHandle);
    return (e: React.PointerEvent<SVGCircleElement>) => {
      if (trackTouch(e)) {
        e.stopPropagation();
        return;
      }
      if (isSelectGesture(e)) {
        e.stopPropagation();
        toggleInSelection(drawingId);
        return;
      }
      inner(e);
    };
  }

  // The crosshair/quick-add-badge/nearest-drawing computation shared between plain hover
  // (handlePointerMove, continuously fired on mouse) and a touch tap's own pointerdown
  // (handleOverlayPointerDown) — a stationary tap isn't guaranteed to fire a pointermove first on
  // every mobile browser, so touch calls this directly on contact instead of only ever reacting
  // to movement. `hitDistance` widens the whole-line hover/drag-body hit test below for a touch
  // contact (see its own caller) — far less precise than a mouse pointer — without touching
  // DRAWING_HIT_DISTANCE, mouse's own precision.
  function updateHoverState(mouseX: number, mouseY: number, hitDistance: number) {
    // Case survolée sans borne : à droite de la dernière bougie, le réticule suit le pointeur dans l'espace vide
    // (useHoverSync borne à une vraie bougie tout ce qui lit des valeurs).
    const index = Math.round(zoomedXScale.invert(mouseX) - 0.5);
    setHoverIndex(Number.isFinite(index) ? index : null);
    setHoverY(mouseY <= priceHeight ? mouseY : null);
    // Bounded to volume's own [top, bottom) range (wherever it currently sits among the
    // indicator panes — see volumeTop), not just a bare "> priceHeight" — without both bounds,
    // hovering into an "own"-pane indicator (RSI/MACD/CHOP, which also satisfies mouseY >
    // priceHeight) incorrectly kept showing the volume hover line/badge there too, since nothing
    // distinguished "below the price section" from "specifically inside the volume pane".
    setHoverVolumeY(
      volumeVisible && !volumeCollapsed && mouseY > priceHeight + volumeTop && mouseY <= priceHeight + volumeTop + volumeHeight
        ? mouseY - priceHeight - volumeTop
        : null
    );
    // Same idea, generalized to whichever "own"-pane indicator (RSI/CHOP/MACD/fundamentals) the
    // pointer is currently over — resolveValueAxisAtY already knows every pane's own bounds, so
    // this only needs to filter its answer down to "an indicator, and it isn't collapsed" (a
    // collapsed pane is just its own header strip, same reasoning as volumeCollapsed above).
    if (mouseY > priceHeight) {
      const valueAxis = resolveValueAxisAtY(mouseY);
      const ind = valueAxis !== "price" && valueAxis !== "volume" ? ownPaneIndicators.find((i) => i.id === valueAxis) : undefined;
      if (ind && !ind.paneCollapsed) {
        setHoverIndicatorPaneId(ind.id);
        setHoverIndicatorPaneY(mouseY - paneScaleAndOffset(ind.id).offset);
      } else {
        setHoverIndicatorPaneId(null);
        setHoverIndicatorPaneY(null);
      }
    } else {
      setHoverIndicatorPaneId(null);
      setHoverIndicatorPaneY(null);
    }

    // Pendant un glisser de tracé, handlePointerMove tient l'aperçu lui-même (aimanté, au pixel près).
    if (activeTool && pendingPoint && !drawPressRef.current?.dragging && !quickPressRef.current?.moved) {
      const anchor = placementAnchor();
      const frame = frameFor(gestureAxis());
      if (anchor && (shiftHeldRef.current || angleLock)) {
        const p = snapAngle({ x: zoomedXScale(indexForDate(anchor.x) + 0.5), y: frame.offset + frame.scale(anchor.y) }, { x: mouseX, y: mouseY });
        setPreviewPoint({ x: dateForIndex(zoomedXScale.invert(p.x)), y: frame.scale.invert(p.y - frame.offset) });
      } else setPreviewPoint({ x: dateForIndex(zoomedXScale.invert(mouseX)), y: frame.scale.invert(mouseY - frame.offset) });
    }
    // Outil armé au-dessus d'un panneau sans axe de valeurs (tableau) : rien ne s'y pose, le curseur le dit.
    overlayElRef.current?.classList.toggle(
      "lq-chart__overlay--no-draw",
      !!activeTool && toolDrawsOnPanes(activeTool) && !pendingPoint && !brushDrawingRef.current && drawableAxisAt(mouseY) === null,
    );
    // What the pointer is over, for the cursor: a drawing, an indicator line or a candle get the
    // pointer (they react to a click), empty plot space keeps the crosshair.
    let overDrawing = false;
    let overIndicator = false;
    if (!activeTool && visibleDrawings.length > 0) {
      let closestId: string | null = null;
      let closestDist = hitDistance;
      const hitTestCtx: HitTestContext = { dims, plotBoundedHeight, priceHeight, zoomedXScale, zoomedPriceScale, indexForDate, pixelYForDrawing, overlayProjections, data, paneFrame: paneFrameArg ? (axis) => paneFrameArg(axis) : undefined };
      for (const dr of visibleDrawings) {
        // Verrouillé : toujours survolable et sélectionnable (pour le déverrouiller, le supprimer ou l'éditer au
        // double-clic), mais plus jamais déplacé — voir handleOverlayPointerDown et handleEndpointPointerDown.
        const d = distanceToDrawing(dr, mouseX, mouseY, hitTestCtx);
        if (d < closestDist) {
          closestDist = d;
          closestId = dr.id;
        }
      }
      updateHoveredDrawingId(closestId);
      overDrawing = closestId !== null;
    } else if (!activeTool) {
      // Plus aucun dessin (le dernier vient d'être supprimé) : rien n'est survolé. Sans cette remise à zéro, l'id
      // du dessin supprimé restait dans hoveredDrawingIdRef, que le filtre de d3-zoom lit pour laisser un glisser
      // déplacer un dessin plutôt que la vue — et le déplacement dans le temps restait bloqué pour de bon.
      updateHoveredDrawingId(null);
    }

    // Which indicator line the pointer is on, recorded for the click handler to read. Kept in a
    // ref rather than state because nothing renders differently on indicator *hover* — only a
    // click acts on it — and re-rendering the whole chart on every pointer move to store a value
    // no one draws would be pure cost.
    if (!activeTool) {
      let closestId: string | null = null;
      let closestDist = hitDistance;
      for (const { indicator, values } of indicatorValues) {
        const d = distanceToIndicator(indicator, values, mouseX, mouseY, { dims, zoomedXScale, paneScaleAndOffset, lastIndex: lastRevealedIndex, data });
        if (d < closestDist) {
          closestDist = d;
          closestId = indicator.id;
        }
      }
      if (hoveredIndicatorIdRef.current !== closestId) {
        hoveredIndicatorIdRef.current = closestId;
        onHoveredIndicatorChange(closestId);
      }
      overIndicator = closestId !== null;
    }

    // A candle: within its column (most of the bar's width, at least a few pixels on a dense
    // chart) and between its high and low, give or take two pixels.
    let overCandle = false;
    const bar = data[index];
    if (!activeTool && bar && mouseY <= priceHeight && index <= lastRevealedIndex) {
      const step = Math.abs(zoomedXScale(index + 1) - zoomedXScale(index));
      const cx = zoomedXScale(index + 0.5);
      const top = zoomedPriceScale(bar.high);
      const bottom = zoomedPriceScale(bar.low);
      overCandle = Math.abs(mouseX - cx) <= Math.max(2.5, step * 0.4) && mouseY >= Math.min(top, bottom) - 2 && mouseY <= Math.max(top, bottom) + 2;
    }
    // Une barre de volume : dans sa colonne, entre le bas du panneau et le haut de la barre.
    let overVolumeBar = false;
    const volumePane = paneScaleAndOffset("volume");
    if (!activeTool && bar && volumePane.scale !== zoomedPriceScale && index <= lastRevealedIndex && typeof bar.volume === "number") {
      const step = Math.abs(zoomedXScale(index + 1) - zoomedXScale(index));
      const cx = zoomedXScale(index + 0.5);
      const top = volumePane.offset + volumePane.scale(bar.volume);
      const bottom = volumePane.offset + Math.max(...volumePane.scale.range());
      overVolumeBar = Math.abs(mouseX - cx) <= Math.max(2.5, step * 0.4) && mouseY >= Math.min(top, bottom) - 2 && mouseY <= bottom;
    }
    overVolumeBarRef.current = overVolumeBar;
    if (dblClickTargetRef) dblClickTargetRef.current = !activeTool && (overIndicator || overVolumeBar);
    overlayElRef.current?.classList.toggle("lq-chart__overlay--pointer", !activeTool && (overDrawing || overIndicator || overCandle || overVolumeBar));
  }

  function handlePointerMove(e: React.PointerEvent<SVGRectElement>) {
    // Pose d'un point au doigt (useMobilePointPlacement) : un faux évènement dont `currentTarget` n'est pas un élément —
    // le garder ici faisait planter le survol suivant (`classList` absent).
    if (e.currentTarget instanceof Element) overlayElRef.current = e.currentTarget;
    // Pincement : pas de survol ni de réticule qui sautent d'un doigt à l'autre pendant le zoom.
    if (pinchingRef.current && e.pointerType === "touch") return;
    shiftHeldRef.current = e.shiftKey;
    // Dessin à main levée armé : le mouvement prolonge le trait, rien d'autre (ni survol ni réticule).
    if (sketch.trackMove(e)) return;
    if (data.length === 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;

    // Freehand capture: samples points into brushPointsRef (a ref, not state — pointermove can
    // fire faster than React re-renders, and the committed drawing on pointer up reads straight
    // from the ref instead of racing a stale closure over React state) throttled to roughly every
    // 3px of on-screen movement, so a slow stroke isn't hundreds of near-duplicate points. Mirrors
    // the same array into brushPreview state purely so the draw effect has something to render
    // live — the ref stays the single source of truth for what actually gets committed.
    if (brushDrawingRef.current) {
      const last = brushPointsRef.current[brushPointsRef.current.length - 1];
      if (last) {
        const brushFrame = frameFor(gestureAxis());
        const lastX = zoomedXScale(indexForDate(last.x) + 0.5);
        const lastY = brushFrame.offset + brushFrame.scale(last.y);
        if (Math.hypot(mouseX - lastX, mouseY - lastY) < 3) return;
      }
      const point = toDataPoint(e);
      brushPointsRef.current = [...brushPointsRef.current, point];
      setBrushPreview(brushPointsRef.current);
      return;
    }

    // Ctrl + glisser : le rectangle suit le pointeur et la sélection se met à jour en direct.
    const select = selectPressRef.current;
    if (select) {
      if (e.buttons === 0) {
        // Bouton relâché hors de tout évènement reçu : le geste s'arrête là, sélection comprise.
        selectPressRef.current = null;
        setSelectionBox(null);
        if (select.moved) setDrawingSelection(currentSelection());
      } else {
        if (!select.moved && Math.hypot(e.clientX - select.startClientX, e.clientY - select.startClientY) >= CLICK_DRAG_THRESHOLD) select.moved = true;
        if (select.moved) {
          const box = selectionRectBetween(select.startX, select.startY, mouseX, mouseY);
          setSelectionBox(box);
          const next = selectionWithin(box, select.base);
          if (next.length !== selectedDrawingIds.length || next.some((id, i) => id !== selectedDrawingIds[i])) setDrawingSelection(next, true);
        }
        return;
      }
    }

    const quick = quickPressRef.current;
    if (quick) {
      // Bouton relâché hors de tout évènement reçu : la mesure attend un second clic, comme après un clic.
      if (e.buttons === 0) quickPressRef.current = null;
      else {
        if (!quick.moved && Math.hypot(e.clientX - quick.startClientX, e.clientY - quick.startClientY) >= CLICK_DRAG_THRESHOLD) quick.moved = true;
        if (quick.moved) setPreviewPoint(toDataPoint(e, null));
      }
    }

    const press = drawPressRef.current;
    // Bouton relâché hors de tout évènement reçu (fenêtre quittée…) : l'appui est oublié.
    if (press && e.pointerType !== "touch" && e.buttons === 0) drawPressRef.current = null;
    else if (press && activeTool) {
      if (!press.dragging && isDragMove(press.startClientX, press.startClientY, e.clientX, e.clientY)) {
        // Glisser : le premier point, là où l'appui a commencé (aimant compris).
        const start = { clientX: press.startClientX, clientY: press.startClientY, shiftKey: false };
        press.dragging = true;
        press.first = toDataPoint(start, null);
        placeAt(start as unknown as React.MouseEvent<SVGRectElement>, { toDataPoint: () => press.first! });
      }
      if (press.dragging && press.first) setPreviewPoint(toDataPoint(e, press.first));
    }

    if (dragMeasureBodyRef.current) {
      const drag = dragMeasureBodyRef.current;
      const dxPixels = e.clientX - drag.startClientX;
      const dyPixels = e.clientY - drag.startClientY;
      const shift = (p: DataPoint): DataPoint => {
        const origX = zoomedXScale(indexForDate(p.x) + 0.5);
        return {
          x: dateForIndex(zoomedXScale.invert(origX + dxPixels)),
          y: round4(zoomedPriceScale.invert(zoomedPriceScale(p.y) + dyPixels)),
        };
      };
      setMeasurePoints({ p1: shift(drag.orig.p1), p2: shift(drag.orig.p2) });
      return;
    }

    if (dragLineRef.current) {
      const drag = dragLineRef.current;
      const dxPixels = e.clientX - drag.startClientX;
      const dyPixels = e.clientY - drag.startClientY;
      // Encore un clic (voir dragLineMovedRef) : rien n'est déplacé tant que le seuil n'est pas franchi.
      if (!dragLineMovedRef.current && Math.hypot(dxPixels, dyPixels) < CLICK_DRAG_THRESHOLD) return;
      dragLineMovedRef.current = true;
      if (drag.orig.lineType === "horizontal") {
        // Dragging the body moves it exactly like its single handle would — only the
        // perpendicular axis (here, whichever pane it's anchored to) can change.
        const { scale } = paneScaleAndOffset(drag.orig.valueAxis);
        const newValue = round4(scale.invert(scale(drag.orig.y1) + dyPixels));
        commitDrawings(drawings.map((d) => (d.id === drag.id ? { ...d, y1: newValue, y2: newValue } : d)));
      } else if (drag.orig.lineType === "vertical") {
        const origX = zoomedXScale(indexForDate(drag.orig.x1) + 0.5);
        const newDate = dateForIndex(zoomedXScale.invert(origX + dxPixels));
        commitDrawings(drawings.map((d) => (d.id === drag.id ? { ...d, x1: newDate, x2: newDate } : d)));
      } else if (drag.orig.lineType === "ray") {
        // A ray has both degrees of freedom (unlike horizontal/vertical), so dragging its body
        // moves its one anchor point in both date and its own pane's value at once.
        const origX = zoomedXScale(indexForDate(drag.orig.x1) + 0.5);
        const newDate = dateForIndex(zoomedXScale.invert(origX + dxPixels));
        const { scale } = paneScaleAndOffset(drag.orig.valueAxis);
        const newValue = round4(scale.invert(scale(drag.orig.y1) + dyPixels));
        commitDrawings(drawings.map((d) => (d.id === drag.id ? { ...d, x1: newDate, x2: newDate, y1: newValue, y2: newValue } : d)));
      } else {
        // Dessin d'un panneau : le décalage vertical se lit sur l'échelle de son panneau (le haut s'annule).
        const zoomedPriceScale = frameFor(gestureAxisOf(drag.orig)).scale;
        const origX1 = zoomedXScale(indexForDate(drag.orig.x1) + 0.5);
        const origX2 = zoomedXScale(indexForDate(drag.orig.x2) + 0.5);
        const newX1 = dateForIndex(zoomedXScale.invert(origX1 + dxPixels));
        const newY1 = round4(zoomedPriceScale.invert(zoomedPriceScale(drag.orig.y1) + dyPixels));
        const newX2 = dateForIndex(zoomedXScale.invert(origX2 + dxPixels));
        const newY2 = round4(zoomedPriceScale.invert(zoomedPriceScale(drag.orig.y2) + dyPixels));
        // Any extraPoints (fibonacciExtension/elliottCorrection/elliottImpulse) move by the same
        // pixel delta as x1/x2, keeping the whole multi-point shape intact.
        const newExtraPoints = drag.orig.extraPoints?.map((p) => {
          const origX = zoomedXScale(indexForDate(p.x) + 0.5);
          return {
            x: dateForIndex(zoomedXScale.invert(origX + dxPixels)),
            y: round4(zoomedPriceScale.invert(zoomedPriceScale(p.y) + dyPixels)),
          };
        });
        // Le point de départ choisi du mouvement initial d'une figure suit la figure.
        const anchor = drag.orig.initialMoveAnchor;
        const newAnchor = anchor && {
          time: dateForIndex(zoomedXScale.invert(zoomedXScale(indexForDate(new Date(anchor.time)) + 0.5) + dxPixels)),
          price: round4(zoomedPriceScale.invert(zoomedPriceScale(anchor.price) + dyPixels)),
        };
        commitDrawings(
          drawings.map((d) =>
            d.id === drag.id
              ? {
                  ...d,
                  x1: newX1,
                  y1: newY1,
                  x2: newX2,
                  y2: newY2,
                  ...(newExtraPoints ? { extraPoints: newExtraPoints } : {}),
                  ...(newAnchor ? { initialMoveAnchor: newAnchor } : {}),
                }
              : d
          )
        );
      }
      return;
    }

    if (isPanningYRef.current) return;

    // Kept current on every move (not just computed at drag-start) so it's already correct by
    // the time a *later* pointerdown needs it — see measureBodyHoveredRef's own doc for why.
    if (measurePoints) {
      const mx1 = zoomedXScale(indexForDate(measurePoints.p1.x) + 0.5);
      const my1 = zoomedPriceScale(measurePoints.p1.y);
      const mx2 = zoomedXScale(indexForDate(measurePoints.p2.x) + 0.5);
      const my2 = zoomedPriceScale(measurePoints.p2.y);
      measureBodyHoveredRef.current =
        mouseX >= Math.min(mx1, mx2) && mouseX <= Math.max(mx1, mx2) && mouseY >= Math.min(my1, my2) && mouseY <= Math.max(my1, my2);
    } else {
      measureBodyHoveredRef.current = false;
    }

    // A touch contact is a much blunter instrument than a mouse pointer, so it gets a wider
    // whole-line hit tolerance than DRAWING_HIT_DISTANCE alone would give a mouse.
    scheduleHoverUpdate(mouseX, mouseY, e.pointerType === "touch" ? DRAWING_HIT_DISTANCE * 2 : DRAWING_HIT_DISTANCE);
  }

  /** resolveValueAxisAtY, narrowed to panes a vertical drag can actually move: a collapsed pane is
   *  only its own header strip, with no value scale on screen to slide, so a gesture landing on one
   *  goes to the price rather than disappearing into a scale nobody can see. Same test
   *  updateHoverState already applies before showing a pane's hover readout. */
  function paneForGestureAtY(mouseY: number): string {
    const axis = resolveValueAxisAtY(mouseY);
    if (axis === "price") return "price";
    if (axis === "volume") return volumeCollapsed ? "price" : "volume";
    const ind = ownPaneIndicators.find((i) => i.id === axis);
    return ind && !ind.paneCollapsed ? axis : "price";
  }

  // When hovering a drawing, starts a "drag the whole line" gesture — d3-zoom already backs off
  // in that case via the filter above, so capturing the pointer here doesn't compete with
  // anything. Otherwise starts an independent Y-pan via plain window listeners (same pattern
  // RangeSlider's drag uses) rather than a second setPointerCapture on the SAME overlay d3-zoom
  // is attached to — an earlier attempt did that, and it raced with d3-zoom's own native pointer
  // handling and broke X panning entirely. Window listeners never touch this element's pointer
  // capture, so d3-zoom's own gesture (handling X) is completely unaffected by this running
  // alongside it for Y.
  /** Un deuxième doigt s'est posé : le geste devient un pincement. Ce que le premier doigt avait commencé est annulé
   *  (un dessin ou une poignée déplacés reviennent à leur place) et ses captures relâchées, pour que d3-zoom zoome. */
  function startPinch(el: Element) {
    pinchingRef.current = true;
    sketch.cancel();
    tapSelectRef.current = null;
    // Poignée d'un dessin à un seul point ou poignée de la mesure tenues par le premier doigt : lâchées.
    dragAxisRef.current = null;
    dragMeasureRef.current = null;
    const line = dragLineRef.current;
    dragLineRef.current = null;
    let restore: TrendLineDrawing | null = line && dragLineMovedRef.current ? line.orig : null;
    if (dragEndpointRef.current) {
      restore = endpointOrigRef.current;
      dragEndpointRef.current = null;
    }
    endpointPressRef.current = null;
    if (restore) {
      const orig = restore;
      commitDrawings(drawings.map((d) => (d.id === orig.id ? orig : d)));
    }
    const measure = dragMeasureBodyRef.current;
    dragMeasureBodyRef.current = null;
    if (measure) setMeasurePoints(measure.orig);
    lockedPressRef.current = null;
    quickPressRef.current = null;
    drawPressRef.current = null;
    if (selectPressRef.current) {
      selectPressRef.current = null;
      setSelectionBox(null);
    }
    yInertiaRef.current?.cancel();
    yInertiaRef.current = null;
    // Pas de clic ni de sélection au relâchement des doigts.
    suppressClickRef.current = true;
    // Chaque doigt est relâché par l'élément qui l'a capturé (le tracé, ou la poignée d'un dessin).
    for (const [id, target] of touchTargetsRef.current) {
      for (const t of [target, el]) if (t.hasPointerCapture?.(id)) t.releasePointerCapture(id);
    }
  }

  /** Suit les doigts posés, sur le tracé comme sur les poignées des dessins et de la mesure. Vrai quand cet appui est
   *  un deuxième doigt : le geste devient alors un pincement (voir startPinch) et l'appui ne fait rien d'autre. */
  function trackTouch(e: React.PointerEvent<Element>): boolean {
    if (e.pointerType !== "touch") return false;
    // Premier doigt d'un nouveau geste : on repart de zéro (un relâchement perdu ne laisse pas de doigt fantôme).
    if (e.isPrimary) {
      touchTargetsRef.current = new Map();
      pinchingRef.current = false;
    }
    touchTargetsRef.current.set(e.pointerId, e.currentTarget);
    if (touchTargetsRef.current.size < 2) return false;
    startPinch(e.currentTarget);
    return true;
  }

  function handleOverlayPointerDown(e: React.PointerEvent<SVGRectElement>) {
    if (trackTouch(e)) return;
    tapSelectRef.current = null;
    // A press whose release never reached this overlay (cancelled touch) must not select later.
    lockedPressRef.current = null;
    // Un nouvel appui : le `click` d'un glisser de tracé précédent ne viendra plus (le tactile n'en envoie pas).
    suppressClickRef.current = false;
    quickPressRef.current = null;
    selectPressRef.current = null;
    // Mesure faite au raccourci : temporaire, comme dans TradingView. Un appui ailleurs que sur ses
    // poignées (qui arrêtent l'évènement avant lui) l'efface ; dans son rectangle, l'appui ne fait
    // rien d'autre (d3-zoom l'a déjà refusé), ailleurs il garde son effet habituel.
    if (!activeTool && measurePoints && quickMeasureRef.current) {
      const insideBody = measureBodyHoveredRef.current;
      quickMeasureRef.current = false;
      measureBodyHoveredRef.current = false;
      setMeasurePoints(null);
      if (insideBody && !e.shiftKey) {
        suppressClickRef.current = true;
        return;
      }
    }
    // Ctrl (⌘) + appui, n'importe où sur le graphique : le sélecteur de dessins (voir selectPressRef). d3-zoom
    // refuse déjà cet appui (Ctrl par son filtre par défaut, ⌘ par celui de useZoomAndScales) ; Ctrl + molette,
    // qui n'est pas un appui, ne passe pas par ici.
    if (isSelectGesture(e) && data.length > 0) {
      e.currentTarget.setPointerCapture?.(e.pointerId);
      const rect = e.currentTarget.getBoundingClientRect();
      selectPressRef.current = {
        startClientX: e.clientX,
        startClientY: e.clientY,
        startX: e.clientX - rect.left,
        startY: e.clientY - rect.top,
        moved: false,
        base: currentSelection(),
        hitId: hoveredDrawingIdRef.current ?? hoveredDrawingId,
      };
      return;
    }
    // Maj + clic (ou Maj + glisser) dans le vide de la zone des prix : mesure, sans armer l'outil depuis
    // la barre. Sur un dessin ou la courbe d'un indicateur, l'appui garde son comportement habituel.
    if (
      measureShortcut &&
      !activeTool &&
      e.shiftKey &&
      e.pointerType !== "touch" &&
      e.button === 0 &&
      data.length > 0 &&
      !hoveredDrawingId &&
      !hoveredDrawingIdRef.current &&
      !hoveredIndicatorIdRef.current &&
      e.clientY - e.currentTarget.getBoundingClientRect().top <= priceHeight
    ) {
      e.currentTarget.setPointerCapture?.(e.pointerId);
      const first = toDataPoint(e, null);
      quickMeasureRef.current = true;
      setMeasurePoints(null);
      setActiveTool("measure");
      setPendingPoint(first);
      setPreviewPoint(first);
      quickPressRef.current = { startClientX: e.clientX, startClientY: e.clientY, moved: false, first };
      return;
    }
    // Brush is the one drawing tool that places points by dragging instead of clicking — starts
    // capturing here instead of falling through to the click-based tools' shared handleOverlayClick.
    if (activeTool === "brush" || activeTool === "highlighter") {
      // Pinceau, surligneur : le trait reste dans le panneau où il commence (rien sur un panneau sans axe de valeurs).
      if (!beginPlacement(e.clientY)) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      const point = toDataPoint(e);
      brushDrawingRef.current = true;
      brushPointsRef.current = [point];
      setBrushPreview(brushPointsRef.current);
      return;
    }
    touchPlaceRef.current = null;
    if (activeTool) {
      drawPressRef.current = null;
      if (e.pointerType === "touch") touchPlaceRef.current = { startClientX: e.clientX, startClientY: e.clientY };
      // Premier point d'un outil à deux points : l'appui peut devenir un glisser (voir drawPressRef). Un outil à
      // points multiples n'y a pas droit (voir allowsDragPlacement) : chaque clic y pose un seul point.
      // d3-zoom est coupé tant qu'un outil est armé : ni défilement ni zoom pendant le geste.
      // Premier point dans un panneau sans axe de valeurs : ni pose ni glisser.
      if (!pendingPoint && !beginPlacement(e.clientY)) return;
      if (startsDrawPress(activeTool, !!pendingPoint, e.pointerType, e.button)) {
        e.currentTarget.setPointerCapture?.(e.pointerId);
        drawPressRef.current = { startClientX: e.clientX, startClientY: e.clientY, dragging: false, first: null };
      }
      return;
    }
    // Touch has no hover: a stationary tap isn't guaranteed to fire a pointermove before this
    // (mobile browsers vary), and even when it does, "hovering a drawing" has to already be true
    // *before* this handler runs to reach the whole-body-drag branch below — there's simply
    // nothing to have hovered yet on a first touch. Computing it fresh, right here, off the touch
    // contact's own position is what makes tap-and-drag an existing line actually draggable on
    // the very first touch instead of always falling through to a Y-pan. Reads back via the ref
    // (not the `hoveredDrawingId` state param below) since updateHoverState's own setState call
    // hasn't re-rendered this closure yet — hoveredDrawingIdRef is the one thing it updates
    // synchronously (see its own doc in useDrawingState).
    if (e.pointerType === "touch") {
      const rect = e.currentTarget.getBoundingClientRect();
      updateHoverState(e.clientX - rect.left, e.clientY - rect.top, DRAWING_HIT_DISTANCE * 2);
      // Un dessin pas encore sélectionné ne prend pas le doigt : le geste reste au graphique (d3-zoom, dont le filtre
      // lit ce survol juste après, au touchstart, l'accepte alors), et seul un tap le sélectionne (handleOverlayPointerUp).
      // Un doigt posé sur un dessin pour pincer ne le déplace donc plus.
      const touched = hoveredDrawingIdRef.current;
      if (touched && touched !== selectedDrawingId && !selectedDrawingIds.includes(touched)) {
        tapSelectRef.current = { id: touched, startClientX: e.clientX, startClientY: e.clientY };
        updateHoveredDrawingId(null);
      }
    }
    const hoveredId = e.pointerType === "touch" ? hoveredDrawingIdRef.current : hoveredDrawingId;
    if (hoveredId) {
      const dr = drawings.find((d) => d.id === hoveredId);
      // Data-driven, same reasoning "locked" absorbs the gesture below — there's no coordinate
      // for a whole-body drag to shift (see the lineType's own doc comment), and falling through
      // to Y-pan here would have the same hit-testing-drifts-under-you problem "locked" avoids.
      if (dr && dr.lineType === "symbolOverlay") return;
      // Locked (every drawing, or this one): absorb the gesture instead of dragging the line OR
      // falling through to Y-pan — otherwise panning would shift the price scale under the
      // (unmoved) line, breaking hit testing at the original screen position. The press is still
      // recorded (lockedPressRef) so that a plain click selects it in handleOverlayPointerUp: the
      // drawing stays selectable/deletable/editable, just not draggable.
      if (drawingsLocked || dr?.locked) {
        e.currentTarget.setPointerCapture(e.pointerId);
        lockedPressRef.current = { id: hoveredId, startClientX: e.clientX, startClientY: e.clientY };
        return;
      }
      if (dr) {
        e.currentTarget.setPointerCapture(e.pointerId);
        dragLineMovedRef.current = false;
        dragLineRef.current = { id: dr.id, startClientX: e.clientX, startClientY: e.clientY, orig: dr };
        return;
      }
    }
    // Pointer down inside the measurement's own rectangle (not on either handle, already handled
    // by handleMeasureHandlePointerDown before this ever fires) — drags the whole thing, moving
    // p1/p2 together instead of only ever being able to redefine one endpoint at a time. Reads
    // the hover ref (kept live by handlePointerMove) rather than re-deriving it here, since that's
    // also what useZoomAndScales' own filter already had to check *before* this same pointerdown
    // to back off its own pan — recomputing a fresh answer here would just disagree with it.
    if (measurePoints && measureBodyHoveredRef.current) {
      e.currentTarget.setPointerCapture(e.pointerId);
      dragMeasureBodyRef.current = { startClientX: e.clientX, startClientY: e.clientY, orig: measurePoints };
      return;
    }
    // Appui dans le vide de la zone des prix : maintenu ~1/3 s presque immobile, il arme le dessin à main levée (voir
    // useSketchDrawing). Rien n'est pris au geste avant : le défilement ci-dessous et celui de d3-zoom suivent leur cours.
    if (!tapSelectRef.current) sketch.beginPress(e);
    if (!zoomable) return;
    const startClientY = e.clientY;
    // One rect covers the whole plot column — price, volume and every indicator pane — so a
    // pointerdown here says nothing on its own about which value axis the gesture means. Asking
    // resolveValueAxisAtY is what routes it: before this, every vertical drag moved the *price*
    // scale, whichever pane it started in, so dragging inside "Entropie de permutation" left the
    // pane still and slid the candles above it instead.
    //
    // Resolved once, at pointerdown, and held for the whole gesture: recomputing it per move would
    // hand the drag to a different pane the moment the pointer crossed a boundary. X is untouched
    // either way — it stays shared, so panning sideways from anywhere still moves every pane
    // together, which is the whole point of them sitting under one time axis.
    const paneAtStart = paneForGestureAtY(e.clientY - e.currentTarget.getBoundingClientRect().top);
    const onPrice = paneAtStart === "price";
    const startYTransform = onPrice ? yTransform : getPaneYTransform(paneAtStart);
    const startClientX = e.clientX;
    // Axe en automatique : le glisser ordinaire est un déplacement dans le temps, et le tremblement
    // vertical de la main ne doit pas suffire à figer l'axe (avant, le moindre pixel — et même un
    // mouvement purement horizontal — passait l'axe des prix en manuel au premier déplacement, et
    // l'ajustement aux bougies visibles s'arrêtait aussitôt). Le geste ne prend la main sur l'axe Y
    // qu'une fois franchement vertical, et repart alors de ce point, sans saut.
    let yEngagedAt: number | null = isYAxisAuto(paneAtStart) ? null : startClientY;
    isPanningYRef.current = true;
    // Un nouvel appui arrête l'inertie verticale du geste précédent (panInertia.ts l'arrête déjà sur tout appui ; ici
    // pour qu'elle ne reprenne pas la main sur le nouveau geste).
    yInertiaRef.current?.cancel();
    yInertiaRef.current = null;
    const tracker = new PanVelocityTracker();
    // Le geste est devenu un dessin à main levée : plus de défilement vertical, ni d'inertie au relâchement.
    let sketched = false;
    // Le déplacement vertical cumulé depuis que le geste a pris l'axe, inertie comprise.
    let dy = 0;
    const applyDy = () => {
      if (!onPrice) {
        panPaneY(paneAtStart, startYTransform, dy);
        return;
      }
      // Only flagged here (once actual movement happens), not at pointerdown — a plain click
      // with no drag shouldn't disable YAutoScaling.
      setYManuallyAdjusted(true);
      setYTransform(d3.zoomIdentity.scale(startYTransform.k).translate(0, startYTransform.y / startYTransform.k + dy / startYTransform.k));
    };
    const onMove = (ev: PointerEvent) => {
      // Pincement en cours : le zoom seul, l'axe des prix ne suit pas le premier doigt.
      if (pinchingRef.current) return;
      if (zoomSuspendedRef.current) {
        sketched = true;
        return;
      }
      if (yEngagedAt === null) {
        const rawDy = ev.clientY - startClientY;
        if (Math.abs(rawDy) < Y_PAN_DEADZONE_PX || Math.abs(rawDy) < 2 * Math.abs(ev.clientX - startClientX)) return;
        yEngagedAt = ev.clientY;
      }
      dy = ev.clientY - yEngagedAt;
      tracker.push(0, dy);
      applyDy();
    };
    const onUp = (ev: PointerEvent) => {
      isPanningYRef.current = false;
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      // Inertie verticale : seulement si le geste avait pris l'axe (un glisser horizontal sur un axe automatique n'a
      // rien déplacé en Y), et pas pour un toucher repris par le navigateur.
      if (sketched || !panInertia || yEngagedAt === null || ev.type !== "pointerup") return;
      const velocity = tracker.release();
      if (!velocity) return;
      yInertiaRef.current = startPanInertia({ vx: 0, vy: velocity.vy }, (_dx, stepDy) => {
        dy += stepDy;
        applyDy();
      });
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    // A cancelled pointer (a touch the browser reclaimed) must release the flag too — without
    // this a single cancelled pan left `isPanningYRef` stuck true, and every later
    // handlePointerMove bailed on it: the tool's rubber-band preview stopped tracking for good.
    window.addEventListener("pointercancel", onUp);
  }

  function handleOverlayPointerUp(e: React.PointerEvent<SVGRectElement>) {
    // Dessin à main levée : le trait est reconnu et remplacé par son dessin ; le `click` qui suit ne fait rien.
    if (sketch.finish(e)) {
      suppressClickRef.current = true;
      return;
    }
    // Tap sur un dessin non sélectionné (tactile) : relâché sans avoir bougé ni pincé, il le sélectionne.
    const tap = tapSelectRef.current;
    if (tap) {
      tapSelectRef.current = null;
      if (!pinchingRef.current && Math.hypot(e.clientX - tap.startClientX, e.clientY - tap.startClientY) < CLICK_DRAG_THRESHOLD) {
        // Le `click` qui suit ne doit pas défaire la sélection (clic dans le vide, voir placeDrawingOnClick).
        suppressClickRef.current = true;
        setSelectedDrawingId(tap.id);
        setSelectedIndicatorId(null);
        return;
      }
    }
    const select = selectPressRef.current;
    if (select) {
      selectPressRef.current = null;
      if (e.currentTarget.hasPointerCapture?.(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
      // Le `click` qui suit viderait la sélection (clic dans le vide, voir placeDrawingOnClick).
      suppressClickRef.current = true;
      setSelectionBox(null);
      if (select.moved) {
        const rect = e.currentTarget.getBoundingClientRect();
        setDrawingSelection(selectionWithin(selectionRectBetween(select.startX, select.startY, e.clientX - rect.left, e.clientY - rect.top), select.base));
      } else if (select.hitId) {
        toggleInSelection(select.hitId);
      }
      return;
    }
    const quick = quickPressRef.current;
    if (quick) {
      quickPressRef.current = null;
      if (e.currentTarget.hasPointerCapture?.(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
      // Le `click` qui suit ne doit rien poser : le premier point l'est déjà, et après un glisser la mesure est finie.
      suppressClickRef.current = true;
      if (quick.moved) {
        setMeasurePoints({ p1: quick.first, p2: toDataPoint(e, null) });
        setPendingPoint(null);
        setPreviewPoint(null);
        setActiveTool(null);
      }
      return;
    }
    // Doigt relâché sur place, outil armé : le point est posé tout de suite (premier, intermédiaire ou dernier).
    const touchPlace = touchPlaceRef.current;
    touchPlaceRef.current = null;
    if (
      touchPlace &&
      e.pointerType === "touch" &&
      activeTool &&
      !pinchingRef.current &&
      !drawPressRef.current?.dragging &&
      Math.hypot(e.clientX - touchPlace.startClientX, e.clientY - touchPlace.startClientY) < CLICK_DRAG_THRESHOLD * 2
    ) {
      drawPressRef.current = null;
      if (e.currentTarget.hasPointerCapture?.(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
      // Le `click` éventuel qui suit ne doit pas poser un second point au même endroit.
      suppressClickRef.current = true;
      placeAt(e);
      return;
    }
    const press = drawPressRef.current;
    if (press) {
      drawPressRef.current = null;
      if (e.currentTarget.hasPointerCapture?.(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
      if (press.dragging && press.first) {
        // Le relâchement pose le second point (un canal, une fourchette… attendent ensuite un clic pour le dernier).
        const first = press.first;
        suppressClickRef.current = true;
        placeAt(e, { pendingPoint: first, toDataPoint: (ev) => toDataPoint(ev, first) });
      }
      return;
    }
    if (brushDrawingRef.current) {
      brushDrawingRef.current = false;
      if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
      const points = brushPointsRef.current;
      brushPointsRef.current = [];
      setBrushPreview(null);
      if (points.length >= 2) {
        const first = points[0];
        const last = points[points.length - 1];
        const brushAxis = placementAxisRef.current;
        commitDrawings(tagNewDrawings(drawings, [
          ...drawings,
          {
            id: `drawing-${drawingIdRef.current++}`,
            ...defaultDrawingStyle,
            x1: first.x,
            y1: first.y,
            x2: last.x,
            y2: last.y,
            // Le surligneur : même tracé, peint épais et translucide (voir drawShapes.ts).
            ...(activeTool === "highlighter" ? { lineType: "highlighter" as const, strokeWidth: HIGHLIGHTER_WIDTH } : { lineType: "brush" as const }),
            extraPoints: points.slice(1, -1),
          },
        ], brushAxis));
      }
      cancelDrawingTool();
      return;
    }
    if (dragMeasureBodyRef.current) {
      dragMeasureBodyRef.current = null;
      if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
      return;
    }
    // Locked drawing pressed (see handleOverlayPointerDown): nothing moved, a plain click selects it.
    const lockedPress = lockedPressRef.current;
    if (lockedPress) {
      lockedPressRef.current = null;
      if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
      if (Math.hypot(e.clientX - lockedPress.startClientX, e.clientY - lockedPress.startClientY) < CLICK_DRAG_THRESHOLD) {
        setSelectedDrawingId(lockedPress.id);
        setSelectedIndicatorId(null);
      }
      return;
    }
    if (!dragLineRef.current) return;
    const drag = dragLineRef.current;
    dragLineRef.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
    // A plain click (barely any movement since pointerdown) selects the drawing instead of
    // leaving it as just a no-op drag — an actual drag already committed its own move via the
    // dragLineRef.current branch in handlePointerMove above, so this only ever fires for a
    // gesture that never really moved.
    const moved = Math.hypot(e.clientX - drag.startClientX, e.clientY - drag.startClientY);
    if (moved < CLICK_DRAG_THRESHOLD) {
      setSelectedDrawingId(drag.id);
      setSelectedIndicatorId(null);
    }
  }


  return {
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
    /** Le trait brut du dessin à main levée et l'étiquette de la forme reconnue (voir SketchOverlay). */
    sketchPathRef: sketch.pathRef,
    sketchTag: sketch.tag,
    sketchHold: sketch.hold,
    cycleSketch: sketch.cycleSketch,
  };
}
