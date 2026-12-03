import type { RenderCandlestickChartParams } from "../interfaces/RenderCandlestickChartParams.interface";
import type { TrendLineDrawing } from "../interfaces/TrendLineDrawing.interface";
import { exitOdds, resolveInitialMove } from "../patternContext";
import { drawPillLabel } from "../drawingRender";
import { pillRectAt, placeTag, type Rect } from "../tagPlacement";
import { timeframeLabelBoxes } from "./timeframeLabelBoxes";
import { applyStrokeHalo } from "../pillPalette";
import { textPx } from "./canvasTextScale";

type S = { x: number; y: number };

/** Écart entre le point le plus haut (sommet) ou le plus bas (creux) de la figure et le tag des probabilités, au-delà
 *  des tags des points. */
const ODDS_OFFSET = 50;
/** Même écart, de l'autre côté de la figure (où seuls les tags des points opposés peuvent se trouver). */
const ODDS_OFFSET_OTHER_SIDE = 40;

/** Rectangle d'un tag de `text` centré en (cx, cy), mesuré dans la police des tags. */
export function pillRect(ctx: CanvasRenderingContext2D, cx: number, cy: number, text: string, fontFamily: string): Rect {
  ctx.save();
  ctx.font = `700 ${textPx(10)}px ${fontFamily}`;
  const width = ctx.measureText(text).width;
  ctx.restore();
  return pillRectAt(cx, cy, width);
}

/**
 * Tag du nom d'un point de figure (« Tête », « Creux 1 »…) : à sa place habituelle (`preferredY`) s'il y tient entier,
 * à 6 px au moins des bords du panneau, sans chevaucher les `obstacles` ; sinon de l'autre côté du point (`otherY`,
 * vers l'intérieur de la figure) ; sinon à la place libre la plus proche, jamais coupé. Dessine le tag et ajoute son
 * rectangle aux obstacles, pour les tags suivants.
 */
export function drawPointPill(
  ctx: CanvasRenderingContext2D,
  params: Pick<RenderCandlestickChartParams, "dims" | "priceHeight">,
  x: number,
  preferredY: number,
  otherY: number,
  text: string,
  bg: string,
  /** Fond du graphique : texte du tag par défaut, et fond sur lequel sa couleur doit se distinguer (`drawPillLabel`). */
  chartBg: string,
  fontFamily: string,
  obstacles: Rect[]
) {
  const size = pillRect(ctx, 0, 0, text, fontFamily);
  const at = placeTag(size.w, size.h, [{ x, y: preferredY }, { x, y: otherY }], obstacles, params.dims.boundedWidth, params.priceHeight);
  drawPillLabel(ctx, at.x, at.y, text, bg, chartBg, fontFamily, "center", chartBg);
  obstacles.push({ x: at.x - size.w / 2, y: at.y - size.h / 2, w: size.w, h: size.h });
}

/**
 * Contexte d'une figure chartiste (ETE, double / triple creux ou sommet), dessiné avec la figure :
 * - le mouvement initial (`resolveInitialMove` : le point choisi à la main, sinon la détection automatique) : un trait fin et discret, dans la couleur de la figure, de son pivot de
 *   départ jusqu'au point 1, avec un petit point au départ ; rien si les bougies ne suffisent pas ; masquable
 *   (`initialMoveHidden`) ;
 * - les probabilités de sortie (`exitOdds`) dans un tag au même style que les étiquettes des points, centré sous la
 *   figure (au-dessus pour un sommet) ; masquable (`exitOddsHidden`).
 */
export function drawPatternContext(
  ctx: CanvasRenderingContext2D,
  params: RenderCandlestickChartParams,
  dr: TrendLineDrawing,
  points: readonly S[],
  lineColor: string,
  colorBg: string,
  fontFamily: string,
  breakout: "up" | "down",
  /** Les tags déjà posés sur la figure (noms des points, numéros) : le tag des probabilités ne les chevauche pas. */
  obstacles: readonly Rect[] = []
) {
  const { data, zoomedXScale, zoomedPriceScale, indexForDate } = params;
  const move = resolveInitialMove(dr, data, indexForDate);

  if (move && !dr.initialMoveHidden) {
    const sx = zoomedXScale(indexForDate(move.start.x) + 0.5);
    const sy = zoomedPriceScale(move.start.y);
    ctx.save();
    ctx.strokeStyle = lineColor;
    ctx.fillStyle = lineColor;
    ctx.globalAlpha = 0.45;
    applyStrokeHalo(ctx, lineColor, colorBg);
    ctx.lineWidth = 1;
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(points[0]!.x, points[0]!.y);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(sx, sy, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  if (!dr.exitOddsHidden) {
    const odds = exitOdds(dr, move?.direction ?? null);
    if (!odds) return;
    const { text } = odds;
    const midX = (points[0]!.x + points[points.length - 1]!.x) / 2;
    const ys = points.map((p) => p.y);
    const top = Math.min(...ys);
    const bottomY = Math.max(...ys);
    const last = points[points.length - 1]!;
    const size = pillRect(ctx, 0, 0, text, fontFamily);
    // Par ordre de préférence : au-dessus d'un sommet / sous un creux (côté de la cassure attendue), de l'autre côté de
    // la figure, à droite du dernier point, puis à l'intérieur de la figure (ramené dans le panneau plutôt que coupé).
    const candidates = [
      { x: midX, y: breakout === "down" ? top - ODDS_OFFSET : bottomY + ODDS_OFFSET },
      { x: midX, y: breakout === "down" ? bottomY + ODDS_OFFSET_OTHER_SIDE : top - ODDS_OFFSET_OTHER_SIDE },
      { x: last.x + 12 + size.w / 2, y: last.y },
      { x: midX, y: (top + bottomY) / 2 },
    ];
    // Les étiquettes d'unité de temps des dessins (celle de la figure comprise) sont aussi à éviter.
    const all = [...obstacles, ...timeframeLabelBoxes(ctx, params, fontFamily)];
    const at = placeTag(size.w, size.h, candidates, all, params.dims.boundedWidth, params.priceHeight);
    drawPillLabel(ctx, at.x, at.y, text, lineColor, colorBg, fontFamily, "center", colorBg);
  }
}
