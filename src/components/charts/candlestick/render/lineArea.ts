import type { RenderCandlestickChartParams } from "../interfaces/RenderCandlestickChartParams.interface";
import type { ChartCanvasStyle } from "../interfaces/ChartCanvasStyle.interface";

/**
 * Aire sous la courbe des types « Ligne de clôture », « Ligne avec marqueurs » et « Ligne en escalier » (interrupteur
 * « Aire » du menu des types de graphique).
 *
 * L'aire par défaut était peinte à 8 % (ligne de clôture) ou 15 % (les deux autres) de la couleur de la ligne : sur la
 * toile à moitié translucide du mode nuit, avec le halo du site derrière, elle ne se voyait plus du tout, et
 * l'interrupteur semblait ne rien faire. Elle est désormais à `DEFAULT_LINE_AREA_ALPHA`, nettement visible en jour
 * comme en nuit, et peinte SOUS le trait (qu'elle ne voile plus).
 */

/** Opacité de l'aire sans couleur choisie : visible sur une toile claire comme sur une toile sombre et translucide. */
export const DEFAULT_LINE_AREA_ALPHA = 0.22;

/** Opacités par défaut du dégradé de l'aire (« Dégradé » dans les paramètres de la ligne de clôture) : haut, bas. */
export const DEFAULT_LINE_AREA_GRADIENT_ALPHA = { top: 0.35, bottom: 0 } as const;

export interface CurvePoint {
  x: number;
  y: number;
}

/** Une couleur `#rgb`, `#rrggbb`, `#rrggbbaa` ou `rgb()/rgba()` en `[r, g, b]` ; null pour une autre écriture. */
export function parseRgb(color: string): [number, number, number] | null {
  const c = color.trim();
  let m = /^#([0-9a-f])([0-9a-f])([0-9a-f])([0-9a-f])?$/i.exec(c);
  if (m) return [parseInt(m[1] + m[1], 16), parseInt(m[2] + m[2], 16), parseInt(m[3] + m[3], 16)];
  m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})(?:[0-9a-f]{2})?$/i.exec(c);
  if (m) return [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)];
  m = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/i.exec(c);
  if (m) return [Number(m[1]), Number(m[2]), Number(m[3])];
  return null;
}

/**
 * Peint l'aire entre la courbe `pts` et le bas `bottom` du panneau des prix.
 *
 * - `fill` : la couleur (opacité comprise) ou le dégradé choisis ; absent, la couleur de la ligne à
 *   `DEFAULT_LINE_AREA_ALPHA` (par `globalAlpha`, donc juste pour toute écriture de couleur CSS : nommée, `hsl()`…).
 * - Les points non finis (cours manquant, échelle pas encore prête) sont ignorés : un seul NaN ne fait plus
 *   disparaître l'aire.
 */
export function fillAreaUnderCurve(
  ctx: CanvasRenderingContext2D,
  pts: readonly CurvePoint[],
  bottom: number,
  lineColor: string,
  fill?: string | CanvasGradient,
): void {
  const finite = pts.filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y));
  if (finite.length < 2 || !Number.isFinite(bottom)) return;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(finite[0].x, bottom);
  for (const p of finite) ctx.lineTo(p.x, p.y);
  ctx.lineTo(finite[finite.length - 1].x, bottom);
  ctx.closePath();
  if (fill !== undefined) {
    ctx.fillStyle = fill;
  } else {
    ctx.globalAlpha *= DEFAULT_LINE_AREA_ALPHA;
    ctx.fillStyle = lineColor;
  }
  ctx.fill();
  ctx.restore();
}

/**
 * Dégradé vertical de l'aire : de `top` (opacité comprise) au point le plus haut de la courbe jusqu'à `bottomColor` au
 * bas du panneau. Sans couleurs choisies, la couleur de la ligne de `DEFAULT_LINE_AREA_GRADIENT_ALPHA.top` à `.bottom`.
 * Null quand la courbe n'a aucun point fini ou que la couleur de la ligne ne se lit pas (le remplissage uni prend le
 * relais, plutôt qu'un dégradé opaque qui couvrirait tout le graphique).
 */
export function areaGradient(
  ctx: CanvasRenderingContext2D,
  pts: readonly CurvePoint[],
  bottom: number,
  lineColor: string,
  top?: string,
  bottomColor?: string,
): CanvasGradient | null {
  let yTop = Infinity;
  for (const p of pts) if (Number.isFinite(p.y) && p.y < yTop) yTop = p.y;
  if (!Number.isFinite(yTop) || !Number.isFinite(bottom)) return null;
  const rgb = parseRgb(lineColor);
  if ((top === undefined || bottomColor === undefined) && !rgb) return null;
  const rgba = (a: number) => `rgba(${rgb![0]}, ${rgb![1]}, ${rgb![2]}, ${a})`;
  const y0 = Math.max(0, Math.min(yTop, bottom - 1));
  const gradient = ctx.createLinearGradient(0, y0, 0, Math.max(y0 + 1, bottom));
  gradient.addColorStop(0, top ?? rgba(DEFAULT_LINE_AREA_GRADIENT_ALPHA.top));
  gradient.addColorStop(1, bottomColor ?? rgba(DEFAULT_LINE_AREA_GRADIENT_ALPHA.bottom));
  return gradient;
}

/**
 * « Ligne de clôture » : l’aire sous la courbe (interrupteur « Aire »), puis le trait. `visible` : les bougies réelles
 * visibles (sans les bougies futures dessinées à part).
 */
export function drawCloseLine(ctx: CanvasRenderingContext2D, params: RenderCandlestickChartParams, style: ChartCanvasStyle, visible: RenderCandlestickChartParams["visible"]): void {
  const { zoomedXScale, zoomedPriceScale, priceHeight } = params;
  const colorAccent = style.colorAccent;
  // Onglet « Bougies » → Ligne de clôture : couleur, épaisseur, style, remplissage (uni ou dégradé, ou aucun).
  const lt = style.chartTypes?.line;
  const lineColor = lt?.color ?? colorAccent;
  // L'aire d'abord, sous le trait : translucide, la grille et les dessins restent lisibles au travers.
  if (visible.length > 1 && lt?.fill === true) {
    const pts = visible.map(({ d, i }) => ({ x: zoomedXScale(i + 0.5), y: zoomedPriceScale(d.close) }));
    const fill = lt.gradient ? (areaGradient(ctx, pts, priceHeight, lineColor, lt.top, lt.bottom) ?? undefined) : lt.fillColor;
    fillAreaUnderCurve(ctx, pts, priceHeight, lineColor, fill);
  }
  ctx.save();
  if (lt?.strokeGradient && visible.some(({ d }) => Number.isFinite(zoomedPriceScale(d.close)))) {
    // Dégradé vertical sur le trait : du point le plus haut de la courbe visible à son point le plus bas.
    let yTop = Infinity;
    let yBottom = -Infinity;
    for (const { d } of visible) {
      const y = zoomedPriceScale(d.close);
      if (y < yTop) yTop = y;
      if (y > yBottom) yBottom = y;
    }
    if (!(yBottom > yTop)) yBottom = yTop + 1;
    const strokeGradient = ctx.createLinearGradient(0, yTop, 0, yBottom);
    strokeGradient.addColorStop(0, lt.strokeGradient.top);
    strokeGradient.addColorStop(1, lt.strokeGradient.bottom);
    ctx.strokeStyle = strokeGradient;
  } else {
    ctx.strokeStyle = lineColor;
  }
  ctx.lineWidth = lt?.width ?? 1.5;
  ctx.setLineDash(lt?.dash ?? []);
  ctx.beginPath();
  visible.forEach(({ d, i }, k) => {
    const x = zoomedXScale(i + 0.5);
    const y = zoomedPriceScale(d.close);
    if (k === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();
  ctx.restore();
}
