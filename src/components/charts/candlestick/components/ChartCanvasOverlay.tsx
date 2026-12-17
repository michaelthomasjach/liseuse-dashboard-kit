import type { RefObject, Dispatch, SetStateAction } from "react";
import type * as React from "react";
import * as d3 from "d3";
import { ChartAxis } from "../../ChartAxis";
import type { Indicator } from "../interfaces/Indicator.interface";
import type { TrendLineDrawing } from "../interfaces/TrendLineDrawing.interface";
import type { DataPoint } from "../interfaces/DataPoint.interface";
import type { DrawingToolType } from "../interfaces/DrawingToolType.interface";
import type { ChartEvent } from "../interfaces/ChartEvent.interface";
import type { ChannelHandle } from "../hooks/useAxisHandleDrag";
import type { Candle } from "../interfaces/Candle.interface";
import { INITIAL_MOVE_HANDLE_INDEX, PATTERN_CONTEXT_TYPES, resolveInitialMove } from "../patternContext";
import { allPointsOf, isOffsetPriceLabel, snapPixel } from "../drawingGeometry";
import { AXIS_SHAPE_MIRROR_HANDLE_INDEX, AXIS_SHAPE_TYPES, thicknessHandles, thicknessOf } from "../shapeGeometry";
import { paneValueFormatter } from "../indicatorCatalog";
import { compactAxisTickFormat } from "../formatting";

/** Graduations d'un axe de panneau : le format propre du panneau s'il en a un (voir `paneValueFormatter`), sinon le
 *  format compact (k / M / B / T à partir de 10 000, précision du pas de d3 en dessous) — jamais « 200000000 » ni le
 *  « 200G » du préfixe SI. */
const paneAxisFormat = (ind: Indicator, scale: d3.ScaleLinear<number, number>): ((v: d3.NumberValue) => string) => {
  const f = paneValueFormatter(ind) ?? compactAxisTickFormat(scale, 3);
  return (v) => f(Number(v));
};
import { AXIS_HANDLE_FRACTION_X, AXIS_HANDLE_FRACTION_Y } from "../constants";
import { EVENT_MARKER_OFFSET, EVENT_MARKER_RADIUS, EVENT_STACK_OFFSET, MAX_STACKED_EVENT_MARKERS } from "../eventsCatalog";
import type { TextEntryState } from "../interfaces/TextEntryState.interface";
import type { EditingCellState } from "../interfaces/EditingCellState.interface";
import { TABLE_DEFAULT_ROWS, TABLE_DEFAULT_COLS } from "../constants";
import { tableCellRect } from "../drawingGeometry";
import { defaultYAxisGutter, type ChartYAxisGutter } from "../chartStyle";
import { uiText } from "../uiText";
import { MeasureClearButton } from "./MeasureClearButton";
import { deviationOf } from "../lineDeviation";
import { drawingAxis, usesPaneFrame, type PaneFrame } from "../paneDrawings";

// One per TextEntryState.tool — module-scope since it depends on nothing render-specific.
/** Valeur par défaut stable de `selectedDrawingIds`. */
const EMPTY_IDS: string[] = [];

/** Textes d'invite de la saisie de texte, dans la langue de l'interface. */
const textEntryPlaceholders = (): Record<TextEntryState["tool"], string> => ({
  text: uiText("Ajouter du texte", "Add text", "Añadir texto"),
  comment: uiText("Ajouter un commentaire", "Add a comment", "Añadir un comentario"),
  note: uiText("Ajouter une note", "Add a note", "Añadir una nota"),
  priceNote: uiText("Ajouter une note", "Add a note", "Añadir una nota"),
  signpost: uiText("Ajouter un signpost", "Add a signpost", "Añadir un signpost"),
  callout: uiText("Texte de la bulle", "Callout text", "Texto de la burbuja"),
});

interface AxisDragHandlers {
  onPointerDown: (e: React.PointerEvent) => void;
  onPointerMove: (e: React.PointerEvent) => void;
  onPointerUp: (e: React.PointerEvent) => void;
}

export interface ChartCanvasOverlayProps {
  /** Colonne des axes Y (côté, largeur, axes visibles) — réglages « Échelles et lignes ». Absente : à droite, toute
   *  la marge droite, tous les axes visibles. */
  yGutter?: ChartYAxisGutter;
  canvasRef: RefObject<HTMLCanvasElement>;
  /** The hover crosshair's own canvas, stacked right over `canvasRef` (see useRenderCandlestickChart). */
  crosshairCanvasRef: RefObject<HTMLCanvasElement>;
  dims: { margin: { top: number; left: number; right: number; bottom: number }; boundedWidth: number; width: number | undefined };
  plotBoundedHeight: number;
  plotHeight: number;
  clipId: string;
  zoomedPriceScale: d3.ScaleLinear<number, number>;
  priceAxisFmt: (value: number) => string;
  volumeVisible: boolean;
  volumeCollapsed: boolean;
  priceHeight: number;
  volumeTop: number;
  zoomedVolumeScale: d3.ScaleLinear<number, number>;
  vFmt: (value: number) => string;
  handlePaneYAxisPointerDown: (paneId: string, size: number) => (e: React.PointerEvent) => void;
  handlePaneYAxisPointerMove: (e: React.PointerEvent) => void;
  handlePaneYAxisPointerUp: (e: React.PointerEvent) => void;
  resetPaneYAxis: (paneId: string) => void;
  /** Vrai quand l'utilisateur a réglé à la main l'axe Y de ce panneau ("price", "volume" ou l'id
   *  d'un indicateur) au lieu de le laisser suivre les données visibles : une pastille « M » le
   *  signale alors sur l'axe. */
  isYAxisManual: (paneId: string) => boolean;
  volumeHeight: number;
  ownPaneIndicators: Indicator[];
  indicatorPaneTops: number[];
  indicatorPaneHeights: number[];
  zoomedOwnPaneScales: Record<string, d3.ScaleLinear<number, number>>;
  zoomedXScale: d3.ScaleLinear<number, number>;
  dateTickValues: number[];
  dateTickFormat: (value: number) => string;
  zoomRef: RefObject<SVGRectElement>;
  /** Touch-placement marker in plot-local pixels, or null when nothing is being placed — see
   *  useMobilePointPlacement. Purely something to draw; this component owns none of the gesture. */
  placementMarker: { x: number; y: number } | null;
  /** The ripple on the close line's last point: where it sits, which way the price went, and a
   *  sequence number that changes on every fired ripple. Null whenever there is nothing to show —
   *  another display mode, the option off, or a price that has not moved. */
  closePulse: { x: number; y: number; direction: "up" | "down"; seq: number } | null;
  activeTool: DrawingToolType | null;
  handleOverlayPointerDown: (e: React.PointerEvent<SVGRectElement>) => void;
  handlePointerMove: (e: React.PointerEvent<SVGRectElement>) => void;
  handleOverlayPointerUp: (e: React.PointerEvent<SVGRectElement>) => void;
  handleOverlayClick: (e: React.MouseEvent<SVGRectElement>) => void;
  handleOverlayDoubleClick: (e: React.MouseEvent<SVGRectElement>) => void;
  yAxisWheelRef: RefObject<SVGRectElement>;
  yAxisDrag: AxisDragHandlers;
  resetYAxis: () => void;
  xAxisWheelRef: RefObject<SVGRectElement>;
  xAxisDrag: AxisDragHandlers;
  resetX: () => void;
  visibleDrawings: TrendLineDrawing[];
  hoveredDrawingId: string | null;
  /** Dessin sélectionné : ses poignées restent visibles sans survol (un dessin tout juste posé est sélectionné). */
  selectedDrawingId?: string | null;
  indexForDate: (date: Date) => number;
  /** Les bougies du graphique : le point de départ du mouvement initial d'une figure en dépend (poignée du pivot). */
  data: Candle[];
  pixelYForDrawing: (dr: TrendLineDrawing) => number;
  /** Cadre d'un panneau (voir paneDrawings.ts) : les poignées d'un dessin de panneau s'y placent, coupées à lui. */
  paneFrame?: (axis: string | undefined) => PaneFrame | null;
  /** `channelHandle` : laquelle des poignées propres d'un canal (milieux, coins de la ligne 2) — voir ChannelHandle. */
  handleAxisHandlePointerDown: (drawingId: string, channelHandle?: ChannelHandle) => (e: React.PointerEvent<SVGCircleElement>) => void;
  handleAxisHandlePointerMove: (e: React.PointerEvent<SVGCircleElement>) => void;
  handleAxisHandlePointerUp: (e: React.PointerEvent<SVGCircleElement>) => void;
  handleEndpointPointerDown: (drawingId: string, pointIndex: number) => (e: React.PointerEvent<SVGCircleElement>) => void;
  handleEndpointPointerMove: (e: React.PointerEvent<SVGCircleElement>) => void;
  handleEndpointPointerUp: (e: React.PointerEvent<SVGCircleElement>) => void;
  measurePoints: { p1: DataPoint; p2: DataPoint } | null;
  /** Efface la mesure (même chemin que Suppr) : la croix au coin de son encart, seule sortie au doigt sur téléphone. */
  onClearMeasure?: () => void;
  /** Sélection multiple (Ctrl + glisser, Ctrl + clic) : ses dessins affichent leurs poignées, comme la sélection simple. */
  selectedDrawingIds?: string[];
  /** Rectangle du sélecteur Ctrl + glisser en cours, en pixels du graphique. */
  selectionBox?: { left: number; top: number; right: number; bottom: number } | null;
  handleMeasureHandlePointerDown: (point: "p1" | "p2") => (e: React.PointerEvent<SVGCircleElement>) => void;
  handleMeasureHandlePointerMove: (e: React.PointerEvent<SVGCircleElement>) => void;
  handleMeasureHandlePointerUp: (e: React.PointerEvent<SVGCircleElement>) => void;
  eventStacks: { i: number; events: ChartEvent[] }[];
  /** The bar under the pointer, so an event sharing that column can answer to it. Already part of
   *  the merged props `ChartPlotOverlays` passes down (see `ChartHoverBadgesProps`) — this only
   *  names it here too. */
  hoverIndex: number | null;
  dFmt: (date: Date) => string;
  setEventModalOpen: Dispatch<SetStateAction<boolean>>;
  setActiveEventStack: Dispatch<SetStateAction<{ i: number; events: ChartEvent[] } | null>>;
  /** "text"/"comment" only — see useDrawingState's own `textEntry` doc. Bundled into one object
   *  (rather than 4 separate props) purely to keep CandlestickChart.tsx's own call site to a
   *  single new line — it's already at its 1000-line cap. */
  textEntry: {
    entry: TextEntryState | null;
    setEntry: (v: TextEntryState | null) => void;
    onCommit: () => void;
    onCancel: () => void;
  };
  /** "table" only — see useDrawingState's own `editingCell` doc. Same one-object bundling as
   *  `textEntry` above, same reasoning. */
  editingCell: {
    entry: EditingCellState | null;
    setEntry: (v: EditingCellState | null) => void;
    onCommit: () => void;
    onCancel: () => void;
  };
}

type HandleCursor = "ns" | "nwse" | "nesw";

/** Curseur diagonal d'un coin de canal : ↖↘ pour le coin haut-gauche ou bas-droit, ↗↙ sinon. `otherEndX` est
 *  l'autre extrémité de la même ligne, `otherLineY` l'autre ligne à la même extrémité (en pixels). */
function cornerCursor(x: number, y: number, otherEndX: number, otherLineY: number): HandleCursor {
  return x <= otherEndX === y <= otherLineY ? "nwse" : "nesw";
}

/** A drawing's own draggable point — the small always-visible accent-ring dot every handle site
 *  below used to render directly as a single `r=5` circle, now split into that same visible dot
 *  (`pointer-events: none`, purely decorative) plus a same-position invisible sibling that alone
 *  receives every pointer event. SVG hit-tests a shape's own painted geometry, so growing the
 *  visible dot itself to make it easier to land a fingertip on would also clutter dense
 *  multi-point drawings (Fibonacci extension, pitchforks, Elliott) with bigger rings; a
 *  same-position invisible circle grows only the *hit* area, and only on a coarse (touch) pointer
 *  (see `.lq-chart__drawing-handle-hitarea` in charts-shared.css) — zero change for mouse. */
function DrawingHandle({
  cx,
  cy,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  color,
  cursor,
}: {
  cx: number;
  cy: number;
  onPointerDown: (e: React.PointerEvent<SVGCircleElement>) => void;
  onPointerMove: (e: React.PointerEvent<SVGCircleElement>) => void;
  onPointerUp: (e: React.PointerEvent<SVGCircleElement>) => void;
  /** Couleur du dessin : l'anneau de la poignée la reprend (sans elle, la couleur d'accent du thème). */
  color?: string;
  /** Curseur du geste de la poignée (canaux) : vertical pour un milieu, diagonal pour un coin. Absent : la main. */
  cursor?: HandleCursor;
}) {
  const hitClass = cursor ? `lq-chart__drawing-handle-hitarea lq-chart__drawing-handle-hitarea--${cursor}` : "lq-chart__drawing-handle-hitarea";
  return (
    <>
      <circle className={hitClass} cx={cx} cy={cy} r={5} onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} />
      <circle className="lq-chart__drawing-handle" cx={cx} cy={cy} r={5} style={color ? { stroke: color } : undefined} />
    </>
  );
}

/** A small "you can drag this axis" hint — a double-headed arrow in a pill, invisible until the
 *  axis-drag `<rect>` immediately before it in the DOM is hovered (see
 *  `.lq-chart__axis-drag:hover ~ .lq-chart__axis-hint` in charts-shared.css; a CSS reveal, not a
 *  JS one, so it needs no pointer-tracking state of its own). Always rendered right after that
 *  rect, centered at a fixed point within its own strip (see each call site's own `cx`/`cy`). */
function AxisHintIcon({ orientation, cx, cy }: { orientation: "x" | "y"; cx: number; cy: number }) {
  return (
    <g className="lq-chart__axis-hint" transform={`translate(${cx}, ${cy})`}>
      <circle className="lq-chart__axis-hint-bg" r={10} />
      {orientation === "y" ? (
        <path className="lq-chart__axis-hint-arrow" d="M0,-5 L0,5 M0,-5 L-3,-2 M0,-5 L3,-2 M0,5 L-3,2 M0,5 L3,2" />
      ) : (
        <path className="lq-chart__axis-hint-arrow" d="M-5,0 L5,0 M-5,0 L-2,-3 M-5,0 L-2,3 M5,0 L2,-3 M5,0 L2,3" />
      )}
    </g>
  );
}

/** Pastille « M » discrète dans le coin bas de la colonne d'un axe Y réglé à la main : l'axe garde
 *  alors son échelle quand on se déplace en X. Un clic (ou le double-clic sur l'axe lui-même) le rend
 *  à l'automatique. Seulement affichée en mode manuel — rien n'encombre l'axe le reste du temps. */
function AxisManualBadge({ x, y, onReset }: { x: number; y: number; onReset: () => void }) {
  return (
    <g
      className="lq-chart__axis-manual"
      transform={`translate(${x}, ${y})`}
      role="button"
      aria-label={uiText("Échelle manuelle — double-clic pour l'automatique", "Manual scale — double-click for automatic", "Escala manual — doble clic para la automática")}
      onClick={onReset}
      onDoubleClick={onReset}
    >
      <title>Échelle manuelle — double-clic pour l'automatique</title>
      <rect className="lq-chart__axis-manual-bg" x={-7} y={-7} width={14} height={14} rx={3} />
      <text className="lq-chart__axis-manual-text" textAnchor="middle" dominantBaseline="central">
        M
      </text>
    </g>
  );
}

/** The chart's canvas (candles/volume/indicators/drawings, all pixel-drawn — see the render
 *  effect) plus the SVG layer stacked on top of it: axes, the pan/zoom overlay rect, per-pane
 *  Y-axis drag/wheel strips, drawing/measure handles, and event markers. Purely presentational —
 *  every interaction is a callback prop from useZoomAndScales/useIndicatorPaneScales/
 *  useDrawingInteractions/useChartEvents. */
export function ChartCanvasOverlay({
  canvasRef,
  crosshairCanvasRef,
  dims,
  plotBoundedHeight,
  plotHeight,
  clipId,
  zoomedPriceScale,
  priceAxisFmt,
  volumeVisible,
  volumeCollapsed,
  priceHeight,
  volumeTop,
  zoomedVolumeScale,
  vFmt,
  handlePaneYAxisPointerDown,
  handlePaneYAxisPointerMove,
  handlePaneYAxisPointerUp,
  resetPaneYAxis,
  isYAxisManual,
  volumeHeight,
  ownPaneIndicators,
  indicatorPaneTops,
  indicatorPaneHeights,
  zoomedOwnPaneScales,
  zoomedXScale,
  dateTickValues,
  dateTickFormat,
  zoomRef,
  placementMarker,
  closePulse,
  activeTool,
  handleOverlayPointerDown,
  handlePointerMove,
  handleOverlayPointerUp,
  handleOverlayClick,
  handleOverlayDoubleClick,
  yAxisWheelRef,
  yAxisDrag,
  resetYAxis,
  xAxisWheelRef,
  xAxisDrag,
  resetX,
  visibleDrawings,
  hoveredDrawingId,
  selectedDrawingId = null,
  indexForDate,
  data,
  pixelYForDrawing,
  handleAxisHandlePointerDown,
  handleAxisHandlePointerMove,
  handleAxisHandlePointerUp,
  handleEndpointPointerDown,
  handleEndpointPointerMove,
  handleEndpointPointerUp,
  measurePoints,
  onClearMeasure,
  selectedDrawingIds = EMPTY_IDS,
  selectionBox = null,
  handleMeasureHandlePointerDown,
  handleMeasureHandlePointerMove,
  handleMeasureHandlePointerUp,
  eventStacks,
  hoverIndex,
  dFmt,
  setEventModalOpen,
  setActiveEventStack,
  textEntry,
  editingCell,
  yGutter,
  paneFrame,
}: ChartCanvasOverlayProps) {
  // Échelle des prix, gardée sous un autre nom : les poignées d'un dessin de panneau prennent celle de son panneau.
  const basePriceScale = zoomedPriceScale;
  /** Cadre d'un dessin : undefined sur les prix, null quand son panneau a disparu (rien n'est affiché). */
  const frameOf = (dr: TrendLineDrawing): PaneFrame | null | undefined => (usesPaneFrame(dr) ? (paneFrame?.(drawingAxis(dr)) ?? null) : undefined);
  /** Position verticale dans le tracé d'une valeur, sur les prix ou dans le panneau `axis`. */
  const yIn = (axis: string | undefined, value: number): number => {
    const frame = axis && axis !== "price" ? paneFrame?.(axis) : null;
    return frame ? frame.offset + frame.scale(value) : basePriceScale(value);
  };
  // Colonne des axes Y : à droite (défaut) ou à gauche du tracé, axes masquables (voir ChartYAxisGutter).
  const gutter = yGutter ?? defaultYAxisGutter(dims);
  const yAxisOrientation = gutter.side === "left" ? "left" : "right";
  const yAxisTransform = gutter.side === "left" ? "translate(0, 0)" : `translate(${dims.boundedWidth}, 0)`;
  const editingCellDrawing = editingCell.entry ? visibleDrawings.find((d) => d.id === editingCell.entry!.drawingId) : undefined;
  const editingCellRect =
    editingCellDrawing && editingCell.entry
      ? tableCellRect(
          zoomedXScale(indexForDate(editingCellDrawing.x1) + 0.5),
          yIn(usesPaneFrame(editingCellDrawing) ? editingCellDrawing.valueAxis : undefined, editingCellDrawing.y1),
          zoomedXScale(indexForDate(editingCellDrawing.x2) + 0.5),
          yIn(usesPaneFrame(editingCellDrawing) ? editingCellDrawing.valueAxis : undefined, editingCellDrawing.y2),
          editingCellDrawing.tableRows ?? TABLE_DEFAULT_ROWS,
          editingCellDrawing.tableCols ?? TABLE_DEFAULT_COLS,
          editingCell.entry.cellIndex
        )
      : null;
  return (
    <>
      <canvas
        ref={canvasRef}
        className="lq-chart__canvas"
        style={{
          left: dims.margin.left,
          top: dims.margin.top,
          width: dims.boundedWidth,
          height: plotBoundedHeight,
        }}
      />
      <canvas
        ref={crosshairCanvasRef}
        className="lq-chart__canvas lq-chart__canvas--crosshair"
        aria-hidden="true"
        style={{
          left: dims.margin.left,
          top: dims.margin.top,
          width: dims.boundedWidth,
          height: plotBoundedHeight,
        }}
      />
      <svg className="lq-chart__svg" width={dims.width} height={plotHeight} role="img">
        <defs>
          <clipPath id={clipId}>
            <rect x={0} y={0} width={dims.boundedWidth} height={plotBoundedHeight} />
          </clipPath>
          <clipPath id={`${clipId}-price`}>
            <rect x={-12} y={-12} width={dims.boundedWidth + 24} height={Math.max(0, priceHeight) + 12} />
          </clipPath>
        </defs>
        <g transform={`translate(${dims.margin.left}, ${dims.margin.top})`}>
          {/* priceHeight is 0 whenever a sub-pane is fullscreened (see usePaneLayout's own
              priceHeight formula) — without this, the axis would render its ticks against a
              degenerate zero-height scale, bunching every price label at the very top. */}
          {priceHeight > 0 && gutter.priceVisible && (
            <ChartAxis
              fontKey={gutter.fontKey}
              scale={zoomedPriceScale}
              // Remonté au changement de côté : d3-axis ne pose l'ancrage du texte qu'à la création du groupe.
              key={yAxisOrientation}
              orientation={yAxisOrientation}
              transform={yAxisTransform}
              tickFormat={(v) => priceAxisFmt(Number(v))}
            />
          )}

          {/* volumeHeight is 0 whenever some *other* pane is fullscreened (see usePaneLayout's
              own volumeHeight branch) — volumeVisible alone doesn't capture that, so without this
              the axis ticks/drag-rect/divider below would still render against a degenerate
              zero-height scale. */}
          {volumeVisible && volumeHeight > 0 && (
            <>
              {!volumeCollapsed && (
                <g transform={`translate(0, ${priceHeight + volumeTop})`}>
                  {gutter.panesVisible && <ChartAxis
                    fontKey={gutter.fontKey}
                    scale={zoomedVolumeScale}
                    key={yAxisOrientation}
                    orientation={yAxisOrientation}
                    transform={yAxisTransform}
                    ticks={2}
                    tickFormat={(v) => vFmt(Number(v))}
                  />}
                  {/* Drag (or double-click to reset) the volume pane's own axis to rescale just
                      this pane vertically — same convention as the price axis's own strip,
                      independent of it and of every other pane's own rescale. */}
                  <rect
                    className="lq-chart__axis-drag lq-chart__axis-drag--y"
                    x={gutter.x}
                    y={0}
                    width={gutter.width}
                    height={volumeHeight}
                    onPointerDown={handlePaneYAxisPointerDown("volume", volumeHeight)}
                    onPointerMove={handlePaneYAxisPointerMove}
                    onPointerUp={handlePaneYAxisPointerUp}
                    onDoubleClick={() => resetPaneYAxis("volume")}
                  />
                  <AxisHintIcon orientation="y" cx={gutter.x + gutter.width / 2} cy={volumeHeight / 2} />
                  {isYAxisManual("volume") && (
                    <AxisManualBadge x={gutter.x + gutter.width - 9} y={volumeHeight - 9} onReset={() => resetPaneYAxis("volume")} />
                  )}
                </g>
              )}
              {/* Continues the canvas-drawn divider above volume (which only covers
                  [0, boundedWidth], the canvas's own extent) across the price axis's
                  tick-label column so the divider reaches the full chart width and visually
                  separates volume's own ticks from whatever's above it — priceHeight + volumeTop,
                  not always priceHeight, now that volume isn't necessarily right after price. */}
              <line
                className="lq-chart__price-volume-divider"
                x1={gutter.x}
                x2={gutter.x + gutter.width}
                y1={snapPixel(priceHeight + volumeTop)}
                y2={snapPixel(priceHeight + volumeTop)}
              />
            </>
          )}

          {/* Same pair (a few ticks + a divider extension into the price-axis label column) as
              volume above, once per "own"-pane indicator — zoomedOwnPaneScales is shared with
              the canvas draw effect so these ticks always land exactly on what's actually
              drawn, manual rescale included. A drag strip over the ticks lets that rescale
              happen in the first place, same convention as the price/volume axes. */}
          {ownPaneIndicators.map((ind, idx) => {
            const paneTop = priceHeight + indicatorPaneTops[idx];
            const paneHeight = indicatorPaneHeights[idx];
            const scale = zoomedOwnPaneScales[ind.id];
            if (!scale) return null;
            return (
              <g key={ind.id}>
                {!ind.paneCollapsed && (
                  <g transform={`translate(0, ${paneTop})`}>
                    {gutter.panesVisible && <ChartAxis
                      fontKey={gutter.fontKey}
                      scale={scale}
                      key={yAxisOrientation}
                      orientation={yAxisOrientation}
                      transform={yAxisTransform}
                      ticks={3}
                      tickFormat={paneAxisFormat(ind, scale)}
                    />}
                    <rect
                      className="lq-chart__axis-drag lq-chart__axis-drag--y"
                      x={gutter.x}
                      y={0}
                      width={gutter.width}
                      height={paneHeight}
                      onPointerDown={handlePaneYAxisPointerDown(ind.id, paneHeight)}
                      onPointerMove={handlePaneYAxisPointerMove}
                      onPointerUp={handlePaneYAxisPointerUp}
                      onDoubleClick={() => resetPaneYAxis(ind.id)}
                    />
                    <AxisHintIcon orientation="y" cx={gutter.x + gutter.width / 2} cy={paneHeight / 2} />
                    {isYAxisManual(ind.id) && (
                      <AxisManualBadge x={gutter.x + gutter.width - 9} y={paneHeight - 9} onReset={() => resetPaneYAxis(ind.id)} />
                    )}
                  </g>
                )}
                <line
                  className="lq-chart__price-volume-divider"
                  x1={gutter.x}
                  x2={gutter.x + gutter.width}
                  y1={snapPixel(paneTop)}
                  y2={snapPixel(paneTop)}
                />
              </g>
            );
          })}

          {/* Séparateur de l'axe des prix (réglage de la Toile) : un trait vertical au bord de la colonne des prix, du
              haut des panneaux au bas de l'axe du temps. Couleur et épaisseur en variables CSS (jour / nuit, Auto). */}
          {gutter.separator && gutter.width > 0 && (
            <line
              className="lq-chart__price-axis-separator"
              x1={snapPixel(gutter.side === "left" ? 0 : dims.boundedWidth)}
              x2={snapPixel(gutter.side === "left" ? 0 : dims.boundedWidth)}
              y1={0}
              y2={plotBoundedHeight}
            />
          )}
          {/* Séparateur de l'axe du temps (réglage de la Toile, affiché par défaut) : un trait horizontal au bas du tracé,
              sur toute la largeur, colonne des prix comprise. */}
          {gutter.timeSeparator && gutter.timeVisible && (
            <line
              className="lq-chart__time-axis-separator"
              x1={gutter.side === "left" ? -gutter.width : 0}
              x2={gutter.side === "left" ? dims.boundedWidth : dims.boundedWidth + gutter.width}
              y1={snapPixel(plotBoundedHeight)}
              y2={snapPixel(plotBoundedHeight)}
            />
          )}
          {gutter.timeVisible && <ChartAxis
            fontKey={gutter.fontKey}
            scale={zoomedXScale}
            orientation="bottom"
            transform={`translate(0, ${plotBoundedHeight})`}
            tickValues={dateTickValues}
            tickFormat={dateTickFormat}
          />}
          {/* The date axis's own domain line only spans [0, boundedWidth] — its own scale's
              range, i.e. the canvas/plot area — so it stopped short of the chart's actual
              right edge, leaving the price-axis label column above it without a matching
              line underneath. Same fix as the price/volume divider above: continue it across
              that column with a plain SVG line. */}
          {gutter.timeVisible && <line
            className="lq-chart__axis-line-extension"
            x1={gutter.x}
            x2={gutter.x + gutter.width}
            y1={snapPixel(plotBoundedHeight)}
            y2={snapPixel(plotBoundedHeight)}
          />}

          {/* A ripple where the close line ends, fired by `useClosePulse` each time the price
              actually moves. Drawn here rather than on the canvas because it has to keep animating
              between draws: the canvas is repainted when something changes, and a wave that only
              advanced when the chart happened to redraw would stutter. As SVG with a CSS keyframe
              it runs on the compositor and costs the chart nothing.

              Keyed by `seq` so each new price remounts the circles — restarting a CSS animation
              needs a new node, and without it a second rise in a row would draw nothing at all. */}
          {closePulse && (
            <g
              key={closePulse.seq}
              className={"lq-chart__close-pulse lq-chart__close-pulse--" + closePulse.direction}
              transform={"translate(" + closePulse.x + ", " + closePulse.y + ")"}
              aria-hidden="true"
            >
              <circle className="lq-chart__close-pulse-ring" r={0} />
              <circle className="lq-chart__close-pulse-ring lq-chart__close-pulse-ring--late" r={0} />
              <circle className="lq-chart__close-pulse-dot" r={2.5} />
            </g>
          )}

          {/* The touch placement marker (see useMobilePointPlacement) — a dot for the position
              itself, plus a dashed cross spanning the whole plot so it can be lined up against a
              candle and a price at a glance rather than by eye near the fingertip. Drawn before
              the hit rect below so it can never intercept the very gestures that move it; it is
              `pointer-events: none` in CSS as well, belt and braces. */}
          {placementMarker && (
            <g className="lq-chart__placement" aria-hidden="true">
              <line x1={0} x2={dims.boundedWidth} y1={placementMarker.y} y2={placementMarker.y} className="lq-chart__placement-line" />
              <line x1={placementMarker.x} x2={placementMarker.x} y1={0} y2={plotBoundedHeight} className="lq-chart__placement-line" />
              <circle cx={placementMarker.x} cy={placementMarker.y} r={5} className="lq-chart__placement-dot" />
            </g>
          )}

          <rect
            ref={zoomRef}
            /* The zoom tool gets its own cursor rather than the crosshair every other tool
               shares: selecting it changed nothing on the plot, so there was no way to tell it was
               armed short of looking back at the rail. */
            className={[
              "lq-chart__overlay",
              activeTool === "zoomIn" ? "lq-chart__overlay--zooming" : activeTool && "lq-chart__overlay--drawing",
            ]
              .filter(Boolean)
              .join(" ")}
            width={dims.boundedWidth}
            height={plotBoundedHeight}
            onPointerDown={handleOverlayPointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handleOverlayPointerUp}
            onClick={handleOverlayClick}
            onDoubleClick={handleOverlayDoubleClick}
          />

          <rect
            ref={yAxisWheelRef}
            className="lq-chart__axis-drag lq-chart__axis-drag--y"
            x={gutter.x}
            y={0}
            width={gutter.width}
            height={priceHeight}
            onPointerDown={yAxisDrag.onPointerDown}
            onPointerMove={yAxisDrag.onPointerMove}
            onPointerUp={yAxisDrag.onPointerUp}
            onDoubleClick={resetYAxis}
          />
          <AxisHintIcon orientation="y" cx={gutter.x + gutter.width / 2} cy={priceHeight / 2} />
          {priceHeight > 0 && isYAxisManual("price") && (
            <AxisManualBadge x={gutter.x + gutter.width - 9} y={priceHeight - 9} onReset={resetYAxis} />
          )}
          <rect
            ref={xAxisWheelRef}
            className="lq-chart__axis-drag lq-chart__axis-drag--x"
            x={0}
            y={plotBoundedHeight}
            width={dims.boundedWidth}
            height={dims.margin.bottom}
            onPointerDown={xAxisDrag.onPointerDown}
            onPointerMove={xAxisDrag.onPointerMove}
            onPointerUp={xAxisDrag.onPointerUp}
            onDoubleClick={resetX}
          />
          <AxisHintIcon orientation="x" cx={dims.boundedWidth / 2} cy={plotBoundedHeight + dims.margin.bottom / 2} />

          {/* Rendered last (on top of the zoom/pan overlay and axis-drag strips) so the handles
              actually receive pointer events instead of the overlay swallowing them first. */}
          <g clipPath={`url(#${clipId})`}>
            {/* Ctrl + glisser : le rectangle du sélecteur, discret (accent du thème, fond très léger), sans
                intercepter le pointeur. */}
            {selectionBox && (
              <rect
                className="lq-chart__selection-box"
                x={selectionBox.left}
                y={selectionBox.top}
                width={selectionBox.right - selectionBox.left}
                height={selectionBox.bottom - selectionBox.top}
              />
            )}
            {visibleDrawings.map((dr) => {
              // Dessin d'un panneau : ses poignées sur l'échelle de son panneau, dans un cadre placé à son haut et coupé
              // à lui (voir paneDrawings.ts). Panneau disparu : aucune poignée.
              const drawingFrame = frameOf(dr);
              if (drawingFrame === null) return null;
              const zoomedPriceScale = drawingFrame ? drawingFrame.scale : basePriceScale;
              // Poignées d'un dessin des prix : coupées au panneau des prix, jamais par-dessus l'en-tête ou le tracé d'un
              // panneau d'indicateur situé dessous.
              const handles = ((): React.ReactNode => {
              const isHovered = hoveredDrawingId === dr.id || selectedDrawingId === dr.id || selectedDrawingIds.includes(dr.id);
              if (!isHovered) return null;
              // A freehand stroke can have dozens of sampled points — individually draggable
              // handles for each would be impractical clutter, so it only moves as a whole
              // (the generic whole-body drag in handlePointerMove already covers that, no
              // per-type code needed there since it shifts every point — extraPoints included —
              // by the same pixel delta regardless of how many there are).
              if (dr.lineType === "brush" || dr.lineType === "highlighter") return null;
              // Rectangle orientable, ellipse : 4 poignées — les deux bouts de l'axe (largeur et rotation) et les deux côtés
              // (épaisseur), symétriques ; la 4e n'a pas de point enregistré (voir AXIS_SHAPE_MIRROR_HANDLE_INDEX).
              if (AXIS_SHAPE_TYPES.has(dr.lineType ?? "")) {
                const a = { x: zoomedXScale(indexForDate(dr.x1) + 0.5), y: zoomedPriceScale(dr.y1) };
                const b = { x: zoomedXScale(indexForDate(dr.x2) + 0.5), y: zoomedPriceScale(dr.y2) };
                const w = dr.extraPoints?.[0];
                const half = w ? thicknessOf(a, b, { x: zoomedXScale(indexForDate(w.x) + 0.5), y: zoomedPriceScale(w.y) }) : 0;
                const [t1, t2] = thicknessHandles(a, b, half);
                const handle = (key: string, p: { x: number; y: number }, index: number) => (
                  <DrawingHandle
                    color={dr.color}
                    key={key}
                    cx={p.x}
                    cy={p.y}
                    onPointerDown={handleEndpointPointerDown(dr.id, index)}
                    onPointerMove={handleEndpointPointerMove}
                    onPointerUp={handleEndpointPointerUp}
                  />
                );
                return (
                  <g key={dr.id}>
                    {handle("a", a, 0)}
                    {handle("b", b, 1)}
                    {handle("t1", t1, 2)}
                    {handle("t2", t2, AXIS_SHAPE_MIRROR_HANDLE_INDEX)}
                  </g>
                );
              }
              // Data-driven (see onAddSymbolOverlay) — x1/y1/x2/y2 aren't real coordinates for
              // it (see its own doc comment), so there's nothing meaningful to drag by point or
              // as a whole (see handlePointerMove's own exclusion). Still hoverable/selectable/
              // deletable via Suppr and editable via double-click, same as brush above.
              if (dr.lineType === "symbolOverlay") return null;
              // Axis-constrained lines get a single handle at a fixed point along the axis
              // they don't move on (never at their data endpoints, which aren't meaningful
              // drag targets here — the whole line only has one degree of freedom).
              if (dr.lineType === "horizontal") {
                return (
                  <DrawingHandle
                    color={dr.color}
                    key={dr.id}
                    cx={dims.boundedWidth * AXIS_HANDLE_FRACTION_X}
                    cy={pixelYForDrawing(dr)}
                    onPointerDown={handleAxisHandlePointerDown(dr.id)}
                    onPointerMove={handleAxisHandlePointerMove}
                    onPointerUp={handleAxisHandlePointerUp}
                  />
                );
              }
              if (dr.lineType === "vertical") {
                return (
                  <DrawingHandle
                    color={dr.color}
                    key={dr.id}
                    cx={zoomedXScale(indexForDate(dr.x1) + 0.5)}
                    cy={plotBoundedHeight * AXIS_HANDLE_FRACTION_Y}
                    onPointerDown={handleAxisHandlePointerDown(dr.id)}
                    onPointerMove={handleAxisHandlePointerMove}
                    onPointerUp={handleAxisHandlePointerUp}
                  />
                );
              }
              // A ray's one handle sits right at its actual anchor point (unlike
              // horizontal/vertical's fixed-fraction handle) since that anchor is itself
              // meaningful and draggable in both axes.
              if (dr.lineType === "ray") {
                return (
                  <DrawingHandle
                    color={dr.color}
                    key={dr.id}
                    cx={zoomedXScale(indexForDate(dr.x1) + 0.5)}
                    cy={pixelYForDrawing(dr)}
                    onPointerDown={handleAxisHandlePointerDown(dr.id)}
                    onPointerMove={handleAxisHandlePointerMove}
                    onPointerUp={handleAxisHandlePointerUp}
                  />
                );
              }
              // An arrow marker's one handle sits at its own point, same as a ray's anchor
              // above — x2/y2 mirrors x1/y1 automatically (see handleAxisHandlePointerMove).
              // "text"/"comment"/"pin"/"flagMark"/"signpost" share the exact same single-point
              // shape (see the lineType's own doc), so they share this same handle instead of
              // falling through to the generic per-point loop below, which would otherwise draw
              // two overlapping handles at the same pixel (x1/y1 and x2/y2 both resolve to the
              // same point).
              if (["arrowUp", "arrowDown", "text", "comment", "pin", "flagMark", "signpost", "priceLabel", "emoji"].includes(dr.lineType ?? "") && !isOffsetPriceLabel(dr)) {
                return (
                  <DrawingHandle
                    color={dr.color}
                    key={dr.id}
                    cx={zoomedXScale(indexForDate(dr.x1) + 0.5)}
                    cy={zoomedPriceScale(dr.y1)}
                    onPointerDown={handleAxisHandlePointerDown(dr.id)}
                    onPointerMove={handleAxisHandlePointerMove}
                    onPointerUp={handleAxisHandlePointerUp}
                  />
                );
              }
              // Every point (x1/y1, x2/y2, and any extraPoints) gets its own independently
              // draggable handle via the same generic pointIndex-based handler — covers a
              // regular trend line/extended/fibonacci's two points and
              // fibonacciExtension/elliottCorrection/elliottImpulse's extra ones alike, with no
              // per-tool-specific handle code needed beyond channel's own 3rd (below), which
              // adjusts channelOffset instead of a raw point.
              const points = allPointsOf(dr);
              const screen = points.map((p) => ({ x: zoomedXScale(indexForDate(p.x) + 0.5), y: zoomedPriceScale(p.y) }));
              // Canaux : 6 poignées — les 4 coins (curseur diagonal, glisser libre) et le milieu de chaque
              // ligne (curseur vertical, la ligne monte ou descend parallèlement ; voir ChannelHandle).
              // "channel" n'enregistre que la ligne 1 : les coins de sa ligne 2 se déduisent du décalage.
              // Un dessin verrouillé garde ses poignées (clic = sélection) mais sans curseur de geste.
              const isChannel = dr.lineType === "channel";
              const isDisjoint = dr.lineType === "disjointChannel" && screen.length === 4;
              const gestures = (isChannel || isDisjoint) && !dr.locked;
              const offsetPx = isChannel ? zoomedPriceScale(dr.y1 + (dr.channelOffset ?? 0)) - zoomedPriceScale(dr.y1) : 0;
              // Autre extrémité de la même ligne, et coin de l'autre ligne à la même extrémité, par index de point.
              const disjointPartner = [
                [1, 3],
                [0, 2],
                [3, 1],
                [2, 0],
              ];
              const cursorOf = (i: number): HandleCursor | undefined => {
                if (!gestures) return undefined;
                if (isChannel) return cornerCursor(screen[i].x, screen[i].y, screen[1 - i].x, screen[i].y + offsetPx);
                const [sameLine, otherLine] = disjointPartner[i];
                return cornerCursor(screen[i].x, screen[i].y, screen[sameLine].x, screen[otherLine].y);
              };
              const line2 = isChannel
                ? [
                    { x: screen[0].x, y: screen[0].y + offsetPx },
                    { x: screen[1].x, y: screen[1].y + offsetPx },
                  ]
                : isDisjoint
                  ? [screen[3], screen[2]]
                  : [];
              // Figures (ETE, double / triple creux ou sommet) : une poignée de plus sur le point de départ du mouvement
              // initial (automatique ou choisi), pour le déplacer si la détection se trompe ; aucune s'il est masqué.
              const initialMove =
                PATTERN_CONTEXT_TYPES.has(dr.lineType ?? "") && !dr.initialMoveHidden ? resolveInitialMove(dr, data, indexForDate) : null;
              const channelHandle = (handle: ChannelHandle, cx: number, cy: number, cursor: HandleCursor | undefined) => (
                <DrawingHandle
                  color={dr.color}
                  key={handle}
                  cx={cx}
                  cy={cy}
                  cursor={cursor}
                  onPointerDown={handleAxisHandlePointerDown(dr.id, handle)}
                  onPointerMove={handleAxisHandlePointerMove}
                  onPointerUp={handleAxisHandlePointerUp}
                />
              );
              return (
                <g key={dr.id}>
                  {screen.map((p, i) => (
                    <DrawingHandle
                      color={dr.color}
                      key={i}
                      cx={p.x}
                      cy={p.y}
                      cursor={cursorOf(i)}
                      onPointerDown={handleEndpointPointerDown(dr.id, i)}
                      onPointerMove={handleEndpointPointerMove}
                      onPointerUp={handleEndpointPointerUp}
                    />
                  ))}
                  {initialMove && (
                    <DrawingHandle
                      color={dr.color}
                      key="initial-move"
                      cx={zoomedXScale(indexForDate(initialMove.start.x) + 0.5)}
                      cy={zoomedPriceScale(initialMove.start.y)}
                      onPointerDown={handleEndpointPointerDown(dr.id, INITIAL_MOVE_HANDLE_INDEX)}
                      onPointerMove={handleEndpointPointerMove}
                      onPointerUp={handleEndpointPointerUp}
                    />
                  )}
                  {(isChannel || isDisjoint) && (
                    <>
                      {isChannel &&
                        line2.map((c, i) =>
                          channelHandle(
                            i === 0 ? "line2Start" : "line2End",
                            c.x,
                            c.y,
                            gestures ? cornerCursor(c.x, c.y, line2[1 - i].x, screen[i].y) : undefined
                          )
                        )}
                      {channelHandle("line1Mid", (screen[0].x + screen[1].x) / 2, (screen[0].y + screen[1].y) / 2, gestures ? "ns" : undefined)}
                      {channelHandle("line2Mid", (line2[0].x + line2[1].x) / 2, (line2[0].y + line2[1].y) / 2, gestures ? "ns" : undefined)}
                    </>
                  )}
                </g>
              );
            })();
              // « Déviation » : une poignée sur chacune des deux parallèles, au milieu de la ligne (ou au même x que la
              // poignée d'une ligne horizontale / l'ancre d'une demi-droite) ; la glisser change l'écart des deux côtés.
              const deviation = handles ? deviationOf(dr) : 0;
              const deviationHandles =
                deviation > 0
                  ? (() => {
                      const isFlat = dr.lineType === "horizontal" || dr.lineType === "ray";
                      const hx =
                        dr.lineType === "horizontal"
                          ? dims.boundedWidth * AXIS_HANDLE_FRACTION_X
                          : dr.lineType === "ray"
                            ? zoomedXScale(indexForDate(dr.x1) + 0.5)
                            : (zoomedXScale(indexForDate(dr.x1) + 0.5) + zoomedXScale(indexForDate(dr.x2) + 0.5)) / 2;
                      const centre = isFlat ? dr.y1 : (dr.y1 + dr.y2) / 2;
                      return [centre + deviation, centre - deviation].map((price, i) => (
                        <DrawingHandle
                          color={dr.color}
                          key={`deviation-${i}`}
                          cx={hx}
                          cy={zoomedPriceScale(price)}
                          cursor={dr.locked ? undefined : "ns"}
                          onPointerDown={handleAxisHandlePointerDown(dr.id, "deviation")}
                          onPointerMove={handleAxisHandlePointerMove}
                          onPointerUp={handleAxisHandlePointerUp}
                        />
                      ));
                    })()
                  : null;
              if (drawingFrame)
                return handles ? (
                  <svg
                    key={`handles-${dr.id}`}
                    className="lq-chart__pane-drawing-handles"
                    x={0}
                    y={drawingFrame.offset}
                    width={dims.boundedWidth}
                    height={drawingFrame.height}
                    overflow="hidden"
                  >
                    {handles}
                  </svg>
                ) : null;
              if (deviationHandles)
                return (
                  <g key={`handles-${dr.id}`} clipPath={`url(#${clipId}-price)`}>
                    {handles}
                    {deviationHandles}
                  </g>
                );
              return handles && (!dr.valueAxis || dr.valueAxis === "price") ? (
                <g key={`handles-${dr.id}`} clipPath={`url(#${clipId}-price)`}>
                  {handles}
                </g>
              ) : (
                handles
              );
            })}
            {/* The measure tool's own two points, draggable to redefine the measurement after
                the tool has already deselected itself (see the "measure" branch of
                handleOverlayClick) — always shown while a measurement exists rather than
                hover-gated like the drawing handles above, since there's only ever at most one
                measurement on screen at a time. */}
            {measurePoints && (
              <>
                <DrawingHandle
                  cx={zoomedXScale(indexForDate(measurePoints.p1.x) + 0.5)}
                  cy={zoomedPriceScale(measurePoints.p1.y)}
                  onPointerDown={handleMeasureHandlePointerDown("p1")}
                  onPointerMove={handleMeasureHandlePointerMove}
                  onPointerUp={handleMeasureHandlePointerUp}
                />
                <DrawingHandle
                  cx={zoomedXScale(indexForDate(measurePoints.p2.x) + 0.5)}
                  cy={zoomedPriceScale(measurePoints.p2.y)}
                  onPointerDown={handleMeasureHandlePointerDown("p2")}
                  onPointerMove={handleMeasureHandlePointerMove}
                  onPointerUp={handleMeasureHandlePointerUp}
                />
                {onClearMeasure && (
                  <MeasureClearButton
                    measurePoints={measurePoints}
                    x={(d) => zoomedXScale(indexForDate(d) + 0.5)}
                    y={zoomedPriceScale}
                    indexForDate={indexForDate}
                    canvas={canvasRef.current}
                    bounds={{ width: dims.boundedWidth, height: priceHeight }}
                    onClear={onClearMeasure}
                  />
                )}
              </>
            )}
          </g>

          {/* "note"/"priceNote" only, while their own live text input is open (see textEntry
              below) — the anchor-to-label line the committed drawing will have, previewed live
              since the tool itself already exits (see useDrawingInteractions' own note/priceNote
              branch) the moment this opens, so the regular activeTool-driven preview line further
              up (drawn on canvas, not here) is already gone by then. */}
          {textEntry.entry?.anchorPoint && (
            <line
              className="lq-chart__text-entry-preview-line"
              x1={zoomedXScale(indexForDate(textEntry.entry.anchorPoint.x) + 0.5)}
              y1={yIn(textEntry.entry.valueAxis, textEntry.entry.anchorPoint.y)}
              x2={zoomedXScale(indexForDate(textEntry.entry.point.x) + 0.5)}
              y2={yIn(textEntry.entry.valueAxis, textEntry.entry.point.y)}
            />
          )}

          {/* Rendered last, same reasoning as the drawing handles above — needs to sit on top
              of the pan/zoom overlay to receive the pointer events its own <title> tooltip
              (and, now, its click) depends on. Anchored to the price/volume divider (not the
              tallest/shortest visible candle) so the row stays put while panning/zooming. One
              group per `eventStacks` entry, not per raw event — several events sharing a candle
              index render as a small cascade of individually-colored/lettered circles, each
              nudged slightly up-and-right of the previous one (a fanned-out stack, like a hand
              of cards) rather than either fully overlapping into one indistinguishable blob or
              collapsing into a single generic "N" badge that hides which events are actually
              there. Capped at MAX_STACKED_EVENT_MARKERS circles, all of them real events — past
              that the cluster simply stops growing and the count beside it carries the quantity,
              so an unusually eventful bar can't make the cluster sprawl and no card has to be
              spent on saying how many there are. */}
        </g>
      </svg>
      {/* The event markers ride their own layer, above the canvas instead of under it.
          `.lq-chart__canvas` is absolutely positioned and the `<svg>` above is not, so CSS paints
          the canvas *over* the SVG — which nothing notices while the canvas is almost entirely
          transparent, and everything notices the moment replay paints an opaque cover across it:
          a marker on the last revealed bar had its right side sliced off by a cover that starts
          only half a candle away from its centre. A positioned sibling *after* the canvas paints
          above it, so a revealed marker is drawn whole.

          Its own `<svg>` rather than raising the one above: that one carries the axes, the pan
          overlay and every drawing handle, and lifting all of it over the canvas would re-layer
          far more than the markers this is about. */}
      {eventStacks.length > 0 && (
        <svg
          className="lq-chart__events-layer"
          style={{ left: dims.margin.left, top: dims.margin.top, width: dims.boundedWidth, height: plotBoundedHeight }}
        >
          <g className="lq-chart__events">
            {eventStacks.map((stack) => {
              const cx = zoomedXScale(stack.i + 0.5);
              const cy = priceHeight - EVENT_MARKER_OFFSET;
              const stacked = stack.events.length > 1;
              const shown = stack.events.slice(0, MAX_STACKED_EVENT_MARKERS);
              // The pointer is on this event's own column. Only the *same column*, not "near":
              // the badge sits under the plot and the crosshair is what the eye is following, so
              // lining up with it is the whole signal.
              const underPointer = hoverIndex === stack.i;
              const title = stacked
                ? uiText(`${stack.events.length} évènements — cliquer pour les afficher`, `${stack.events.length} events — click to show them`, `${stack.events.length} eventos — haga clic para mostrarlos`)
                : [`${dFmt(stack.events[0].date)} — ${stack.events[0].label}`, ...(stack.events[0].details ?? [])].join("\n");
              return (
                <g
                  key={stack.i}
                  className="lq-chart__event-marker"
                  transform={`translate(${cx}, ${cy})`}
                  onClick={(e) => {
                    e.stopPropagation();
                    setEventModalOpen(false);
                    setActiveEventStack({ i: stack.i, events: stack.events });
                  }}
                >
                  <title>{title}</title>
                  <line x1={0} x2={0} y1={EVENT_MARKER_RADIUS} y2={priceHeight - cy} stroke={shown[0].color} strokeDasharray="2,2" />
                  {/* The swell lives on an inner group with no transform of its own. The outer
                      one carries `translate(cx, cy)`, and CSS composes the `scale` property
                      *after* the `transform` attribute — so scaling there scaled the translation
                      too and the marker swung away from its bar by tens of pixels instead of
                      breathing in place (measured: a 55px drift). Nested, the scale is purely
                      local. The dashed line stays outside it: it runs from the marker up to the
                      plot's top edge, and stretching that is not what "breathe" means. */}
                  <g
                    className={["lq-chart__event-marker-swell", underPointer && "lq-chart__event-marker-swell--breathing"]
                      .filter(Boolean)
                      .join(" ")}
                  >
                  {/* Invisible, cluster-wide sibling that alone widens the tap target on a
                      coarse (touch) pointer — same "grow only the hit area, not the visible
                      dot" reasoning as DrawingHandle's own hitarea circle, just sized (and
                      re-centered) to cover the whole fanned-out cluster rather than a single
                      circle. The marker's onClick lives on the parent <g>; a click landing on
                      this still-painted-but-transparent circle bubbles up to it exactly like
                      one landing on any visible circle below already does. */}
                  <circle
                    className="lq-chart__event-marker-hitarea"
                    r={EVENT_MARKER_RADIUS + (shown.length - 1) * (EVENT_STACK_OFFSET / 2)}
                    cx={(shown.length - 1) * (EVENT_STACK_OFFSET / 2)}
                    cy={-(shown.length - 1) * (EVENT_STACK_OFFSET / 2)}
                  />
                  {shown.map((event, i) => {
                    // Every card is a real event now. The topmost one used to be replaced by a
                    // "+N" overflow badge, which cost a colour and said the same thing the count
                    // beside the cluster already says — in a second format, so a four-stack
                    // asserted its size twice and disagreed with itself ("+2" against "4").
                    const glyph = (event.symbol ?? event.kind.charAt(0)).slice(0, 2).toUpperCase();
                    return (
                      <g key={i} transform={`translate(${i * EVENT_STACK_OFFSET}, ${-i * EVENT_STACK_OFFSET})`}>
                        <circle r={EVENT_MARKER_RADIUS} fill={event.color} />
                        {/* dominantBaseline="central" alone renders visibly high in Chromium
                            for this glyph's own small font-size (see charts-shared.css) — a
                            manual dy nudge is the standard cross-browser fix for that
                            well-known SVG baseline quirk. */}
                        {/* `dy="0.35em"` on the default alphabetic baseline, not `dominant-baseline: central`.
                            `central` centres the *font* box — midway between ascent and descent —
                            which for an all-caps glyph sits slightly low, since the descender
                            space below the baseline is empty here. Half a cap-height above the
                            baseline is where a capital's own visual centre actually is, so this
                            centres the letter itself, and being in `em` it stays centred at any
                            font-size. The `dy="0.5"` user-unit nudge this replaces pushed the
                            glyph further down still, compounding the offset instead of fixing
                            it — and being absolute, it drifted as the font-size changed. */}
                        <text textAnchor="middle" dy="0.35em">
                          {glyph}
                        </text>
                      </g>
                    );
                  })}
                  {/* How many share this bar, once there is more than a pair. The fan already
                      shows *which* events they are, but past two the cards overlap enough that
                      counting them by eye stops being reliable — and that is exactly the moment
                      the number is worth printing. Under the cluster rather than on it: it
                      annotates the whole stack, and putting it on the topmost card would read as
                      belonging to that one event.

                      To the left, not below: the fan opens up-and-right, so the left side is the
                      one piece of clear space around the cluster — and below is where the date
                      badge sits once the crosshair is on this very column, which is exactly when
                      the count is being looked at.

                      The *total*, not how many are hidden. At two events with two cards drawn
                      nothing is hidden, and a counter reading "+0" there would be worse than no
                      counter at all — so the number answers "how many are here", which holds at
                      every size. */}
                  {stacked && (
                    <text
                      className="lq-chart__event-marker-count"
                      textAnchor="end"
                      x={-(EVENT_MARKER_RADIUS + 3)}
                      dy="0.35em"
                    >
                      {stack.events.length}
                    </text>
                  )}
                  </g>
                </g>
              );
            })}
          </g>
        </svg>
      )}
      {/* "text"/"comment"/"note"/"priceNote" — a real HTML input, not anything canvas/SVG can
          offer an editable text cursor inside of, positioned at the click that opened it (see
          useDrawingState's own textEntry) and unmounted the moment it commits or cancels; the
          drawing itself only starts existing once that happens (see drawTextAndComment.ts/
          drawNote.ts for each one's own *committed* look). Absolutely positioned against
          `.lq-chart__plot` (`.lq-chart__canvas`'s own positioning context, see charts-shared.css),
          so it needs the same margin offset the canvas already adds via its own inline
          `left`/`top` above. */}
      {textEntry.entry && (
        <input
          type="text"
          autoFocus
          className="lq-chart__text-entry-input"
          style={{
            left: dims.margin.left + zoomedXScale(indexForDate(textEntry.entry.point.x) + 0.5),
            top: dims.margin.top + yIn(textEntry.entry.valueAxis, textEntry.entry.point.y),
            // "comment"/"note"/"priceNote" all grow upward from their own anchor (a comment's
            // bubble tail points down at it; a note's own label sits above the line it's attached
            // to, see drawNote.ts) — "text" grows downward instead (see commitTextEntry's own
            // textVerticalAlign: "bottom") — so only "text" is left un-pulled.
            transform: textEntry.entry.tool === "text" ? undefined : "translateY(-100%)",
          }}
          value={textEntry.entry.value}
          placeholder={textEntryPlaceholders()[textEntry.entry.tool]}
          onChange={(e) => textEntry.entry && textEntry.setEntry({ ...textEntry.entry, value: e.target.value })}
          onBlur={textEntry.onCommit}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.stopPropagation();
              textEntry.onCancel();
            } else if (e.key === "Enter") {
              e.currentTarget.blur();
            }
          }}
        />
      )}
      {/* "table" only — sized/positioned to exactly fill the one cell being edited (see
          editingCellRect above), unlike textEntry's own input which only ever anchors to a point
          and grows with its content. */}
      {editingCell.entry && editingCellRect && (
        <input
          type="text"
          autoFocus
          className="lq-chart__table-cell-input"
          style={{
            left: dims.margin.left + editingCellRect.x,
            top: dims.margin.top + editingCellRect.y,
            width: editingCellRect.w,
            height: editingCellRect.h,
          }}
          value={editingCell.entry.value}
          onChange={(e) => editingCell.entry && editingCell.setEntry({ ...editingCell.entry, value: e.target.value })}
          onBlur={editingCell.onCommit}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.stopPropagation();
              editingCell.onCancel();
            } else if (e.key === "Enter") {
              e.currentTarget.blur();
            }
          }}
        />
      )}
    </>
  );
}
