/** Placement des tags arrondis (drawPillLabel) d'une figure : toujours entiers dans le panneau, sans chevaucher les
 *  autres tags. Fonctions pures, testées sans canvas. */

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Hauteur et marge horizontale d'un tag, les mêmes que drawPillLabel. */
export const PILL_HEIGHT = 17;
export const PILL_PADDING_X = 7;
/** Écart minimal entre un tag et le bord du panneau. */
export const TAG_EDGE_MARGIN = 6;
/** Écart minimal entre deux tags. */
const TAG_GAP = 2;
/** Pas de la grille de recherche d'une place libre, en px. */
const GRID_STEP = 8;

/** Rectangle d'un tag centré en (cx, cy), pour un texte de largeur `textWidth`. */
export function pillRectAt(cx: number, cy: number, textWidth: number): Rect {
  const w = textWidth + PILL_PADDING_X * 2;
  // Hauteur à la taille du texte du graphique, comme le tag peint par drawPillLabel.
  const h = textPx(PILL_HEIGHT);
  return { x: cx - w / 2, y: cy - h / 2, w, h };
}

const inside = (r: Rect, width: number, height: number, m: number) => r.x >= m && r.y >= m && r.x + r.w <= width - m && r.y + r.h <= height - m;
const overlaps = (a: Rect, b: Rect) =>
  a.x < b.x + b.w + TAG_GAP && b.x < a.x + a.w + TAG_GAP && a.y < b.y + b.h + TAG_GAP && b.y < a.y + a.h + TAG_GAP;

/** Le centre (cx, cy) ramené pour que le tag tienne entier dans le panneau, à `TAG_EDGE_MARGIN` des bords. */
export function clampTagCenter(cx: number, cy: number, w: number, h: number, width: number, height: number): { x: number; y: number } {
  const m = TAG_EDGE_MARGIN;
  const x = Math.max(m + w / 2, Math.min(width - m - w / 2, cx));
  const y = Math.max(m + h / 2, Math.min(height - m - h / 2, cy));
  return { x, y };
}

/**
 * Centre d'un tag de taille w × h : le premier des `candidates` (centres, par ordre de préférence) où il tient entier
 * dans le panneau (`width` × `height`, à `TAG_EDGE_MARGIN` des bords) sans chevaucher aucun des `obstacles`. Si aucun
 * ne convient : le premier candidat qui, ramené dans le panneau, ne touche plus rien ; sinon la place libre la plus
 * proche du dernier candidat (à l'intérieur de la figure) : décalé plutôt que coupé.
 */
export function placeTag(
  w: number,
  h: number,
  candidates: readonly { x: number; y: number }[],
  obstacles: readonly Rect[],
  width: number,
  height: number
): { x: number; y: number } {
  for (const c of candidates) {
    const r = { x: c.x - w / 2, y: c.y - h / 2, w, h };
    if (inside(r, width, height, TAG_EDGE_MARGIN) && !obstacles.some((o) => overlaps(r, o))) return c;
  }
  const free = (c: { x: number; y: number }) => !obstacles.some((o) => overlaps({ x: c.x - w / 2, y: c.y - h / 2, w, h }, o));
  // Les emplacements ramenés dans le panneau, s'ils ne touchent plus rien.
  for (const c of candidates) {
    const clamped = clampTagCenter(c.x, c.y, w, h, width, height);
    if (free(clamped)) return clamped;
  }
  // Sinon, la position libre la plus proche du dernier emplacement (dans la figure), sur une grille du panneau.
  const last = candidates[candidates.length - 1]!;
  const m = TAG_EDGE_MARGIN;
  let best: { x: number; y: number } | null = null;
  let bestDist = Infinity;
  for (let y = m + h / 2; y <= height - m - h / 2; y += GRID_STEP) {
    for (let x = m + w / 2; x <= width - m - w / 2; x += GRID_STEP) {
      const d = (x - last.x) ** 2 + (y - last.y) ** 2;
      if (d < bestDist && free({ x, y })) {
        best = { x, y };
        bestDist = d;
      }
    }
  }
  // Panneau trop petit pour un emplacement libre : entier dans le panneau, quitte à toucher un autre tag.
  return best ?? clampTagCenter(last.x, last.y, w, h, width, height);
}
import { textPx } from "./render/canvasTextScale";
