import type { TrendLineDrawing } from "./interfaces/TrendLineDrawing.interface";

/**
 * Le dessin affiche-t-il l'étiquette de l'unité de temps où il a été tracé (« 30 minutes ») ?
 * - jamais sans unité de temps enregistrée, pour une superposition de symbole, ou avec l'étiquette désactivée
 *   (`timeframeLabelHidden`) ;
 * - sur une autre unité de temps que celle du tracé : oui ;
 * - sur l'unité de temps du tracé : seulement avec « Afficher aussi sur l'unité de temps du tracé »
 *   (`timeframeLabelOnOwnTimeframe`), désactivé par défaut, dessins déjà enregistrés compris.
 * `chartTimeframe` absent (hôte qui ne donne pas l'unité courante) : l'étiquette s'affiche, comme avant.
 */
export function showsTimeframeLabel(
  dr: Pick<TrendLineDrawing, "timeframe" | "timeframeLabelHidden" | "timeframeLabelOnOwnTimeframe" | "lineType">,
  chartTimeframe: string | null | undefined
): boolean {
  if (!dr.timeframe || dr.timeframeLabelHidden || dr.lineType === "symbolOverlay") return false;
  if (chartTimeframe && dr.timeframe === chartTimeframe) return dr.timeframeLabelOnOwnTimeframe === true;
  return true;
}
