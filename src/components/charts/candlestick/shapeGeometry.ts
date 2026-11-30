import { distanceToSegment } from "./drawingGeometry";

/** Géométrie des formes de l'onglet « Formes » (cercle, rectangle orientable, ellipse, triangle, arc, courbes,
 *  surligneur), en pixels d'écran : une forme se dessine et se teste au survol dans l'espace de l'écran, pour qu'un
 *  cercle reste rond et qu'une rotation se lise comme on la voit, quelle que soit l'échelle des prix.
 *
 *  Points enregistrés (date / prix, comme tous les dessins) :
 *  - « circle » : x1/y1 le centre, x2/y2 un point du cercle (le rayon est leur distance à l'écran) ;
 *  - « rotatedRectangle » et « ellipse » : x1/y1 et x2/y2 les deux bouts de l'axe principal (milieux des côtés
 *    gauche et droit du rectangle, sommets de l'ellipse), extraPoints[0] un point qui donne l'épaisseur : sa distance
 *    perpendiculaire à l'axe est la demi-épaisseur (voir `thicknessOf`), de quelque côté qu'il soit ;
 *  - « triangle » : trois sommets (x1/y1, x2/y2, extraPoints[0]) ;
 *  - « arc » : départ, arrivée, puis un point par lequel passe l'arc (arc de cercle passant par les trois) ;
 *  - « curve » : départ, arrivée, puis le point de contrôle de la courbe (Bézier quadratique) ;
 *  - « doubleCurve » : départ, arrivée, puis deux points de contrôle (Bézier cubique, une courbe en S) ;
 *  - « highlighter » : comme « brush », un tracé à main levée, peint épais et translucide. */

export interface Pt {
  x: number;
  y: number;
}

export const SHAPE_LINE_TYPES = new Set(["circle", "rotatedRectangle", "ellipse", "triangle", "arc", "curve", "doubleCurve", "highlighter"]);

/** Formes construites sur un axe et une épaisseur : 4 poignées (les deux bouts de l'axe, les deux côtés). */
export const AXIS_SHAPE_TYPES = new Set(["rotatedRectangle", "ellipse"]);

/** Index de la poignée d'épaisseur opposée (la 4e) d'un rectangle orientable ou d'une ellipse — la 3e est l'index 2,
 *  extraPoints[0] ; celle-ci n'a pas de point enregistré, elle est son symétrique. Négatif comme
 *  INITIAL_MOVE_HANDLE_INDEX (-1), pour ne jamais tomber sur un vrai point. */
export const AXIS_SHAPE_MIRROR_HANDLE_INDEX = -2;

/** Épaisseur du surligneur par défaut, en pixels, et son opacité. */
export const HIGHLIGHTER_WIDTH = 14;
export const HIGHLIGHTER_ALPHA = 0.38;

/** Rayon d'un cercle à l'écran : distance du centre au point du cercle. */
export function circleRadius(center: Pt, edge: Pt): number {
  return Math.hypot(edge.x - center.x, edge.y - center.y);
}

/** Repère d'un axe p1 → p2 : milieu, vecteur unitaire de l'axe, normale (l'axe tourné d'un quart de tour), demi-longueur. */
export function axisFrame(p1: Pt, p2: Pt): { c: Pt; u: Pt; n: Pt; half: number } {
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const len = Math.hypot(dx, dy);
  const u = len > 0 ? { x: dx / len, y: dy / len } : { x: 1, y: 0 };
  return { c: { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 }, u, n: { x: -u.y, y: u.x }, half: len / 2 };
}

/** Demi-épaisseur : distance perpendiculaire du point `w` à la droite p1 → p2. */
export function thicknessOf(p1: Pt, p2: Pt, w: Pt): number {
  const { n } = axisFrame(p1, p2);
  return Math.abs((w.x - p1.x) * n.x + (w.y - p1.y) * n.y);
}

/** Les deux poignées d'épaisseur, de part et d'autre du milieu de l'axe (3 : côté de la normale, 4 : à l'opposé). */
export function thicknessHandles(p1: Pt, p2: Pt, half: number): [Pt, Pt] {
  const { c, n } = axisFrame(p1, p2);
  return [
    { x: c.x + n.x * half, y: c.y + n.y * half },
    { x: c.x - n.x * half, y: c.y - n.y * half },
  ];
}

/** Les 4 coins du rectangle orientable, dans l'ordre du contour. */
export function rotatedRectCorners(p1: Pt, p2: Pt, half: number): [Pt, Pt, Pt, Pt] {
  const { n } = axisFrame(p1, p2);
  const off = { x: n.x * half, y: n.y * half };
  return [
    { x: p1.x + off.x, y: p1.y + off.y },
    { x: p2.x + off.x, y: p2.y + off.y },
    { x: p2.x - off.x, y: p2.y - off.y },
    { x: p1.x - off.x, y: p1.y - off.y },
  ];
}

/** Ellipse à l'écran : centre, demi-grand axe (moitié de p1 → p2), demi-petit axe (l'épaisseur), rotation en radians. */
export function ellipseParams(p1: Pt, p2: Pt, half: number): { cx: number; cy: number; rx: number; ry: number; rotation: number } {
  const f = axisFrame(p1, p2);
  return { cx: f.c.x, cy: f.c.y, rx: f.half, ry: half, rotation: Math.atan2(f.u.y, f.u.x) };
}

/** Le contour de l'ellipse échantillonné (survol, sélection au rectangle). */
export function ellipsePoints(p1: Pt, p2: Pt, half: number, steps = 48): Pt[] {
  const { cx, cy, rx, ry, rotation } = ellipseParams(p1, p2, half);
  const cos = Math.cos(rotation);
  const sin = Math.sin(rotation);
  const out: Pt[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * Math.PI * 2;
    const ex = rx * Math.cos(t);
    const ey = ry * Math.sin(t);
    out.push({ x: cx + ex * cos - ey * sin, y: cy + ex * sin + ey * cos });
  }
  return out;
}

/** Bézier quadratique a → b, contrôle c, échantillonnée. */
export function quadraticPoints(a: Pt, c: Pt, b: Pt, steps = 32): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const m = 1 - t;
    out.push({ x: m * m * a.x + 2 * m * t * c.x + t * t * b.x, y: m * m * a.y + 2 * m * t * c.y + t * t * b.y });
  }
  return out;
}

/** Bézier cubique a → b, contrôles c1 et c2, échantillonnée. */
export function cubicPoints(a: Pt, c1: Pt, c2: Pt, b: Pt, steps = 40): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const m = 1 - t;
    out.push({
      x: m * m * m * a.x + 3 * m * m * t * c1.x + 3 * m * t * t * c2.x + t * t * t * b.x,
      y: m * m * m * a.y + 3 * m * m * t * c1.y + 3 * m * t * t * c2.y + t * t * t * b.y,
    });
  }
  return out;
}

/** Cercle passant par trois points ; null s'ils sont alignés (ou confondus). */
export function circleThrough(a: Pt, b: Pt, c: Pt): { cx: number; cy: number; r: number } | null {
  const d = 2 * (a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y));
  if (Math.abs(d) < 1e-9) return null;
  const a2 = a.x * a.x + a.y * a.y;
  const b2 = b.x * b.x + b.y * b.y;
  const c2 = c.x * c.x + c.y * c.y;
  const cx = (a2 * (b.y - c.y) + b2 * (c.y - a.y) + c2 * (a.y - b.y)) / d;
  const cy = (a2 * (c.x - b.x) + b2 * (a.x - c.x) + c2 * (b.x - a.x)) / d;
  return { cx, cy, r: Math.hypot(a.x - cx, a.y - cy) };
}

/** Arc de cercle de `start` à `end` passant par `through`, échantillonné ; une droite si les trois sont alignés. */
export function arcPoints(start: Pt, end: Pt, through: Pt, steps = 40): Pt[] {
  const circle = circleThrough(start, end, through);
  if (!circle) return [start, end];
  const { cx, cy, r } = circle;
  const angle = (p: Pt) => Math.atan2(p.y - cy, p.x - cx);
  const a0 = angle(start);
  const norm = (v: number) => ((v % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
  // Sens de parcours : celui qui passe par `through` en allant de `start` à `end`.
  const toEnd = norm(angle(end) - a0);
  const toThrough = norm(angle(through) - a0);
  const sweep = toThrough <= toEnd ? toEnd : toEnd - 2 * Math.PI;
  const out: Pt[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = a0 + (sweep * i) / steps;
    out.push({ x: cx + r * Math.cos(t), y: cy + r * Math.sin(t) });
  }
  return out;
}

/** Distance d'un point à une ligne brisée. */
export function distanceToPolyline(px: number, py: number, pts: Pt[], closed = false): number {
  let best = Infinity;
  for (let i = 1; i < pts.length; i++) best = Math.min(best, distanceToSegment(px, py, pts[i - 1].x, pts[i - 1].y, pts[i].x, pts[i].y));
  if (closed && pts.length > 2) best = Math.min(best, distanceToSegment(px, py, pts[pts.length - 1].x, pts[pts.length - 1].y, pts[0].x, pts[0].y));
  if (pts.length === 1) best = Math.hypot(px - pts[0].x, py - pts[0].y);
  return best;
}

/** Le point est-il dans le polygone (règle pair / impair) ? */
export function insidePolygon(px: number, py: number, pts: Pt[]): boolean {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[i];
    const b = pts[j];
    if (a.y > py !== b.y > py && px < ((b.x - a.x) * (py - a.y)) / (b.y - a.y || 1e-12) + a.x) inside = !inside;
  }
  return inside;
}

/** Contour d'une forme à l'écran, à partir de ses points enregistrés déjà convertis en pixels (dans l'ordre x1/y1,
 *  x2/y2, extraPoints), et s'il est fermé. Le cercle donne son contour échantillonné. null : pas assez de points. */
export function shapeOutline(lineType: string, pts: Pt[]): { points: Pt[]; closed: boolean } | null {
  const [a, b, c, d] = pts;
  if (!a || !b) return null;
  switch (lineType) {
    case "circle": {
      const r = circleRadius(a, b);
      const out: Pt[] = [];
      for (let i = 0; i <= 64; i++) {
        const t = (i / 64) * Math.PI * 2;
        out.push({ x: a.x + r * Math.cos(t), y: a.y + r * Math.sin(t) });
      }
      return { points: out, closed: true };
    }
    case "rotatedRectangle":
      return { points: rotatedRectCorners(a, b, c ? thicknessOf(a, b, c) : 0), closed: true };
    case "ellipse":
      return { points: ellipsePoints(a, b, c ? thicknessOf(a, b, c) : 0), closed: true };
    case "triangle":
      return c ? { points: [a, b, c], closed: true } : { points: [a, b], closed: false };
    case "arc":
      return { points: c ? arcPoints(a, b, c) : [a, b], closed: false };
    case "curve":
      return { points: c ? quadraticPoints(a, c, b) : [a, b], closed: false };
    case "doubleCurve":
      return { points: c && d ? cubicPoints(a, c, d, b) : c ? quadraticPoints(a, c, b) : [a, b], closed: false };
    default:
      return { points: pts, closed: false };
  }
}

/** Formes pleines : le survol de leur intérieur compte comme un survol de la forme. */
export const FILLED_SHAPE_TYPES = new Set(["circle", "rotatedRectangle", "ellipse", "triangle"]);

/** Distance du pointeur à une forme : 0 à l'intérieur d'une forme pleine, sinon la distance au contour (au bord du
 *  trait pour le surligneur, dont le trait est épais). */
export function distanceToShape(lineType: string, pts: Pt[], px: number, py: number, strokeWidth?: number): number {
  if (lineType === "highlighter") {
    const ordered = pts;
    return Math.max(0, distanceToPolyline(px, py, ordered) - (strokeWidth ?? HIGHLIGHTER_WIDTH) / 2);
  }
  const outline = shapeOutline(lineType, pts);
  if (!outline) return Infinity;
  if (FILLED_SHAPE_TYPES.has(lineType) && outline.closed && outline.points.length > 2 && insidePolygon(px, py, outline.points)) return 0;
  return distanceToPolyline(px, py, outline.points, outline.closed);
}

/** Point (pixels) qui donne la demi-épaisseur `half` à l'axe p1 → p2 : sur la normale, au milieu de l'axe. Sert à
 *  réécrire extraPoints[0] quand on déplace une poignée d'épaisseur ou un bout de l'axe (l'épaisseur reste la même). */
export function thicknessPoint(p1: Pt, p2: Pt, half: number): Pt {
  return thicknessHandles(p1, p2, half)[0];
}
