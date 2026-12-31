import { useEffect, useMemo, useRef, useState } from "react";
import * as d3 from "d3";
import type { SymbolProfileEarningsPoint } from "./workspace/SymbolProfile.interface";
import { observeElementSize } from "../../internal/observeElementSize";
import { priceFormatterFor } from "./candlestick/instrumentPrecision";
import { uiLocale, uiText } from "./candlestick/uiText";
import "./EarningsDotChart.css";

export interface EarningsDotChartProps {
  points: SymbolProfileEarningsPoint[];
  width?: number;
  height?: number;
  /** Radius of each dot, and the padding around the plot. NOT the labels: their size is fixed in
   *  CSS and deliberately so — axis text is sized by the reading distance and the interface around
   *  it, never by how big the drawing it annotates happens to be. Without this the dots stay 4px
   *  across and vanish once the drawing is three times as tall. */
  scale?: number;
  /** Lay the drawing out at whatever width its container actually has, re-measured as that
   *  changes, instead of at the fixed `width`.
   *
   *  Not the same as stretching the svg with CSS: the drawing carries a viewBox, so stretching it
   *  magnifies its own 9px axis labels by the same factor. Measuring lets it *re-lay out* at the
   *  real width — the dots spread across the whole span, the labels stay 9px. `width` is still
   *  used, as the width to draw at until the first measurement arrives. */
  fill?: boolean;
  /** Bands the quarter under the pointer: a pale ground down the full height of its column, and
   *  the readout switches to it without anything being clicked.
   *
   *  Off by default because selecting is the interaction this chart was built around — a click
   *  that sticks, reachable with a finger, which hovering is not. Banding *adds* a second, lighter
   *  way in for a pointer; it does not replace the first, and a quarter that was clicked stays
   *  selected while another is merely hovered.
   *
   *  A band rather than the selected quarter's own dashed line: the line marks one position, and
   *  what the pointer is asking about is the whole column — both dots, and which of the two sits
   *  higher. */
  highlightOnHover?: boolean;
  /** Fires as the pointer moves between quarters, with the quarter under it and its index, and
   *  with `null` on the way out.
   *
   *  Its own thing rather than a second meaning for a selection callback: hovering asks, clicking
   *  decides, and a panel that showed the hovered quarter in the place it shows the chosen one
   *  would lose the chosen one the moment the pointer crossed the drawing. */
  onQuarterHover?: (point: SymbolProfileEarningsPoint | null, index: number | null) => void;
  /** Fires when a quarter is picked, and with `null` when the same one is clicked again to clear.
   *
   *  The other half of `onQuarterHover`: hovering asks, clicking decides. A panel outside the chart
   *  that wants to follow the pointer *and* keep what was chosen needs both — it shows the hovered
   *  quarter while there is one and falls back to the chosen one when the pointer leaves, which is
   *  what stops moving the mouse away from wiping the reading the reader clicked to keep. */
  onQuarterSelect?: (point: SymbolProfileEarningsPoint | null, index: number | null) => void;
}

/** Small quarterly-EPS dot chart for `SymbolProfilePanel`'s own "Résultats" section — estimate
 *  (hollow) vs. actual (filled) per quarter, plus a light value axis on the right and each
 *  quarter's own date underneath. Not built on `Sparkline` (a continuous line/area through every
 *  point) since this is a fundamentally different shape: two independent, unconnected point
 *  series read by their fill (hollow/solid), not a trend to follow with the eye. */
export function EarningsDotChart({
  points,
  width: fixedWidth = 260,
  height = 120,
  scale = 1,
  fill = false,
  highlightOnHover = false,
  onQuarterHover,
  onQuarterSelect,
}: EarningsDotChartProps) {
  // BPA à deux décimales au format de la langue de l'interface (« 1,25 » en français), comme les cours.
  const eps = priceFormatterFor(2, uiLocale());
  // Measured rather than read off a prop when `fill` is set — see that prop's own doc. A plain
  // ResizeObserver instead of `useChartDimensions`: this needs one number, not a margin-derived
  // bounded box, and the margins here are scale-dependent and computed below.
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const [measuredWidth, setMeasuredWidth] = useState<number | null>(null);
  useEffect(() => {
    const el = wrapperRef.current;
    if (!fill || el === null) return;
    return observeElementSize(el, (entry) => {
      const next = Math.round(entry.contentRect.width);
      // Sub-pixel jitter from a flex parent would otherwise re-lay out the whole drawing on every
      // frame of an unrelated resize.
      setMeasuredWidth((current) => (current !== null && Math.abs(current - next) < 1 ? current : next));
    });
    // `points.length` too: the wrapper does not exist while there is nothing to draw (see the
    // early return below), so a chart whose points arrive after mount would otherwise never get
    // an observer at all.
  }, [fill, points.length]);
  const width = fill && measuredWidth !== null && measuredWidth > 0 ? measuredWidth : fixedWidth;

  const margin = { top: 8 * scale, right: 34 * scale, bottom: 16 * scale, left: 4 * scale };
  // Which quarter is currently being read, by index — click a dot (or its column) to select, click
  // it again to clear. State rather than hover: this is used with a finger as much as a mouse, and
  // a tooltip that needs hovering is unreachable there.
  const [selected, setSelected] = useState<number | null>(null);
  // Which quarter the pointer is over. Separate from `selected` on purpose — see
  // `onQuarterHover`'s own doc — and never set on a touch, where there is no hover to speak of.
  const [hovered, setHovered] = useState<number | null>(null);

  /** Picks a quarter, or clears it when the same one is clicked again.
   *
   *  The callback fires here and not inside the `setSelected` updater: an updater must be a pure
   *  function of the previous state, React is free to call it twice, and a second call would report
   *  the same selection to the caller twice. */
  function select(index: number) {
    const next = selected === index ? null : index;
    setSelected(next);
    onQuarterSelect?.(next === null ? null : (points[next] ?? null), next);
  }

  function hover(index: number | null) {
    if (!highlightOnHover) return;
    setHovered(index);
    onQuarterHover?.(index === null ? null : (points[index] ?? null), index);
  }

  const { x, y, ticks, columnWidth } = useMemo(() => {
    const values = points.flatMap((p) => [p.estimateEps, p.actualEps]).filter((v): v is number => v !== undefined);
    const [minValue, maxValue] = values.length > 0 ? (d3.extent(values) as [number, number]) : [0, 1];
    const lo = Math.min(0, minValue);
    const hi = maxValue === lo ? lo + 1 : maxValue;
    const xScale = d3
      .scalePoint<number>()
      .domain(points.map((_, i) => i))
      .range([margin.left, width - margin.right])
      .padding(0.5);
    const yScale = d3
      .scaleLinear()
      .domain([lo, hi])
      .nice(4)
      .range([height - margin.bottom, margin.top]);
    // One column per quarter, splitting the plot evenly — the click target below, and wide enough
    // to hit with a finger at any of the sizes this renders at.
    const plotWidth = width - margin.left - margin.right;
    return { x: xScale, y: yScale, ticks: yScale.ticks(4), columnWidth: points.length > 0 ? plotWidth / points.length : plotWidth };
  }, [points, width, height, margin.bottom, margin.left, margin.right, margin.top]);
  // Dates trop serrées pour toutes tenir (étiquettes de 9 px, ~5,4 px par caractère) : une sur deux, sur trois…,
  // en partant de la plus récente ; celle du trimestre survolé ou choisi reste toujours affichée.
  const longest = Math.max(0, ...points.map((p) => p.date.length));
  const labelStep = Math.max(1, Math.ceil((longest * 5.4 + 8) / Math.max(1, columnWidth)));
  const showLabel = (i: number) => (points.length - 1 - i) % labelStep === 0 || i === hovered || i === selected;

  if (points.length === 0) return null;

  // What the readout describes: the pointer wins while it is on the drawing, and the click's own
  // choice is what remains when it leaves. Reading the selection instead would make the readout
  // contradict the band the reader is looking at.
  const reading = hovered ?? selected;
  const active = reading !== null ? points[reading] : undefined;
  const surprise =
    active && active.estimateEps !== undefined && active.actualEps !== undefined ? active.actualEps - active.estimateEps : undefined;

  return (
    <div ref={wrapperRef} className="lq-earnings-dot-chart-wrapper">
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        className={["lq-earnings-dot-chart", fill && "lq-earnings-dot-chart--fill"].filter(Boolean).join(" ")}
        role="img"
      >
      {/* Drawn before the gridlines, not inside the quarter's own group with the dots: SVG paints
          in document order, so a band emitted with the marks would lie over the grid and cut the
          very lines the two dots are read against. */}
      {hovered !== null && (
        <rect
          x={x(hovered)! - columnWidth / 2}
          y={margin.top}
          width={columnWidth}
          height={height - margin.top - margin.bottom}
          className="lq-earnings-dot-chart__band"
        />
      )}
      {ticks.map((tick) => (
        <g key={tick}>
          <line x1={margin.left} x2={width - margin.right} y1={y(tick)} y2={y(tick)} className="lq-earnings-dot-chart__gridline" />
          <text x={width - margin.right + 6} y={y(tick)} className="lq-earnings-dot-chart__tick-label" dominantBaseline="middle">
            {eps(tick)}
          </text>
        </g>
      ))}
      {points.map((p, i) => (
        <g
          key={`${p.date}-${i}`}
          className={[
            "lq-earnings-dot-chart__quarter",
            selected === i && "lq-earnings-dot-chart__quarter--selected",
            hovered === i && "lq-earnings-dot-chart__quarter--hovered",
          ]
            .filter(Boolean)
            .join(" ")}
          onClick={() => select(i)}
          onPointerEnter={(e) => (e.pointerType === "touch" ? undefined : hover(i))}
          onPointerLeave={(e) => (e.pointerType === "touch" ? undefined : hover(null))}
        >
          {/* The whole column is the target, not the two 4px dots. A quarter is a column of the
              chart conceptually, and on a phone a dot that size cannot be hit at all. Transparent
              and drawn first, so it sits under the marks it selects. */}
          <rect
            x={x(i)! - columnWidth / 2}
            y={margin.top}
            width={columnWidth}
            height={height - margin.top - margin.bottom}
            className="lq-earnings-dot-chart__hit"
          />
          {selected === i && (
            <line x1={x(i)} x2={x(i)} y1={margin.top} y2={height - margin.bottom} className="lq-earnings-dot-chart__marker" />
          )}
          {p.estimateEps !== undefined && (
            <circle
              cx={x(i)}
              cy={y(p.estimateEps)}
              r={4 * scale}
              className="lq-earnings-dot-chart__point lq-earnings-dot-chart__point--estimate"
            />
          )}
          {p.actualEps !== undefined && (
            <circle cx={x(i)} cy={y(p.actualEps)} r={4 * scale} className="lq-earnings-dot-chart__point lq-earnings-dot-chart__point--actual" />
          )}
          {showLabel(i) && (
            <text x={x(i)} y={height - 2 * scale} className="lq-earnings-dot-chart__date-label" textAnchor="middle">
              {p.date}
            </text>
          )}
        </g>
      ))}
      </svg>
      {/* Below the drawing rather than floating over it: the panel is narrow, and a tooltip would
          cover the very dots being compared. Reserved even when nothing is selected, so selecting
          a quarter doesn't shift everything underneath it. */}
      <div className="lq-earnings-dot-chart__readout" aria-live="polite">
        {active ? (
          <>
            <span className="lq-earnings-dot-chart__readout-date">{active.date}</span>
            <span>
              {uiText("Estimé", "Estimate", "Estimado")} <strong>{active.estimateEps !== undefined ? eps(active.estimateEps) : "—"}</strong>
            </span>
            <span>
              {uiText("Réalisé", "Actual", "Real")} <strong>{active.actualEps !== undefined ? eps(active.actualEps) : "—"}</strong>
            </span>
            {surprise !== undefined && (
              <span className={surprise >= 0 ? "lq-earnings-dot-chart__surprise--up" : "lq-earnings-dot-chart__surprise--down"}>
                {surprise >= 0 ? "+" : "−"}
                {eps(Math.abs(surprise))}
              </span>
            )}
          </>
        ) : (
          <span className="lq-earnings-dot-chart__readout-hint">
            {highlightOnHover
              ? uiText("Survolez ou touchez un trimestre pour voir le détail", "Hover or tap a quarter to see the detail", "Pasa el cursor o toca un trimestre para ver el detalle")
              : uiText("Touchez un trimestre pour voir le détail", "Tap a quarter to see the detail", "Toca un trimestre para ver el detalle")}
          </span>
        )}
      </div>
    </div>
  );
}
