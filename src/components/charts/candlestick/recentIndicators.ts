/** Section « Utilisés récemment » de l'onglet Indicateurs : les derniers indicateurs ajoutés depuis la fenêtre de
 *  recherche, par la clé de leur ligne (`IndicatorKind` d'un intégré, id d'un indicateur de l'application ou d'un script,
 *  `community:<id>` d'un indicateur partagé). */

/** Nombre d'indicateurs gardés et montrés. */
export const MAX_RECENT_INDICATORS = 8;

/** La liste après l'ajout de `key` : en tête, sans doublon ni indicateur masqué (`hidden`), bornée à `limit`. */
export function pushRecentIndicator(list: readonly string[], key: string, limit = MAX_RECENT_INDICATORS, hidden: readonly string[] = []): string[] {
  return Array.from(new Set([key, ...list])).filter((k) => !hidden.includes(k)).slice(0, limit);
}

/** Les clés à montrer, dans l'ordre (le plus récent d'abord) : sans doublon, sans indicateur masqué
 *  (`hiddenIndicatorKinds`) ni clé qui ne correspond plus à rien (`isAvailable`), au plus `limit`. */
export function visibleRecentIndicators(
  list: readonly string[],
  isAvailable: (key: string) => boolean,
  hidden: readonly string[] = [],
  limit = MAX_RECENT_INDICATORS
): string[] {
  const out: string[] = [];
  for (const key of list) {
    if (out.length >= limit) break;
    if (out.includes(key) || hidden.includes(key) || !isAvailable(key)) continue;
    out.push(key);
  }
  return out;
}

/** Favoris de l'onglet Indicateurs (même clé de ligne) : la liste après un clic sur l'étoile de `key` — retiré s'il y
 *  était, sinon ajouté à la fin. Sans doublon, même si la liste reçue en contenait (fusion de listes enregistrées). */
export function toggleFavoriteIndicatorKey(list: readonly string[], key: string): string[] {
  const unique = Array.from(new Set(list));
  return unique.includes(key) ? unique.filter((k) => k !== key) : [...unique, key];
}
