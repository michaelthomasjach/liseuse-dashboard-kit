import type { Indicator } from "./interfaces/Indicator.interface";

/**
 * « Isoler l'indicateur » (menu du clic droit, un indicateur sélectionné) : tous les autres indicateurs du graphique,
 * sur les prix comme dans les panneaux, sont masqués (le même champ `hidden` que l'œil de la légende). `restoreIds`
 * retient ceux que l'isolement a masqués, et eux seuls : « Réafficher les indicateurs » ne rallume qu'eux, ceux qui
 * étaient déjà masqués avant restent masqués. Un état par graphique (chaque fenêtre a le sien), en mémoire.
 */
export interface IndicatorIsolation {
  isolatedId: string;
  restoreIds: string[];
}

export interface IsolationPlan {
  /** À masquer : les indicateurs visibles autres que celui isolé. */
  hideIds: string[];
  /** À afficher : l'indicateur isolé, s'il était masqué. */
  showIds: string[];
  isolation: IndicatorIsolation;
}

/** Ce que fait « Isoler » sur `id`, la liste des indicateurs affichés en main. Un nouvel isolement pendant un autre garde
 *  la liste à restaurer du premier (moins l'indicateur désormais isolé, rallumé par lui) et y ajoute ce qu'il masque. */
export function planIsolation(indicators: readonly Indicator[], id: string, current: IndicatorIsolation | null): IsolationPlan {
  const hideIds = indicators.filter((ind) => ind.id !== id && !ind.hidden).map((ind) => ind.id);
  const target = indicators.find((ind) => ind.id === id);
  const showIds = target?.hidden ? [id] : [];
  const restoreIds = [...new Set([...(current?.restoreIds ?? []).filter((r) => r !== id), ...hideIds])];
  return { hideIds, showIds, isolation: { isolatedId: id, restoreIds } };
}

/** Les indicateurs que « Réafficher les indicateurs » rallumerait : ceux masqués par l'isolement, encore sur le graphique
 *  et encore masqués. Vide : pas d'isolement en cours (ou plus rien à rendre : tous supprimés, ou réaffichés à la main). */
export function pendingRestoreIds(indicators: readonly Indicator[], isolation: IndicatorIsolation | null): string[] {
  if (!isolation) return [];
  const restore = new Set(isolation.restoreIds);
  return indicators.filter((ind) => restore.has(ind.id) && ind.hidden === true).map((ind) => ind.id);
}

/** Les mêmes indicateurs, `hidden` posé pour `hide` et retiré pour `show` ; la même liste quand rien ne change. */
export function withHidden(indicators: readonly Indicator[], hide: ReadonlySet<string>, show: ReadonlySet<string>): Indicator[] {
  let changed = false;
  const next = indicators.map((ind) => {
    if (hide.has(ind.id) && !ind.hidden) {
      changed = true;
      return { ...ind, hidden: true };
    }
    if (show.has(ind.id) && ind.hidden) {
      changed = true;
      return { ...ind, hidden: false };
    }
    return ind;
  });
  return changed ? next : (indicators as Indicator[]);
}

/** Les indicateurs autres que `id` qu'un isolement masquerait : sans aucun, l'entrée « Isoler » n'a rien à faire. */
export function canIsolate(indicators: readonly Indicator[], id: string | null): boolean {
  if (id === null || !indicators.some((ind) => ind.id === id)) return false;
  return indicators.some((ind) => ind.id !== id && !ind.hidden);
}
