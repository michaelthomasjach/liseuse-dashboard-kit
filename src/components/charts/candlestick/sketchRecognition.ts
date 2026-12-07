import type { TrendLineDrawing } from "./interfaces/TrendLineDrawing.interface";
import type { DataPoint } from "./interfaces/DataPoint.interface";
import { uiText } from "./uiText";

/** « Dessiner à main levée » : reconnaissance d'un tracé fait au doigt ou à la souris (appui maintenu puis tracé, sans
 *  outil armé), remplacé au relâchement par le vrai dessin auquel il ressemble.
 *
 *  Tout se fait en pixels d'écran (le tracé tel qu'on le voit, y vers le bas), sans rien connaître du graphique : le
 *  module est pur et se teste avec des tracés synthétiques. `recognizeSketch` rend les interprétations classées (la
 *  meilleure d'abord, avec une confiance de 0 à 1) ; `sketchCandidateToDrawing` en fait un dessin, avec les conversions
 *  pixel → date / prix que lui passe le graphique.
 *
 *  Étapes : le tracé est nettoyé (points en double retirés), rééchantillonné à pas régulier, puis simplifié en sommets
 *  (Ramer-Douglas-Peucker, les virages trop doux fusionnés). On en tire la droiture (corde / longueur, écart maximal à
 *  la corde), les virages, les demi-tours, la fermeture (distance entre le début et la fin) et, pour une forme fermée,
 *  l'écart moyen au cadre (rectangle) et à l'ellipse inscrite dans ce cadre. */

export interface SketchPoint {
  x: number;
  y: number;
}

/** Les formes reconnues. `horizontalRay` / `trendRay` : un trait qui finit sur l'axe des prix (demi-droite) ;
 *  `erase` : un gribouillis serré, qui efface le dessin qu'il recouvre ; `freehand` : aucune forme, le tracé tel quel. */
export type SketchShapeKind =
  | "trendline"
  | "horizontal"
  | "vertical"
  | "horizontalRay"
  | "trendRay"
  | "rectangle"
  | "ellipse"
  | "circle"
  | "triangle"
  | "fibonacci"
  | "path"
  | "arrow"
  | "erase"
  | "freehand";

export interface SketchCandidate {
  kind: SketchShapeKind;
  /** 0 à 1. */
  confidence: number;
  /** Les points clés de la forme, en pixels (voir `sketchCandidateToDrawing` pour leur sens selon la forme). */
  points: SketchPoint[];
}

export interface SketchRecognitionOptions {
  /** Abscisse (px, même repère que le tracé) où commence l'axe des prix à droite du tracé : un trait qui finit au-delà
   *  devient une demi-droite. Absent : jamais de demi-droite. */
  priceAxisX?: number;
}

/** Durée de l'appui maintenu (presque immobile) qui arme le dessin à main levée. */
export const SKETCH_HOLD_MS = 1000;
/** Distance que le pointeur peut parcourir pendant l'appui sans le transformer en glisser (souris, doigt). */
export const SKETCH_HOLD_SLOP_PX = 6;
export const SKETCH_HOLD_SLOP_TOUCH_PX = 10;
/** Un tracé plus court que ceci n'est rien (un appui maintenu relâché sur place). */
export const SKETCH_MIN_LENGTH_PX = 14;
/** Écart (px) sous lequel une ligne horizontale s'accroche au plus haut / plus bas d'une mèche. */
export const SKETCH_WICK_SNAP_PX = 6;

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const dist = (a: SketchPoint, b: SketchPoint) => Math.hypot(b.x - a.x, b.y - a.y);

function distToSegment(p: SketchPoint, a: SketchPoint, b: SketchPoint): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) return dist(p, a);
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

function pathLength(pts: readonly SketchPoint[]): number {
  let total = 0;
  for (let i = 1; i < pts.length; i++) total += dist(pts[i - 1], pts[i]);
  return total;
}

function bounds(pts: readonly SketchPoint[]) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of pts) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  return { minX, minY, maxX, maxY, w: maxX - minX, h: maxY - minY };
}

function median(values: number[]): number {
  const s = [...values].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/** Points consécutifs à moins d'un demi-pixel retirés (un pointeur immobile en envoie plusieurs). */
function dedupe(pts: readonly SketchPoint[]): SketchPoint[] {
  const out: SketchPoint[] = [];
  for (const p of pts) {
    if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) continue;
    const last = out[out.length - 1];
    if (!last || dist(last, p) >= 0.5) out.push({ x: p.x, y: p.y });
  }
  return out;
}

/** Moyenne glissante sur les points à moins de `radius` px de chemin de chaque côté ; extrémités inchangées. */
function smooth(pts: readonly SketchPoint[], radius: number): SketchPoint[] {
  if (pts.length < 3) return pts.slice();
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + dist(pts[i - 1], pts[i]));
  return pts.map((p, i) => {
    if (i === 0 || i === pts.length - 1) return { ...p };
    let sx = 0;
    let sy = 0;
    let n = 0;
    for (let j = i; j >= 0 && cum[i] - cum[j] <= radius; j--) {
      sx += pts[j].x;
      sy += pts[j].y;
      n++;
    }
    for (let j = i + 1; j < pts.length && cum[j] - cum[i] <= radius; j++) {
      sx += pts[j].x;
      sy += pts[j].y;
      n++;
    }
    return { x: sx / n, y: sy / n };
  });
}

/** Le tracé rééchantillonné en `n` points régulièrement espacés le long de son chemin. */
export function resampleStroke(pts: readonly SketchPoint[], n: number): SketchPoint[] {
  if (pts.length < 2) return pts.map((p) => ({ ...p }));
  const step = pathLength(pts) / (n - 1);
  if (step === 0) return [{ ...pts[0] }];
  const out: SketchPoint[] = [{ ...pts[0] }];
  let acc = 0;
  let prev = pts[0];
  let i = 1;
  while (i < pts.length) {
    const cur = pts[i];
    const d = dist(prev, cur);
    if (acc + d >= step && d > 0) {
      const t = (step - acc) / d;
      const q = { x: prev.x + t * (cur.x - prev.x), y: prev.y + t * (cur.y - prev.y) };
      out.push(q);
      prev = q;
      acc = 0;
    } else {
      acc += d;
      prev = cur;
      i++;
    }
  }
  if (out.length < n) out.push({ ...pts[pts.length - 1] });
  return out.slice(0, n);
}

/** Ramer-Douglas-Peucker : les sommets qui s'écartent de plus de `eps` px de la corde. */
function simplify(pts: readonly SketchPoint[], eps: number): SketchPoint[] {
  if (pts.length < 3) return pts.slice();
  const a = pts[0];
  const b = pts[pts.length - 1];
  let maxD = -1;
  let idx = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    const d = distToSegment(pts[i], a, b);
    if (d > maxD) {
      maxD = d;
      idx = i;
    }
  }
  if (maxD <= eps) return [a, b];
  const left = simplify(pts.slice(0, idx + 1), eps);
  const right = simplify(pts.slice(idx), eps);
  return [...left.slice(0, -1), ...right];
}

/** Angle de virage en b (0 : tout droit, 180 : demi-tour), en degrés. */
function turnAngle(a: SketchPoint, b: SketchPoint, c: SketchPoint): number {
  const v1x = b.x - a.x;
  const v1y = b.y - a.y;
  const v2x = c.x - b.x;
  const v2y = c.y - b.y;
  const n = Math.hypot(v1x, v1y) * Math.hypot(v2x, v2y);
  if (n === 0) return 0;
  const cos = Math.max(-1, Math.min(1, (v1x * v2x + v1y * v2y) / n));
  return (Math.acos(cos) * 180) / Math.PI;
}

/** Les sommets dont le virage est plus doux que `minTurn` degrés sont retirés, le plus doux d'abord. */
function mergeShallowTurns(vertices: SketchPoint[], minTurn: number): SketchPoint[] {
  const v = vertices.slice();
  while (v.length > 2) {
    let best = -1;
    let bestTurn = Infinity;
    for (let i = 1; i < v.length - 1; i++) {
      const t = turnAngle(v[i - 1], v[i], v[i + 1]);
      if (t < bestTurn) {
        bestTurn = t;
        best = i;
      }
    }
    if (bestTurn >= minTurn) break;
    v.splice(best, 1);
  }
  return v;
}

/** Les interprétations d'un tracé à main levée, la plus probable d'abord. Vide pour un tracé trop court.
 *  `freehand` (le tracé tel quel) est toujours proposé, en dernier recours. */
export function recognizeSketch(raw: readonly SketchPoint[], options: SketchRecognitionOptions = {}): SketchCandidate[] {
  const cleaned = dedupe(raw);
  if (cleaned.length < 2 || pathLength(cleaned) < SKETCH_MIN_LENGTH_PX) return [];
  // Le tremblement de la main allonge le chemin sans rien dire de la forme : on lisse d'abord (moyenne glissante sur
  // ~3 px de chaque côté), les extrémités gardées telles quelles.
  const pts = smooth(cleaned, 4);
  const L = pathLength(pts);
  if (pts.length < 2 || L < SKETCH_MIN_LENGTH_PX) return [];
  const box = bounds(pts);
  const D = Math.max(1, Math.hypot(box.w, box.h));
  const first = pts[0];
  const last = pts[pts.length - 1];
  const chord = dist(first, last);
  const rs = resampleStroke(pts, Math.max(32, Math.min(256, Math.round(L / 4))));
  const vertices = mergeShallowTurns(simplify(rs, Math.max(4, 0.035 * D)), 28);
  const turns: number[] = [];
  for (let i = 1; i < vertices.length - 1; i++) turns.push(turnAngle(vertices[i - 1], vertices[i], vertices[i + 1]));
  const reversals = turns.filter((t) => t >= 120).length;

  const out: SketchCandidate[] = [];
  const push = (kind: SketchShapeKind, confidence: number, points: SketchPoint[]) => {
    if (confidence <= 0.05) return;
    const known = out.find((c) => c.kind === kind);
    if (known) {
      if (known.confidence < confidence) Object.assign(known, { confidence, points });
      return;
    }
    out.push({ kind, confidence: Math.min(1, confidence), points });
  };

  // Gribouillis serré : beaucoup de demi-tours dans une petite surface (chemin bien plus long que le cadre).
  const scribble = reversals >= 4 ? clamp01((reversals - 3) / 3) * clamp01((L / D - 2.2) / 1.5) : 0;
  if (scribble > 0.3) push("erase", 0.6 + 0.4 * scribble, rs);

  const minSide = Math.min(box.w, box.h);
  const maxSide = Math.max(box.w, box.h);
  const closed = chord <= Math.max(14, 0.25 * D) && L >= 1.7 * D && minSide >= Math.max(10, 0.12 * maxSide);

  if (closed) {
    // Écart moyen de chaque point au bord du cadre (rectangle) et à l'ellipse inscrite, rapporté au petit côté.
    const cx = (box.minX + box.maxX) / 2;
    const cy = (box.minY + box.maxY) / 2;
    const a = Math.max(1, box.w / 2);
    const b = Math.max(1, box.h / 2);
    let rectErr = 0;
    let ellErr = 0;
    for (const p of rs) {
      rectErr += Math.min(Math.abs(p.x - box.minX), Math.abs(p.x - box.maxX), Math.abs(p.y - box.minY), Math.abs(p.y - box.maxY));
      const r = Math.hypot((p.x - cx) / a, (p.y - cy) / b);
      ellErr += Math.abs(r - 1) * Math.min(a, b);
    }
    rectErr /= rs.length * Math.max(1, minSide);
    ellErr /= rs.length * Math.max(1, minSide);
    const total = rectErr + ellErr + 1e-9;
    // Qualité de la meilleure des deux : un triangle ou une boucle tordue ne colle bien à aucune.
    const quality = clamp01(1 - (Math.min(rectErr, ellErr) - 0.03) / 0.12);
    const closure = 0.75 + 0.25 * clamp01(1 - chord / (0.3 * D));
    let rectConf = (0.4 + 0.6 * (ellErr / total)) * quality * closure * (1 - 0.6 * scribble);
    let ellConf = (0.4 + 0.6 * (rectErr / total)) * quality * closure * (1 - 0.6 * scribble);
    // Coins nets : un rectangle tracé à la main en a quatre (tournants d'au moins ~55°, le point de départ compris
    // quand le tracé s'y referme), une boucle ronde aucun. Les écarts au cadre et à l'ellipse seuls se trompaient sur
    // un rectangle aux coins un peu arrondis ou aux côtés penchés : ils le prenaient pour une ellipse.
    let sharp = turns.filter((t) => t >= 55).length;
    if (vertices.length >= 3 && turnAngle(vertices[vertices.length - 2], vertices[vertices.length - 1], vertices[1]) >= 55) sharp++;
    if (sharp >= 4 && sharp <= 6 && rectErr < 0.25) {
      rectConf = Math.max(rectConf, (0.88 - 0.03 * (sharp - 4)) * closure * (1 - 0.6 * scribble));
      ellConf *= 0.55;
    } else if (sharp <= 1) {
      ellConf = Math.max(ellConf, 0.8 * closure * quality * (1 - 0.6 * scribble));
      rectConf *= 0.6;
    }
    push("rectangle", rectConf, [
      { x: box.minX, y: box.minY },
      { x: box.maxX, y: box.maxY },
    ]);
    push("ellipse", ellConf, [
      { x: box.minX, y: cy },
      { x: box.maxX, y: cy },
      { x: cx, y: box.minY },
    ]);
    // Triangle : trois coins nets (le départ compte s'il en est un : le tracé y tourne en se refermant).
    const corners = vertices.slice(1, -1);
    if (vertices.length >= 3 && turnAngle(vertices[vertices.length - 2], vertices[0], vertices[1]) >= 45) corners.unshift(vertices[0]);
    if (corners.length === 3) push("triangle", 0.82 * closure * (1 - 0.6 * scribble), corners);
    const aspect = minSide / Math.max(1, maxSide);
    if (aspect >= 0.8) push("circle", ellConf * (0.8 + 0.15 * clamp01((aspect - 0.8) / 0.2)), [{ x: cx, y: cy }, { x: cx + (a + b) / 2, y: cy }]);
  } else {
    // Droiture : les points restent près de la corde (écart moyen et maximal, rapportés à sa longueur) et avancent le
    // long d'elle sans revenir en arrière. La longueur du chemin seule ne suffit pas : le tremblement l'allonge.
    let maxDev = 0;
    let sumDev2 = 0;
    let back = 0;
    const ux = (last.x - first.x) / Math.max(chord, 1e-9);
    const uy = (last.y - first.y) / Math.max(chord, 1e-9);
    for (let i = 0; i < rs.length; i++) {
      const dev = distToSegment(rs[i], first, last);
      maxDev = Math.max(maxDev, dev);
      sumDev2 += dev * dev;
      if (i > 0) back += Math.max(0, -((rs[i].x - rs[i - 1].x) * ux + (rs[i].y - rs[i - 1].y) * uy));
    }
    const rel = Math.max(chord, 1);
    const rmsDev = Math.sqrt(sumDev2 / rs.length) / rel;
    const straight =
      clamp01(1 - (rmsDev - 0.02) / 0.06) * clamp01(1 - (maxDev / rel - 0.06) / 0.12) * clamp01(1 - (back / rel - 0.06) / 0.14);
    const segs = [];
    for (let i = 1; i < vertices.length; i++) {
      const a = vertices[i - 1];
      const b = vertices[i];
      segs.push({ a, b, len: dist(a, b), dy: b.y - a.y });
    }
    const segTotal = segs.reduce((s, g) => s + g.len, 0) || 1;

    // Flèche : un long trait droit, puis un petit crochet qui repart en arrière au bout (une ou deux barbes).
    let arrow = 0;
    if (segs.length >= 2 && segs.length <= 4) {
      const main = segs[0];
      const mainFrac = main.len / segTotal;
      const tail = vertices.slice(2);
      const tailExtent = Math.max(...tail.map((p) => dist(p, main.b)));
      if (tailExtent <= 0.45 * main.len && tailExtent >= Math.max(6, 0.04 * main.len)) {
        arrow = 0.92 * clamp01((turns[0] - 95) / 35) * clamp01((mainFrac - 0.55) / 0.2);
        push("arrow", arrow, [main.a, main.b]);
      }
    }

    // Une flèche bien formée passe devant les lignes simples, qui restent proposées (Tab).
    const damp = 1 - 0.5 * arrow;

    const angle = (Math.atan2(Math.abs(last.y - first.y), Math.abs(last.x - first.x)) * 180) / Math.PI;
    const horiz = damp * straight * clamp01(1 - (angle - 3) / 9);
    const vert = damp * straight * clamp01(1 - (90 - angle - 3) / 9);
    const trend = damp * straight * (0.9 - 0.3 * Math.max(horiz, vert));
    const endsOnAxis = options.priceAxisX !== undefined && last.x >= options.priceAxisX - 2 && last.x > first.x;
    const yLevel = median(rs.map((p) => p.y));
    const xLevel = median(rs.map((p) => p.x));
    if (endsOnAxis) {
      push("horizontalRay", 0.98 * horiz, [{ x: first.x, y: yLevel }, { x: last.x, y: yLevel }]);
      push("horizontal", 0.88 * horiz, [{ x: box.minX, y: yLevel }, { x: box.maxX, y: yLevel }]);
      push("trendRay", trend + 0.04, [first, last]);
      push("trendline", trend - 0.04, [first, last]);
    } else {
      push("horizontal", 0.97 * horiz, [{ x: box.minX, y: yLevel }, { x: box.maxX, y: yLevel }]);
      push("trendline", trend, [first, last]);
    }
    push("vertical", 0.97 * vert, [{ x: xLevel, y: box.minY }, { x: xLevel, y: box.maxY }]);

    // Retracement de Fibonacci : trois jambes de taille comparable qui alternent (baisse, hausse, baisse — ou l'inverse).
    if (segs.length === 3) {
      const [s1, s2, s3] = segs;
      const minFrac = Math.min(s1.len, s2.len, s3.len) / segTotal;
      const alternate = Math.sign(s1.dy) === Math.sign(s3.dy) && Math.sign(s1.dy) !== Math.sign(s2.dy) && Math.sign(s2.dy) !== 0;
      const swings = Math.min(Math.abs(s1.dy), Math.abs(s2.dy), Math.abs(s3.dy)) >= 0.15 * Math.max(1, box.h);
      if (alternate && swings && minFrac >= 0.1) {
        let hi = 0;
        let lo = 0;
        vertices.forEach((p, i) => {
          if (p.y < vertices[hi].y) hi = i;
          if (p.y > vertices[lo].y) lo = i;
        });
        const [i1, i2] = hi < lo ? [hi, lo] : [lo, hi];
        push("fibonacci", 0.86 * clamp01((minFrac - 0.08) / 0.12) * (1 - 0.6 * scribble), [vertices[i1], vertices[i2]]);
      }
    }

    // Tracé à angles vifs (ouvert) : une ligne brisée par ses sommets.
    const corners = vertices.length - 2;
    if (corners >= 1 && corners <= 12) {
      const sharp = turns.filter((t) => t >= 35).length / corners;
      push("path", (0.5 + 0.1 * Math.min(corners, 3)) * (0.6 + 0.4 * sharp) * (1 - 0.7 * scribble), vertices);
    }
  }

  out.sort((x, y) => y.confidence - x.confidence);
  // Le tracé tel quel, toujours proposé : en tête si rien ne ressemble vraiment à une forme, en dernier sinon.
  const best = out[0]?.confidence ?? 0;
  const freehand: SketchCandidate = { kind: "freehand", confidence: best < 0.3 ? 0.3 : Math.min(0.2, out[out.length - 1].confidence * 0.9), points: simplify(rs, 1.5) };
  if (best < 0.3) out.unshift(freehand);
  else out.push(freehand);
  return out;
}

/** Le niveau (`value`) le plus proche de `yPx`, à moins de `tolerancePx` ; sinon null. Sert à accrocher une ligne
 *  horizontale au plus haut ou au plus bas d'une mèche, comme l'aimant. */
export function snapToNearestLevel(yPx: number, levels: readonly { px: number; value: number }[], tolerancePx = SKETCH_WICK_SNAP_PX): number | null {
  let best: { px: number; value: number } | null = null;
  for (const l of levels) if (Math.abs(l.px - yPx) <= tolerancePx && (!best || Math.abs(l.px - yPx) < Math.abs(best.px - yPx))) best = l;
  return best ? best.value : null;
}

/** Ce qu'un gribouillis efface : le dessin que le plus de points du gribouillis touchent (à moins de `hitPx`), ou dont le
 *  cadre contient le centre du gribouillis. Null si aucun n'est assez recouvert. */
export function pickEraseTarget(
  stroke: readonly SketchPoint[],
  targets: readonly { id: string; distanceAt: (x: number, y: number) => number; bounds?: { minX: number; minY: number; maxX: number; maxY: number } }[],
  hitPx = 12,
): string | null {
  if (stroke.length === 0 || targets.length === 0) return null;
  const box = bounds(stroke);
  const cx = (box.minX + box.maxX) / 2;
  const cy = (box.minY + box.maxY) / 2;
  let bestId: string | null = null;
  let bestScore = 0;
  for (const t of targets) {
    let hits = 0;
    for (const p of stroke) if (t.distanceAt(p.x, p.y) <= hitPx) hits++;
    let score = hits / stroke.length;
    const b = t.bounds;
    if (b && cx >= b.minX - 4 && cx <= b.maxX + 4 && cy >= b.minY - 4 && cy <= b.maxY + 4) score += 0.3;
    if (score > bestScore) {
      bestScore = score;
      bestId = t.id;
    }
  }
  return bestScore >= 0.25 ? bestId : null;
}

/** Nom affiché d'une forme reconnue (étiquette « Tab » sous le dessin, fenêtre d'aide). */
export function sketchShapeLabel(kind: SketchShapeKind): string {
  switch (kind) {
    case "trendline":
      return uiText("Ligne de tendance", "Trend line", "Línea de tendencia");
    case "horizontal":
      return uiText("Ligne horizontale", "Horizontal line", "Línea horizontal");
    case "vertical":
      return uiText("Ligne verticale", "Vertical line", "Línea vertical");
    case "horizontalRay":
      return uiText("Ligne horizontale (à partir d'une date)", "Horizontal ray", "Rayo horizontal");
    case "trendRay":
      return uiText("Demi-droite", "Ray", "Semirrecta");
    case "rectangle":
      return uiText("Rectangle", "Rectangle", "Rectángulo");
    case "ellipse":
      return uiText("Ellipse", "Ellipse", "Elipse");
    case "circle":
      return uiText("Cercle", "Circle", "Círculo");
    case "triangle":
      return uiText("Triangle", "Triangle", "Triángulo");
    case "fibonacci":
      return uiText("Retracement de Fibonacci", "Fibonacci retracement", "Retroceso de Fibonacci");
    case "path":
      return uiText("Tracé brisé", "Path", "Trazado");
    case "arrow":
      return uiText("Ligne fléchée", "Arrow line", "Línea con flecha");
    case "erase":
      return uiText("Effacer", "Erase", "Borrar");
    case "freehand":
      return uiText("Tracé libre", "Freehand", "Trazo libre");
  }
}

/** Ce que la conversion d'une forme en dessin demande au graphique. */
export interface SketchDrawingContext {
  id: string;
  style: { color: string; textColor?: string; strokeWidth: number };
  /** Pixel → date / prix (même conversion qu'un clic). */
  toData: (p: SketchPoint) => DataPoint;
  /** Première et dernière dates des bougies : une ligne horizontale les couvre, comme celle de l'outil. */
  firstDate: Date;
  lastDate: Date;
  /** Prix d'une ligne horizontale tracée à `yPx` entre `x0` et `x1` (px) : le plus haut ou le plus bas d'une mèche
   *  proche, sinon null (le prix sous le tracé). */
  snapLevel?: (yPx: number, x0: number, x1: number) => number | null;
}

/** Le dessin d'une forme reconnue, prêt pour `commitDrawings` ; null pour `erase` (rien à créer). */
export function sketchCandidateToDrawing(c: SketchCandidate, ctx: SketchDrawingContext): TrendLineDrawing | null {
  const base = { id: ctx.id, ...ctx.style };
  const pts = c.points;
  const d = (p: SketchPoint) => ctx.toData(p);
  const levelOf = (p0: SketchPoint, p1: SketchPoint) => ctx.snapLevel?.(p0.y, Math.min(p0.x, p1.x), Math.max(p0.x, p1.x)) ?? d(p0).y;
  switch (c.kind) {
    case "erase":
      return null;
    case "trendline":
    case "trendRay": {
      const [a, b] = pts;
      const [l, r] = a.x <= b.x ? [a, b] : [b, a];
      const p1 = d(l);
      const p2 = d(r);
      return { ...base, x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y, ...(c.kind === "trendRay" ? { extend: "right" as const } : {}) };
    }
    case "arrow": {
      const [a, b] = pts;
      const p1 = d(a);
      const p2 = d(b);
      // La pointe au bout du tracé, de quelque côté qu'il aille (arrowLeft / arrowRight sont des côtés de l'écran).
      return { ...base, x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y, ...(b.x >= a.x ? { arrowRight: true } : { arrowLeft: true }) };
    }
    case "horizontal": {
      const y = levelOf(pts[0], pts[1]);
      return { ...base, x1: ctx.firstDate, y1: y, x2: ctx.lastDate, y2: y, lineType: "horizontal" };
    }
    case "horizontalRay": {
      const y = levelOf(pts[0], pts[1]);
      const x = d(pts[0]).x;
      return { ...base, x1: x, y1: y, x2: x, y2: y, lineType: "ray" };
    }
    case "vertical": {
      const top = d(pts[0]);
      const bottom = d(pts[1]);
      return { ...base, x1: top.x, y1: top.y, x2: top.x, y2: bottom.y, lineType: "vertical" };
    }
    case "rectangle": {
      const p1 = d(pts[0]);
      const p2 = d(pts[1]);
      return { ...base, x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y, lineType: "rectangle" };
    }
    case "ellipse": {
      const p1 = d(pts[0]);
      const p2 = d(pts[1]);
      return { ...base, x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y, lineType: "ellipse", extraPoints: [d(pts[2])] };
    }
    case "circle": {
      const p1 = d(pts[0]);
      const p2 = d(pts[1]);
      return { ...base, x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y, lineType: "circle" };
    }
    case "triangle": {
      const [p1, p2, p3] = pts.map(d);
      return { ...base, x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y, lineType: "triangle", extraPoints: [p3] };
    }
    case "fibonacci": {
      const p1 = d(pts[0]);
      const p2 = d(pts[1]);
      return { ...base, x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y, lineType: "fibonacci" };
    }
    case "path": {
      // « Flèche coudée » : la ligne brisée de la bibliothèque (un trait par sommet, une pointe au dernier).
      const all = pts.map(d);
      return { ...base, x1: all[0].x, y1: all[0].y, x2: all[1].x, y2: all[1].y, lineType: "elbowArrow", extraPoints: all.slice(2) };
    }
    case "freehand": {
      const all = pts.map(d);
      const firstP = all[0];
      const lastP = all[all.length - 1];
      return { ...base, x1: firstP.x, y1: firstP.y, x2: lastP.x, y2: lastP.y, lineType: "brush", extraPoints: all.slice(1, -1) };
    }
  }
}
