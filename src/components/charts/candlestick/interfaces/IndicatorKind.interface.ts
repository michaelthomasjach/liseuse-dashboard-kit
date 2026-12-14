export type IndicatorKind =
  | "sma"
  | "ema"
  | "wma"
  | "vwap"
  | "bollinger"
  | "donchian"
  | "rsi"
  | "rsiZones"
  | "chop"
  | "macd"
  | "zigzag"
  | "atr"
  | "supertrend"
  /** « Stratégie Supertrend » : un trade à chaque retournement du Supertrend, stop sur la ligne, TP1-3 à 1 / 1,5 / 2 fois
   *  la distance entrée-stop — voir `computeSupertrendStrategy` (supertrendStrategy.ts). */
  | "supertrendStrategy"
  /** « Signal Long RSI/MACD/3LB » : une pastille L sous les bougies où RSI, SMA du RSI, MACD et Three Line Break
   *  sont tous haussiers — voir `computeLongSignal` (longSignal.ts). */
  | "longSignal"
  /** « Ruban arc-en-ciel (6 MM) » : six moyennes mobiles et cinq bandes remplies entre elles — voir maRibbon.ts. */
  | "maRibbon"
  | "parabolicSar"
  | "gaps"
  /** Auto-detects classic chart patterns (double top/bottom, head & shoulders, triangles, flag,
   *  cup & handle, diamond, wolfe wave) within a recent window — see
   *  `Indicator.recognitionDateLimit` and `computePatternRecognitionValues`'s own doc. */
  | "patternRecognition"
  /** Auto-detects classic candlestick patterns (hammer, engulfing, morning/evening star, three
   *  inside up/down, doji…) at/just before `Indicator.recognitionDateLimit` — see
   *  `computeCandleRecognitionValues`'s own doc. */
  | "candleRecognition"
  /** « Détection de bougies » (« Candle Detection ») : les figures de chandeliers (doji et variantes, marteau, pendu,
   *  avalement, harami, étoiles, bébé abandonné, trois soldats / corbeaux, pénétrante, nuage noir) marquées sur tout
   *  l'historique, une case par figure — voir `computeCandleDetectionValues` (candleDetection.ts). */
  | "candleDetection"
  | "ichimoku"
  | "pivotPoints"
  /** Auto-detected horizontal support/resistance levels — see `Indicator.srMaxLevels` and
   *  `computeSupportResistanceValues`'s own doc. */
  | "supportResistance"
  | "adx"
  | "chandelierExit"
  /** « Volatilité attendue du jour (ATR) » : ouverture de chaque période ± ATR et ± SMA de l'ATR, figés à
   *  l'ouverture — voir `computeExpectedVolatilityValues` (expectedVolatility.ts). */
  | "expectedVolatility"
  /** « Calculateur tendance MTF » : tableau multi-UT (RSI, MACD, moyennes mobiles, Supertrend, 3 Line Break, ATR,
   *  score, contre-tendance) dans son propre panneau, chaque UT calculée sur ses propres bougies — voir
   *  `computeTrendCalculator` (trendCalculator.ts) et TrendCalculatorPane. */
  | "trendCalculator"
  /** « Confluence des niveaux » : prix où plusieurs niveaux importants (moyennes mobiles multi-UT, Fibonacci, pivots, Bollinger,
   *  plus haut / bas de la veille, chiffres ronds, VWAP, profil, swings) se rejoignent, en bandes sur les prix — voir
   *  `computeConfluence` (confluence.ts). */
  | "confluence"
  /** « Inertie multi-UT » : force du mouvement (pente des clôtures normalisée par l'ATR) sur plusieurs unités de
   *  temps et leur synchronisation, dans son propre panneau — voir `computeMtfInertiaValues` (mtfInertia.ts). */
  | "mtfInertia"
  /** « Détection de range (précoce) » : volumes, volatilité et CHOP combinés, zones de range en rectangles sur les
   *  prix — voir `computeRangeDetectionValues` (rangeDetection.ts). Listé dans l'onglet « Communauté » du catalogue
   *  quand l'application en fournit un (`CandlestickChartProps.communityIndicators`). */
  | "rangeDetection"
  /** « Probabilité de rebond (supports et résistances) » : zones de support et de résistance détectées automatiquement,
   *  chacune avec la probabilité que le prix y rebondisse (ATR, moyennes mobiles, ADX, Bollinger et historique de la zone
   *  cumulés) — voir `computeSrBounceValues` (srBounce.ts). Listé dans l'onglet « Communauté » comme « rangeDetection ». */
  | "srBounce"
  /** Time Price Opportunities / Market Profile — see `Indicator.tpoBlockMinutes` and
   *  `computeTPOSessionProfiles`'s own doc (in `chartModes.ts`) for the full mechanics. An
   *  overlay like S/R or Pivot Points, not a `chartDisplayMode` — it draws its own profile
   *  alongside ordinary candles rather than replacing them. */
  | "tpo"
  /** Rolling Pearson correlation coefficient (-1 to +1) against a second, user-picked symbol —
   *  see `Indicator.correlationSymbol`/`correlationData`. */
  | "correlation"
  /** Reserved for an `Indicator` carrying its own `customData` (see that field's own doc) — this
   *  value itself is never actually read for those, just needed to satisfy the type. */
  | "custom"
  | "freeCashFlow"
  | "netIncome"
  | "totalRevenue"
  | "netMargin"
  | "grossMargin"
  | "peRatio"
  | "eps"
  | "debtToEquity";
