/** Noms des points d'une figure chartiste, partagés par le rendu de la figure et l'aperçu pendant le tracé. */

/** ETE : les trois sommets nommés, par rang dans les 7 points du tracé (en français, comme le nom de l'outil). */
const HEAD_SHOULDERS_PEAK_LABELS: Record<number, string> = { 1: "Épaule gauche", 3: "Tête", 5: "Épaule droite" };

export function headShouldersPointLabel(i: number): string | null {
  return HEAD_SHOULDERS_PEAK_LABELS[i] ?? null;
}

/** Écart vertical entre un point et le centre de son tag, pour un double / triple creux ou sommet (tag de 17 px de haut,
 *  à quelques pixels du point). */
export const BOTTOM_PATTERN_PILL_OFFSET = 18;
/** ETE : le tag d'un sommet flotte au-dessus de son numéro. */
export const HEAD_SHOULDERS_PILL_OFFSET = 26;

/**
 * Double / triple creux ou sommet (`n` = 5 ou 7 points) : nom du point de rang `i` — « Creux 1 », « Sommet »,
 * « Sommet 2 »… (inversés pour un top) —, et s'il se place sous le point (un creux de bottom, un creux de top...).
 * `null` pour le départ et la sortie, qui n'ont pas de nom.
 */
export function bottomPatternPointLabel(i: number, n: number, bottom: boolean): { text: string; below: boolean } | null {
  if (i <= 0 || i >= n - 1) return null;
  const isLow = i % 2 === 1;
  const rank = Math.ceil(i / 2);
  const multiHighs = n === 7;
  const text = isLow ? `${bottom ? "Creux" : "Sommet"} ${rank}` : `${bottom ? "Sommet" : "Creux"}${multiHighs ? ` ${i / 2}` : ""}`;
  return { text, below: isLow === bottom };
}
