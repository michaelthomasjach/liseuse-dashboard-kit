import { AXIS_DATE_BADGE_HEIGHT, AXIS_DATE_STACK_STYLE } from "./axisDateBadge";
import type { Dispatch, ReactNode, SetStateAction } from "react";
import type * as d3 from "d3";
import { PlusIcon } from "../../../icons";
import { ChartEventTooltip } from "../../EventTooltip";
import { CandleDetectionHoverTip } from "./CandleDetectionHoverTip";
import { ConfluencePriceTip } from "./ConfluencePriceTip";
import { MtfInertiaPriceTip } from "./MtfInertiaPriceTip";
import { LongSignalHoverTip } from "./LongSignalHoverTip";
import type { Candle } from "../interfaces/Candle.interface";
import type { TrendLineDrawing } from "../interfaces/TrendLineDrawing.interface";
import type { ChartEvent } from "../interfaces/ChartEvent.interface";
import type { Indicator } from "../interfaces/Indicator.interface";
import type { IndicatorValue } from "../interfaces/IndicatorValue.interface";
import { indicatorAxisAnnotations } from "../axisAnnotations";
import { CROSSHAIR_ADD_INSET, LIVE_COUNTDOWN_OFFSET } from "../constants";
import { EVENT_MARKER_OFFSET, EVENT_MARKER_RADIUS, EVENT_TOOLTIP_WIDTH, EVENT_TOOLTIP_GAP } from "../eventsCatalog";
import { candleRemainingMs, formatCountdown, formatCompactNumber } from "../formatting";
import { paneValueFormatter, indicatorCatalogEntry, defaultIndicatorColor } from "../indicatorCatalog";
import { defaultYAxisGutter, type ChartStyleSettings, type ChartYAxisGutter } from "../chartStyle";
import { uiText } from "../uiText";

/** Largeur de l'étiquette de date du réticule et débord de son « + », mesurés une fois par longueur de texte.
 *
 *  La mesure (offsetWidth, getBoundingClientRect) force une mise en page de toute la page au moment du commit : faite à
 *  chaque rendu, c'est-à-dire à chaque image d'un glisser au doigt (le réticule suit le doigt), elle prenait près de la
 *  moitié du temps du fil principal sur un téléphone avec plusieurs graphiques. Les dates d'une même longueur ont
 *  presque la même largeur : la mesure est gardée tant que la longueur du texte ne change pas. */
const dateBadgeSizes = new WeakMap<HTMLElement, { key: number; w: number; extra: number }>();
function measureDateBadge(el: HTMLElement): { w: number; extra: number } {
  const key = el.textContent?.length ?? 0;
  const hit = dateBadgeSizes.get(el);
  if (hit && hit.key === key && hit.w > 0) return hit;
  const w = el.offsetWidth;
  const add = el.querySelector<HTMLElement>(".lq-chart__crosshair-add--beside");
  const extra = add ? Math.max(0, add.getBoundingClientRect().right - el.getBoundingClientRect().right) : 0;
  const size = { key, w, extra };
  dateBadgeSizes.set(el, size);
  return size;
}


export interface ChartHoverBadgesProps {
  /** Colonne des axes Y (côté, largeur, axes visibles) — voir ChartCanvasOverlay. */
  yGutter?: ChartYAxisGutter;
  /** Réglages « Échelles et lignes » : pastille du dernier prix, plus haut / plus bas, valeurs des indicateurs,
   *  compte à rebours. */
  chartStyle?: ChartStyleSettings;
  /** Dernière bougie montrée (la dernière révélée pendant un replay), pour les valeurs des indicateurs sur l'axe. */
  lastValueIndex?: number;
  hoverY: number | null;
  dims: { margin: { top: number; left: number; right: number; bottom?: number }; boundedWidth: number; width: number };
  addPriceLine: () => void;
  zoomedPriceScale: d3.ScaleLinear<number, number>;
  priceAxisFmt: (value: number) => string;
  /** The closing price to mark permanently on the price axis, and which way it moved — the badge
   *  every trading chart carries so "where is it now" needs no hovering and no reading of the last
   *  candle's own position. `null` when there is nothing to mark (no data).
   *
   *  Resolved by the caller rather than read from `data` here, for one reason that matters: under
   *  replay the last *revealed* close is the honest one, and taking `data[data.length - 1]` would
   *  print a price from candles the replay is deliberately hiding. */
  lastClose: { price: number; direction: "up" | "down" } | null;
  /** The candle colours in force, when the caller has overridden them (see
   *  `CandlestickChartProps.upColor`). `undefined` falls back to the theme's own tokens in CSS —
   *  the badge must match the candles it summarises, whichever of the two decided them. */
  upColorOverride?: string;
  downColorOverride?: string;
  hoverVolumeY: number | null;
  priceHeight: number;
  volumeTop: number;
  addVolumeLine: () => void;
  zoomedVolumeScale: d3.ScaleLinear<number, number>;
  vFmt: (value: number) => string;
  hoverIndicatorPaneId: string | null;
  hoverIndicatorPaneY: number | null;
  addIndicatorPaneLine: () => void;
  paneScaleAndOffset: (valueAxis: string | undefined) => { scale: d3.ScaleLinear<number, number>; offset: number };
  hovered: Candle | null;
  zoomedXScale: d3.ScaleLinear<number, number>;
  hoverIndex: number | null;
  /** Case et date du réticule vertical, sans borne : dans l'espace vide à droite de la dernière bougie, l'étiquette
   *  de date suit le pointeur à la date extrapolée. Par défaut, la bougie survolée. */
  crosshairIndex?: number | null;
  crosshairDate?: Date | null;
  plotBoundedHeight: number;
  dFmt: (date: Date) => string;
  addDateLine: () => void;
  livePrice: boolean;
  data: Candle[];
  clampToPriceAxis: (y: number) => number;
  now: number;
  visibleDrawings: TrendLineDrawing[];
  volumeVisible: boolean;
  pixelYForDrawing: (dr: TrendLineDrawing) => number;
  hoveredDrawingId: string | null;
  /** Fills the strategy tester is currently pointing at, from the other direction: hovering a
   *  trade down there raises a rule up here at the bar it happened on. `label` is set only when a
   *  single trade is being pointed at — a whole histogram bin's worth of fills gets rules without
   *  a pile of overlapping badges. */
  externalFills: { key: string; index: number; label?: string; direction: "up" | "down" }[];
  /** The selected drawing, whose own permanent badges are skipped here — ChartAxisAnnotations
   *  draws them instead, in the selection's own colour and alongside its date labels. Without
   *  this the two would stack at the same pixel, one under the other, for no visible reason. */
  selectedDrawingId: string | null;
  indexForDate: (date: Date) => number;
  activeEventStack: { i: number; events: ChartEvent[] } | null;
  eventModalOpen: boolean;
  /** See `CandlestickChartProps.renderEventPreview`. */
  renderEventPreview?: (event: ChartEvent) => ReactNode;
  /** See `CandlestickChartProps.onEventOpen`. */
  onEventOpen?: (event: ChartEvent, events: ChartEvent[]) => boolean | void;
  plotHeight: number;
  setEventModalOpen: Dispatch<SetStateAction<boolean>>;
  setActiveEventStack: Dispatch<SetStateAction<{ i: number; events: ChartEvent[] } | null>>;
  /** "Own"-pane indicators (RSI/MACD/…), top to bottom — for the synced value badges below. */
  ownPaneIndicators: Indicator[];
  /** Every indicator's computed values over the full data, to read a pane's value at the hovered bar. */
  indicatorValues: { indicator: Indicator; values: (IndicatorValue | null)[] }[];
}

/** Minimum vertical distance (px) between two synced badges of the same pane — about one badge height. */
const SYNCED_BADGE_GAP = 17;

/** One value badge per line of each pane (and the price/volume ones the pointer is not over), at the hovered bar. */
interface SyncedBadge {
  key: string;
  top: number;
  text: string;
}

/** Every plain-DOM badge anchored to the plot's axes: the hover price/volume/date "+" badges
 *  (add a horizontal/vertical line at the cursor), the live last-close price plus its countdown
 *  to the next candle, each active price-overlay indicator's own latest-value badge, a
 *  horizontal/ray drawing's permanent value badge (and, while hovered, a ray's own start-date
 *  badge), and the event-stack tooltip popover. Plain DOM rather than SVG/canvas because some of
 *  it (the countdown) needs to re-render on its own timer, independent of the canvas draw
 *  effect. Purely presentational; every interaction is a callback prop. */
export function ChartHoverBadges({
  hoverY,
  dims,
  addPriceLine,
  zoomedPriceScale,
  priceAxisFmt,
  lastClose,
  upColorOverride,
  downColorOverride,
  hoverVolumeY,
  priceHeight,
  volumeTop,
  addVolumeLine,
  zoomedVolumeScale,
  vFmt,
  hoverIndicatorPaneId,
  hoverIndicatorPaneY,
  addIndicatorPaneLine,
  paneScaleAndOffset,
  hovered,
  zoomedXScale,
  hoverIndex,
  crosshairIndex: crosshairIndexProp,
  crosshairDate: crosshairDateProp,
  plotBoundedHeight,
  dFmt,
  addDateLine,
  livePrice,
  data,
  clampToPriceAxis,
  now,
  visibleDrawings,
  volumeVisible,
  pixelYForDrawing,
  hoveredDrawingId,
  externalFills,
  selectedDrawingId,
  indexForDate,
  activeEventStack,
  eventModalOpen,
  renderEventPreview,
  onEventOpen,
  plotHeight,
  setEventModalOpen,
  setActiveEventStack,
  ownPaneIndicators,
  indicatorValues,
  yGutter,
  chartStyle,
  lastValueIndex,
}: ChartHoverBadgesProps) {
  const gutter = yGutter ?? defaultYAxisGutter(dims);
  const axisLeft = dims.margin.left + gutter.x;
  const sideClass = gutter.side === "left" ? " lq-chart__axis-value--left-axis" : "";
  // Crosshair synced across panes: hovering any pane at a given bar also badges the *other* panes'
  // own value at that same bar on their Y axis — the close on the price axis while the pointer is
  // in MACD, MACD's value while it is on the candles, and so on. The pane under the pointer keeps
  // its own cursor badge (with its "+"), so it is skipped here.
  const synced: SyncedBadge[] = [];
  const crosshairIndex = crosshairIndexProp ?? hoverIndex;
  const crosshairDate = crosshairDateProp ?? hovered?.date ?? null;
  // Pointeur hors des bougies (espace vide à droite) : aucune bougie sous le réticule, donc pas de valeurs à badger.
  const outsideData = crosshairIndex !== hoverIndex;
  const crosshairLeft = crosshairIndex !== null ? zoomedXScale(crosshairIndex + 0.5) : NaN;
  const crosshairVisible = crosshairLeft >= 0 && crosshairLeft <= dims.boundedWidth;
  if (hovered && hoverIndex !== null && !outsideData) {
    const inRange = (scale: d3.ScaleLinear<number, number>, y: number) => {
      const [a, b] = scale.range();
      return Number.isFinite(y) && y >= Math.min(a, b) && y <= Math.max(a, b);
    };
    if (hoverY === null && gutter.priceVisible) {
      const y = zoomedPriceScale(hovered.close);
      if (y >= 0 && y <= priceHeight) synced.push({ key: "price", top: y, text: priceAxisFmt(hovered.close) });
    }
    if (volumeVisible && gutter.panesVisible && hoverVolumeY === null && typeof hovered.volume === "number") {
      const y = zoomedVolumeScale(hovered.volume);
      if (inRange(zoomedVolumeScale, y)) synced.push({ key: "volume", top: priceHeight + volumeTop + y, text: vFmt(hovered.volume) });
    }
    // Every "own" pane — the hovered one included — badges each of its lines (MACD and signal,
    // ADX and both DIs, every series of a script pane…) at the hovered bar, value only: the pane
    // already says what it is. A histogram is the gap between two lines, not a line: skipped.
    // Les indicateurs posés sur le panneau (une SMA du RSI…) ont aussi leur étiquette : une par courbe qui croise la
    // ligne verticale.
    for (const ind of gutter.panesVisible ? ownPaneIndicators : []) {
      if (ind.paneCollapsed) continue;
      // Panneau réglé pour ne pas suivre le survol des autres (Indicator.hoverSync, faux par défaut) : ses étiquettes seulement quand on le survole lui.
      if (ind.hoverSync !== true && ind.id !== hoverIndicatorPaneId) continue;
      const members = indicatorValues.filter((e) => (e.indicator.id === ind.id || e.indicator.sourceId === ind.id) && !e.indicator.hidden);
      if (members.length === 0) continue;
      const { scale, offset } = paneScaleAndOffset(ind.id);
      const lines = members
        .flatMap((entry) =>
          indicatorAxisAnnotations(entry.indicator, entry.values, hoverIndex, undefined).y.map((l) => ({ l, key: `${entry.indicator.id}-${l.key}` }))
        )
        .filter(({ l }) => !/hist/i.test(l.label ?? "") && !/hist/i.test(l.key))
        .map(({ l, key }) => ({ l, key, y: scale(l.at) }))
        .filter(({ y }) => inRange(scale, y))
        .sort((a, b) => a.y - b.y);
      // Two lines close together would print their badges on top of each other: each is pushed
      // just below the previous one (the values stay exact, only the badge moves).
      let last = -Infinity;
      for (const { l, key, y } of lines) {
        const top = Math.max(y, last + SYNCED_BADGE_GAP);
        last = top;
        synced.push({ key, top: offset + top, text: l.text ?? (paneValueFormatter(ind) ?? formatCompactNumber)(l.at) });
      }
    }
  }
  // Where the last close sits on the current scale — `null` once it is scrolled or zoomed out of
  // the visible price range. Hidden rather than clamped to an edge: the number would stay right
  // while its position became a lie, and a badge on a price axis is read as *a height* first.
  const lastCloseY = lastClose === null ? null : zoomedPriceScale(lastClose.price);
  const lastCloseVisible = lastCloseY !== null && lastCloseY >= 0 && lastCloseY <= priceHeight && gutter.priceVisible && chartStyle?.lastPriceLabel !== false;

  // Plus haut et plus bas des bougies visibles (réglage « Étiquettes : plus haut / plus bas »).
  const highLow: { key: string; top: number; text: string }[] = [];
  if (chartStyle?.highLowLabels && gutter.priceVisible && data.length > 0 && priceHeight > 0) {
    const [d0, d1] = zoomedXScale.domain();
    const from = Math.max(0, Math.floor(d0));
    const to = Math.min(data.length - 1, lastValueIndex ?? data.length - 1, Math.ceil(d1) - 1);
    let hi = -Infinity;
    let lo = Infinity;
    for (let i = from; i <= to; i++) {
      if (data[i].high > hi) hi = data[i].high;
      if (data[i].low < lo) lo = data[i].low;
    }
    if (Number.isFinite(hi)) {
      for (const [key, v] of [["high", hi], ["low", lo]] as const) {
        const y = zoomedPriceScale(v);
        if (y >= 0 && y <= priceHeight) highLow.push({ key, top: y, text: `${key === "high" ? "H" : "B"} ${priceAxisFmt(v)}` });
      }
    }
  }

  // Dernière valeur de chaque indicateur sur son axe, dans sa couleur (réglage « Valeurs des indicateurs »).
  const indicatorLabels: { key: string; top: number; text: string; color: string; direction: "up" | "down" }[] = [];
  if (chartStyle?.indicatorAxisLabels && data.length > 0) {
    const last = Math.min(data.length - 1, lastValueIndex ?? data.length - 1);
    indicatorValues.forEach(({ indicator: ind, values }, i) => {
      if (ind.hidden || ind.paneCollapsed) return;
      const pane = indicatorCatalogEntry(ind).pane;
      if (pane === "price" ? !gutter.priceVisible : !gutter.panesVisible) return;
      const color = ind.color ?? defaultIndicatorColor(i);
      const ann = indicatorAxisAnnotations(ind, values, last, color);
      // Hausse ou baisse d'une valeur : par rapport à la même valeur sur la bougie précédente (couleurs des étiquettes).
      const prevAnn = last > 0 ? indicatorAxisAnnotations(ind, values, last - 1, color) : null;
      const { scale, offset } = paneScaleAndOffset(ann.valueAxis);
      const [a, b] = scale.range();
      for (const l of ann.y.filter((l) => !/hist/i.test(l.label ?? "") && !/hist/i.test(l.key)).slice(0, 3)) {
        const y = scale(l.at);
        if (!Number.isFinite(y) || y < Math.min(a, b) || y > Math.max(a, b)) continue;
        const fmt = ann.valueAxis === "price" ? priceAxisFmt : (paneValueFormatter(ind) ?? formatCompactNumber);
        const prev = prevAnn?.y.find((p) => p.key === l.key)?.at;
        const direction = prev === undefined || !Number.isFinite(prev) || l.at >= prev ? "up" : "down";
        indicatorLabels.push({ key: `${ind.id}-${l.key}`, top: offset + y, text: l.text ?? fmt(l.at), color, direction });
      }
    });
  }

  return (
    <>
      <LongSignalHoverTip
        hoverIndex={outsideData ? null : hoverIndex}
        hoverY={hoverY}
        data={data}
        indicatorValues={indicatorValues}
        zoomedXScale={zoomedXScale}
        zoomedPriceScale={zoomedPriceScale}
        dims={dims}
        priceHeight={priceHeight}
      />
      <ConfluencePriceTip
        pointerIndex={crosshairIndex}
        hoverY={hoverY}
        indicatorValues={indicatorValues}
        zoomedXScale={zoomedXScale}
        zoomedPriceScale={zoomedPriceScale}
        dims={dims}
        priceHeight={priceHeight}
      />
      <MtfInertiaPriceTip
        hoverIndex={outsideData ? null : hoverIndex}
        hoverY={hoverY}
        data={data}
        indicatorValues={indicatorValues}
        zoomedXScale={zoomedXScale}
        zoomedPriceScale={zoomedPriceScale}
        dims={dims}
        priceHeight={priceHeight}
      />
      <CandleDetectionHoverTip
        hoverIndex={outsideData ? null : hoverIndex}
        hoverY={hoverY}
        data={data}
        indicatorValues={indicatorValues}
        zoomedXScale={zoomedXScale}
        zoomedPriceScale={zoomedPriceScale}
        dims={dims}
        priceHeight={priceHeight}
        upColor={upColorOverride}
        downColor={downColorOverride}
      />
      {/* Before the hover badges, so a hover at the same height paints over it rather than under:
          the hovered price is what the user is asking about right now. */}
      {lastClose !== null && lastCloseVisible && (
        <div
          className={`lq-chart__axis-value lq-chart__axis-value--y lq-chart__axis-value--last lq-chart__axis-value--last-${lastClose.direction}${sideClass}`}
          style={{
            top: dims.margin.top + lastCloseY,
            left: axisLeft,
            minWidth: gutter.width,
            backgroundColor: lastClose.direction === "up" ? upColorOverride : downColorOverride,
          }}
        >
          <span className="lq-chart__axis-value-text">{priceAxisFmt(lastClose.price)}</span>
        </div>
      )}
      {indicatorLabels.map((b) => (
        <div
          key={`ind-${b.key}`}
          className={`lq-chart__axis-value lq-chart__axis-value--y lq-chart__axis-value--indicator lq-chart__axis-value--indicator-${b.direction}${sideClass}`}
          style={{ top: dims.margin.top + b.top, left: axisLeft, minWidth: gutter.width, backgroundColor: b.color }}
        >
          <span className="lq-chart__axis-value-text">{b.text}</span>
        </div>
      ))}
      {highLow.map((b) => (
        <div
          key={`hl-${b.key}`}
          className={"lq-chart__axis-value lq-chart__axis-value--y lq-chart__axis-value--high-low" + sideClass}
          style={{ top: dims.margin.top + b.top, left: axisLeft, minWidth: gutter.width }}
        >
          <span className="lq-chart__axis-value-text">{b.text}</span>
        </div>
      ))}
      {hoverY !== null && gutter.priceVisible && (
        // The badge itself is pinned flush to the axis boundary so it never bleeds into the
        // chart — only the standalone "+" button (own square, own background) is allowed to
        // Flush to the axis boundary and at least as wide as the axis gutter itself (min-width,
        // not width — a long price string must still be able to grow further right rather than
        // clip, exactly as before) so the badge reads as filling the axis, not a narrower chip
        // floating inside it. The "+" button lives inside this same flex row (stretched to its
        // full height via align-items: stretch, no border-radius/height of its own) so it reads
        // as one integrated piece — never a separate element overlapping the chart.
        <div
          className={"lq-chart__axis-value lq-chart__axis-value--y lq-chart__axis-value--cursor" + sideClass}
          style={{ top: dims.margin.top + hoverY, left: axisLeft, minWidth: gutter.width }}
        >
          <button type="button" className="lq-chart__axis-value-add" onClick={addPriceLine} aria-label={uiText("Ajouter une ligne de prix horizontale", "Add a horizontal price line", "Añadir una línea de precio horizontal")}>
            <PlusIcon size={9} />
          </button>
          <span className="lq-chart__axis-value-text">{priceAxisFmt(zoomedPriceScale.invert(hoverY))}</span>
        </div>
      )}
      {hoverVolumeY !== null && gutter.panesVisible && (
        <div
          className={"lq-chart__axis-value lq-chart__axis-value--y lq-chart__axis-value--cursor" + sideClass}
          style={{
            top: dims.margin.top + priceHeight + volumeTop + hoverVolumeY,
            left: axisLeft,
            minWidth: gutter.width,
          }}
        >
          <button type="button" className="lq-chart__axis-value-add" onClick={addVolumeLine} aria-label={uiText("Ajouter une ligne de volume horizontale", "Add a horizontal volume line", "Añadir una línea de volumen horizontal")}>
            <PlusIcon size={9} />
          </button>
          <span className="lq-chart__axis-value-text">{vFmt(zoomedVolumeScale.invert(hoverVolumeY))}</span>
        </div>
      )}
      {/* Same "+"-to-add badge as price/volume above, generalized to whichever "own"-pane
          indicator (RSI/CHOP/MACD/fundamentals) is currently hovered — hoverIndicatorPaneY is
          relative to that pane's own top (see useDrawingInteractions), so its absolute position
          needs that pane's own offset added back via paneScaleAndOffset. */}
      {hoverIndicatorPaneId !== null &&
        hoverIndicatorPaneY !== null &&
        gutter.panesVisible &&
        (() => {
          const { scale, offset } = paneScaleAndOffset(hoverIndicatorPaneId);
          return (
            <div
              className={"lq-chart__axis-value lq-chart__axis-value--y lq-chart__axis-value--cursor" + sideClass}
              style={{
                top: dims.margin.top + offset + hoverIndicatorPaneY,
                left: axisLeft,
                minWidth: gutter.width,
              }}
            >
              <button type="button" className="lq-chart__axis-value-add" onClick={addIndicatorPaneLine} aria-label={uiText("Ajouter une ligne horizontale", "Add a horizontal line", "Añadir una línea horizontal")}>
                <PlusIcon size={9} />
              </button>
              <span className="lq-chart__axis-value-text">{(() => {
                const pane = ownPaneIndicators.find((i) => i.id === hoverIndicatorPaneId);
                return ((pane && paneValueFormatter(pane)) || formatCompactNumber)(scale.invert(hoverIndicatorPaneY));
              })()}</span>
            </div>
          );
        })()}
      {synced.map((b) => (
        <div
          key={`synced-${b.key}`}
          className={"lq-chart__axis-value lq-chart__axis-value--y lq-chart__axis-value--synced lq-chart__axis-value--cursor" + sideClass}
          style={{ top: dims.margin.top + b.top, left: axisLeft, minWidth: gutter.width }}
        >
          <span className="lq-chart__axis-value-text">{b.text}</span>
        </div>
      ))}
      {hovered && crosshairVisible && crosshairDate && (
        <>
          {/* Étiquette de date du réticule : un clic pose la ligne de date verticale (curseur main au survol), et le
              « + » se range juste à sa droite, sur l'axe du temps — dans le graphique, il cachait le chevron d'un panneau
              replié en bas. Sans axe du temps affiché : le « + » seul, dans le graphique, comme avant. */}
          {gutter.timeVisible ? (
            <div
              className="lq-chart__axis-value lq-chart__axis-value--x lq-chart__axis-value--cursor lq-chart__axis-value--clickable"
              ref={(el) => {
                // L'étiquette reste dans la largeur du graphique : près d'un bord, elle se décale au lieu de déborder.
                if (!el) return;
                // Le « + » rangé à droite de l'étiquette compte aussi : il ne dépasse pas sur l'axe des prix.
                const { w, extra } = measureDateBadge(el);
                const c = Math.min(Math.max(crosshairLeft, w / 2), Math.max(w / 2, dims.boundedWidth - w / 2 - extra));
                el.style.left = `${dims.margin.left + c}px`;
              }}
              style={{ left: dims.margin.left + crosshairLeft, top: dims.margin.top + plotBoundedHeight + Math.max(0, ((dims.margin.bottom ?? 26) - AXIS_DATE_BADGE_HEIGHT) / 2), height: AXIS_DATE_BADGE_HEIGHT, paddingTop: 0, paddingBottom: 0, display: "flex", alignItems: "center", borderRadius: "4px 0 0 4px" }}
              role="button"
              tabIndex={-1}
              onClick={(e) => {
                e.stopPropagation();
                addDateLine();
              }}
              onPointerDown={(e) => e.stopPropagation()}
              title={uiText("Ajouter une ligne de date verticale", "Add a vertical date line", "Añadir una línea de fecha vertical")}
            >
              {/* Date, et l'heure en dessous (sauf minuit : bougies d'un jour et plus), en petit pour tenir dans l'axe. */}
              <span className="lq-chart__axis-value-text lq-chart__axis-value-stack" style={AXIS_DATE_STACK_STYLE}>
                {/* Ligne du haut : la date seule (« 8 déc. 2026 ») ; l'heure est sur la ligne du bas. */}
                <span>{new Intl.DateTimeFormat(document.documentElement.lang || undefined, { day: "numeric", month: "short", year: "numeric" }).format(crosshairDate)}</span>
                {(crosshairDate.getHours() !== 0 || crosshairDate.getMinutes() !== 0) && (
                  <span className="lq-chart__axis-value-time">{`${String(crosshairDate.getHours()).padStart(2, "0")}:${String(crosshairDate.getMinutes()).padStart(2, "0")}`}</span>
                )}
              </span>
              <button
                type="button"
                className="lq-chart__crosshair-add lq-chart__crosshair-add--beside"
                onClick={(e) => {
                  e.stopPropagation();
                  addDateLine();
                }}
                aria-label={uiText("Ajouter une ligne de date verticale", "Add a vertical date line", "Añadir una línea de fecha vertical")}
              >
                <PlusIcon size={9} />
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="lq-chart__crosshair-add lq-chart__crosshair-add--x"
              style={{ left: dims.margin.left + crosshairLeft, top: dims.margin.top + plotBoundedHeight - CROSSHAIR_ADD_INSET }}
              onClick={addDateLine}
              aria-label={uiText("Ajouter une ligne de date verticale", "Add a vertical date line", "Añadir una línea de fecha vertical")}
            >
              <PlusIcon size={9} />
            </button>
          )}
        </>
      )}

      {/* Live last-close price (up/down colored against the previous close) and, right below
          it, a countdown to the next candle — the dashed line itself is canvas (see the draw
          effect), this is just its own Y-axis badge plus the countdown, both plain DOM since
          the countdown needs to re-render every second independent of the canvas. The interval
          is inferred from the last two candles' own dates, not a separate prop. */}
      {livePrice &&
        priceHeight > 0 &&
        gutter.priceVisible &&
        data.length > 0 &&
        (() => {
          const lastCandle = data[data.length - 1];
          const prevCandle = data.length > 1 ? data[data.length - 2] : null;
          const up = prevCandle ? lastCandle.close >= prevCandle.close : true;
          const y = dims.margin.top + clampToPriceAxis(zoomedPriceScale(lastCandle.close));
          // Pas de la série : le plus petit écart parmi les dernières bougies, pour qu'un saut de nuit ou de week-end
          // entre les deux dernières (première bougie de la séance) ne passe pas pour l'unité de temps.
          let step = Infinity;
          for (let i = data.length - 1; i > 0 && i >= data.length - 6; i--) {
            const g = data[i].date.getTime() - data[i - 1].date.getTime();
            if (g > 0 && g < step) step = g;
          }
          const remainingMs = candleRemainingMs(lastCandle.date, Number.isFinite(step) ? new Date(lastCandle.date.getTime() - step) : null, now);
          return (
            <>
              {chartStyle?.lastPriceLabel !== false && <div
                className={"lq-chart__axis-value lq-chart__axis-value--y" + sideClass}
                style={{
                  top: y,
                  left: axisLeft,
                  minWidth: gutter.width,
                  backgroundColor: `var(${up ? "--lq-color-up" : "--lq-color-down"})`,
                }}
              >
                <span className="lq-chart__axis-value-text">{priceAxisFmt(lastCandle.close)}</span>
              </div>}
              {remainingMs !== null && chartStyle?.countdown !== false && (
                <div
                  className="lq-chart__live-countdown"
                  style={{ top: y + LIVE_COUNTDOWN_OFFSET, left: axisLeft }}
                >
                  {formatCountdown(remainingMs)}
                </div>
              )}
            </>
          );
        })()}

      {/* Where the strategy tester is pointing. A rule down the plot rather than a marker of its
          own: the fill is already drawn here, and the question this answers is *which* one. */}
      {externalFills.map((fill) => {
        const x = zoomedXScale(fill.index + 0.5);
        if (!Number.isFinite(x) || x < 0 || x > dims.boundedWidth) return null;
        return (
          <div key={fill.key}>
            <div
              className={`lq-chart__external-fill-line lq-chart__external-fill-line--${fill.direction}`}
              style={{ left: dims.margin.left + x, top: dims.margin.top, height: plotBoundedHeight }}
            />
            {fill.label !== undefined && (
              <div
                className={`lq-chart__external-fill-badge lq-chart__external-fill-badge--${fill.direction}`}
                style={{ left: dims.margin.left + x, top: dims.margin.top + 4 }}
              >
                {fill.label}
              </div>
            )}
          </div>
        );
      })}

      {/* A horizontal/ray line's own value, permanently on its own pane's axis (not just on
          hover, unlike the badges above) — same visual as the hover badge, minus its "+"
          button since there's nothing left to add. Anchored to whichever pane the line's
          `valueAxis` says (price, volume, or an own-pane indicator), same as the hover volume
          badge already does for volume specifically. Only clamped to stay within its own pane
          when that pane is price — volume/indicator ones are left unclamped, same as volume's
          badge always has been (no report of that being an issue in practice). */}
      {visibleDrawings
        .filter((dr) => (dr.lineType === "horizontal" || dr.lineType === "ray") && (dr.valueAxis !== "volume" || volumeVisible) && dr.id !== selectedDrawingId)
        .filter((dr) => (!dr.valueAxis || dr.valueAxis === "price" ? gutter.priceVisible : gutter.panesVisible))
        // Ligne des prix sortie de l'écran (au-dessus ou au-dessous de la zone visible) : son étiquette disparaît avec elle,
        // au lieu de rester collée au bord de l'axe.
        .filter((dr) => {
          if (dr.valueAxis && dr.valueAxis !== "price") return true;
          const raw = pixelYForDrawing(dr);
          return raw >= 0 && raw <= priceHeight;
        })
        .map((dr) => {
          const isPrice = !dr.valueAxis || dr.valueAxis === "price";
          const y = isPrice ? clampToPriceAxis(pixelYForDrawing(dr)) : pixelYForDrawing(dr);
          return (
            <div
              key={dr.id}
              className={"lq-chart__axis-value lq-chart__axis-value--y" + sideClass}
              style={{
                top: dims.margin.top + y,
                left: axisLeft,
                minWidth: gutter.width,
                // Le libellé prend la couleur du dessin, sélectionné ou non.
                backgroundColor: dr.color,
              }}
            >
              <span className="lq-chart__axis-value-text">{isPrice ? priceAxisFmt(dr.y1) : dr.valueAxis === "volume" ? vFmt(dr.y1) : formatCompactNumber(dr.y1)}</span>
            </div>
          );
        })}

      {/* A "ray"'s own start date, only while its line is hovered (unlike the price badge
          above, which stays up permanently) — same X-axis badge style as the hover date
          badge, anchored to the line's own x1 instead of the live cursor position. */}
      {visibleDrawings
        .filter((dr) => dr.lineType === "ray" && dr.id === hoveredDrawingId && dr.id !== selectedDrawingId)
        .map((dr) => (
          <div
            key={dr.id}
            className="lq-chart__axis-value lq-chart__axis-value--x"
            style={{ left: dims.margin.left + zoomedXScale(indexForDate(dr.x1) + 0.5), top: dims.margin.top + plotBoundedHeight, backgroundColor: dr.color }}
          >
            <span className="lq-chart__axis-value-text">{dFmt(dr.x1)}</span>
          </div>
        ))}

      {/* Anchored via left/bottom (not top) so its own content-driven height — capped at
          350px, see EventTooltip.css — never needs measuring just to keep its bottom edge
          pinned EVENT_TOOLTIP_GAP above the marker; see the component's own doc comment. Hidden
          (not unmounted-with-different-props) once the modal takes over, same as any other
          "expand" hand-off in this file. */}
      {activeEventStack &&
        !eventModalOpen &&
        (() => {
          const anchorX = dims.margin.left + zoomedXScale(activeEventStack.i + 0.5);
          const anchorY = dims.margin.top + (priceHeight - EVENT_MARKER_OFFSET);
          const tooltipWidth = Math.min(EVENT_TOOLTIP_WIDTH, dims.width);
          let left = anchorX - tooltipWidth / 2;
          left = Math.min(left, dims.width - tooltipWidth);
          left = Math.max(left, 0);
          const bottom = plotHeight - (anchorY - EVENT_MARKER_RADIUS - EVENT_TOOLTIP_GAP);
          return (
            <ChartEventTooltip
              events={activeEventStack.events}
              mode="popover"
              left={left}
              bottom={bottom}
              width={tooltipWidth}
              formatDate={dFmt}
              onExpand={() => setEventModalOpen(true)}
              renderPreview={renderEventPreview}
              // The app's own reader takes over: the popover closes and the chart's modal stays shut.
              onEventClick={
                onEventOpen
                  ? (event) => {
                      if (onEventOpen(event, activeEventStack.events) !== true) return false;
                      setActiveEventStack(null);
                      return true;
                    }
                  : undefined
              }
              onClose={() => setActiveEventStack(null)}
            />
          );
        })()}
    </>
  );
}
