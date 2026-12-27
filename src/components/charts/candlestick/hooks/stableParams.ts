/** Au-delà de ce nombre de valeurs comparées, deux valeurs sont tenues pour différentes (pas de comparaison coûteuse). */
const MAX_VISITS = 4_000;

/**
 * Même contenu sous une nouvelle identité : tableau vide recréé à chaque rendu (`?? []`), petit objet reconstruit
 * (`{ drawingIds, priceLevels }`), liste d'alertes remappée par l'hôte… Comparaison limitée à `depth` niveaux de
 * tableaux et d'objets simples ; au-delà, et pour tout le reste (fonctions, échelles d3, dates, instances), l'identité.
 */
export function sameContent(a: unknown, b: unknown, depth = 3, budget = { left: MAX_VISITS }): boolean {
  if (Object.is(a, b)) return true;
  if (depth <= 0 || a === null || b === null || typeof a !== "object" || typeof b !== "object") return false;
  if (--budget.left < 0) return false;
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) if (!sameContent(a[i], b[i], depth - 1, budget)) return false;
    return true;
  }
  const pa = Object.getPrototypeOf(a);
  const pb = Object.getPrototypeOf(b);
  if ((pa !== Object.prototype && pa !== null) || pa !== pb) return false;
  const ka = Object.keys(a);
  if (ka.length !== Object.keys(b).length) return false;
  for (const k of ka) {
    if (!Object.prototype.hasOwnProperty.call(b, k)) return false;
    if (!sameContent((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k], depth - 1, budget)) return false;
  }
  return true;
}

/**
 * Paramètres du dessin dont chaque valeur garde l'identité qu'elle avait au rendu précédent tant que son contenu ne
 * change pas : les dépendances du repeint ne bougent alors que si ce qui est dessiné change. `previous` est le résultat
 * de l'appel précédent (null au premier).
 */
export function stabilizeParams<T extends object>(params: T, previous: T | null): T {
  if (!previous) return params;
  let changed = false;
  const out = {} as Record<string, unknown>;
  for (const [k, v] of Object.entries(params)) {
    const prev = (previous as Record<string, unknown>)[k];
    const keep = prev !== v && sameContent(prev, v);
    out[k] = keep ? prev : v;
    if (!keep && prev !== v) changed = true;
  }
  if (Object.keys(previous).length !== Object.keys(params).length) changed = true;
  return changed ? (out as T) : previous;
}
