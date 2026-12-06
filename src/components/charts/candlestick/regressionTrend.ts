import type { Candle } from "./interfaces/Candle.interface";
import type { TrendLineDrawing } from "./interfaces/TrendLineDrawing.interface";
import { uiText } from "./uiText";

/** Prix pris pour la régression linéaire (outil « Régression linéaire »). */
export type RegressionSource = "close" | "open" | "high" | "low" | "hl2" | "hlc3" | "ohlc4";

export const REGRESSION_SOURCES: { value: RegressionSource; label: string }[] = [
  { value: "close", get label() { return uiText("Clôture", "Close", "Cierre"); } },
  { value: "open", get label() { return uiText("Ouverture", "Open", "Apertura"); } },
  { value: "high", get label() { return uiText("Plus haut", "High", "Máximo"); } },
  { value: "low", get label() { return uiText("Plus bas", "Low", "Mínimo"); } },
  { value: "hl2", get label() { return uiText("(H + B) / 2", "(H + L) / 2", "(H + L) / 2"); } },
  { value: "hlc3", get label() { return uiText("(H + B + C) / 3", "(H + L + C) / 3", "(H + L + C) / 3"); } },
  { value: "ohlc4", get label() { return uiText("(O + H + B + C) / 4", "(O + H + L + C) / 4", "(O + H + L + C) / 4"); } },
];

export const DEFAULT_REGRESSION_UPPER_DEV = 2;
export const DEFAULT_REGRESSION_LOWER_DEV = -2;

export function sourceValue(c: Candle, source: RegressionSource): number {
  switch (source) {
    case "open":
      return c.open;
    case "high":
      return c.high;
    case "low":
      return c.low;
    case "hl2":
      return (c.high + c.low) / 2;
    case "hlc3":
      return (c.high + c.low + c.close) / 3;
    case "ohlc4":
      return (c.open + c.high + c.low + c.close) / 4;
    default:
      return c.close;
  }
}

export interface LinearRegression {
  /** Valeur au premier point (x = 0) et pente par point. */
  intercept: number;
  slope: number;
  /** Écart type des résidus (écart des valeurs à la droite). */
  stdev: number;
  /** Coefficient de corrélation de Pearson entre le rang et la valeur (-1 à 1). */
  pearsonR: number;
}

/** Moindres carrés sur des valeurs régulièrement espacées (x = 0, 1, 2…). Moins de deux valeurs : null. */
export function linearRegression(values: number[]): LinearRegression | null {
  const n = values.length;
  if (n < 2) return null;
  const meanX = (n - 1) / 2;
  let meanY = 0;
  for (const v of values) meanY += v;
  meanY /= n;
  let sxy = 0;
  let sxx = 0;
  let syy = 0;
  for (let i = 0; i < n; i++) {
    const dx = i - meanX;
    const dy = values[i] - meanY;
    sxy += dx * dy;
    sxx += dx * dx;
    syy += dy * dy;
  }
  const slope = sxy / sxx;
  const intercept = meanY - slope * meanX;
  let sse = 0;
  for (let i = 0; i < n; i++) {
    const r = values[i] - (intercept + slope * i);
    sse += r * r;
  }
  const stdev = Math.sqrt(sse / n);
  const pearsonR = syy === 0 ? 0 : sxy / Math.sqrt(sxx * syy);
  return { intercept, slope, stdev, pearsonR };
}

/** Rang de la première bougie à cette date ou après (borné aux bougies chargées). */
function indexAtOrAfter(data: Candle[], t: number): number {
  let lo = 0;
  let hi = data.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (data[mid].date.getTime() < t) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/** Rang de la dernière bougie à cette date ou avant (borné aux bougies chargées). */
function indexAtOrBefore(data: Candle[], t: number): number {
  let lo = 0;
  let hi = data.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (data[mid].date.getTime() <= t) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}

export interface RegressionChannel extends LinearRegression {
  /** Premier et dernier rang de bougie couverts (de gauche à droite). */
  from: number;
  to: number;
  /** Écarts du canal haut et bas, en écarts types (le bas est négatif). */
  upperDev: number;
  lowerDev: number;
  /** Prix de la droite de base au rang `i` (rang absolu dans `data`, fractionnaire accepté). */
  baseAt: (i: number) => number;
}

/** Régression d'un dessin « regressionTrend » sur les bougies entre ses deux dates. Moins de deux bougies : null. */
export function regressionChannel(dr: TrendLineDrawing, data: Candle[]): RegressionChannel | null {
  if (data.length < 2) return null;
  const t1 = Math.min(dr.x1.getTime(), dr.x2.getTime());
  const t2 = Math.max(dr.x1.getTime(), dr.x2.getTime());
  const from = indexAtOrAfter(data, t1);
  const to = indexAtOrBefore(data, t2);
  if (to - from < 1) return null;
  const source = dr.regressionSource ?? "close";
  const values: number[] = [];
  for (let i = from; i <= to; i++) values.push(sourceValue(data[i], source));
  const reg = linearRegression(values);
  if (!reg) return null;
  return {
    ...reg,
    from,
    to,
    upperDev: dr.regressionUpperDev ?? DEFAULT_REGRESSION_UPPER_DEV,
    lowerDev: dr.regressionLowerDev ?? DEFAULT_REGRESSION_LOWER_DEV,
    baseAt: (i: number) => reg.intercept + reg.slope * (i - from),
  };
}

/** Les dessins « regressionTrend » posés sur leur droite de base : y1 / y2 deviennent sa valeur à leurs dates, pour que
 *  les poignées, le survol et le glisser suivent la droite calculée (elle change avec les bougies et l'unité de temps). */
export function resolveRegressionDrawings(drawings: TrendLineDrawing[], data: Candle[]): TrendLineDrawing[] {
  if (!drawings.some((d) => d.lineType === "regressionTrend")) return drawings;
  return drawings.map((dr) => {
    if (dr.lineType !== "regressionTrend") return dr;
    const reg = regressionChannel(dr, data);
    if (!reg) return dr;
    const left = dr.x1.getTime() <= dr.x2.getTime();
    const y1 = reg.baseAt(left ? reg.from : reg.to);
    const y2 = reg.baseAt(left ? reg.to : reg.from);
    return y1 === dr.y1 && y2 === dr.y2 ? dr : { ...dr, y1, y2 };
  });
}
