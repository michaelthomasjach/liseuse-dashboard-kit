import type { RenderCandlestickChartParams } from "../interfaces/RenderCandlestickChartParams.interface";
import type { TrendLineDrawing } from "../interfaces/TrendLineDrawing.interface";
import { detectInitialMove, exitOdds } from "../patternContext";
import { drawPillLabel } from "../drawingRender";

type P = { x: Date; y: number };
type S = { x: number; y: number };

/** Écart entre le point le plus haut (sommet) ou le plus bas (creux) de la figure et le tag des probabilités, au-delà
 *  des tags des points. */
const ODDS_OFFSET = 50;

/**
 * Contexte d'une figure chartiste (ETE, double / triple creux ou sommet), dessiné avec la figure :
 * - le mouvement initial (`detectInitialMove`) : un trait fin et discret, dans la couleur de la figure, de son pivot de
 *   départ jusqu'au point 1, avec un petit point au départ ; rien si les bougies ne suffisent pas ; masquable
 *   (`initialMoveHidden`) ;
 * - les probabilités de sortie (`exitOdds`) dans un tag au même style que les étiquettes des points, centré sous la
 *   figure (au-dessus pour un sommet) ; masquable (`exitOddsHidden`).
 */
export function drawPatternContext(
  ctx: CanvasRenderingContext2D,
  params: RenderCandlestickChartParams,
  dr: TrendLineDrawing,
  raw: readonly P[],
  points: readonly S[],
  lineColor: string,
  colorBg: string,
  fontFamily: string,
  breakout: "up" | "down"
) {
  const { data, zoomedXScale, zoomedPriceScale, indexForDate } = params;
  const move = detectInitialMove(data, raw, indexForDate);

  if (move && !dr.initialMoveHidden) {
    const sx = zoomedXScale(indexForDate(move.start.x) + 0.5);
    const sy = zoomedPriceScale(move.start.y);
    ctx.save();
    ctx.strokeStyle = lineColor;
    ctx.fillStyle = lineColor;
    ctx.globalAlpha = 0.45;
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
    const { text } = exitOdds(dr, move?.direction ?? null);
    const x = (points[0]!.x + points[points.length - 1]!.x) / 2;
    const ys = points.map((p) => p.y);
    // Cassure vers le bas (sommet) : au-dessus du plus haut ; vers le haut (creux) : sous le plus bas.
    const wanted = breakout === "down" ? Math.min(...ys) - ODDS_OFFSET : Math.max(...ys) + ODDS_OFFSET;
    // Gardé dans le panneau des prix (moitié de la hauteur du tag, 17 px, plus une marge) : sinon coupé au bord.
    const y = Math.max(12, Math.min(params.priceHeight - 12, wanted));
    drawPillLabel(ctx, x, y, text, lineColor, colorBg, fontFamily, "center");
  }
}
