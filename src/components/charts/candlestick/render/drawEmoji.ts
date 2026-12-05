import type { RenderCandlestickChartParams } from "../interfaces/RenderCandlestickChartParams.interface";
import { EMOJI_FONT_STACK } from "../drawingRender";
import { EMOJI_DEFAULT_SIZE } from "../constants";

/** « Émojis » (lineType "emoji") : l'émoji Unicode natif de `dr.text`, peint par `fillText` avec la police
 *  d'émojis du système, centré sur x1/y1, à `textSize` px. Aucune image : il a l'allure des émojis du système.
 *  Appelé depuis `drawPriceDrawings`, sous la découpe de la zone des prix comme les autres dessins. */
export function drawEmojiDrawings(ctx: CanvasRenderingContext2D, params: RenderCandlestickChartParams) {
  const { visibleDrawings, zoomedXScale, zoomedPriceScale, indexForDate } = params;
  for (const dr of visibleDrawings) {
    if (dr.lineType !== "emoji" || !dr.text) continue;
    const x = zoomedXScale(indexForDate(dr.x1) + 0.5);
    const y = zoomedPriceScale(dr.y1);
    ctx.save();
    ctx.font = `${dr.textSize ?? EMOJI_DEFAULT_SIZE}px ${EMOJI_FONT_STACK}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    // Couleur sans effet sur un émoji en couleur ; utile seulement à un symbole monochrome que la police dessine en texte.
    ctx.fillStyle = dr.color ?? "#000000";
    ctx.fillText(dr.text, x, y);
    ctx.restore();
  }
}
