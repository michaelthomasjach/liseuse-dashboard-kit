/** Étiquettes de courbe (`LineAreaChart.seriesTags`) : une petite étiquette par courbe, posée près d'un point de
 *  la courbe et reliée à lui par un trait fin — au réticule (le point lu sous le curseur) ou, sans réticule, au
 *  dernier point visible de chaque courbe. Calcul pur, sans DOM : il dit où poser chaque étiquette pour qu'aucune
 *  n'en chevauche une autre et que toutes restent dans le tracé. */

export interface SeriesTagAnchor {
  id: string;
  /** Point de la courbe, en pixels du tracé (0,0 en haut à gauche). */
  x: number;
  y: number;
  /** Largeur et hauteur de l'étiquette, en pixels. */
  width: number;
  height: number;
}

export interface PlacedSeriesTag {
  id: string;
  /** Coin haut gauche de l'étiquette, en pixels du tracé. */
  x: number;
  y: number;
  width: number;
  height: number;
  side: "left" | "right";
  /** Point de l'étiquette où arrive le trait qui la relie à la courbe (milieu du bord tourné vers le point). */
  leaderX: number;
  leaderY: number;
}

export interface SeriesTagLayoutOptions {
  /** Taille du tracé. */
  width: number;
  height: number;
  /** « crosshair » : les points sont alignés sur le réticule, les étiquettes alternent à gauche et à droite (de haut
   *  en bas) ; « end » : chaque étiquette à droite de la fin de sa courbe, à gauche quand la place manque. */
  mode: "crosshair" | "end";
  /** Écart horizontal entre le point et l'étiquette. Défaut 14. */
  gap?: number;
  /** Écart minimal entre deux étiquettes. Défaut 2. */
  spacing?: number;
}

/** Largeur d'une étiquette d'après son texte (police de 11 px, chiffres à chasse fixe), marges comprises. */
export function estimateSeriesTagWidth(text: string): number {
  return Math.round(12 + text.length * 6.6);
}
export const SERIES_TAG_HEIGHT = 18;

const clamp = (v: number, min: number, max: number) => Math.min(Math.max(v, min), Math.max(min, max));

function overlaps(a: { x: number; y: number; width: number; height: number }, b: { x: number; y: number; width: number; height: number }, spacing: number): boolean {
  return a.x < b.x + b.width + spacing && b.x < a.x + a.width + spacing && a.y < b.y + b.height + spacing && b.y < a.y + a.height + spacing;
}

/**
 * Place les étiquettes : côté choisi (alternance au réticule, droite de préférence en fin de courbe, l'autre côté
 * quand l'étiquette sortirait du tracé), puis, de haut en bas, chaque étiquette à la hauteur libre la plus proche
 * de son point (centrée sur lui de préférence), sans chevaucher celles déjà posées ni sortir du tracé. Quand le
 * tracé est trop petit pour toutes, les dernières qui ne trouvent aucune place sont laissées de côté plutôt que
 * posées l'une sur l'autre.
 */
export function layoutSeriesTags(anchors: SeriesTagAnchor[], options: SeriesTagLayoutOptions): PlacedSeriesTag[] {
  const { width: W, height: H, mode } = options;
  const gap = options.gap ?? 14;
  const spacing = options.spacing ?? 2;
  const sorted = anchors
    .filter((a) => Number.isFinite(a.x) && Number.isFinite(a.y) && a.x >= 0 && a.x <= W && a.y >= 0 && a.y <= H)
    .slice()
    .sort((a, b) => a.y - b.y || a.id.localeCompare(b.id));
  const placed: PlacedSeriesTag[] = [];
  sorted.forEach((a, rank) => {
    const fitsRight = a.x + gap + a.width <= W;
    const fitsLeft = a.x - gap - a.width >= 0;
    let preferred: "left" | "right" = mode === "crosshair" ? (rank % 2 === 0 ? "right" : "left") : "right";
    if (preferred === "right" && !fitsRight && fitsLeft) preferred = "left";
    else if (preferred === "left" && !fitsLeft && fitsRight) preferred = "right";
    const x = clamp(preferred === "right" ? a.x + gap : a.x - gap - a.width, 0, W - a.width);
    const desired = clamp(a.y - a.height / 2, 0, H - a.height);
    // Hauteurs candidates : celle voulue, et juste au-dessus / au-dessous de chaque étiquette déjà posée.
    const candidates = [desired];
    for (const p of placed) candidates.push(p.y + p.height + spacing, p.y - spacing - a.height);
    let best: number | null = null;
    for (const c of candidates) {
      if (c < 0 || c > H - a.height) continue;
      const rect = { x, y: c, width: a.width, height: a.height };
      if (placed.some((p) => overlaps(rect, p, spacing))) continue;
      if (best === null || Math.abs(c - desired) < Math.abs(best - desired)) best = c;
    }
    if (best === null) return;
    const side: "left" | "right" = x + a.width / 2 >= a.x ? "right" : "left";
    placed.push({ id: a.id, x, y: best, width: a.width, height: a.height, side, leaderX: side === "right" ? x : x + a.width, leaderY: best + a.height / 2 });
  });
  return placed;
}
