import type { TrendLineDrawing } from "./interfaces/TrendLineDrawing.interface";
import { PATTERN_CONTEXT_TYPES } from "./patternContext";
import { PATTERN_LABEL_TYPES, PATTERN_TARGET_TYPES, targetProjectionOn } from "./patternTargets";

type TagFields = Pick<TrendLineDrawing, "lineType" | "patternLabelsHidden" | "exitOddsHidden" | "targetProjection">;

/**
 * Les tags indicatifs que peut porter un dessin, chacun réglable à part dans la fenêtre des paramètres du dessin :
 * - `labels` : étiquettes des points (Épaule gauche, Tête, Creux 1, Sommet…), `patternLabelsHidden` ;
 * - `odds` : tag des probabilités (Retournement x % · Continuation y %), `exitOddsHidden` ;
 * - `target` : objectif théorique (sa projection et son tag), `targetProjection`.
 */
export function patternTagKinds(dr: Pick<TrendLineDrawing, "lineType">): { labels: boolean; odds: boolean; target: boolean } {
  const type = dr.lineType ?? "";
  return { labels: PATTERN_LABEL_TYPES.has(type), odds: PATTERN_CONTEXT_TYPES.has(type), target: PATTERN_TARGET_TYPES.has(type) };
}

/** Vrai pour un dessin qui porte au moins un type de tag indicatif (ETE, double / triple creux ou sommet, tasse avec
 *  anse, vagues d'Elliott avec leur objectif). */
export function hasPatternTags(dr: Pick<TrendLineDrawing, "lineType">): boolean {
  const k = patternTagKinds(dr);
  return k.labels || k.odds || k.target;
}

/** L'interrupteur « Tags » de la barre du dessin : allumé dès qu'un des tags du dessin est affiché. */
export function patternTagsShown(dr: TagFields): boolean {
  const k = patternTagKinds(dr);
  return (k.labels && !dr.patternLabelsHidden) || (k.odds && !dr.exitOddsHidden) || (k.target && targetProjectionOn(dr));
}

/** Affiche (`shown`) ou masque d'un coup tous les tags du dessin, sur les mêmes réglages que les cases de la fenêtre des
 *  paramètres du dessin. Les champs d'un type de tag que le dessin ne porte pas restent intacts. */
export function withPatternTags<T extends TagFields>(dr: T, shown: boolean): T {
  const k = patternTagKinds(dr);
  return {
    ...dr,
    ...(k.labels ? { patternLabelsHidden: !shown } : {}),
    ...(k.odds ? { exitOddsHidden: !shown } : {}),
    ...(k.target ? { targetProjection: shown } : {}),
  };
}
