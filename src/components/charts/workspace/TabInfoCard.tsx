import { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { GridIcon } from "../../icons";
import { uiLocale, uiText } from "../candlestick/uiText";
import { SymbolBadge } from "./tabTicker";
import type { WorkspaceTab } from "./WorkspaceTopBar";
import { numberFormat } from "../../../theme/numberFormat";

/** Marge (px) entre l'infobulle et le bord de l'écran, et entre l'onglet et l'infobulle. */
const EDGE = 8;
const GAP = 6;

/** Variation du jour en % signée, à deux décimales, dans la langue de l'interface (« +0,52 % », « −1,30 % »). */
export function formatTabChangePct(pct: number): string {
  const text = numberFormat(uiLocale(), { style: "percent", minimumFractionDigits: 2, maximumFractionDigits: 2, signDisplay: "exceptZero" }).format(pct / 100);
  return text.replace("-", "−");
}

/** Cours d'un symbole de l'onglet (`tickerLabels` dont `symbol` le désigne), absent sans cotation. */
export function tabSymbolQuote(tab: WorkspaceTab, symbol: string): { price: string; changePct?: number } | undefined {
  const q = tab.tickerLabels?.find((x) => x.symbol === symbol);
  if (!q || !q.price) return undefined;
  return { price: q.price, ...(q.changePct !== undefined && Number.isFinite(q.changePct) ? { changePct: q.changePct } : {}) };
}

/**
 * Infobulle d'un onglet (symboles, cours et variation du jour, nombre de graphiques, dernière modification), sous
 * l'onglet survolé. Rendue dans `.lq-chart-workspace` (le thème y est défini, et c'est l'élément mis en plein écran) en
 * position fixe : dans la barre du haut, la bande d'onglets (défilement, masque de fondu) et la barre elle-même
 * (conteneur de requêtes, donc repère des positions fixes et contexte d'empilement) la coupaient et la laissaient
 * passer derrière l'en-tête des fenêtres. Si un ancêtre déplace le repère des positions fixes, l'écart mesuré est corrigé.
 */
export function TabInfoCard({ tab, anchor }: { tab: WorkspaceTab; anchor: HTMLElement }) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  const host = (anchor.closest(".lq-chart-workspace") as HTMLElement | null) ?? document.body;

  // À chaque rendu (cours en direct : la largeur change) : sous l'onglet, aligné sur son bord gauche, dans l'écran.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const a = anchor.getBoundingClientRect();
    const w = el.offsetWidth;
    const left = Math.max(EDGE, Math.min(a.left, window.innerWidth - w - EDGE));
    const top = a.bottom + GAP;
    const prev = { left: el.style.left, top: el.style.top };
    el.style.left = "0px";
    el.style.top = "0px";
    const origin = el.getBoundingClientRect();
    el.style.left = prev.left;
    el.style.top = prev.top;
    const next = { left: Math.round(left - origin.left), top: Math.round(top - origin.top) };
    setPos((p) => (p && p.left === next.left && p.top === next.top ? p : next));
  });

  if (!tab.info) return null;
  return createPortal(
    <div ref={ref} className="lq-ws-top__tab-card" role="tooltip" style={pos ? { left: pos.left, top: pos.top } : { visibility: "hidden" }}>
      <TabInfoCardContent tab={tab} />
    </div>,
    host,
  );
}

/** Contenu de l'infobulle d'un onglet : son nom, puis chaque symbole avec son cours et sa variation du jour (vert en
 *  hausse, rouge en baisse), le nombre de graphiques et la dernière modification. */
export function TabInfoCardContent({ tab }: { tab: WorkspaceTab }) {
  const info = tab.info;
  if (!info) return null;
  return (
    <>
      <div className="lq-ws-top__tab-card-title">{tab.label}</div>
      <div className="lq-ws-top__tab-card-row">
        <span className="lq-ws-top__tab-card-symbols">
          {info.symbols.map((x) => {
            const q = tabSymbolQuote(tab, x.symbol);
            const dir = q?.changePct === undefined ? 0 : Math.sign(q.changePct);
            return (
              <span key={x.symbol} className="lq-ws-top__tab-card-item">
                <span className="lq-ws-top__tab-card-name">
                  <SymbolBadge symbol={x.symbol} name={x.name} logoUrl={x.logoUrl} logoColor={x.logoColor} />
                  <strong>{x.symbol}</strong>
                  {x.timeframe && <span className="lq-ws-top__tab-card-muted">{x.timeframe}</span>}
                </span>
                <span className="lq-ws-top__tab-card-price">{q?.price}</span>
                <span className={["lq-ws-top__tab-card-change", dir > 0 && "is-up", dir < 0 && "is-down"].filter(Boolean).join(" ")}>
                  {q?.changePct !== undefined ? formatTabChangePct(q.changePct) : null}
                </span>
              </span>
            );
          })}
        </span>
        {info.panels !== undefined && (
          <span className="lq-ws-top__tab-card-muted">
            <GridIcon size={11} /> {uiText(`${info.panels} graphique${info.panels > 1 ? "s" : ""}`, `${info.panels} chart${info.panels > 1 ? "s" : ""}`, `${info.panels} gráfico${info.panels > 1 ? "s" : ""}`)}
          </span>
        )}
      </div>
      {info.updated && <div className="lq-ws-top__tab-card-muted">{info.updated}</div>}
    </>
  );
}
