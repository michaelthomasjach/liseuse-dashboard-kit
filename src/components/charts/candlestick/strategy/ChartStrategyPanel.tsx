import { useRef, useState } from "react";
import { useChartDimensions } from "../../internal/useChartDimensions";
import { ChevronDownIcon, ChevronUpIcon, CloseIcon, CodeIcon, DetachWindowIcon, MaximizeIcon, SettingsIcon } from "../../../icons";
import type { StrategyResult, StrategyTrade } from "../interfaces/StrategyResult.interface";
import type { StrategySettings } from "../interfaces/StrategySettings.interface";
import { StrategyEquityChart } from "./StrategyEquityChart";
import { StrategyDistributionChart } from "./StrategyDistributionChart";
import { VerticalDistributionChart, VerticalDistributionLegend } from "./VerticalDistributionChart";
import { StrategyRobustnessPanel } from "./StrategyRobustnessPanel";
import { StrategyMetricsGrid } from "./StrategyMetricsGrid";
import { StrategySettingsForm } from "./StrategySettingsForm";
import { STRATEGY_AI_PROMPTS, strategyAiPromptLabel, type StrategyAiPrompt } from "./strategyAiPrompts";
import "./ChartStrategyPanel.css";
import { uiLocale, uiText } from "../uiText";
import { formatNumber } from "../../../../theme/numberFormat";

export interface ChartStrategyPanelProps {
  scriptName: string;
  result: StrategyResult | null;
  /** The script's own error, if its last run threw. Shown here rather than left to the editor: a
   *  strategy that crashed on bar 50 and one that simply never found a signal both render as a flat
   *  line and a grid of zeros, and telling them apart is the difference between debugging the code
   *  and debugging the rules. */
  error: { message: string; line?: number } | null;
  running: boolean;
  settings: StrategySettings;
  onSettingsChange: (next: StrategySettings) => void;
  onClose: () => void;
  formatDate: (date: Date) => string;
  /** The assistant, when the host has one configured (see `CandlestickChartProps.ai`). Absent — no
   *  transport, or no `ai` prop at all — and the card does not render: a row of questions that
   *  cannot be asked is worse than no row. */
  ai?: {
    ask: (prompt: StrategyAiPrompt) => void;
    /** Which question is being answered right now, so its own chip says so and the rest wait. */
    pendingId: string | null;
  };
  /** Opens this strategy's own source in the script editor. Absent means the host has no editor to
   *  open (see `CandlestickChartProps.onEditScript`) and the button does not appear.
   *
   *  Unlike the three buttons below it, this one shows in every chrome: it acts on the strategy,
   *  not on the panel's frame, so a tester read in a modal has the same reason to reach its code as
   *  a docked one. */
  onViewCode?: () => void;
  /** Opens this same panel in a modal, and hides the docked one. Absent means the caller does not
   *  offer it, and the button does not appear. */
  onRequestFullscreen?: () => void;
  /** Tears the panel off into a real second browser window, hiding the docked one. */
  onRequestDetach?: () => void;
  /** "bare" drops the collapse/fullscreen/detach/close buttons and lets the panel fill whatever it
   *  is inside — for the modal and the detached window, which supply their own way out and their
   *  own size. The docked pane is "full". */
  chrome?: "full" | "bare";
  /** The moment on the price chart the user is pointing at or has clicked — a fill marker's own
   *  timestamp. Every chart in here calls it out, so "this trade" is one place on screen rather
   *  than something to correlate by eye across three panels. */
  markedTime?: number | null;
  /** Reports which trades the pointer is over in any of these charts, so the price chart above can
   *  point at their own fills — the return trip of `markedTime`. */
  onHoverTrades?: (trades: StrategyTrade[] | null) => void;
  /** How far from `markedTime` still counts as the same fill — half a bar, which only the chart
   *  above knows. */
  markedToleranceMs?: number;
  /** Only seeds the folded-on-a-narrow-chart default below. Everything that actually sizes a chart
   *  in here is measured from this panel's own body instead (see `bodyDims`) — taking it from a
   *  sibling laid the contents out for a width this panel did not have, leaving a strip of empty
   *  panel whenever a docked column narrowed the plot beside it. */
  initialWidth: number;
}

/** Below this the panel starts folded. The same threshold the chart's own mobile rail uses, so a
 *  layout does not change its mind about being narrow between one component and the next. */
const NARROW_PANEL_WIDTH = 640;

/** Starting height, and the floor a drag cannot go below — under this the tab bar and a chart
 *  cannot both be read, so there is nothing left to resize *to*. */
const DEFAULT_PANEL_HEIGHT = 320;
const MIN_PANEL_HEIGHT = 140;
/** What the candles above keep, whatever the drag asks for. A backtest with no chart to read it
 *  against is the one arrangement this panel must not be able to produce. */
const MIN_PLOT_HEIGHT = 120;

/** The equity curve's share of whatever height the body actually has. Derived rather than fixed so
 *  dragging the panel taller makes the curve taller — the reason to drag it in the first place —
 *  while the metrics grid below keeps its own size and scrolls, as it already did. */
function equityChartHeight(bodyHeight: number): number {
  return Math.max(110, Math.min(420, Math.round(bodyHeight * 0.52)));
}

type StrategyTab = "performance" | "distribution" | "excursions" | "robustness" | "trades" | "settings";

/** The strategy tester, docked under the chart where an oscillator pane would sit — which is where
 *  it belongs: it is read *against* the candles above it, not in a window of its own.
 *
 *  Three tabs rather than one long scroll: the equity curve and its headline numbers are what gets
 *  looked at on every run, the trade list is for when one of those numbers is surprising, and the
 *  settings are for between runs. Putting all three on screen at once would leave none of them
 *  enough room in a panel this height. */
export function ChartStrategyPanel({
  scriptName,
  result,
  error,
  running,
  settings,
  onSettingsChange,
  onClose,
  onViewCode,
  ai,
  formatDate,
  markedTime = null,
  markedToleranceMs = 0,
  onHoverTrades,
  onRequestFullscreen,
  onRequestDetach,
  chrome = "full",
  initialWidth,
}: ChartStrategyPanelProps) {
  const [tab, setTab] = useState<StrategyTab>("performance");
  // The trade the strip under the curve is pointing at, kept here rather than inside the strip
  // because it is the *curve* that has to answer it. `markedTime` cannot carry this: it is one
  // moment, and what a bar of the strip names is a period — where the trade was opened, where it
  // was closed, and how much of the run is between the two.
  const [ribbonTrade, setRibbonTrade] = useState<StrategyTrade | null>(null);
  // Folded to its header on a narrow chart. At 390px the panel is 41% of the screen, and this app's
  // whole point is trying the *chart* with a finger — opening onto a backtest that has pushed the
  // candles into the top half is the wrong first screen. Seeded from the width rather than watched:
  // it sets the default, and past that the panel is the reader's to open and close.
  const [collapsedState, setCollapsed] = useState(() => initialWidth > 0 && initialWidth < NARROW_PANEL_WIDTH);
  // Folding is a docked-pane affordance: a modal or a window of its own is already "not in the
  // way", and a collapsed one would be an empty frame.
  const collapsed = chrome === "bare" ? false : collapsedState;
  const [height, setHeight] = useState(DEFAULT_PANEL_HEIGHT);
  const sectionRef = useRef<HTMLElement | null>(null);
  // Measured on the body itself rather than passed in: it is the element the charts actually live
  // in, so it reports every reason its size changed — the drag below, a docked column opening or
  // closing beside the plot, the window resizing — with no wiring per cause. Its own box is fixed
  // by the panel's height and scrolls its content (see .lq-strategy__body), so sizing children
  // from it cannot feed back into it.
  const [bodyRef, bodyDims] = useChartDimensions({ top: 0, right: 0, bottom: 0, left: 0 });
  // `bodyDims.width` is already the body's *content* box — ResizeObserver reports it with padding
  // and any scrollbar removed — so nothing more may be subtracted. Taking another 24 off for the
  // padding drew every chart 24px narrower than the element it lives in, and since these SVGs are
  // stretched by `width: 100%` and carry no viewBox, that difference does not scale away: it shows
  // up as a strip of blank chart down the right-hand edge.
  const chartWidth = Math.max(120, bodyDims.width);
  // A second measurement, for the tabs whose content is meant to fill the panel rather than stack
  // up and scroll. An SVG has no `flex: 1` — it needs a number — so the flexible box is measured
  // and its height handed down.
  const [fillRef, fillDims] = useChartDimensions({ top: 0, right: 0, bottom: 0, left: 0 });

  /** How tall this panel may grow, given how much room there is above it right now.
   *
   *  Measured from the gap between this panel's own top and its container's, rather than from the
   *  container's height minus a guess at what else is in it: the panel sits below the whole chart
   *  row — header, plot and any docked columns — and only that gap knows what is actually up
   *  there. Whatever it is, MIN_PLOT_HEIGHT of it survives. */
  function maxHeight(currentHeight: number): number {
    const section = sectionRef.current;
    const parent = section?.parentElement;
    if (!section || !parent) return currentHeight;
    const spaceAbove = section.getBoundingClientRect().top - parent.getBoundingClientRect().top;
    return Math.max(MIN_PANEL_HEIGHT, currentHeight + (spaceAbove - MIN_PLOT_HEIGHT));
  }

  /** Drag the top edge to trade height with everything above. The ceiling is computed at grab
   *  time, so the chart keeps MIN_PLOT_HEIGHT however far the pointer travels. */
  function startResize(e: React.PointerEvent<HTMLDivElement>) {
    if (collapsed) return;
    e.preventDefault();
    const handle = e.currentTarget;
    const startY = e.clientY;
    const startHeight = sectionRef.current?.getBoundingClientRect().height ?? height;
    const max = maxHeight(startHeight);
    handle.setPointerCapture(e.pointerId);
    const onMove = (ev: PointerEvent) => {
      // Dragging up (a smaller clientY) makes the panel taller — it grows from its own top edge.
      setHeight(Math.max(MIN_PANEL_HEIGHT, Math.min(max, startHeight - (ev.clientY - startY))));
    };
    const onUp = () => {
      handle.removeEventListener("pointermove", onMove);
      handle.removeEventListener("pointerup", onUp);
      handle.removeEventListener("pointercancel", onUp);
    };
    handle.addEventListener("pointermove", onMove);
    handle.addEventListener("pointerup", onUp);
    handle.addEventListener("pointercancel", onUp);
  }

  /** The same resize from the keyboard, since a drag handle is unreachable without a pointer. */
  function onHandleKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
    e.preventDefault();
    const max = maxHeight(sectionRef.current?.getBoundingClientRect().height ?? height);
    const step = e.shiftKey ? 48 : 16;
    setHeight((h) => Math.max(MIN_PANEL_HEIGHT, Math.min(max, h + (e.key === "ArrowUp" ? step : -step))));
  }

  const metrics = result?.metrics;
  const headline = metrics ? metrics.totalPnl : 0;

  return (
    <section
      ref={sectionRef}
      className={["lq-strategy", collapsed && "lq-strategy--collapsed", chrome === "bare" && "lq-strategy--filled"].filter(Boolean).join(" ")}
      // Collapsed, the height is the header's own (see .lq-strategy--collapsed) — pinning the
      // dragged height there would leave a tall empty box under a folded title bar.
      style={collapsed || chrome === "bare" ? undefined : { height }}
    >
      {chrome === "full" && (
      <div
        className="lq-strategy__resize"
        onPointerDown={startResize}
        onKeyDown={onHandleKeyDown}
        role="separator"
        aria-orientation="horizontal"
        aria-label={uiText("Redimensionner le testeur de stratégie", "Resize the strategy tester", "Redimensionar el probador de estrategias")}
        tabIndex={collapsed ? -1 : 0}
      >
        {/* The same two-bar grip every other draggable divider in the chart shows on approach.
            Without it this was a 7px band with no mark on it at all — the drag worked, but nothing
            said it was there, which is indistinguishable from it not working. */}
        <span className="lq-chart__pane-resize-grip" aria-hidden="true" />
      </div>
      )}
      <header className="lq-strategy__header">
        {chrome === "full" && (
        <button
          type="button"
          className="lq-chart__pane-header-action"
          onClick={() => setCollapsed((c) => !c)}
          aria-label={collapsed ? uiText("Déplier le testeur de stratégie", "Expand the strategy tester", "Desplegar el probador de estrategias") : uiText("Replier le testeur de stratégie", "Collapse the strategy tester", "Plegar el probador de estrategias")}
        >
          {collapsed ? <ChevronUpIcon size={13} /> : <ChevronDownIcon size={13} />}
        </button>
        )}
        <span className="lq-strategy__title">{scriptName}</span>
        {/* The one number worth carrying in the header, so a collapsed panel still says how the
            strategy is doing. */}
        {metrics && (
          <span className={`lq-strategy__headline lq-strategy__headline--${headline >= 0 ? "up" : "down"}`} data-optional="">
            {headline >= 0 ? "+" : "−"}
            {formatNumber(Math.abs(headline), uiLocale(), { minimumFractionDigits: 2, maximumFractionDigits: 2 })} {settings.currency}
          </span>
        )}
        {running && (
          <span className="lq-strategy__status" data-optional="">
            {uiText("Exécution…", "Running…", "Ejecutando…")}
          </span>
        )}
        <nav className="lq-strategy__tabs">
          {(
            [
              ["performance", "Performance"],
              ["distribution", uiText("Distribution", "Distribution", "Distribución")],
              ["excursions", "MAE / MFE"],
              ["robustness", uiText("Robustesse", "Robustness", "Robustez")],
              ["trades", `${uiText("Trades", "Trades", "Operaciones")}${result ? ` (${result.trades.length})` : ""}`],
              ["settings", uiText("Réglages", "Settings", "Ajustes")],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={["lq-strategy__tab", tab === id && "lq-strategy__tab--active"].filter(Boolean).join(" ")}
              onClick={() => {
                setTab(id);
                setCollapsed(false);
              }}
            >
              {id === "settings" ? <SettingsIcon size={12} /> : null}
              {label}
            </button>
          ))}
        </nav>
        {onViewCode && (
          <button
            type="button"
            className="lq-chart__pane-header-action"
            onClick={onViewCode}
            aria-label={uiText("Voir le code de la stratégie", "View the strategy code", "Ver el código de la estrategia")}
            title={uiText("Voir le code de la stratégie", "View the strategy code", "Ver el código de la estrategia")}
          >
            <CodeIcon size={13} />
          </button>
        )}
        {chrome === "full" && onRequestFullscreen && (
          <button
            type="button"
            className="lq-chart__pane-header-action"
            onClick={onRequestFullscreen}
            aria-label={uiText("Ouvrir le testeur de stratégie en plein écran", "Open the strategy tester in full screen", "Abrir el probador de estrategias en pantalla completa")}
            title={uiText("Plein écran", "Full screen", "Pantalla completa")}
          >
            <MaximizeIcon size={13} />
          </button>
        )}
        {chrome === "full" && onRequestDetach && (
          <button
            type="button"
            className="lq-chart__pane-header-action"
            onClick={onRequestDetach}
            aria-label={uiText("Détacher le testeur de stratégie dans une fenêtre", "Detach the strategy tester into a window", "Separar el probador de estrategias en una ventana")}
            title={uiText("Détacher dans une fenêtre", "Detach into a window", "Separar en una ventana")}
          >
            <DetachWindowIcon size={13} />
          </button>
        )}
        {chrome === "full" && (
          <button type="button" className="lq-chart__pane-header-action" onClick={onClose} aria-label={uiText("Fermer le testeur de stratégie", "Close the strategy tester", "Cerrar el probador de estrategias")}>
            <CloseIcon size={13} />
          </button>
        )}
      </header>

      {!collapsed && (
        <div
          ref={bodyRef}
          className={[
            "lq-strategy__body",
            // These two tabs divide the panel between their parts instead of stacking and
            // scrolling; every other one keeps the ordinary flow it has always had.
            (tab === "distribution" || tab === "excursions") && "lq-strategy__body--fill",
          ]
            .filter(Boolean)
            .join(" ")}
        >
          {error && (
            <p className="lq-strategy__error">
              {uiText(
                `Le script a échoué${error.line !== undefined ? ` à la ligne ${error.line}` : ""} : ${error.message}`,
                `The script failed${error.line !== undefined ? ` on line ${error.line}` : ""}: ${error.message}`,
                `El script falló${error.line !== undefined ? ` en la línea ${error.line}` : ""}: ${error.message}`,
              )}
              {result && result.equity.length > 0
                ? uiText(
                    " — les chiffres ci-dessous ne portent donc que sur les barres rejouées avant l'erreur.",
                    " — the figures below therefore only cover the bars replayed before the error.",
                    " — por lo tanto, las cifras de abajo solo abarcan las barras reproducidas antes del error.",
                  )
                : ""}
            </p>
          )}
          {tab === "settings" ? (
            <StrategySettingsForm settings={settings} onChange={onSettingsChange} />
          ) : !result ? (
            <p className="lq-strategy__empty">
              {running
                ? uiText("Exécution de la stratégie…", "Running the strategy…", "Ejecutando la estrategia…")
                : uiText("Aucun résultat : lancez le script pour exécuter la stratégie.", "No result: run the script to execute the strategy.", "Sin resultados: ejecuta el script para ejecutar la estrategia.")}
            </p>
          ) : tab === "distribution" ? (
            <>
              <p className="lq-strategy__hint">
                {uiText(
                  "Combien de trades ont fini où. Les perdants à gauche du zéro, les gagnants à droite — la forme dit ce qu'un taux de réussite ne dit pas : 40 % de gagnants n'est pas la même stratégie selon que les pertes sont petites ou énormes. Les deux traits pointillés sont la moyenne et la médiane ; l'écart entre eux mesure à quel point un seul trade tire la moyenne.",
                  "How many trades ended where. Losers left of zero, winners to the right — the shape says what a win rate does not: 40 % winners is not the same strategy whether the losses are small or huge. The two dotted lines are the mean and the median; the gap between them measures how much a single trade pulls the mean.",
                  "Cuántas operaciones terminaron dónde. Las perdedoras a la izquierda del cero, las ganadoras a la derecha: la forma dice lo que una tasa de acierto no dice: un 40 % de ganadoras no es la misma estrategia según las pérdidas sean pequeñas o enormes. Las dos líneas punteadas son la media y la mediana; la distancia entre ellas mide cuánto tira de la media una sola operación.",
                )}
              </p>
              <div className="lq-strategy__fill" ref={fillRef}>
                <StrategyDistributionChart
                  trades={result.trades}
                  width={chartWidth}
                  height={fillDims.height}
                  markedTime={markedTime}
                  markedToleranceMs={markedToleranceMs}
                  onHoverTrades={onHoverTrades}
                />
              </div>
              <div className="lq-strategy__streaks lq-strategy__streaks--fill">
                <div className="lq-strategy__metric">
                  <span className="lq-strategy__metric-label">{uiText("Répartition", "Breakdown", "Reparto")}</span>
                  <span className="lq-strategy__metric-value">
                    {result.metrics.winningTrades} / {result.metrics.losingTrades}
                    {result.metrics.breakevenTrades > 0 ? ` / ${result.metrics.breakevenTrades}` : ""}
                  </span>
                  <span className="lq-strategy__metric-hint">
                    {uiText("gagnants / perdants", "winners / losers", "ganadoras / perdedoras")}
                    {result.metrics.breakevenTrades > 0 ? uiText(" / nuls", " / breakeven", " / neutras") : ""}
                  </span>
                </div>
                <div className="lq-strategy__metric">
                  <span className="lq-strategy__metric-label">{uiText("Rendement moyen", "Average return", "Rendimiento medio")}</span>
                  <span
                    className={`lq-strategy__metric-value lq-strategy__metric-value--${(result.metrics.averageReturnPercent ?? 0) >= 0 ? "up" : "down"}`}
                  >
                    {result.metrics.averageReturnPercent === null ? "—" : `${result.metrics.averageReturnPercent.toFixed(2)} %`}
                  </span>
                  <span className="lq-strategy__metric-hint">{uiText("par trade", "per trade", "por operación")}</span>
                </div>
                <div className="lq-strategy__metric">
                  <span className="lq-strategy__metric-label">{uiText("Rendement médian", "Median return", "Rendimiento mediano")}</span>
                  <span
                    className={`lq-strategy__metric-value lq-strategy__metric-value--${(result.metrics.medianReturnPercent ?? 0) >= 0 ? "up" : "down"}`}
                  >
                    {result.metrics.medianReturnPercent === null ? "—" : `${result.metrics.medianReturnPercent.toFixed(2)} %`}
                  </span>
                  <span className="lq-strategy__metric-hint">{uiText("le trade typique", "the typical trade", "la operación típica")}</span>
                </div>
                <div className="lq-strategy__metric">
                  <span className="lq-strategy__metric-label">{uiText("Série de gains", "Winning streak", "Racha ganadora")}</span>
                  <span className="lq-strategy__metric-value lq-strategy__metric-value--up">{result.metrics.maxConsecutiveWins}</span>
                  <span className="lq-strategy__metric-hint">{uiText("consécutifs, au mieux", "in a row, at best", "consecutivas, como máximo")}</span>
                </div>
                <div className="lq-strategy__metric">
                  <span className="lq-strategy__metric-label">{uiText("Série de pertes", "Losing streak", "Racha perdedora")}</span>
                  <span className="lq-strategy__metric-value lq-strategy__metric-value--down">{result.metrics.maxConsecutiveLosses}</span>
                  <span className="lq-strategy__metric-hint">{uiText("consécutives, au pire — ce qu'il faut tenir", "in a row, at worst — what you must sit through", "consecutivas, en el peor caso: lo que hay que aguantar")}</span>
                </div>
                <div className="lq-strategy__metric">
                  <span className="lq-strategy__metric-label">{uiText("MAE / MFE moyens", "Average MAE / MFE", "MAE / MFE medios")}</span>
                  <span className="lq-strategy__metric-value">
                    {result.metrics.averageAdverseExcursion === null
                      ? "—"
                      : `${result.metrics.averageAdverseExcursion.toFixed(2)} / ${(result.metrics.averageFavorableExcursion ?? 0).toFixed(2)}`}
                  </span>
                  <span className="lq-strategy__metric-hint">{uiText("par trade, en ", "per trade, in ", "por operación, en ")}{settings.currency}</span>
                </div>
              </div>
            </>
          ) : tab === "excursions" ? (
            <>
              <VerticalDistributionLegend />
              <div className="lq-strategy__fill" ref={fillRef}>
                <VerticalDistributionChart
                  trades={result.trades}
                  currency={settings.currency}
                  width={chartWidth}
                  height={fillDims.height}
                  markedTime={markedTime}
                  markedToleranceMs={markedToleranceMs}
                  onHoverTrades={onHoverTrades}
                />
              </div>
            </>
          ) : tab === "robustness" ? (
            <StrategyRobustnessPanel robustness={result.robustness} />
          ) : tab === "trades" ? (
            <StrategyTradesTable result={result} currency={settings.currency} formatDate={formatDate} />
          ) : (
            <>
              <StrategyEquityChart
                equity={result.equity}
                trades={result.trades}
                initialCapital={settings.initialCapital}
                currency={settings.currency}
                width={chartWidth}
                height={equityChartHeight(bodyDims.height)}
                formatDate={formatDate}
                markedTime={markedTime}
                activeTrade={ribbonTrade}
                onHoverTrades={onHoverTrades}
              />
              {result.trades.length > 0 && (
                <TradeRibbon
                  trades={result.trades}
                  currency={settings.currency}
                  formatDate={formatDate}
                  markedTime={markedTime}
                  markedToleranceMs={markedToleranceMs}
                  // Two destinations for one gesture: the price chart above, which marks the two
                  // fills, and the curve just above the strip, which shows the stretch between
                  // them.
                  onHoverTrades={(hovered) => {
                    setRibbonTrade(hovered === null ? null : (hovered[0] ?? null));
                    onHoverTrades?.(hovered);
                  }}
                />
              )}
              <StrategyMetricsGrid metrics={result.metrics} currency={settings.currency} />
              {ai && <StrategyAiCard ask={ai.ask} pendingId={ai.pendingId} />}
              {result.openPosition && (
                <p className="lq-strategy__open-position">
                  {uiText("Position encore ouverte : ", "Position still open: ", "Posición aún abierta: ")}{result.openPosition.direction === "long" ? "long" : "short"}{" "}
                  {result.openPosition.quantity.toFixed(4).replace(/\.?0+$/, "")} @ {result.openPosition.averagePrice.toFixed(2)} ·{" "}
                  <span className={result.openPosition.unrealizedProfit >= 0 ? "lq-strategy__up" : "lq-strategy__down"}>
                    {result.openPosition.unrealizedProfit >= 0 ? "+" : "−"}
                    {Math.abs(result.openPosition.unrealizedProfit).toFixed(2)} {settings.currency}
                  </span>{" "}
                  {uiText(
                    "latents — non comptés dans les statistiques ci-dessus, qui ne portent que sur les trades clôturés.",
                    "unrealized — not counted in the statistics above, which only cover closed trades.",
                    "latentes: no se cuentan en las estadísticas de arriba, que solo abarcan las operaciones cerradas.",
                  )}
                </p>
              )}
            </>
          )}
        </div>
      )}
    </section>
  );
}


/** One segment per closed trade, in order — the run's own shape at a glance: a wall of losses says
 *  "this loses steadily", a patch of them says "this broke in one regime".
 *
 *  It used to be a bare strip of colour with a number in a native tooltip, which on the black and
 *  white palette is a black bar and nothing else: the two colours that carry its whole meaning
 *  collapse into one, and no caption said what it was (exigence : « on ne sait pas à quoi elle
 *  correspond »). So it now names itself, and pointing at a segment reads the trade out in full
 *  underneath rather than waiting a second for a tooltip that only ever showed a number. Hovering
 *  also marks the same fill on the price chart above, exactly as the other charts in this panel do,
 *  which is what ties a segment to the bar it happened on.
 *
 *  A segment keeps its win/loss class regardless: on a colour palette that is the fastest read
 *  there is, and on E-ink the pattern is carried by the outline the marked/hovered segment gets. */

/** The row of questions worth asking about this backtest — click one and the assistant answers
 *  above the chart.
 *
 *  Written-out questions rather than a text box: the panel already knows what a reader of a
 *  backtest wants to know next, and a blank prompt in front of a grid of numbers is a worse
 *  starting point than five good openings. The answer deliberately lands above the chart rather
 *  than inside this card — the advice is about the candles, and reading it beside them beats
 *  reading it inside a panel that may well be scrolled away from them. */
function StrategyAiCard({ ask, pendingId }: { ask: (prompt: StrategyAiPrompt) => void; pendingId: string | null }) {
  return (
    <section className="lq-strategy__ai">
      <h4 className="lq-strategy__ai-title">{uiText("Demander à l'assistant", "Ask the assistant", "Preguntar al asistente")}</h4>
      <p className="lq-strategy__ai-hint">
        {uiText(
          "Les chiffres ci-dessus partent avec la question. La réponse s'affiche au-dessus du graphique.",
          "The figures above are sent with the question. The answer shows above the chart.",
          "Las cifras de arriba se envían con la pregunta. La respuesta aparece encima del gráfico.",
        )}
      </p>
      <div className="lq-strategy__ai-prompts">
        {STRATEGY_AI_PROMPTS.map((prompt) => (
          <button
            key={prompt.id}
            type="button"
            className={[
              "lq-strategy__ai-prompt",
              pendingId === prompt.id && "lq-strategy__ai-prompt--pending",
            ]
              .filter(Boolean)
              .join(" ")}
            // One question at a time: a second click while the first is still streaming would
            // abort it (the assistant runs one turn at a time), losing an answer the user asked
            // for in order to start one they may not have meant to.
            disabled={pendingId !== null}
            onClick={() => ask(prompt)}
          >
            {pendingId === prompt.id ? uiText("En cours…", "In progress…", "En curso…") : strategyAiPromptLabel(prompt)}
          </button>
        ))}
      </div>
    </section>
  );
}

function TradeRibbon({
  trades,
  currency,
  formatDate,
  markedTime,
  markedToleranceMs,
  onHoverTrades,
}: {
  trades: StrategyTrade[];
  currency: string;
  formatDate: (date: Date) => string;
  markedTime?: number | null;
  markedToleranceMs?: number;
  onHoverTrades?: (trades: StrategyTrade[] | null) => void;
}) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const hovered = trades.find((trade) => trade.id === hoveredId) ?? null;
  // The fill the price chart is pointing at, so the ribbon answers the crosshair as well as asking
  // it — same tolerance rule the other charts here use.
  const tolerance = markedToleranceMs ?? 0;
  const isMarked = (trade: StrategyTrade) =>
    markedTime != null &&
    (Math.abs(trade.entryTime - markedTime) <= tolerance || Math.abs(trade.exitTime - markedTime) <= tolerance);
  // What the readout shows when nothing is under the pointer: the strip's own caption, so the row
  // is never blank and never has to be discovered by hovering it.
  const readout = hovered ?? trades.find(isMarked) ?? null;

  // The tallest trade of the run, which every bar is drawn as a fraction of. Magnitude is half the
  // information here: a run of eight small wins and one huge loss is a different strategy from nine
  // even trades, and a strip of identical blocks says they are the same.
  const largest = trades.reduce((max, trade) => Math.max(max, Math.abs(trade.profit)), 0) || 1;

  return (
    <div className="lq-strategy__ribbon-block">
      <div className="lq-strategy__ribbon-caption">
        <span>{uiText("Chaque trade, du plus ancien au plus récent", "Each trade, from oldest to newest", "Cada operación, de la más antigua a la más reciente")}</span>
        <span className="lq-strategy__ribbon-legend">
          <span className="lq-strategy__ribbon-legend-up" aria-hidden="true" /> {uiText("gain au-dessus", "gain above", "ganancia arriba")}
          <span className="lq-strategy__ribbon-legend-down" aria-hidden="true" /> {uiText("perte en dessous", "loss below", "pérdida abajo")}
        </span>
      </div>
      <div
        className="lq-strategy__ribbon"
        role="img"
        aria-label={uiText(
          `${trades.length} trades clôturés, du plus ancien au plus récent, en barres au-dessus et en dessous de zéro`,
          `${trades.length} closed trades, from oldest to newest, as bars above and below zero`,
          `${trades.length} operaciones cerradas, de la más antigua a la más reciente, en barras por encima y por debajo de cero`,
        )}
        onPointerLeave={() => {
          setHoveredId(null);
          onHoverTrades?.(null);
        }}
      >
        {/* Zero. Everything above it was made, everything below it was lost — which is the whole
            reading, and it works in one ink as well as in two. The flat strip this replaces carried
            the same information *only* in colour, so on the black and white palette it carried
            none: a win and a loss were the same black block. */}
        <span className="lq-strategy__ribbon-zero" aria-hidden="true" />
        {trades.map((trade) => (
          <span
            key={trade.id}
            className={[
              "lq-strategy__ribbon-cell",
              `lq-strategy__ribbon-cell--${trade.profit >= 0 ? "up" : "down"}`,
              (trade.id === hoveredId || isMarked(trade)) && "lq-strategy__ribbon-cell--marked",
            ]
              .filter(Boolean)
              .join(" ")}
            onPointerEnter={() => {
              setHoveredId(trade.id);
              onHoverTrades?.([trade]);
            }}
          >
            <span
              className="lq-strategy__ribbon-bar"
              // A floor of 8 %: a trade worth almost nothing beside the run's biggest still has to
              // be visible, or the strip would silently under-report how many there were.
              style={{ height: `${Math.max(8, (Math.abs(trade.profit) / largest) * 100)}%` }}
              aria-hidden="true"
            />
          </span>
        ))}
      </div>
      <p className="lq-strategy__ribbon-readout">
        {readout === null ? (
          <>
            {uiText(
              "La hauteur d'une barre est le gain ou la perte du trade, rapporté au plus gros de la série. Survolez-en une pour la lire.",
              "A bar's height is the trade's gain or loss, relative to the largest of the run. Hover one to read it.",
              "La altura de una barra es la ganancia o la pérdida de la operación, respecto a la mayor de la serie. Pasa el cursor por una para leerla.",
            )}
          </>
        ) : (
          <>
            <span className="lq-strategy__ribbon-readout-index">
              Trade {trades.indexOf(readout) + 1}/{trades.length}
            </span>{" "}
            · {readout.direction === "long" ? "long" : "short"}
            {readout.entryLabel ? ` (${readout.entryLabel})` : ""} · {formatDate(new Date(readout.entryTime))} →{" "}
            {formatDate(new Date(readout.exitTime))} ·{" "}
            <span className={readout.profit >= 0 ? "lq-strategy__up" : "lq-strategy__down"}>
              {readout.profit >= 0 ? "+" : "−"}
              {Math.abs(readout.profit).toFixed(2)} {currency} ({readout.profit >= 0 ? "+" : "−"}
              {Math.abs(readout.profitPercent * 100).toFixed(2)} %)
            </span>
          </>
        )}
      </p>
    </div>
  );
}

function StrategyTradesTable({
  result,
  currency,
  formatDate,
}: {
  result: StrategyResult;
  currency: string;
  formatDate: (date: Date) => string;
}) {
  if (result.trades.length === 0) {
    return <p className="lq-strategy__empty">{uiText("Aucun trade clôturé sur la plage rejouée.", "No closed trade over the replayed range.", "Ninguna operación cerrada en el rango reproducido.")}</p>;
  }
  return (
    <div className="lq-strategy__trades">
      <div className="lq-strategy__trades-row lq-strategy__trades-row--header">
        <span>#</span>
        <span>{uiText("Sens", "Side", "Sentido")}</span>
        <span>{uiText("Entrée", "Entry", "Entrada")}</span>
        <span>{uiText("Sortie", "Exit", "Salida")}</span>
        <span>{uiText("Taille", "Size", "Tamaño")}</span>
        <span>P&L</span>
        <span>%</span>
      </div>
      {result.trades.map((trade, i) => (
        <div className="lq-strategy__trades-row" key={trade.id}>
          <span>{i + 1}</span>
          <span className={trade.direction === "long" ? "lq-strategy__up" : "lq-strategy__down"}>
            {trade.direction === "long" ? "Long" : "Short"}
          </span>
          <span title={trade.entryLabel}>
            {formatDate(new Date(trade.entryTime))} · {trade.entryPrice.toFixed(2)}
          </span>
          <span title={trade.exitLabel}>
            {formatDate(new Date(trade.exitTime))} · {trade.exitPrice.toFixed(2)}
          </span>
          <span>{trade.quantity.toFixed(4).replace(/\.?0+$/, "")}</span>
          <span className={trade.profit >= 0 ? "lq-strategy__up" : "lq-strategy__down"}>
            {trade.profit >= 0 ? "+" : "−"}
            {Math.abs(trade.profit).toFixed(2)} {currency}
          </span>
          <span className={trade.profit >= 0 ? "lq-strategy__up" : "lq-strategy__down"}>{trade.profitPercent.toFixed(2)} %</span>
        </div>
      ))}
    </div>
  );
}
