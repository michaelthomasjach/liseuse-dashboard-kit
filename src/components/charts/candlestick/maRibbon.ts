import type { Candle } from "./interfaces/Candle.interface";
import { computeEMAValues, computeSMAValues, computeWMAValues } from "./indicators";

/*
 * « Ruban arc-en-ciel (6 MM) » : six moyennes mobiles de la clôture (8, 13, 21, 34, 55, 89 par défaut), un remplissage
 * entre chaque paire consécutive (cinq bandes) aux couleurs de l'arc-en-ciel, de la plus courte à la plus longue.
 *
 * - Alignement haussier : chaque moyenne au-dessus de la suivante (la plus courte en haut, MM1 > MM2 > … > MM6).
 * - Alignement baissier : l'ordre inverse (MM1 < MM2 < … < MM6). Sinon : mixte.
 * - Signal ▲ / ▼ sur la bougie où l'alignement devient complètement haussier / baissier (venant d'un autre état).
 */

export type MaRibbonType = "ema" | "sma" | "wma" | "hma";
export type MaRibbonAlignment = "up" | "down" | "mixed";

export const MA_RIBBON_DEFAULTS = {
  lengths: [8, 13, 21, 34, 55, 89] as readonly number[],
  maType: "ema" as MaRibbonType,
  opacity: 25,
  trendColors: false,
  showSignals: true,
  /** Rouge, orange, jaune, vert, bleu, violet : version nuit (fond sombre) et jour (fond clair, plus soutenue). */
  colorsDark: ["#ff5c5c", "#ff9f40", "#ffd84d", "#4cd97b", "#4aa8ff", "#b07cff"] as readonly string[],
  colorsLight: ["#e53935", "#f57c00", "#e0b000", "#2e9d4f", "#1e74d6", "#7e4fd8"] as readonly string[],
} as const;

export const MA_RIBBON_COUNT = 6;

/** Une bougie du ruban : les six moyennes (null pendant leur période de chauffe), l'alignement, le signal. */
export interface IndicatorMaRibbonPoint {
  ribbon: (number | null)[];
  alignment: MaRibbonAlignment;
  signal: "up" | "down" | null;
}

/** Les six longueurs réglées, complétées par les valeurs par défaut et bornées à 1..1000. */
export function maRibbonLengths(lengths: readonly number[] | undefined): number[] {
  return Array.from({ length: MA_RIBBON_COUNT }, (_, k) => {
    const v = lengths?.[k];
    return typeof v === "number" && Number.isFinite(v) && v >= 1 ? Math.min(1000, Math.round(v)) : MA_RIBBON_DEFAULTS.lengths[k];
  });
}

function wmaOf(values: (number | null)[], period: number): (number | null)[] {
  const out: (number | null)[] = new Array(values.length).fill(null);
  const denom = (period * (period + 1)) / 2;
  for (let i = period - 1; i < values.length; i++) {
    let w = 0;
    let ok = true;
    for (let j = 0; j < period; j++) {
      const v = values[i - period + 1 + j];
      if (v === null) {
        ok = false;
        break;
      }
      w += v * (j + 1);
    }
    if (ok) out[i] = w / denom;
  }
  return out;
}

/** Hull : WMA(2 × WMA(n/2) − WMA(n), √n). */
export function computeHMAValues(data: Candle[], period: number): (number | null)[] {
  const closes = data.map((c) => c.close);
  const half = wmaOf(closes, Math.max(1, Math.round(period / 2)));
  const full = wmaOf(closes, period);
  const diff = half.map((h, i) => (h === null || full[i] === null ? null : 2 * h - full[i]!));
  return wmaOf(diff, Math.max(1, Math.round(Math.sqrt(period))));
}

export function computeMovingAverage(data: Candle[], type: MaRibbonType, period: number): (number | null)[] {
  if (type === "sma") return computeSMAValues(data, period);
  if (type === "wma") return computeWMAValues(data, period);
  if (type === "hma") return computeHMAValues(data, period);
  return computeEMAValues(data, period);
}

/** L'alignement de six valeurs (toutes connues), de la plus courte à la plus longue. */
export function maRibbonAlignment(values: (number | null)[]): MaRibbonAlignment {
  if (values.some((v) => v === null)) return "mixed";
  let up = true;
  let down = true;
  for (let k = 1; k < values.length; k++) {
    if (!(values[k - 1]! > values[k]!)) up = false;
    if (!(values[k - 1]! < values[k]!)) down = false;
  }
  return up ? "up" : down ? "down" : "mixed";
}

/** Les valeurs par bougie du ruban : null tant qu'aucune moyenne n'a de valeur. */
export function computeMaRibbonValues(data: Candle[], options: { lengths?: readonly number[]; maType?: MaRibbonType }): (IndicatorMaRibbonPoint | null)[] {
  const lengths = maRibbonLengths(options.lengths);
  const type = options.maType ?? MA_RIBBON_DEFAULTS.maType;
  const series = lengths.map((n) => computeMovingAverage(data, type, n));
  const out: (IndicatorMaRibbonPoint | null)[] = new Array(data.length).fill(null);
  let prev: MaRibbonAlignment = "mixed";
  for (let i = 0; i < data.length; i++) {
    const ribbon = series.map((s) => s[i] ?? null);
    if (ribbon.every((v) => v === null)) continue;
    const alignment = maRibbonAlignment(ribbon);
    const signal = alignment !== "mixed" && alignment !== prev ? alignment : null;
    prev = alignment;
    out[i] = { ribbon, alignment, signal };
  }
  return out;
}

/** « Haussier aligné » / « Baissier aligné » / « Mixte ». */
export function maRibbonAlignmentLabel(alignment: MaRibbonAlignment, language: "fr" | "en" | "es" = "fr"): string {
  const t = {
    fr: { up: "Haussier aligné", down: "Baissier aligné", mixed: "Mixte" },
    en: { up: "Bullish aligned", down: "Bearish aligned", mixed: "Mixed" },
    es: { up: "Alcista alineado", down: "Bajista alineado", mixed: "Mixto" },
  }[language];
  return t[alignment];
}
