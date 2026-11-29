import type { RenderCandlestickChartParams } from "../interfaces/RenderCandlestickChartParams.interface";
import type { ChartCanvasStyle } from "../interfaces/ChartCanvasStyle.interface";
import { FILL_ALPHA } from "../drawingFills";
import { applyStrokeHalo } from "../pillPalette";
import { bottomPatternLevels } from "../patternTargets";
import { drawPatternContext, drawPointPill } from "./drawPatternContext";
import type { Rect } from "../tagPlacement";
import { BOTTOM_PATTERN_PILL_OFFSET as PILL_OFFSET, bottomPatternPointLabel } from "../patternLabels";

/**
 * « doubleBottom » (5 points : départ, creux 1, sommet, creux 2, sortie) et « tripleBottom » (7 points : départ,
 * creux 1, sommet 1, creux 2, sommet 2, creux 3, sortie) : la figure en ligne brisée, chaque creux et sommet nommé, et,
 * comme l'épaule-tête-épaule, une ligne de cou en pointillé qui relie le premier et le dernier point et ferme la figure,
 * dont l'intérieur est rempli (`fillColor`, sinon la couleur de la ligne, à `FILL_ALPHA`). Le niveau horizontal du plus
 * haut des sommets intermédiaires (celui d'où part l'objectif théorique) reste tracé en tirets discrets jusqu'au bord
 * droit, comme le niveau de la tête de l'épaule-tête-épaule. Tracée à l'envers (creux au-dessus des sommets), la même
 * figure se lit en double ou triple top. Les dessins déjà enregistrés n'ont aucun champ à ajouter : la ligne de cou et
 * le fond se déduisent de leurs points.
 */
export function drawDoubleTripleBottomDrawings(ctx: CanvasRenderingContext2D, params: RenderCandlestickChartParams, style: ChartCanvasStyle) {
  const { visibleDrawings, hoveredDrawingId, zoomedXScale, zoomedPriceScale, indexForDate, dims } = params;
  const { colorMuted, colorAccent, colorBg, fontFamily } = style;
  for (const dr of visibleDrawings) {
    if (dr.lineType !== "doubleBottom" && dr.lineType !== "tripleBottom") continue;
    const n = dr.lineType === "doubleBottom" ? 5 : 7;
    if ((dr.extraPoints?.length ?? 0) < n - 2) continue;
    const raw = [{ x: dr.x1, y: dr.y1 }, { x: dr.x2, y: dr.y2 }, ...dr.extraPoints!.slice(0, n - 2)];
    const points = raw.map((p) => ({ x: zoomedXScale(indexForDate(p.x) + 0.5), y: zoomedPriceScale(p.y) }));
    const { bottom, neck } = bottomPatternLevels(raw, n);
    const neckY = zoomedPriceScale(neck);
    const lineColor = dr.color ?? colorAccent;

    const first = points[0]!;
    const last = points[n - 1]!;

    // Fond de la figure fermée par sa ligne de cou : le polygone de tous ses points, refermé du dernier au premier.
    ctx.save();
    ctx.fillStyle = dr.fillColor ?? lineColor;
    ctx.globalAlpha = FILL_ALPHA;
    ctx.beginPath();
    points.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Niveau du plus haut des sommets intermédiaires (plus bas des creux pour un top), d'où se mesure l'objectif, en
    // tirets discrets du premier sommet jusqu'au bord droit.
    ctx.save();
    ctx.strokeStyle = colorMuted;
    ctx.lineWidth = 1;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.moveTo(points[2]!.x, neckY);
    ctx.lineTo(dims.boundedWidth, neckY);
    ctx.stroke();
    ctx.restore();

    // Ligne de cou en pointillé, du premier au dernier point, dans la couleur et l'épaisseur de la figure (même tracé
    // que la ligne de cou de l'épaule-tête-épaule).
    ctx.save();
    ctx.strokeStyle = lineColor;
    // Figure blanche sur graphique clair (ou noire sur sombre) : ombre légère pour que le trait reste visible.
    applyStrokeHalo(ctx, lineColor, colorBg);
    ctx.lineWidth = dr.strokeWidth ?? 1.5;
    ctx.setLineDash([1.5, 3]);
    ctx.beginPath();
    ctx.moveTo(first.x, first.y);
    ctx.lineTo(last.x, last.y);
    ctx.stroke();
    ctx.restore();

    // La figure.
    ctx.save();
    ctx.strokeStyle = lineColor;
    // Figure blanche sur graphique clair (ou noire sur sombre) : ombre légère pour que le trait reste visible.
    applyStrokeHalo(ctx, lineColor, colorBg);
    ctx.lineWidth = (dr.strokeWidth ?? 1.5) + (hoveredDrawingId === dr.id ? 1 : 0);
    ctx.lineJoin = "round";
    ctx.setLineDash([]);
    ctx.beginPath();
    points.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.stroke();
    ctx.restore();

    // Noms des creux et des sommets dans les mêmes tags arrondis que « Épaule gauche » / « Tête » de l'épaule-tête-épaule
    // (`drawPillLabel`), sous un creux de bottom et au-dessus d'un sommet ; masquables (`patternLabelsHidden`).
    const labelRects: Rect[] = [];
    if (!dr.patternLabelsHidden) {
      points.forEach((p, i) => {
        const label = bottomPatternPointLabel(i, n, bottom);
        if (!label) return;
        const y = label.below ? p.y + PILL_OFFSET : p.y - PILL_OFFSET;
        const other = label.below ? p.y - PILL_OFFSET : p.y + PILL_OFFSET;
        drawPointPill(ctx, params, p.x, y, other, label.text, lineColor, colorBg, fontFamily, labelRects);
      });
    }

    ctx.save();
    ctx.beginPath();
    ctx.fillStyle = lineColor;
    applyStrokeHalo(ctx, lineColor, colorBg);
    for (const p of points) {
      ctx.moveTo(p.x + 3, p.y);
      ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.restore();

    // Mouvement initial et probabilités de sortie (voir drawPatternContext).
    drawPatternContext(ctx, params, dr, points, lineColor, colorBg, fontFamily, bottom ? "up" : "down", labelRects);
  }
}
