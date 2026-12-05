import type { RenderCandlestickChartParams } from "../interfaces/RenderCandlestickChartParams.interface";
import type { ChartCanvasStyle } from "../interfaces/ChartCanvasStyle.interface";
import { calloutBox } from "../drawingRender";
import { textPx } from "./canvasTextScale";
import { contrastingTextColor } from "../formatting";

const CALLOUT_RADIUS = 8;
/** Demi-largeur de la base de la pointe, prise au centre de la bulle. */
const CALLOUT_TAIL_HALF = 7;

/** « Bulle légende » (lineType "callout") : une bulle de texte pleine, coins arrondis, coin bas gauche en x2/y2, dont
 *  la pointe part de son centre et finit sur le point désigné (x1/y1). Pointe et bulle sont remplies de la même
 *  couleur, d'un seul tenant : aucun contour. Fond : `textBackgroundColor`, sinon la couleur du dessin ; texte :
 *  `textColor`, sinon le contraste du fond. Appelé depuis `drawPriceDrawings`, sous la découpe de la zone des prix. */
export function drawCalloutDrawings(ctx: CanvasRenderingContext2D, params: RenderCandlestickChartParams, style: ChartCanvasStyle) {
  const { visibleDrawings, zoomedXScale, zoomedPriceScale, indexForDate } = params;
  const { colorAccent, fontFamily } = style;
  for (const dr of visibleDrawings) {
    if (dr.lineType !== "callout" || !dr.text) continue;
    const ax = zoomedXScale(indexForDate(dr.x1) + 0.5);
    const ay = zoomedPriceScale(dr.y1);
    const bx = zoomedXScale(indexForDate(dr.x2) + 0.5);
    const by = zoomedPriceScale(dr.y2);
    const size = dr.textSize ?? 12;
    const bold = dr.textBold !== false;
    const fill = dr.textBackgroundColor ?? dr.color ?? colorAccent;
    const ink = dr.textColor ?? (fill.startsWith("#") && fill.length >= 7 ? contrastingTextColor(fill) : "#ffffff");

    ctx.save();
    ctx.font = `${dr.textItalic ? "italic" : "normal"} ${bold ? 600 : 400} ${textPx(size)}px ${fontFamily}`;
    const box = calloutBox(bx, by, dr.text, size, ctx.measureText(dr.text).width);
    const cx = box.left + box.width / 2;
    const cy = box.top + box.height / 2;
    ctx.fillStyle = fill;
    // Pointe : de deux points de part et d'autre du centre de la bulle (perpendiculaires à la direction de l'ancre)
    // jusqu'à l'ancre. Une ancre dans la bulle n'en a pas besoin.
    const dx = ax - cx;
    const dy = ay - cy;
    const len = Math.hypot(dx, dy);
    const inside = ax >= box.left && ax <= box.left + box.width && ay >= box.top && ay <= box.top + box.height;
    if (len > 0 && !inside) {
      const nx = (-dy / len) * CALLOUT_TAIL_HALF;
      const ny = (dx / len) * CALLOUT_TAIL_HALF;
      ctx.beginPath();
      ctx.moveTo(cx + nx, cy + ny);
      ctx.lineTo(ax, ay);
      ctx.lineTo(cx - nx, cy - ny);
      ctx.closePath();
      ctx.fill();
    }
    ctx.beginPath();
    ctx.roundRect(box.left, box.top, box.width, box.height, Math.min(CALLOUT_RADIUS, box.height / 2));
    ctx.fill();
    ctx.fillStyle = ink;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(dr.text, box.left + (box.width - ctx.measureText(dr.text).width) / 2, cy);
    ctx.restore();
  }
}
