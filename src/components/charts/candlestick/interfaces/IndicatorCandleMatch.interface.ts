export type CandleMatchType =
  | "hammer"
  | "invertedHammer"
  | "hangingMan"
  | "shootingStar"
  | "bullishEngulfing"
  | "bearishEngulfing"
  | "morningStar"
  | "eveningStar"
  | "threeInsideUp"
  | "threeInsideDown"
  | "doji"
  // « Détection de bougies » (candleDetection.ts) en plus :
  | "dragonflyDoji"
  | "gravestoneDoji"
  | "bullishHarami"
  | "bearishHarami"
  | "bullishAbandonedBaby"
  | "bearishAbandonedBaby"
  | "threeWhiteSoldiers"
  | "threeBlackCrows"
  | "piercingLine"
  | "darkCloudCover";

/** One auto-detected candlestick pattern (see `computeCandleRecognitionValues`'s own doc) — stored
 *  at `index` (the candle it completes on, e.g. the 3rd candle of a morning star) only, null
 *  everywhere else, same "one-off event, not an ongoing state" reasoning `IndicatorPatternMatch`
 *  itself already follows. `spanIndex` is how many candles back the pattern's own shape actually
 *  starts (0 for a single-candle one like hammer/doji, 1 for a 2-candle engulfing, 2 for a
 *  3-candle morning/evening star or three inside up/down) — enough for the renderer to know which
 *  earlier candles are part of the same match without carrying their own full OHLC here too. */
export interface IndicatorCandleMatch {
  type: CandleMatchType;
  label: string;
  index: number;
  spanIndex: number;
  direction: "bullish" | "bearish" | "neutral";
  /** « Détection de bougies » seulement : les autres figures qui se terminent sur la même bougie (un doji libellule
   *  qui ferme aussi un harami…), dans l'ordre de priorité. */
  more?: IndicatorCandleMatch[];
}
