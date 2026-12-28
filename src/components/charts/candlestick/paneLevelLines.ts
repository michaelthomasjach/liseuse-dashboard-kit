import type { Indicator } from "./interfaces/Indicator.interface";
import type { IndicatorLineStyle } from "./interfaces/IndicatorLineStyle.interface";
import type { DrawingLineStyle } from "./components/LineStrokePickers";
import { RSI_LEVEL_COLOR } from "./indicatorCatalog";
import { formatHex, parseColor } from "../../forms/colorUtils";
import { blendColors, contrastRatio } from "../../forms/themedColor";
import { chopZonesEnabled } from "./chopZones";
import { uiText } from "./uiText";

/** Les lignes de niveau fixes tracées dans le panneau d'un oscillateur : seuils et médiane du RSI, seuils du CHOP, seuil
 *  de l'ADX, ligne neutre (0) du MACD, ligne neutre et seuils de la corrélation. Chacune se règle (affichée, couleur,
 *  épaisseur, style) dans l'onglet Style, enregistré dans `Indicator.levelLines`. */
export type PaneLevelLineKey =
  | "rsiUpper"
  | "rsiLower"
  | "rsiMiddle"
  | "chopUpper"
  | "chopLower"
  | "adxThreshold"
  | "macdZero"
  | "correlationZero"
  | "correlationUpper"
  | "correlationLower";

/** Réglages effectifs d'une ligne. `color` nul : la couleur atténuée du thème (`--lq-color-text-muted`), à l'opacité de
 *  `paneLevelLineThemeAlpha` — suit le mode jour / nuit et la palette (couleur, e-ink). */
export interface ResolvedPaneLevelLine {
  show: boolean;
  color: string | null;
  width: number;
  lineStyle: DrawingLineStyle;
}

/** Une ligne de niveau d'un indicateur : sa clé, sa valeur sur l'axe du panneau, son nom dans les réglages. */
export interface PaneLevelLine {
  key: PaneLevelLineKey;
  value: number;
  name: string;
}

/** Épaisseur et style par défaut : 1 px en pointillés rapprochés, le rendu de toujours. */
export const PANE_LEVEL_LINE_DEFAULT_WIDTH = 1;
export const PANE_LEVEL_LINE_DEFAULT_STYLE: DrawingLineStyle = "dotted";

/** Couleur montrée dans le sélecteur tant qu'une ligne de seuil suit la couleur du thème. */
export const PANE_LEVEL_LINE_THEME_SWATCH = RSI_LEVEL_COLOR;
/** Couleur montrée dans le sélecteur tant que la ligne médiane / neutre suit la couleur du thème. */
export const PANE_MIDLINE_THEME_SWATCH = "#787b86cc";

/** Les lignes médianes et neutres : 50 du RSI, 0 du MACD et de la corrélation. La référence qu'on lit en premier sur un
 *  oscillateur (au-dessus / en dessous), donc plus marquée que les seuils. */
const MIDLINE_KEYS: ReadonlySet<PaneLevelLineKey> = new Set<PaneLevelLineKey>(["rsiMiddle", "macdZero", "correlationZero"]);

export function isPaneMidline(key: PaneLevelLineKey): boolean {
  return MIDLINE_KEYS.has(key);
}

/** Opacité de la couleur atténuée du thème pour une ligne sans couleur réglée. Médiane : 0,8, soit au moins 3:1 de
 *  contraste avec le fond du panneau en jour comme en nuit (palettes couleur et e-ink), tout en restant plus discrète
 *  que les courbes de l'indicateur (pleines, 1,5 px). Seuils : 0,55, environ 2,3 à 2,6:1, comme les seuils du RSI.
 *  Elle remplace la grille du thème (à peine 1,1 à 1,3:1) et le gris à 40 % de la médiane du RSI (1,6:1), presque
 *  invisibles. */
export const PANE_MIDLINE_THEME_ALPHA = 0.8;
export const PANE_LEVEL_LINE_THEME_ALPHA = 0.55;

export function paneLevelLineThemeAlpha(key: PaneLevelLineKey): number {
  return isPaneMidline(key) ? PANE_MIDLINE_THEME_ALPHA : PANE_LEVEL_LINE_THEME_ALPHA;
}

/** Contraste minimal avec le fond du graphique d'une ligne sans couleur réglée : 3:1 pour la médiane, 2:1 pour un seuil. */
export const PANE_MIDLINE_MIN_CONTRAST = 3;
export const PANE_LEVEL_LINE_MIN_CONTRAST = 2;

/** La couleur d'une ligne sans couleur réglée : la couleur atténuée du thème (`muted`) à l'opacité de
 *  `paneLevelLineThemeAlpha`, remontée au besoin jusqu'au contraste minimal avec le fond (`bg`) — un thème dont le gris
 *  atténué est lui-même pâle garde une médiane lisible. Rendue en `#rrggbbaa`. Couleurs illisibles (une `color-mix()`,
 *  un fond vide) : `null`, l'appelant trace alors `muted` à l'opacité de base. */
export function paneLevelLineThemeColor(key: PaneLevelLineKey, muted: string, bg: string): string | null {
  const fg = parseColor(muted);
  if (!fg) return null;
  const base = paneLevelLineThemeAlpha(key);
  const min = isPaneMidline(key) ? PANE_MIDLINE_MIN_CONTRAST : PANE_LEVEL_LINE_MIN_CONTRAST;
  let alpha = base;
  if (parseColor(bg)) {
    while (alpha < 1 && contrastRatio(blendColors(muted, bg, alpha), bg) < min) alpha = Math.min(1, alpha + 0.05);
  }
  return formatHex({ ...fg, a: fg.a * alpha });
}

const fmt = (v: number) => String(v).replace(".", ",");

/** Les lignes de niveau de cet indicateur, dans l'ordre où elles se dessinent (vide s'il n'en a pas). */
export function paneLevelLines(ind: Indicator): PaneLevelLine[] {
  switch (ind.kind) {
    case "rsi":
    case "rsiZones": {
      const up = ind.rsiOverbought ?? 70;
      const down = ind.rsiOversold ?? 30;
      return [
        { key: "rsiUpper", value: up, name: `Seuil de surachat (${fmt(up)})` },
        { key: "rsiLower", value: down, name: `Seuil de survente (${fmt(down)})` },
        { key: "rsiMiddle", value: 50, name: "Ligne médiane (50)" },
      ];
    }
    case "chop": {
      // Les lignes des seuils font partie des zones de lecture du CHOP (option `chopZones`, activée par défaut).
      if (!chopZonesEnabled(ind)) return [];
      const up = ind.chopUpperThreshold ?? 61.8;
      const down = ind.chopLowerThreshold ?? 38.2;
      return [
        { key: "chopUpper", value: up, name: uiText(`Seuil haut, marché indécis (${fmt(up)})`, `Upper threshold, choppy market (${up})`, `Umbral alto, mercado indeciso (${fmt(up)})`) },
        { key: "chopLower", value: down, name: uiText(`Seuil bas, marché directionnel (${fmt(down)})`, `Lower threshold, directional market (${down})`, `Umbral bajo, mercado direccional (${fmt(down)})`) },
      ];
    }
    case "adx": {
      const t = ind.adxThreshold ?? 25;
      return [{ key: "adxThreshold", value: t, name: `Seuil de tendance (${fmt(t)})` }];
    }
    case "macd":
      return [{ key: "macdZero", value: 0, name: "Ligne neutre (0)" }];
    case "correlation": {
      const t = ind.correlationStrongThreshold ?? 0.7;
      return [
        { key: "correlationZero", value: 0, name: "Ligne neutre (0)" },
        { key: "correlationUpper", value: t, name: `Seuil haut (+${fmt(t)})` },
        { key: "correlationLower", value: -t, name: `Seuil bas (−${fmt(t)})` },
      ];
    }
    default:
      return [];
  }
}

const LEGACY_COLOR: Partial<Record<PaneLevelLineKey, "rsiUpperColor" | "rsiLowerColor" | "rsiMiddleColor">> = {
  rsiUpper: "rsiUpperColor",
  rsiLower: "rsiLowerColor",
  rsiMiddle: "rsiMiddleColor",
};

/** Couleur par défaut d'une ligne (nul : la couleur atténuée du thème, voir `paneLevelLineThemeAlpha`). Les seuils du
 *  RSI gardent leur gris à 60 % ; la médiane du RSI (autrefois `RSI_MIDDLE_COLOR`, gris à 40 %) suit le thème comme la
 *  ligne neutre du MACD et de la corrélation. */
function defaultColor(key: PaneLevelLineKey): string | null {
  if (key === "rsiUpper" || key === "rsiLower") return RSI_LEVEL_COLOR;
  return null;
}

/** La position verticale d'une ligne horizontale calée sur la grille des pixels : un trait de 1 px posé à cheval sur
 *  deux rangées de pixels s'étale sur les deux à moitié d'opacité, et perd la moitié de son contraste. */
export function crispLineY(y: number, lineWidth: number): number {
  const odd = Math.round(lineWidth) % 2 === 1;
  return odd ? Math.floor(y) + 0.5 : Math.round(y);
}

/** Réglages effectifs d'une ligne de niveau : ceux de l'indicateur, sinon le rendu d'avant ces réglages. Pour le RSI,
 *  couleur et visibilité de la médiane se lisent d'abord dans leurs champs d'origine (`rsiUpperColor`, `rsiShowMiddle`…). */
export function resolvePaneLevelLine(ind: Indicator, key: PaneLevelLineKey): ResolvedPaneLevelLine {
  const own: IndicatorLineStyle = ind.levelLines?.[key] ?? {};
  const colorField = LEGACY_COLOR[key];
  const width = own.width !== undefined && Number.isFinite(own.width) && own.width > 0 ? own.width : PANE_LEVEL_LINE_DEFAULT_WIDTH;
  return {
    show: key === "rsiMiddle" && ind.rsiShowMiddle === false ? false : (own.show ?? true),
    color: (colorField ? ind[colorField] : undefined) ?? own.color ?? defaultColor(key),
    width,
    lineStyle: own.lineStyle ?? PANE_LEVEL_LINE_DEFAULT_STYLE,
  };
}

/** Le pointillé du canvas pour un style de ligne de niveau. « dotted » garde le [2, 3] de toujours. */
export function paneLevelLineDash(style: DrawingLineStyle): number[] {
  if (style === "solid") return [];
  if (style === "dashed") return [6, 4];
  return [2, 3];
}

/** Réécrit les réglages d'une ligne. Couleur et visibilité des lignes du RSI restent dans leurs champs d'origine
 *  (`rsiUpperColor`, `rsiShowMiddle`…), lus aussi par l'assistant et les anciens réglages ; le reste va dans `levelLines`. */
export function patchPaneLevelLine(ind: Indicator, key: PaneLevelLineKey, patch: IndicatorLineStyle): Partial<Indicator> {
  const out: Partial<Indicator> = {};
  const current: IndicatorLineStyle = { ...ind.levelLines?.[key], ...patch };
  const colorField = LEGACY_COLOR[key];
  if (colorField && "color" in patch) {
    out[colorField] = patch.color;
    delete current.color;
  }
  if (key === "rsiMiddle" && "show" in patch) {
    out.rsiShowMiddle = patch.show === false ? false : undefined;
    delete current.show;
  }
  for (const k of Object.keys(current) as (keyof IndicatorLineStyle)[]) if (current[k] === undefined) delete current[k];
  const lines = { ...ind.levelLines };
  if (Object.keys(current).length > 0) lines[key] = current;
  else delete lines[key];
  out.levelLines = Object.keys(lines).length > 0 ? lines : undefined;
  return out;
}
