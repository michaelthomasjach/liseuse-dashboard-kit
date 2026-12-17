import type { Indicator } from "./interfaces/Indicator.interface";
import type { IndicatorValue } from "./interfaces/IndicatorValue.interface";
import { mainValue } from "./attachedIndicators";

/** Une ligne d'un indicateur à une bougie : sa clé (une par série tracée), sa valeur et la couleur de son trait. */
export interface SelectionLinePoint {
  key: string;
  value: number;
  color: string;
}

/** Les couleurs du thème que les lignes d'un indicateur reprennent quand il n'en a pas de propres. */
export interface SelectionLineColors {
  colorUp: string;
  colorDown: string;
  colorMuted: string;
}

const finite = (v: number | null | undefined): v is number => typeof v === "number" && Number.isFinite(v);

/**
 * Toutes les lignes que trace un indicateur à une bougie, chacune avec la couleur de son trait : ce sur quoi se posent
 * les points de sélection (`drawSelectedIndicatorMarkers`). Les bandes de Bollinger, Keltner, Donchian ou des
 * enveloppes donnent leurs trois lignes, l'Ichimoku ses cinq, le MACD sa ligne et son signal (pas l'histogramme),
 * l'ADX ses trois courbes, un script à plusieurs séries chacune de ses lignes (pas ses aires, histogrammes ni points).
 * Les niveaux fixes d'un panneau (70 / 30 du RSI) ne sont pas des séries de l'indicateur : ils n'y figurent pas.
 */
export function selectionLinePoints(
  indicator: Indicator,
  value: IndicatorValue | null | undefined,
  base: string,
  colors: SelectionLineColors,
): SelectionLinePoint[] {
  if (value === null || value === undefined) return [];
  if (typeof value === "number") return finite(value) ? [{ key: "v", value, color: base }] : [];
  if (Array.isArray(value)) return [];
  const out: SelectionLinePoint[] = [];
  const add = (key: string, v: number | null | undefined, color: string) => {
    if (finite(v)) out.push({ key, value: v, color });
  };
  const v = value as unknown as Record<string, unknown>;
  if ("multi" in v && v.multi && typeof v.multi === "object") {
    const entries = indicator.customData?.multiSeries;
    for (const [key, sub] of Object.entries(v.multi as Record<string, number | { upper: number; middle: number; lower: number } | null>)) {
      const def = entries?.find((e) => e.key === key);
      if (def && def.draw !== "line" && def.draw !== "band") continue;
      const color = indicator.seriesColors?.[key] ?? def?.color ?? base;
      if (sub === null) continue;
      if (typeof sub === "number") add(key, sub, color);
      else {
        add(`${key}.upper`, sub.upper, color);
        add(`${key}.middle`, sub.middle, color);
        add(`${key}.lower`, sub.lower, color);
      }
    }
    return out;
  }
  if ("upper" in v && "middle" in v && "lower" in v) {
    add("upper", v.upper as number, base);
    add("middle", v.middle as number, base);
    add("lower", v.lower as number, base);
    return out;
  }
  if ("macd" in v) {
    add("macd", v.macd as number, base);
    add("signal", v.signal as number | null, indicator.macdSignalColor ?? colors.colorMuted);
    return out;
  }
  if ("adx" in v) {
    add("adx", v.adx as number, base);
    add("plusDI", v.plusDI as number, indicator.adxPlusColor ?? colors.colorUp);
    add("minusDI", v.minusDI as number, indicator.adxMinusColor ?? colors.colorDown);
    return out;
  }
  if ("longStop" in v) {
    // Chandelier Exit : seul l'arrêt actif est tracé, de la couleur de son sens.
    const long = v.dir === 1;
    add(long ? "longStop" : "shortStop", (long ? v.longStop : v.shortStop) as number, long ? (indicator.chandelierUpColor ?? colors.colorUp) : (indicator.chandelierDownColor ?? colors.colorDown));
    return out;
  }
  if ("conversion" in v && "spanA" in v) {
    add("conversion", v.conversion as number | null, "#e0a95c");
    add("base", v.base as number | null, "#6c87c9");
    add("spanA", v.spanA as number | null, colors.colorUp);
    add("spanB", v.spanB as number | null, colors.colorDown);
    add("chikou", v.chikou as number | null, colors.colorMuted);
    return out;
  }
  if ("ribbon" in v && Array.isArray(v.ribbon)) {
    (v.ribbon as (number | null)[]).forEach((m, k) => add(`ribbon${k}`, m, base));
    return out;
  }
  if ("pp" in v) {
    for (const key of ["pp", "r1", "r2", "r3", "s1", "s2", "s3"]) add(key, v[key] as number | null, base);
    return out;
  }
  if ("trend" in v && "value" in v) {
    // Supertrend : les deux tronçons (haussier, baissier), chacun de sa couleur.
    const up = v.trend === "up";
    add(up ? "up" : "down", v.value as number, up ? (indicator.supertrendUpColor ?? colors.colorUp) : (indicator.supertrendDownColor ?? colors.colorDown));
    return out;
  }
  if ("mtfInertia" in v) {
    add("score", v.score as number, base);
    return out;
  }
  const main = mainValue(value);
  return main === null ? [] : [{ key: "v", value: main, color: base }];
}
