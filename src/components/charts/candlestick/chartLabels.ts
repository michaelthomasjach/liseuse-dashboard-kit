import type { Indicator } from "./interfaces/Indicator.interface";
import type { TrendLineDrawing } from "./interfaces/TrendLineDrawing.interface";

/** Dessins dont le texte est le dessin lui-même (un texte, une note, une bulle…) : « Masquer les libellés » ne leur
 *  retire rien, sinon ils disparaîtraient. */
const TEXT_BODIED: ReadonlySet<string> = new Set(["text", "comment", "note", "priceNote", "signpost", "priceLabel", "callout"]);

/** Un indicateur sans ses étiquettes sur le graphique (sommets du ZigZag, stops du Chandelier, niveaux, zones,
 *  divergences…) : ses courbes restent. Rendu tel quel s'il n'en a pas. */
export function hideIndicatorLabels(ind: Indicator): Indicator {
  return {
    ...ind,
    zigzagShowLabels: false,
    chandelierShowLabels: false,
    supertrendShowLabels: false,
    expVolShowLabels: false,
    srbShowLabels: false,
    rangeShowLabels: false,
    divergenceShowLabels: false,
    zoneShowLabels: false,
  };
}

/** Un dessin sans ses libellés : l'étiquette de son unité de temps, les étiquettes et probabilités d'une figure, et le
 *  texte posé sur une ligne, un rectangle… Les dessins faits de texte (voir `TEXT_BODIED`) gardent le leur. */
export function hideDrawingLabels(dr: TrendLineDrawing): TrendLineDrawing {
  const keepText = TEXT_BODIED.has(dr.lineType ?? "");
  return {
    ...dr,
    timeframeLabelHidden: true,
    patternLabelsHidden: true,
    exitOddsHidden: true,
    ...(keepText || !dr.text ? {} : { text: "" }),
  };
}
