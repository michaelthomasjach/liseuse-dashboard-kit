/** Une valeur dérivée gardée d'un rendu à l'autre, sans hook : pour les calculs faits dans le corps de
 *  CandlestickChart après ses retours anticipés, où `useMemo` est interdit.
 *
 *  Les sous-arbres mémorisés (voir stableMemo) ne se redessinent que si une prop change d'identité : un tableau ou un
 *  objet recréé à chaque rendu les redessinait à chaque image d'un glisser. Ici, la valeur est rangée sous un objet
 *  clé (l'état d'où elle vient) et resservie tant que la clé et les dépendances n'ont pas changé. */
export function cachedBy<K extends object, V>(cache: WeakMap<K, { deps: readonly unknown[]; value: V }>, key: K, deps: readonly unknown[], make: () => V): V {
  const hit = cache.get(key);
  if (hit && hit.deps.length === deps.length && hit.deps.every((d, i) => Object.is(d, deps[i]))) return hit.value;
  const value = make();
  cache.set(key, { deps, value });
  return value;
}
