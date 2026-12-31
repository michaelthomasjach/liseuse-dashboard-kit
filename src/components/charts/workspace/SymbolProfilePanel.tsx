import { useMemo, useState } from "react";
import { PriceChangeTag } from "../../finance/PriceChangeTag";
import { Sparkline } from "../Sparkline";
import { EarningsDotChart } from "../EarningsDotChart";
import { LineAreaChart } from "../LineAreaChart";
import type { ChartPoint } from "../LineAreaChart";
import { MaximizeIcon, DetachWindowIcon } from "../../icons";
import { SymbolFinancialsView } from "./SymbolFinancialsView";
import { DetachedWindow } from "../candlestick/components/DetachedWindow";
import { Modal } from "../../primitives/Modal";
import { PRICE_AXIS_WIDTH_MOBILE } from "../candlestick/constants";
import type { Candle } from "../candlestick/interfaces/Candle.interface";
import type { SymbolProfile } from "./SymbolProfile.interface";
import { getIndicatorLanguage } from "../candlestick/indicatorLanguage";
import { uiLocale, uiText } from "../candlestick/uiText";
import { instrumentPriceDecimals, priceFormatterFor } from "../candlestick/instrumentPrecision";
import { numberFormat } from "../../../theme/numberFormat";

/** Format des pourcentages du profil dans la langue de l'interface : le format par défaut de `PriceChangeTag`
 *  (« 2,40 % ») en français, « 2.40% » en anglais, « 2,40 % » en espagnol. */
function percentFormat(): ((absValue: number) => string) | undefined {
  if (getIndicatorLanguage() === "fr") return undefined;
  const nf = numberFormat(uiLocale(), { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return (v) => `${nf.format(v)}${uiText(" %", "%", " %")}`;
}

/** Décimales utiles d'une graduation, au plus `max` : 27 000 → 0, 1,065 → 3. */
function roundDecimals(value: number, max: number): number {
  for (let d = 0; d < max; d++) {
    const scaled = value * 10 ** d;
    if (Math.abs(scaled - Math.round(scaled)) < 1e-6) return d;
  }
  return max;
}

/** Libellé d'un bouton de plage (« Toute » est la seule traduite ; les autres sont des codes). */
function rangeLabel(key: string): string {
  return key === "Toute" ? uiText("Toute", "All", "Todo") : key;
}

/** The price chart's own range buttons, in the order they render. `days` is a lookback in calendar
 *  days; `"ytd"` and `"all"` are the two that can't be expressed that way. */
const PRICE_RANGES: { key: string; days: number | "ytd" | "all" }[] = [
  { key: "1D", days: 1 },
  { key: "5D", days: 5 },
  { key: "1M", days: 30 },
  { key: "3M", days: 90 },
  { key: "YTD", days: "ytd" },
  { key: "1Y", days: 365 },
  { key: "Toute", days: "all" },
];

const DEFAULT_PRICE_RANGE = "3M";

/** Measured back from the *last candle's* own date, never from `Date.now()`: a caller's history can
 *  legitimately end days ago — a market closed since Friday, a fixed dataset in a story — and
 *  counting back from today would then return an empty "1D" on data that is perfectly fine.
 *  `null` means "no cutoff", i.e. keep everything. */
function rangeCutoff(days: number | "ytd" | "all", last: Date): Date | null {
  if (days === "all") return null;
  if (days === "ytd") return new Date(last.getFullYear(), 0, 1);
  const cutoff = new Date(last);
  cutoff.setDate(cutoff.getDate() - days);
  return cutoff;
}

export interface SymbolProfilePanelProps {
  symbol: string;
  /** Last close and its change from the previous one — derived by the caller (`ChartWorkspace`)
   *  directly from the focused panel's own OHLCV data, the same single source of truth the chart
   *  itself reads, rather than living on `SymbolProfile` where it could drift out of sync with
   *  what the chart actually shows. `null` before any data is available yet. */
  price: number | null;
  change: number | null;
  changePercent: number | null;
  /** Le formateur de cours du graphique de ce symbole (sa prop `formatPrice`) : le cours et la variation du panneau
   *  s'écrivent alors exactement comme sur le graphique (« 27 467,60 »). Absent, le panneau prend la précision de
   *  l'instrument (`instrumentPriceDecimals`) au format de la langue de l'interface. */
  formatPrice?: (value: number) => string;
  /** Everything else about this symbol — entirely caller-supplied, `undefined` when the caller has
   *  nothing for the currently-focused symbol (a plain price/change readout still renders on its
   *  own in that case, see the component's own doc). */
  profile: SymbolProfile | undefined;
  /** "Plus d'actualités" — only rendered when `profile.news` has more than one item (the single
   *  most recent headline always shows on its own with no link needed). No default behavior of any
   *  kind (open a modal, navigate…) is assumed; omit the prop to just not show the link. */
  onMoreNews?: () => void;
  /** OHLCV history for this symbol, oldest first — the same array the chart itself is drawn from,
   *  of which only `date`/`close` are read here. Passing it adds a plain close-price curve with its
   *  own range buttons right under the price. Omitted (the desktop split's own case, see
   *  ChartWorkspace) it simply isn't rendered: that layout already has the real chart on screen
   *  beside this panel, so a second, smaller one of the same prices would be redundant. */
  priceHistory?: Candle[];
  /** Trailing button in the range toolbar — the same "go bigger" affordance the fullscreen toggle
   *  uses elsewhere. On the mobile layout it switches to the chart page; omit it and the button
   *  isn't rendered at all. */
  onOpenInChart?: () => void;
  /** Which surface this copy is rendered on. It decides two things that used to be one: whether
   *  there is anywhere bigger for the reader to go (the full-screen and detach buttons, the
   *  "Afficher plus de détails" link, and the modal/window those open), and whether the panel has
   *  the width to show the financial tabs at all.
   *
   *  - `"docked"` (default) — the 260px column beside the chart. Expandable; no financial tables,
   *    which that width simply cannot show.
   *  - `"expanded"` — the full-screen modal and the detached window. Already as big as it gets, so
   *    nothing to expand; financial tables, and an earnings chart drawn at real size.
   *  - `"mobile"` — the sheet that slides up over the phone layout. It is a full page in its own
   *    right, so it carries the tables too, but a phone is not the place for a 1100px earnings
   *    chart, a second full-screen modal on top of a full-screen sheet, or a detached window. */
  layout?: "docked" | "expanded" | "mobile";
}

/** The workspace side panel's own "company info" section (see `useSymbolProfileSplit`'s own doc
 *  for the resizable divider above it) — inspired by TradingView's own symbol-details panel: name/
 *  exchange, current price and change, a trailing-return grid, and a small seasonality path.
 *  Degrades gracefully with no `profile` at all (a bare price/change readout, exactly what the
 *  chart's own header already shows, still has real value on its own) rather than rendering
 *  nothing or a wall of placeholders. */
export function SymbolProfilePanel({
  symbol,
  price,
  change,
  changePercent,
  formatPrice,
  profile,
  onMoreNews,
  priceHistory,
  onOpenInChart,
  layout = "docked",
}: SymbolProfilePanelProps) {
  // The docked column is the only copy with somewhere bigger to go — see `layout`'s own doc.
  const canExpand = layout === "docked";
  const priceDecimals = instrumentPriceDecimals({ symbol: profile?.ticker ?? symbol, kind: profile?.instrumentType, price });
  // Le format du graphique (« 27 467,60 » en français, « 27,467.60 » en anglais), jamais `toFixed` (« 27467.60 »).
  const fmtPrice = formatPrice ?? priceFormatterFor(priceDecimals, uiLocale());
  const axisPrice = (v: number) => priceFormatterFor(roundDecimals(v, priceDecimals), uiLocale())(v);
  const showFinancials = layout !== "docked";
  const [priceRange, setPriceRange] = useState(DEFAULT_PRICE_RANGE);
  const [fullscreenOpen, setFullscreenOpen] = useState(false);
  const [earningsModalOpen, setEarningsModalOpen] = useState(false);
  // The details torn off into a browser window of its own, so they can sit beside the chart rather
  // than over it.
  const [detachedWindow, setDetachedWindow] = useState<Window | null>(null);

  /** Opened inside the click, never from an effect: a `window.open` that runs after the gesture has
   *  ended is treated as an unsolicited popup and blocked. */
  function detachDetails() {
    const child = window.open("", "", "width=1200,height=900");
    if (child === null) return;
    setFullscreenOpen(false);
    setDetachedWindow(child);
  }
  // Every range resolved at once rather than just the selected one — the buttons need to know
  // which of them have anything to show (a daily-candle history has exactly one point in "1D",
  // which is a flat nothing, not a curve), and there are seven cheap filters over one array here,
  // not seven charts.
  const pointsByRange = useMemo(() => {
    const byRange: Record<string, ChartPoint[]> = {};
    const last = priceHistory && priceHistory.length > 0 ? priceHistory[priceHistory.length - 1].date : null;
    if (!priceHistory || last === null) return byRange;
    for (const range of PRICE_RANGES) {
      const cutoff = rangeCutoff(range.days, last);
      byRange[range.key] = priceHistory
        .filter((candle) => cutoff === null || candle.date.getTime() >= cutoff.getTime())
        .map((candle) => ({ x: candle.date, y: candle.close }));
    }
    return byRange;
  }, [priceHistory]);
  const rangePoints = pointsByRange[priceRange] ?? [];
  const pctFormat = percentFormat();
  const detachLabel = uiText("Ouvrir les détails dans une fenêtre", "Open the details in a window", "Abrir los detalles en una ventana");
  const detachTitle = uiText("Ouvrir dans une fenêtre", "Open in a window", "Abrir en una ventana");
  const detailsTitle = uiText(`${symbol} — détails`, `${symbol} — details`, `${symbol} — detalles`);

  return (
    <div className={`lq-chart-workspace__symbol-profile lq-chart-workspace__symbol-profile--${layout}`}>
      <div className="lq-chart-workspace__symbol-profile-header">
        <div className="lq-chart-workspace__symbol-profile-name">
          <span className="lq-chart-workspace__symbol-profile-ticker">{symbol}</span>
          {(profile?.name || profile?.exchange || profile?.instrumentType) && (
            <span className="lq-chart-workspace__symbol-profile-subtitle">
              {[profile?.name, [profile?.exchange, profile?.instrumentType].filter(Boolean).join(" · ")].filter(Boolean).join(" — ")}
            </span>
          )}
        </div>
        {/* One trailing group, so the header's own `space-between` keeps the badge and the button
            together on the right rather than spreading three items across the row. */}
        <span className="lq-chart-workspace__symbol-profile-header-actions">
          {profile?.marketStatus && <span className="lq-chart-workspace__symbol-profile-status">{profile.marketStatus}</span>}
          {canExpand && (
            <button
              type="button"
              className="lq-chart-workspace__symbol-profile-expand"
              onClick={detachDetails}
              aria-label={detachLabel}
              title={detachTitle}
            >
              <DetachWindowIcon size={14} />
            </button>
          )}
          {canExpand && (
            <button
              type="button"
              className="lq-chart-workspace__symbol-profile-expand"
              onClick={() => setFullscreenOpen(true)}
              aria-label={uiText("Afficher les détails en plein écran", "Show the details in full screen", "Mostrar los detalles en pantalla completa")}
              title={uiText("Afficher les détails en plein écran", "Show the details in full screen", "Mostrar los detalles en pantalla completa")}
            >
              <MaximizeIcon size={14} />
            </button>
          )}
        </span>
      </div>

      {price !== null && (
        <div className="lq-chart-workspace__symbol-profile-price-row">
          {/* À la précision de l'instrument : EUR/USD 1.0612, USD/JPY 151.23, une action 231.40. */}
          <span className="lq-chart-workspace__symbol-profile-price">{fmtPrice(price)}</span>
          {change !== null && changePercent !== null && (
            <span className="lq-chart-workspace__symbol-profile-change">
              {change >= 0 ? "+" : "\u2212"}
              {fmtPrice(Math.abs(change))} <PriceChangeTag value={changePercent} format={pctFormat} />
            </span>
          )}
        </div>
      )}

      {/* A plain close-price curve — no volume, no grid, no legend, no tooltip chrome: this sits
          directly under the price it plots, on a phone, and everything the full chart offers is one
          tap away through the button at the end of the toolbar. Price axis on the right, matching
          CandlestickChart's own convention, so switching between the two doesn't move the numbers
          from one side to the other. `curveType="linear"` rather than the default spline: at daily
          resolution a smoothed curve invents peaks between real closes. */}
      {priceHistory && priceHistory.length > 1 && (
        <div className="lq-chart-workspace__symbol-profile-chart">
          {rangePoints.length > 1 ? (
            <LineAreaChart
              series={[{ id: symbol, label: symbol, data: rangePoints }]}
              height={140}
              // Explicit, because the defaults are wrong for this shape in both directions: they
              // reserve a left gutter for a Y axis that lives on the *right* here (which is what
              // held the curve and its date axis off the left edge), and the right gutter they do
              // reserve is sized for a legend-less inline chart, too narrow for a price label —
              // "105.00" was being cut off against the screen. The gutter that replaces it is
              // PRICE_AXIS_WIDTH_MOBILE, the very width the candle chart's own price axis uses on
              // this layout, so the two read as the same column.
              margin={{ top: 4, right: PRICE_AXIS_WIDTH_MOBILE, bottom: 18, left: 0 }}
              xType="time"
              curveType="linear"
              yAxisOrientation="right"
              // Graduations au format de la langue (« 27 000 », « 1,0650 »), pas celui de d3 par défaut (« 27,000 ») ;
              // sans les décimales nulles d'une graduation ronde, que la gouttière étroite du téléphone couperait.
              formatY={axisPrice}
              showGrid={false}
              showLegend={false}
              fullscreenToggle={false}
              showZoomReset={false}
              zoomable={false}
              xTicks={4}
              yTicks={4}
              embedded
            />
          ) : (
            <p className="lq-chart-workspace__symbol-profile-chart-empty">{uiText("Pas assez de données sur cette plage.", "Not enough data over this range.", "No hay suficientes datos en este rango.")}</p>
          )}
          <div className="lq-chart-workspace__symbol-profile-chart-toolbar">
            {PRICE_RANGES.map((range) => (
              <button
                key={range.key}
                type="button"
                className={[
                  "lq-chart-workspace__symbol-profile-range",
                  range.key === priceRange && "lq-chart-workspace__symbol-profile-range--active",
                ]
                  .filter(Boolean)
                  .join(" ")}
                // A range holding one point or none draws no line — disabled rather than left
                // tappable so the toolbar says up front what this history actually covers,
                // instead of answering with an empty chart after the fact.
                disabled={(pointsByRange[range.key]?.length ?? 0) < 2}
                onClick={() => setPriceRange(range.key)}
                aria-pressed={range.key === priceRange}
              >
                {rangeLabel(range.key)}
              </button>
            ))}
            {onOpenInChart && (
              <button
                type="button"
                className="lq-chart-workspace__symbol-profile-chart-expand"
                onClick={onOpenInChart}
                aria-label={uiText("Ouvrir dans le graphique", "Open in the chart", "Abrir en el gráfico")}
                title={uiText("Ouvrir dans le graphique", "Open in the chart", "Abrir en el gráfico")}
              >
                <MaximizeIcon size={14} />
              </button>
            )}
          </div>
        </div>
      )}

      {/* The panel's own at-a-glance sections. Two shapes, depending on whether the financial
          tabs are on screen: without them (the 260px docked column) they are simply the panel,
          one after another; with them they belong *inside* "Vue d'ensemble" instead, because a
          section that stays put while the reader switches to Dividendes reads as though the tabs
          only govern part of the page. Performance leads — it is what a reader opening a symbol
          looks at first — and the rest follows the financial overview's own key figures,
          description and ownership bars. */}
      {(() => {
        const lead = (
          <>
          {profile?.performance && profile.performance.length > 0 && (
          <div className="lq-chart-workspace__symbol-profile-section">
            <span className="lq-chart-workspace__symbol-profile-section-title">{uiText("Performance", "Performance", "Rendimiento")}</span>
            <div className="lq-chart-workspace__symbol-profile-performance-grid">
              {profile.performance.map((p) => (
                <div key={p.label} className="lq-chart-workspace__symbol-profile-performance-tile">
                  <PriceChangeTag value={p.changePercent} showIcon={false} format={pctFormat} />
                  <span className="lq-chart-workspace__symbol-profile-performance-label">{p.label}</span>
                </div>
              ))}
            </div>
          </div>
        )}
          </>
        );
        const tail = (
          <>
        {/* Suppressed when the Overview tab is already showing prose about the company: the two say
            the same thing, and printing both left the description on screen twice, a few centimetres
            apart, which reads as a rendering fault rather than as emphasis. The tab's own copy wins —
            it is the one with the "afficher plus" clamp. */}
        {profile?.description && !(showFinancials && profile.financials?.overview?.about) && (
          <p className="lq-chart-workspace__symbol-profile-description">{profile.description}</p>
        )}
        
        {profile?.sectors && profile.sectors.length > 0 && (
          <div className="lq-chart-workspace__symbol-profile-sectors">
            {profile.sectors.map((sector) => (
              <span key={sector} className="lq-chart-workspace__symbol-profile-sector-tag">
                {sector}
              </span>
            ))}
          </div>
        )}
        
        
        {profile?.seasonality && profile.seasonality.length > 1 && (
          <div className="lq-chart-workspace__symbol-profile-section">
            <span className="lq-chart-workspace__symbol-profile-section-title">{uiText("Saisonnalité", "Seasonality", "Estacionalidad")}</span>
            <Sparkline
              data={profile.seasonality.map((p) => p.value)}
              width={260}
              height={48}
              area
              colorByTrend
              className="lq-chart-workspace__symbol-profile-seasonality"
            />
          </div>
        )}
        
        {profile?.news && profile.news.length > 0 && (
          <div className="lq-chart-workspace__symbol-profile-section">
            <span className="lq-chart-workspace__symbol-profile-section-title">{uiText("Actualités", "News", "Noticias")}</span>
            <div className="lq-chart-workspace__symbol-profile-news">
              <span className="lq-chart-workspace__symbol-profile-news-time">{profile.news[0].time}</span>
              {profile.news[0].url ? (
                <a
                  href={profile.news[0].url}
                  target="_blank"
                  rel="noreferrer"
                  className="lq-chart-workspace__symbol-profile-news-headline lq-chart-workspace__symbol-profile-news-headline--link"
                >
                  {profile.news[0].headline}
                  {profile.news[0].provider && ` — ${profile.news[0].provider}`}
                </a>
              ) : (
                <span className="lq-chart-workspace__symbol-profile-news-headline">
                  {profile.news[0].headline}
                  {profile.news[0].provider && ` — ${profile.news[0].provider}`}
                </span>
              )}
            </div>
            {profile.news.length > 1 && onMoreNews && (
              <button type="button" className="lq-chart-workspace__symbol-profile-news-more" onClick={onMoreNews}>
                {uiText("Plus d'actualités ›", "More news ›", "Más noticias ›")}
              </button>
            )}
          </div>
        )}
        
        {profile?.keyStats && (
          <div className="lq-chart-workspace__symbol-profile-section">
            <span className="lq-chart-workspace__symbol-profile-section-title">{uiText("Statistiques clés", "Key statistics", "Estadísticas clave")}</span>
            <div className="lq-chart-workspace__symbol-profile-stats">
              {profile.keyStats.nextEarningsInDays !== undefined && (
                <div className="lq-chart-workspace__symbol-profile-stat-row">
                  <span className="lq-chart-workspace__symbol-profile-stat-label">{uiText("Prochain rapport de résultats", "Next earnings report", "Próximo informe de resultados")}</span>
                  <span className="lq-chart-workspace__symbol-profile-stat-value">
                    {profile.keyStats.nextEarningsInDays <= 0
                      ? uiText("Aujourd'hui", "Today", "Hoy")
                      : profile.keyStats.nextEarningsInDays === 1
                        ? uiText("Demain", "Tomorrow", "Mañana")
                        : uiText(`Dans ${profile.keyStats.nextEarningsInDays} jours`, `In ${profile.keyStats.nextEarningsInDays} days`, `En ${profile.keyStats.nextEarningsInDays} días`)}
                  </span>
                </div>
              )}
              {profile.keyStats.volume && (
                <div className="lq-chart-workspace__symbol-profile-stat-row">
                  <span className="lq-chart-workspace__symbol-profile-stat-label">{uiText("Volume", "Volume", "Volumen")}</span>
                  <span className="lq-chart-workspace__symbol-profile-stat-value">{profile.keyStats.volume}</span>
                </div>
              )}
              {profile.keyStats.averageVolume && (
                <div className="lq-chart-workspace__symbol-profile-stat-row">
                  <span className="lq-chart-workspace__symbol-profile-stat-label">{uiText("Volume moyen (30 j)", "Average volume (30 d)", "Volumen medio (30 d)")}</span>
                  <span className="lq-chart-workspace__symbol-profile-stat-value">{profile.keyStats.averageVolume}</span>
                </div>
              )}
              {profile.keyStats.marketCap && (
                <div className="lq-chart-workspace__symbol-profile-stat-row">
                  <span className="lq-chart-workspace__symbol-profile-stat-label">{uiText("Capitalisation boursière", "Market capitalization", "Capitalización bursátil")}</span>
                  <span className="lq-chart-workspace__symbol-profile-stat-value">{profile.keyStats.marketCap}</span>
                </div>
              )}
            </div>
          </div>
        )}
        
        {profile?.earnings && profile.earnings.length > 0 && (
          <div className="lq-chart-workspace__symbol-profile-section">
            <div className="lq-chart-workspace__symbol-profile-earnings-header">
              <span className="lq-chart-workspace__symbol-profile-section-title">{uiText("Résultats", "Earnings", "Resultados")}</span>
              {profile.keyStats?.nextEarningsInDays !== undefined && (
                <span className="lq-chart-workspace__symbol-profile-earnings-badge">{profile.keyStats.nextEarningsInDays}</span>
              )}
              {/* Pushed to the header's trailing edge by its own auto margin. Eight quarters in a
                  120px-tall drawing inside a narrow panel is readable but not comparable; the modal
                  is the same component with room to breathe, which is why it takes a `scale` rather
                  than just a bigger box — at three times the height, 4px dots would disappear. */}
              <button
                type="button"
                className="lq-chart-workspace__symbol-profile-earnings-expand"
                onClick={() => setEarningsModalOpen(true)}
                aria-label={uiText("Agrandir les résultats", "Enlarge the earnings", "Ampliar los resultados")}
                title={uiText("Agrandir les résultats", "Enlarge the earnings", "Ampliar los resultados")}
              >
                <MaximizeIcon size={13} />
              </button>
            </div>
            {/* `fill` in the expanded copy rather than letting CSS stretch the 260px one: the
                drawing carries a viewBox, so stretching it magnifies its own 9px labels by the same
                factor — 51px in a column that wide. Measured instead, it re-lays out across the
                real width — the labels stay 9px and the dots grow with `scale`, which is exactly
                what that prop is for. Measured rather than fixed at 1100px because "expanded" is
                two different widths: a fullscreen modal and a detached window's 1200px page, and a
                fixed number could only ever be right for one of them. Only that layout: the mobile
                sheet is not the copy this is sized for. */}
            <EarningsDotChart
              points={profile.earnings}
              highlightOnHover
              // Mesuré aussi dans le panneau : un dessin de 260 px étiré à la largeur du panneau grossissait
              // ses dates jusqu'à les faire se chevaucher.
              {...(layout === "expanded" ? { height: 340, scale: 2, fill: true } : { fill: true })}
            />
            {/* Under the chart rather than in the header: the header's own icons are for people who
                already know what they do, and this is the one action a reader arrives at by reading
                downward. Only on the docked copy — inside the modal there is nothing further to
                open. */}
            {canExpand && (
              <button type="button" className="lq-chart-workspace__symbol-profile-more" onClick={() => setFullscreenOpen(true)}>
                {uiText("Afficher plus de détails", "Show more details", "Mostrar más detalles")}
              </button>
            )}
          </div>
        )}
          </>
        );
        if (showFinancials && profile?.financials) {
          return (
            <div className="lq-chart-workspace__symbol-profile-section">
              <SymbolFinancialsView financials={profile.financials} overviewLead={lead} overviewTail={tail} />
            </div>
          );
        }
        return (
          <>
            {lead}
            {tail}
          </>
        );
      })()}

      {/* The whole panel again, at the size of the screen. The same component rather than a
          bespoke big layout: everything it knows how to show is already here, and the modal's only
          job is to give it width. `layout="expanded"` on the inner one — see the prop's own doc. */}
      {canExpand && fullscreenOpen && (
        <Modal
          open
          onClose={() => setFullscreenOpen(false)}
          title={
            <span className="lq-chart-workspace__symbol-profile-modal-title">
              {detailsTitle}
              <button
                type="button"
                className="lq-chart-workspace__symbol-profile-expand"
                // The modal's own header is draggable; without this the press would start a drag
                // as well as open the window.
                onPointerDown={(e) => e.stopPropagation()}
                onClick={detachDetails}
                aria-label={detachLabel}
                title={detachTitle}
              >
                <DetachWindowIcon size={14} />
              </button>
            </span>
          }
          size="fullscreen"
          footer={null}
        >
          <SymbolProfilePanel
            symbol={symbol}
            price={price}
            change={change}
            changePercent={changePercent}
            formatPrice={formatPrice}
            profile={profile}
            onMoreNews={onMoreNews}
            priceHistory={priceHistory}
            onOpenInChart={onOpenInChart}
            layout="expanded"
          />
        </Modal>
      )}

      {/* Rendered from this panel rather than from the section above so it survives the section's
          own conditional — and `size="wide"` because the point is horizontal room: eight quarters
          need width far more than height before they can be compared by eye. */}
      {canExpand && detachedWindow !== null && (
        <DetachedWindow
          target={detachedWindow}
          title={detailsTitle}
          themeSource={typeof document === "undefined" ? null : (document.querySelector(".lq-root") as HTMLElement | null)}
          onClose={() => setDetachedWindow(null)}
          // A document, not a tool: the symbol's detail is prose, figures and tables, and it reads
          // in a column with margins rather than edge to edge across a maximised screen.
          layout="page"
        >
          {/* The same expanded copy the modal shows — `layout="expanded"` marks it as the one
              that cannot be opened further (see the prop's own doc). */}
          <SymbolProfilePanel
            symbol={symbol}
            price={price}
            change={change}
            changePercent={changePercent}
            formatPrice={formatPrice}
            profile={profile}
            onMoreNews={onMoreNews}
            priceHistory={priceHistory}
            onOpenInChart={onOpenInChart}
            layout="expanded"
          />
        </DetachedWindow>
      )}

      {profile?.earnings && profile.earnings.length > 0 && (
        <Modal open={earningsModalOpen} onClose={() => setEarningsModalOpen(false)} title={uiText(`Résultats — ${symbol}`, `Earnings — ${symbol}`, `Resultados — ${symbol}`)} size="wide">
          <EarningsDotChart points={profile.earnings} width={760} height={420} scale={2} highlightOnHover />
        </Modal>
      )}
    </div>
  );
}
