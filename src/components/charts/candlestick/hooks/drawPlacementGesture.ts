import type { DrawingToolType } from "../interfaces/DrawingToolType.interface";
import { MULTI_POINT_TOOLS } from "../drawingCatalog";
import { CLICK_DRAG_THRESHOLD } from "../constants";

/** Outils posés d'un seul clic, ou au fil des clics sans geste de glisser (texte, flèche coudée, pinceau…). */
const NO_DRAG_PLACEMENT_TOOLS = new Set<DrawingToolType>([
  "horizontal", "vertical", "ray", "arrowUp", "arrowDown", "pin", "flagMark", "emoji", "longPosition", "shortPosition",
  "text", "comment", "signpost", "elbowArrow", "brush", "highlighter",
]);

/** Le « glisser pour tracer » (appui, glisser, relâcher = 2 points) vaut-il pour cet outil ?
 *
 *  Seulement pour les outils à deux points (ligne de tendance, rectangle, Fibonacci…) et le canal, dont le geste
 *  donne la ligne de base. Un outil à points multiples (épaule-tête-épaule, double / triple creux ou sommet, vagues
 *  d'Elliott, tasse avec anse, fourchettes…) en est exclu : un clic un peu bougé y franchissait le seuil de glisser
 *  et posait deux points d'un coup, décalant toute la figure d'un cran. Pour eux, un clic pose toujours UN point,
 *  au relâchement (le `click` natif), quel que soit le déplacement pendant l'appui. */
export function allowsDragPlacement(tool: DrawingToolType): boolean {
  // Le cercle n'est listé parmi les outils à points multiples que pour ses libellés (centre, bord) : deux points.
  return !NO_DRAG_PLACEMENT_TOOLS.has(tool) && (!MULTI_POINT_TOOLS[tool] || tool === "circle");
}

/** L'appui sur le graphique, outil armé, ouvre-t-il un geste de glisser pour tracer ? Uniquement pour le premier
 *  point d'un outil qui l'accepte, au doigt ou au bouton principal. */
export function startsDrawPress(tool: DrawingToolType, hasPendingPoint: boolean, pointerType: string, button: number): boolean {
  return !hasPendingPoint && allowsDragPlacement(tool) && (pointerType === "touch" || button === 0);
}

/** Le déplacement depuis l'appui fait-il de ce geste un glisser (et non plus un clic) ? */
export function isDragMove(startX: number, startY: number, x: number, y: number): boolean {
  return Math.hypot(x - startX, y - startY) >= CLICK_DRAG_THRESHOLD;
}
