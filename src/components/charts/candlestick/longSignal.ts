import type { Candle } from "./interfaces/Candle.interface";
import type { Indicator } from "./interfaces/Indicator.interface";
import { ema, LineBreak, rsi, sma } from "./trendCalculator";

/*
 * « Signal Long RSI/MACD/3LB » : une pastille L sous les bougies où six conditions sont réunies à la clôture.
 *
 * Calculs repris du Calculateur tendance MTF (trendCalculator.ts) : RSI de Wilder (`rsi`), SMA (`sma`) du RSI, MACD
 * = EMA rapide − EMA lente des clôtures et signal = EMA du MACD (`ema`), Three Line Break sur les clôtures
 * (`LineBreak`).
 *
 * Une bougie N est LONG quand :
 *  1. la tendance 3LB est haussière après la bougie N (dernière brique haussière), et au moins une brique haussière a
 *     été posée par une cassure (la brique de départ de la première bougie ne compte pas) ;
 *  2. SMA rapide(RSI)[N] > SMA lente(RSI)[N] ;
 *  3. SMA rapide(RSI)[N] > SMA rapide(RSI)[N-1] ;
 *  4. RSI[N] > seuil (50) ;
 *  5. RSI[N] > RSI[N-décalage] (3) ;
 *  6. MACD[N] > signal[N].
 * Une valeur encore en amorçage (NaN) rend sa condition fausse.
 */

export const LONG_SIGNAL_DEFAULTS = {
  rsiPeriod: 14,
  smaFast: 14,
  smaSlow: 50,
  macdFast: 12,
  macdSlow: 26,
  macdSignal: 9,
  lines: 3,
  level: 50,
  lookback: 3,
  color: "#26a65b",
  everyBar: false,
} as const;

export interface LongSignalOptions {
  rsiPeriod: number;
  smaFast: number;
  smaSlow: number;
  macdFast: number;
  macdSlow: number;
  macdSignal: number;
  lines: number;
  level: number;
  lookback: number;
}

/** Les six critères, dans l'ordre (1 à 6). */
export type LongSignalChecks = [boolean, boolean, boolean, boolean, boolean, boolean];

/** Une pastille : la bougie, ses six critères (tous vrais) et les valeurs lues, pour l'infobulle. */
export interface IndicatorLongSignalPoint {
  longSignal: true;
  index: number;
  /** Première bougie valide d'une série (la précédente ne l'était pas). */
  first: boolean;
  checks: LongSignalChecks;
  rsi: number;
  smaFast: number;
  smaSlow: number;
  macdLine: number;
  macdSignalLine: number;
}

export interface LongSignalBar {
  checks: LongSignalChecks;
  long: boolean;
  rsi: number;
  smaFast: number;
  smaSlow: number;
  macdLine: number;
  macdSignalLine: number;
}

export function longSignalOptionsOf(indicator: Partial<Indicator>): LongSignalOptions {
  const D = LONG_SIGNAL_DEFAULTS;
  const int = (v: number | undefined, d: number, min = 1) => Math.max(min, Math.round(v ?? d));
  return {
    rsiPeriod: int(indicator.period, D.rsiPeriod),
    smaFast: int(indicator.lsigSmaFast, D.smaFast),
    smaSlow: int(indicator.lsigSmaSlow, D.smaSlow),
    macdFast: int(indicator.lsigMacdFast, D.macdFast),
    macdSlow: int(indicator.lsigMacdSlow, D.macdSlow),
    macdSignal: int(indicator.lsigMacdSignal, D.macdSignal),
    lines: int(indicator.lsigLines, D.lines),
    level: indicator.lsigLevel ?? D.level,
    lookback: int(indicator.lsigLookback, D.lookback),
  };
}

/** Les six critères et la décision LONG de chaque bougie. */
export function computeLongSignal(data: Candle[], o: LongSignalOptions): LongSignalBar[] {
  const close = data.map((c) => c.close);
  const r = rsi(close, o.rsiPeriod);
  const sf = sma(r, o.smaFast);
  const ss = sma(r, o.smaSlow);
  const fast = ema(close, o.macdFast);
  const slow = ema(close, o.macdSlow);
  const macd = fast.map((v, i) => v - slow[i]);
  const signal = ema(macd, o.macdSignal);
  const lb = new LineBreak(o.lines);
  const gt = (a: number | undefined, b: number | undefined) => a !== undefined && b !== undefined && !Number.isNaN(a) && !Number.isNaN(b) && a > b;
  return data.map((c, i) => {
    lb.apply(lb.next(c.open, c.close));
    const checks: LongSignalChecks = [
      lb.dir === 1 && lb.upBricks > 0,
      gt(sf[i], ss[i]),
      i > 0 && gt(sf[i], sf[i - 1]),
      gt(r[i], o.level),
      i >= o.lookback && gt(r[i], r[i - o.lookback]),
      gt(macd[i], signal[i]),
    ];
    return { checks, long: checks.every(Boolean), rsi: r[i], smaFast: sf[i], smaSlow: ss[i], macdLine: macd[i], macdSignalLine: signal[i] };
  });
}

/** Les valeurs par bougie de l'indicateur : une pastille sur la première bougie de chaque série LONG (ou sur chaque
 *  bougie LONG avec `everyBar`), null ailleurs. */
export function computeLongSignalValues(data: Candle[], o: LongSignalOptions, everyBar = false): (IndicatorLongSignalPoint | null)[] {
  const bars = computeLongSignal(data, o);
  return bars.map((b, i) => {
    if (!b.long) return null;
    const first = i === 0 || !bars[i - 1].long;
    if (!first && !everyBar) return null;
    return { longSignal: true as const, index: i, first, checks: b.checks, rsi: b.rsi, smaFast: b.smaFast, smaSlow: b.smaSlow, macdLine: b.macdLine, macdSignalLine: b.macdSignalLine };
  });
}

export function isLongSignalPoint(v: unknown): v is IndicatorLongSignalPoint {
  return typeof v === "object" && v !== null && !Array.isArray(v) && "longSignal" in v;
}

/** Les six critères en clair, avec les réglages de l'indicateur (infobulle, aide). */
export function longSignalCriteria(o: LongSignalOptions, language: "fr" | "en" | "es" = "fr"): string[] {
  const rsiN = `RSI ${o.rsiPeriod}`;
  const f = `SMA${o.smaFast}(RSI)`;
  const s = `SMA${o.smaSlow}(RSI)`;
  const m = `MACD ${o.macdFast}/${o.macdSlow}/${o.macdSignal}`;
  if (language === "en")
    return [
      `${o.lines} Line Break trend up (at least one bullish brick)`,
      `${f} > ${s}`,
      `${f} rising (above the previous candle)`,
      `${rsiN} > ${o.level}`,
      `${rsiN} > ${rsiN} ${o.lookback} candles earlier`,
      `${m} above its signal line`,
    ];
  if (language === "es")
    return [
      `Tendencia ${o.lines} Line Break alcista (al menos un ladrillo alcista)`,
      `${f} > ${s}`,
      `${f} al alza (por encima de la vela anterior)`,
      `${rsiN} > ${o.level}`,
      `${rsiN} > ${rsiN} de hace ${o.lookback} velas`,
      `${m} por encima de su señal`,
    ];
  return [
    `Tendance ${o.lines} Line Break haussière (au moins une brique haussière)`,
    `${f} > ${s}`,
    `${f} en hausse (au-dessus de la bougie précédente)`,
    `${rsiN} > ${o.level}`,
    `${rsiN} > ${rsiN} d'il y a ${o.lookback} bougies`,
    `${m} au-dessus de son signal`,
  ];
}
