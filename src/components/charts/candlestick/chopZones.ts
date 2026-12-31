import type { Indicator } from "./interfaces/Indicator.interface";
import type { IndicatorLanguage } from "./indicatorLanguage";
import { uiTable } from "./uiText";

/** Zones de lecture du Choppiness Index (`kind: "chop"`, option `chopZones`, activée par défaut).
 *
 *  Deux lignes horizontales aux seuils (`chopUpperThreshold`, 61,8 ; `chopLowerThreshold`, 38,2 — leurs réglages de
 *  trait sont ceux des lignes de niveau, voir paneLevelLines.ts) et, dans chacune des trois zones qu'elles délimitent,
 *  un texte qui dit comment lire le marché : au-dessus du seuil haut, marché indécis ; entre les deux, zone de
 *  transition ; sous le seuil bas, marché directionnel. Les textes se règlent dans `chopZoneText`. */

export type ChopZoneKey = "choppy" | "transition" | "trending";
export type ChopZoneTextAlign = "left" | "center" | "right";
export type ChopZoneTextVAlign = "top" | "middle" | "bottom";

/** Réglages des textes des zones. Chaque champ absent prend sa valeur de `CHOP_ZONE_TEXT_DEFAULTS`. */
export interface ChopZoneTextStyle {
  show?: boolean;
  /** Taille du texte, en px (avant le facteur « Textes dans le graphique »). */
  size?: number;
  /** Couleur, opacité comprise. Absente : la couleur atténuée du thème (lisible de jour comme de nuit). */
  color?: string;
  /** Position horizontale dans le panneau. */
  align?: ChopZoneTextAlign;
  /** Position verticale dans la zone. */
  vAlign?: ChopZoneTextVAlign;
  bold?: boolean;
}

export const CHOP_ZONE_TEXT_DEFAULTS: Required<Omit<ChopZoneTextStyle, "color">> & { color: string | null } = {
  show: true,
  size: 11,
  color: null,
  align: "center",
  vAlign: "middle",
  bold: false,
};

export const CHOP_ZONE_TEXT_SIZE_MIN = 8;
export const CHOP_ZONE_TEXT_SIZE_MAX = 24;
export const CHOP_DEFAULT_UPPER = 61.8;
export const CHOP_DEFAULT_LOWER = 38.2;

/** De haut en bas, dans l'ordre où elles se lisent sur le panneau. */
export const CHOP_ZONE_KEYS: ChopZoneKey[] = ["choppy", "transition", "trending"];

const LABELS: { fr: Record<ChopZoneKey, string>; en: Record<ChopZoneKey, string>; es: Record<ChopZoneKey, string> } = {
  fr: {
    choppy: "Marché indécis (consolidation / range)",
    transition: "Zone de transition, sans verdict net",
    trending: "Marché directionnel (tendance)",
  },
  en: {
    choppy: "Choppy market (consolidation / range)",
    transition: "Transition zone, no clear verdict",
    trending: "Directional market (trend)",
  },
  es: {
    choppy: "Mercado indeciso (consolidación / rango)",
    transition: "Zona de transición, sin veredicto claro",
    trending: "Mercado direccional (tendencia)",
  },
};

/** Le texte d'une zone, dans la langue de l'interface. */
export function chopZoneLabel(key: ChopZoneKey, language?: IndicatorLanguage): string {
  return uiTable(LABELS, language)[key];
}

/** Zones de lecture affichées (lignes et textes) : absent = oui. */
export function chopZonesEnabled(ind: Indicator): boolean {
  return ind.kind === "chop" && ind.chopZones !== false;
}

/** Les deux seuils, dans l'ordre (haut ≥ bas) même si l'utilisateur les a croisés. */
export function chopThresholds(ind: Indicator): { upper: number; lower: number } {
  const up = ind.chopUpperThreshold ?? CHOP_DEFAULT_UPPER;
  const down = ind.chopLowerThreshold ?? CHOP_DEFAULT_LOWER;
  return { upper: Math.max(up, down), lower: Math.min(up, down) };
}

/** Réglages effectifs des textes des zones. */
export function resolveChopZoneText(ind: Indicator): typeof CHOP_ZONE_TEXT_DEFAULTS {
  const own = ind.chopZoneText ?? {};
  const size = own.size !== undefined && Number.isFinite(own.size) ? Math.min(CHOP_ZONE_TEXT_SIZE_MAX, Math.max(CHOP_ZONE_TEXT_SIZE_MIN, own.size)) : CHOP_ZONE_TEXT_DEFAULTS.size;
  return {
    show: own.show ?? CHOP_ZONE_TEXT_DEFAULTS.show,
    size,
    color: own.color ?? CHOP_ZONE_TEXT_DEFAULTS.color,
    align: own.align ?? CHOP_ZONE_TEXT_DEFAULTS.align,
    vAlign: own.vAlign ?? CHOP_ZONE_TEXT_DEFAULTS.vAlign,
    bold: own.bold ?? CHOP_ZONE_TEXT_DEFAULTS.bold,
  };
}

/** Réécrit les réglages des textes : un champ `undefined` revient à sa valeur par défaut. */
export function patchChopZoneText(ind: Indicator, patch: ChopZoneTextStyle): Partial<Indicator> {
  const next: ChopZoneTextStyle = { ...ind.chopZoneText, ...patch };
  for (const k of Object.keys(next) as (keyof ChopZoneTextStyle)[]) if (next[k] === undefined) delete next[k];
  return { chopZoneText: Object.keys(next).length > 0 ? next : undefined };
}

/** Un texte de zone placé dans le panneau. */
export interface ChopZoneTextBox {
  key: ChopZoneKey;
  text: string;
  x: number;
  y: number;
  align: CanvasTextAlign;
  baseline: CanvasTextBaseline;
}

/** Marge entre un texte et les bords de sa zone (lignes de seuil, bords du panneau), en px. */
const PAD_X = 8;
const PAD_Y = 4;

/** Place les textes des trois zones dans le panneau (`width` de large, `[top, bottom]` en px, `yOf` l'échelle du
 *  panneau). Une zone hors du panneau, ou trop basse ou trop étroite pour son texte, n'en a pas : l'échelle du CHOP
 *  s'ajuste aux valeurs visibles, une zone peut donc n'être visible qu'en partie, ou pas du tout. Calé à gauche, le
 *  texte de la zone du haut passe sous l'en-tête du panneau (`headerHeight`) ; à droite, il s'arrête avant l'axe. */
export function layoutChopZoneTexts(opts: {
  ind: Indicator;
  yOf: (value: number) => number;
  top: number;
  bottom: number;
  width: number;
  /** Hauteur d'une ligne de texte, en px. */
  lineHeight: number;
  /** Largeur d'un texte, en px (`ctx.measureText`). */
  measure: (text: string) => number;
  headerHeight?: number;
  language?: IndicatorLanguage;
}): ChopZoneTextBox[] {
  const { ind, yOf, top, bottom, width, lineHeight, measure, headerHeight = 0, language } = opts;
  const cfg = resolveChopZoneText(ind);
  if (!chopZonesEnabled(ind) || !cfg.show) return [];
  const { upper, lower } = chopThresholds(ind);
  const yUp = yOf(upper);
  const yDown = yOf(lower);
  if (!Number.isFinite(yUp) || !Number.isFinite(yDown)) return [];
  const bands: Record<ChopZoneKey, [number, number]> = {
    choppy: [top, Math.min(yUp, bottom)],
    transition: [Math.max(yUp, top), Math.min(yDown, bottom)],
    trending: [Math.max(yDown, top), bottom],
  };
  const out: ChopZoneTextBox[] = [];
  for (const key of CHOP_ZONE_KEYS) {
    const [zTop0, zBottom] = bands[key];
    let zTop = zTop0;
    // Calé à gauche : l'en-tête du panneau (nom et valeur de l'indicateur) occupe le coin haut gauche.
    if (cfg.align === "left" && headerHeight > 0) zTop = Math.max(zTop, top + headerHeight);
    if (zBottom - zTop < lineHeight + 2 * PAD_Y) continue;
    const text = chopZoneLabel(key, language);
    if (measure(text) > width - 2 * PAD_X) continue;
    const x = cfg.align === "left" ? PAD_X : cfg.align === "right" ? width - PAD_X : width / 2;
    const y = cfg.vAlign === "top" ? zTop + PAD_Y : cfg.vAlign === "bottom" ? zBottom - PAD_Y : (zTop + zBottom) / 2;
    out.push({ key, text, x, y, align: cfg.align, baseline: cfg.vAlign === "top" ? "top" : cfg.vAlign === "bottom" ? "bottom" : "middle" });
  }
  return out;
}
