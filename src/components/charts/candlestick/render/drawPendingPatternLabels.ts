import type { DataPoint } from "../interfaces/DataPoint.interface";
import type { DrawingToolType } from "../interfaces/DrawingToolType.interface";
import type { DrawingStyle } from "../drawingStylePresets";
import { drawPillLabel } from "../drawingRender";
import {
  BOTTOM_PATTERN_PILL_OFFSET,
  HEAD_SHOULDERS_PILL_OFFSET,
  bottomPatternPointLabel,
  headShouldersPointLabel,
} from "../patternLabels";

/** Sens d'un double / triple en cours de tracé : creux (bottom) si les creux posés sont sous les sommets posés, ou, avec
 *  seulement le départ et le creux 1, si le creux 1 est sous le départ. */
function pendingBottom(points: readonly DataPoint[]): boolean {
  const lows = points.filter((_, i) => i % 2 === 1);
  const highs = points.filter((_, i) => i % 2 === 0 && i > 0);
  if (lows.length === 0) return true;
  const mean = (a: readonly DataPoint[]) => a.reduce((s, p) => s + p.y, 0) / a.length;
  return highs.length > 0 ? mean(lows) < mean(highs) : lows[0]!.y < points[0]!.y;
}

/**
 * Aperçu d'une figure chartiste en cours de tracé (ETE, double / triple creux ou sommet) : les tags des points
 * apparaissent au fil des clics, comme sur la figure terminée (« Épaule gauche » dès le deuxième clic d'une ETE,
 * « Creux 1 » sur un double creux…), y compris sur le point qui suit le pointeur. Rien si les réglages par défaut de
 * l'outil masquent les étiquettes (`patternLabelsHidden`).
 * `placed` : les points posés puis le point du pointeur, dans l'ordre du tracé.
 */
export function drawPendingPatternLabels(
  ctx: CanvasRenderingContext2D,
  activeTool: DrawingToolType,
  placed: readonly DataPoint[],
  toScreen: (p: DataPoint) => { x: number; y: number },
  toolStyle: DrawingStyle | null | undefined,
  color: string,
  colorBg: string,
  fontFamily: string
) {
  if (toolStyle?.patternLabelsHidden) return;
  if (activeTool === "headShoulders") {
    placed.forEach((p, i) => {
      const label = headShouldersPointLabel(i);
      if (!label) return;
      const s = toScreen(p);
      drawPillLabel(ctx, s.x, s.y - HEAD_SHOULDERS_PILL_OFFSET, label, color, colorBg, fontFamily, "center", colorBg);
    });
    return;
  }
  if (activeTool !== "doubleBottom" && activeTool !== "tripleBottom") return;
  const n = activeTool === "doubleBottom" ? 5 : 7;
  const bottom = pendingBottom(placed);
  placed.forEach((p, i) => {
    const label = bottomPatternPointLabel(i, n, bottom);
    if (!label) return;
    const s = toScreen(p);
    drawPillLabel(ctx, s.x, label.below ? s.y + BOTTOM_PATTERN_PILL_OFFSET : s.y - BOTTOM_PATTERN_PILL_OFFSET, label.text, color, colorBg, fontFamily, "center", colorBg);
  });
}
