import { useRef, useState, useSyncExternalStore } from "react";
import { defaultSymbolLogoColor, symbolBadgeLetters } from "../candlestick/symbolSearchCatalog";
import { GridIcon } from "../../icons";
import { GridLayoutIcon } from "./GridLayoutIcon";
import { resolveGridLayout } from "./gridLayouts";
import type { WorkspaceTab } from "./WorkspaceTopBar";

/** Durée d'affichage du nom de l'onglet, puis de chaque cours (ms). */
export const TAB_TICKER_NAME_MS = 4000;
export const TAB_TICKER_PRICE_MS = 3000;

/**
 * Ce que montre un onglet à l'instant `now` : -1 = son nom, sinon l'indice du cours affiché. Calculé sur l'horloge
 * commune (pas d'état propre) : l'onglet de la barre du haut et sa ligne du menu « Onglets ouverts » sont en phase.
 */
export function tabTickerPhase(count: number, now: number): number {
  if (count <= 0) return -1;
  const t = now % (TAB_TICKER_NAME_MS + count * TAB_TICKER_PRICE_MS);
  return t < TAB_TICKER_NAME_MS ? -1 : Math.min(count - 1, Math.floor((t - TAB_TICKER_NAME_MS) / TAB_TICKER_PRICE_MS));
}

// Horloge partagée : un seul minuteur pour tous les onglets, arrêté quand plus rien ne l'écoute.
let clockNow = Date.now();
let clockTimer: ReturnType<typeof setInterval> | null = null;
const clockListeners = new Set<() => void>();
function subscribeClock(l: () => void) {
  clockListeners.add(l);
  if (!clockTimer)
    clockTimer = setInterval(() => {
      clockNow = Date.now();
      clockListeners.forEach((f) => f());
    }, 250);
  return () => {
    clockListeners.delete(l);
    if (!clockListeners.size && clockTimer) {
      clearInterval(clockTimer);
      clockTimer = null;
    }
  };
}
const noopSubscribe = () => () => {};

/**
 * Nom de l'onglet qui alterne avec le cours de chacun de ses symboles (« CAC 40 : 8 207,8 »), en fondu. La largeur est
 * celle du libellé le plus long (tous empilés au même endroit) : l'onglet ne change pas de taille. `paused` (survol,
 * renommage) fige ce qui est affiché.
 */
export function TabTickerLabel({ tab, paused }: { tab: WorkspaceTab; paused?: boolean }) {
  const items = tab.tickerLabels ?? [];
  const now = useSyncExternalStore(items.length ? subscribeClock : noopSubscribe, () => clockNow, () => 0);
  const live = tabTickerPhase(items.length, now);
  const frozen = useRef(live);
  if (!paused) frozen.current = live;
  const phase = paused ? frozen.current : live;
  if (!items.length) return <>{tab.label}</>;
  return (
    <span className="lq-ws-tick">
      <span className={["lq-ws-tick__item", phase === -1 && "is-on"].filter(Boolean).join(" ")} aria-hidden={phase !== -1}>
        {tab.label}
      </span>
      {items.map((x, i) => (
        <span key={i} className={["lq-ws-tick__item", phase === i && "is-on"].filter(Boolean).join(" ")} aria-hidden={phase !== i}>
          {x.label} : <span className={x.dir === 1 ? "lq-ws-tick__up" : x.dir === -1 ? "lq-ws-tick__down" : undefined}>{x.price}</span>
        </span>
      ))}
    </span>
  );
}

/** Couleur stable d'un symbole sans logo (même palette que les pastilles des listes). */
function badgeColor(symbol: string): string {
  let h = 0;
  for (const c of symbol) h = (h * 31 + c.charCodeAt(0)) | 0;
  return defaultSymbolLogoColor(Math.abs(h));
}

/** Pastille d'un symbole, celle des listes de symboles : son logo, sinon un carré de couleur avec ses deux premières
 *  lettres (indices, devises, cryptos sans logo, ou logo qui ne charge pas). */
export function SymbolBadge({ symbol, name, logoUrl, logoColor }: { symbol: string; name?: string; logoUrl?: string; logoColor?: string }) {
  const [broken, setBroken] = useState<string | null>(null);
  const img = logoUrl && broken !== logoUrl ? logoUrl : undefined;
  return (
    <span className="lq-chart-workspace__watchlist-logo lq-ws-tab-badge" style={img ? undefined : { backgroundColor: logoColor ?? badgeColor(symbol) }} aria-hidden="true">
      {img ? <img src={img} alt="" onError={() => setBroken(img)} /> : symbolBadgeLetters(symbol, name)}
    </span>
  );
}

/** L'icône d'un onglet : la pastille de son symbole s'il n'a qu'une fenêtre, sinon sa disposition. */
export function TabLayoutIcon({ tab }: { tab: WorkspaceTab }) {
  const single = (tab.info?.panels ?? 1) === 1 && tab.info?.symbols.length === 1 ? tab.info.symbols[0] : undefined;
  if (single) return <SymbolBadge symbol={single.symbol} name={single.name} logoUrl={single.logoUrl} logoColor={single.logoColor} />;
  if (tab.gridLayoutId === undefined && tab.info?.panels === undefined) return <GridIcon size={13} />;
  return <GridLayoutIcon layout={resolveGridLayout(tab.gridLayoutId, tab.info?.panels)} width={16} height={12} />;
}
