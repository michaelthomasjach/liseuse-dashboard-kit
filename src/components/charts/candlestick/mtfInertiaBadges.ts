/*
 * « Inertie multi-UT » : badges posés sur les courbes du panneau (« 5m », « 1H », « 1J », « Score »…), pour reconnaître
 * chaque courbe d'un coup d'œil. Placement pur (testable) : plusieurs badges par courbe, espacés le long de la largeur,
 * décalés d'une courbe à l'autre, plus un près du bord droit (dernière valeur) ; un badge qui en chevaucherait un autre
 * est décalé, sinon retiré (la courbe de moindre priorité cède : les UT courtes après les longues, le score en dernier).
 */

export interface MtfBadgeCurve {
  key: string;
  label: string;
  /** Points de la courbe à l'écran (x croissants). */
  pts: { x: number; y: number }[];
}

export interface MtfBadge {
  key: string;
  label: string;
  /** Centre du badge. */
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface MtfBadgeLayoutOptions {
  /** Largeur et bornes verticales de la zone de tracé. */
  left: number;
  right: number;
  top: number;
  bottom: number;
  /** Écart entre deux badges d'une même courbe (px). */
  spacing?: number;
  /** Hauteur d'un badge (px). */
  height?: number;
  /** Largeur d'un badge selon son texte. */
  measure: (label: string) => number;
  /** Zones déjà occupées (étiquette de phase…) : aucun badge ne s'y pose. */
  obstacles?: MtfBadge[];
  /** Ajoute un badge près du bord droit, à la dernière valeur. */
  lastValue?: boolean;
}

/** Ordonnée de la courbe à l'abscisse x (interpolation linéaire), null hors de la courbe. */
export function curveYAt(pts: { x: number; y: number }[], x: number): number | null {
  if (!pts.length || x < pts[0].x || x > pts[pts.length - 1].x) return null;
  let lo = 0;
  let hi = pts.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (pts[mid].x <= x) lo = mid;
    else hi = mid;
  }
  const a = pts[lo];
  const b = pts[hi];
  if (b.x === a.x) return a.y;
  return a.y + ((b.y - a.y) * (x - a.x)) / (b.x - a.x);
}

const overlaps = (a: MtfBadge, b: MtfBadge, gap = 3) =>
  Math.abs(a.x - b.x) < (a.w + b.w) / 2 + gap && Math.abs(a.y - b.y) < (a.h + b.h) / 2 + gap;

/**
 * Badges de chaque courbe, `curves` dans l'ordre de priorité (la première garde sa place, les suivantes cèdent).
 * Courbe c : badges à x = left + spacing × (k + 0,5 + c / n), k = 0, 1, … tant qu'ils tiennent, plus un à droite.
 */
export function layoutMtfBadges(curves: MtfBadgeCurve[], o: MtfBadgeLayoutOptions): MtfBadge[] {
  const spacing = Math.max(60, o.spacing ?? 280);
  const h = o.height ?? 15;
  const placed: MtfBadge[] = [];
  const blocked: MtfBadge[] = [...(o.obstacles ?? [])];
  const n = Math.max(1, curves.length);
  curves.forEach((c, ci) => {
    if (c.pts.length < 2) return;
    const w = Math.ceil(o.measure(c.label)) + 10;
    const xMin = Math.max(o.left, c.pts[0].x) + w / 2 + 2;
    const xMax = Math.min(o.right, c.pts[c.pts.length - 1].x) - w / 2 - 2;
    if (xMax < xMin) return;
    const xs: number[] = [];
    for (let k = 0; ; k++) {
      const x = o.left + spacing * (k + 0.5 + ci / n);
      if (x > xMax - spacing * 0.35) break;
      if (x >= xMin) xs.push(x);
    }
    if (o.lastValue !== false) xs.push(xMax);
    for (const x0 of xs) {
      // Essais : la position prévue, puis décalée d'un badge à gauche ou à droite.
      for (const dx of [0, -(w + 8), w + 8, -2 * (w + 8)]) {
        const x = Math.min(xMax, Math.max(xMin, x0 + dx));
        const y = curveYAt(c.pts, x);
        if (y === null) continue;
        const yc = Math.min(o.bottom - h / 2 - 1, Math.max(o.top + h / 2 + 1, y));
        const b: MtfBadge = { key: c.key, label: c.label, x, y: yc, w, h };
        if (placed.some((p) => overlaps(p, b)) || blocked.some((p) => overlaps(p, b))) continue;
        placed.push(b);
        break;
      }
    }
  });
  return placed;
}

/** Couleur de texte lisible sur `bg` (hex ou rgb) : `dark` sur un fond clair, `light` sur un fond sombre. */
export function readableTextOn(bg: string, dark = "#111", light = "#fff"): string {
  let r: number;
  let g: number;
  let b: number;
  const hex = bg.trim().match(/^#([0-9a-f]{3}|[0-9a-f]{6})([0-9a-f]{2})?$/i);
  if (hex) {
    const v = hex[1].length === 3 ? hex[1].split("").map((ch) => ch + ch).join("") : hex[1];
    r = parseInt(v.slice(0, 2), 16);
    g = parseInt(v.slice(2, 4), 16);
    b = parseInt(v.slice(4, 6), 16);
  } else {
    const m = bg.match(/rgba?\(\s*([\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)/i);
    if (!m) return light;
    r = +m[1];
    g = +m[2];
    b = +m[3];
  }
  const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  return lum > 0.6 ? dark : light;
}
