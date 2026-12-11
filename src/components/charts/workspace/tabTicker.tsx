import { useRef, useState, useSyncExternalStore } from "react";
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

/** L'icône d'un onglet : le logo de son symbole s'il n'a qu'une fenêtre (et un logo), sinon sa disposition. */
export function TabLayoutIcon({ tab }: { tab: WorkspaceTab }) {
  const [broken, setBroken] = useState<string | null>(null);
  const single = (tab.info?.panels ?? 1) === 1 && (tab.info?.symbols.length ?? 0) <= 1;
  const logo = single ? tab.info?.symbols[0]?.logoUrl : undefined;
  if (logo && broken !== logo) return <img className="lq-ws-tab-logo" src={logo} alt="" onError={() => setBroken(logo)} />;
  if (tab.gridLayoutId === undefined && tab.info?.panels === undefined) return <GridIcon size={13} />;
  return <GridLayoutIcon layout={resolveGridLayout(tab.gridLayoutId, tab.info?.panels)} width={16} height={12} />;
}

/** Petit logo rond d'un symbole (infobulle des onglets), rien s'il ne charge pas. */
export function SymbolLogo({ url }: { url?: string }) {
  const [broken, setBroken] = useState(false);
  if (!url || broken) return null;
  return <img className="lq-ws-tab-logo" src={url} alt="" onError={() => setBroken(true)} />;
}
