import type { CSSProperties } from "react";

/** Tailles du texte du graphique, en % de la taille d'origine (100). Réglées dans « Paramètres système → Toile →
 *  Taille du texte », séparément sur téléphone et sur ordinateur (`ChartStyleSettings.fontScales`).
 *
 *  `all` règle tout d'un coup ; un réglage fin posé (`axisY`, `axisX`, `chartText`) l'emporte sur `all` pour sa
 *  partie. Changer `all` dans la fenêtre efface les réglages fins : « tout le texte » repart alors d'une seule taille. */
export interface ChartFontScales {
  /** Tout le texte du graphique. Absent : 100. */
  all?: number;
  /** Axe des prix et axes des panneaux (volume, indicateurs). Absent : `all`. */
  axisY?: number;
  /** Axe du temps (dates). Absent : `all`. */
  axisX?: number;
  /** Textes dans le graphique : légende, étiquettes des lignes et des indicateurs, libellés des dessins, pastilles
   *  sur les axes (dernier prix, réticule, valeurs). Absent : `all`. */
  chartText?: number;
}

/** L'appareil dont on lit les réglages : téléphone ou ordinateur (voir `CHART_FONT_MOBILE_QUERY`). */
export type ChartFontDevice = "mobile" | "desktop";

/** Bornes et pas des curseurs, en %. */
export const CHART_FONT_SCALE_MIN = 80;
export const CHART_FONT_SCALE_MAX = 200;
export const CHART_FONT_SCALE_STEP = 5;

/** « Sur téléphone » : un écran étroit (le seuil du kit pour les textes réduits et la fenêtre des paramètres en plein
 *  écran, 640 px), ou un écran tactile très bas (téléphone tenu en paysage). Le reste : ordinateur et tablette. */
export const CHART_FONT_MOBILE_QUERY = "(max-width: 640px), (pointer: coarse) and (max-height: 500px)";

/** Les facteurs appliqués (1 = taille d'origine). */
export interface ResolvedChartFontScales {
  axisY: number;
  axisX: number;
  chartText: number;
}

export const NO_FONT_SCALE: ResolvedChartFontScales = { axisY: 1, axisX: 1, chartText: 1 };

/** Un pourcentage enregistré, borné et arrondi au pas ; `undefined` s'il n'est pas un nombre. */
export function clampFontScale(value: number | undefined): number | undefined {
  if (typeof value !== "number" || !Number.isFinite(value)) return undefined;
  const stepped = Math.round(value / CHART_FONT_SCALE_STEP) * CHART_FONT_SCALE_STEP;
  return Math.max(CHART_FONT_SCALE_MIN, Math.min(CHART_FONT_SCALE_MAX, stepped));
}

/** Les pourcentages effectifs d'un appareil : chaque réglage fin, sinon le réglage global, sinon 100. */
export function effectiveFontScales(scales: ChartFontScales | undefined): { all: number; axisY: number; axisX: number; chartText: number } {
  const all = clampFontScale(scales?.all) ?? 100;
  return {
    all,
    axisY: clampFontScale(scales?.axisY) ?? all,
    axisX: clampFontScale(scales?.axisX) ?? all,
    chartText: clampFontScale(scales?.chartText) ?? all,
  };
}

/** Les facteurs de l'appareil `device`, lus dans `fontScales` (même objet si rien n'est réglé). */
export function resolveFontScales(fontScales: Partial<Record<ChartFontDevice, ChartFontScales>> | undefined, device: ChartFontDevice): ResolvedChartFontScales {
  const scales = fontScales?.[device];
  if (!scales || Object.keys(scales).length === 0) return NO_FONT_SCALE;
  const e = effectiveFontScales(scales);
  if (e.axisY === 100 && e.axisX === 100 && e.chartText === 100) return NO_FONT_SCALE;
  return { axisY: e.axisY / 100, axisX: e.axisX / 100, chartText: e.chartText / 100 };
}

/** Variables CSS posées sur la racine du graphique, lues par ChartAxis.css et charts-shared.css. Vide à 100 %. */
export function fontScaleCssVars(s: ResolvedChartFontScales): CSSProperties {
  const vars: Record<string, string> = {};
  if (s.axisY !== 1) vars["--lq-chart-font-scale-y"] = String(s.axisY);
  if (s.axisX !== 1) vars["--lq-chart-font-scale-x"] = String(s.axisX);
  if (s.chartText !== 1) vars["--lq-chart-font-scale-text"] = String(s.chartText);
  return vars as CSSProperties;
}

/** `fontScales` après le changement d'un réglage de l'appareil `device`. Le réglage global efface les réglages fins ;
 *  une valeur à `undefined` (bouton « Par défaut ») retire le réglage. Un appareil sans réglage disparaît de l'objet,
 *  et l'objet entier quand plus rien n'est réglé. */
export function setFontScale(
  fontScales: Partial<Record<ChartFontDevice, ChartFontScales>> | undefined,
  device: ChartFontDevice,
  key: keyof ChartFontScales,
  value: number | undefined,
): Partial<Record<ChartFontDevice, ChartFontScales>> | undefined {
  const current: ChartFontScales = key === "all" ? {} : { ...fontScales?.[device] };
  const clamped = clampFontScale(value);
  if (clamped === undefined || (key === "all" && clamped === 100)) delete current[key];
  else current[key] = clamped;
  const next: Partial<Record<ChartFontDevice, ChartFontScales>> = { ...fontScales };
  if (Object.keys(current).length > 0) next[device] = current;
  else delete next[device];
  return Object.keys(next).length > 0 ? next : undefined;
}

/** Taille d'origine du texte des axes et des pastilles (0.7rem), en px : la base des estimations de place. */
export const AXIS_FONT_PX = 11.2;
