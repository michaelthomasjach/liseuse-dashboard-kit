import { fnsEn, t, c, type ScriptReferenceSection } from "../blocks";

/** `ta.*` — English counterpart of `../ta.ts`. It mirrors the French file block for block (same ids, keywords,
 *  signatures, code): keep both in step when either changes. */
export const TA_SECTION_EN: ScriptReferenceSection = {
  id: "ta",
  title: "ta.*",
  group: "Utility functions",
  blocks: [
    t(
      "These functions compute a technical indicator without displaying it on the chart — handy for combining several readings into a score without cluttering the screen with panes. They never return a series: always the last computable value, i.e. the reading for the current bar."
    ),
    t(
      "All of them take an array ordered from the oldest value to the most recent — exactly the order market.series returns. Passing a reversed array raises no error: it simply computes the indicator of a market running backwards in time."
    ),
    t(
      "All of them return null until the window is full. This is the number one source of mistakes: an array of 20 values does not give a usable RSI(14) from the first bar, and null + 1 equals 1 in JavaScript, without any warning. Test the value before using it."
    ),
    c(`const closes = market.series("close", 60);
const rsi = ta.rsi(closes, 14);
if (rsi !== null && rsi < 30) plot.signal("achat");`),

    ...fnsEn([
      {
        signature: "ta.sma(values, period)",
        keywords: ["ta.sma"],
        purpose:
          "The arithmetic mean of the last “period” values. The reference every other average is compared with: each bar in the window counts equally, which makes it smooth and slow. Use it to locate an average level, not to react quickly.",
        params: [
          "values — array of numbers, oldest to most recent.",
          "period — number of bars in the window. Must be ≥ 1.",
        ],
        returns: "a number, or null if values holds fewer than “period” values.",
        example: `const moyenne20 = ta.sma(market.series("close", 50), 20);`,
      },
      {
        signature: "ta.ema(values, period)",
        keywords: ["ta.ema"],
        purpose:
          "The exponential moving average: each bar weighs a little less than the next one, without ever dropping to zero. It reacts faster than an sma of the same length and smooths slightly less. It is the default choice when you want to follow a trend without waiting.",
        params: [
          "values — array of numbers, oldest to most recent.",
          "period — length of the average; the smoothing factor is 2 / (period + 1).",
        ],
        returns: "a number, or null if values holds fewer than “period” values.",
        example: `const rapide = ta.ema(market.series("close", 100), 12);
const lente = ta.ema(market.series("close", 100), 26);`,
      },
      {
        signature: "ta.wma(values, period)",
        keywords: ["ta.wma"],
        purpose:
          "The linearly weighted average: the most recent value counts “period” times, the previous one period − 1 times, and so on down to 1 for the oldest. Between the sma and the ema in responsiveness, with a weighting you can explain to someone without mentioning exponentials. Mostly used as a building block of hma.",
        params: [
          "values — array of numbers, oldest to most recent.",
          "period — length of the weighted window.",
        ],
        returns: "a number, or null if values holds fewer than “period” values.",
        example: `const wma20 = ta.wma(market.series("close", 60), 20);`,
      },
      {
        signature: "ta.hma(values, period)",
        keywords: ["ta.hma"],
        purpose:
          "The Hull moving average: wma(2 × wma(period / 2) − wma(period), √period). This construction cancels most of a moving average's lag — it turns noticeably earlier than a wma of the same length while staying smooth. Use it when lag is costly and an overshoot at turning points is acceptable.",
        params: [
          "values — array of numbers, oldest to most recent.",
          "period — nominal length. The actual window is longer: see the caveat.",
        ],
        returns: "a number, or null until the internal window is full.",
        example: `const hull = ta.hma(market.series("close", 120), 21);`,
        caveat:
          "It needs about period + √period values before returning anything other than null — so ask market.series for more bars than the period alone suggests. And it overshoots: on a sharp reversal it points beyond the price before coming back. That is the price of its responsiveness, not a calculation bug.",
      },
      {
        signature: "ta.alma(values, period, offset?, sigma?)",
        keywords: ["ta.alma"],
        purpose:
          "The Arnaud Legoux moving average: a Gaussian window where you choose where to put the peak and how fast the weight falls off on either side. It is the only average here whose responsiveness / smoothness trade-off you set explicitly, rather than putting up with it.",
        params: [
          "values — array of numbers, oldest to most recent.",
          "period — window length.",
          "offset — where the peak of the bell sits in the window, from 0 to 1. 1 = on the most recent bar (most responsive, least smooth), 0 = on the oldest. Default 0.85.",
          "sigma — narrowness of the bell. The larger sigma, the tighter the window around the peak and the closer the average hugs the price. Default 6.",
        ],
        returns: "a number, or null if values holds fewer than “period” values.",
        example: `// Almost as responsive as the raw price:
const reactive = ta.alma(market.series("close", 80), 20, 0.99, 6);
// Much smoother:
const lisse = ta.alma(market.series("close", 80), 20, 0.5, 3);`,
      },
      {
        signature: "ta.swma(values)",
        keywords: ["ta.swma"],
        purpose:
          "The symmetrically weighted average over four bars, weighted 1/6, 2/6, 2/6, 1/6. Its window is fixed by definition — a short, standard smoothing used to soften a noisy series before comparing it with something else.",
        params: ["values — array of numbers, oldest to most recent. At least four values."],
        returns: "a number, or null if values holds fewer than four values.",
        example: `const adouci = ta.swma(market.series("close", 10));`,
        caveat: "It takes no period: passing one has no effect, the window stays four bars.",
      },
      {
        signature: "ta.vwma(values, volumes, period)",
        keywords: ["ta.vwma"],
        purpose:
          "The volume-weighted average: each price counts in proportion to what traded at it. A quiet bar barely moves it, a busy bar moves it a lot. It is the average to use when you want the price “where the market actually traded”, not the average displayed price.",
        params: [
          "values — the prices, oldest to most recent.",
          "volumes — the volumes, aligned bar by bar with values. Same length, same order.",
          "period — window length.",
        ],
        returns: "a number, or null if either series is too short, or if the window's total volume is zero.",
        example: `const prix = market.series("close", 60);
const vol = market.series("volume", 60);
const vwma20 = ta.vwma(prix, vol, 20);`,
        caveat:
          "Both arrays must be aligned bar by bar. Two separate calls to market.series with the same count guarantee it; slicing one of them by hand no longer does.",
      },
      {
        signature: "ta.zlema(values, period)",
        keywords: ["ta.zlema"],
        purpose:
          "The “zero-lag” ema: it smooths 2 × price − price[(period − 1) / 2 bars ago] rather than the price itself. This subtraction compensates in advance for the lag an ema introduces, so it turns earlier. Like hma, it overshoots at turning points.",
        params: [
          "values — array of numbers, oldest to most recent.",
          "period — length of the underlying ema; the compensated shift is (period − 1) / 2, rounded.",
        ],
        returns: "a number, or null until the window, shift included, is full.",
        example: `const zl = ta.zlema(market.series("close", 100), 21);`,
      },
      {
        signature: "ta.rsi(values, period)",
        keywords: ["ta.rsi"],
        purpose:
          "The relative strength index: compares the average size of up moves with that of down moves over the window, and maps it onto a 0 to 100 scale. It measures the strength of a move, not its direction — classically read as “overbought” above 70 and “oversold” below 30.",
        params: ["values — the prices, oldest to most recent.", "period — window length. 14 is the usual value."],
        returns: "a number between 0 and 100, or null if values holds fewer than period + 1 values.",
        example: `const rsi = ta.rsi(market.series("close", 60), 14);
if (rsi !== null && rsi > 70) alert("suracheté");`,
        caveat:
          "An extreme RSI is not a reversal signal: in a strong trend it can stay above 70 for weeks. It says a move is vigorous, not that it is over.",
      },
      {
        signature: "ta.roc(values, period)",
        keywords: ["ta.roc"],
        purpose:
          "The rate of change: by how many percent the value has moved over “period” bars. The most direct momentum measure there is, with no smoothing and no bounded scale.",
        params: ["values — the prices, oldest to most recent.", "period — the gap, in bars, to compare against."],
        returns: "a number in percent (5 for +5 %), or null if values is too short.",
        example: `const perf20 = ta.roc(market.series("close", 40), 20);`,
      },
      {
        signature: "ta.atr(high, low, close, period)",
        keywords: ["ta.atr"],
        purpose:
          "The Average True Range: the actual average range of a bar, gaps included. It is not a direction indicator but a volatility one — the tool for sizing a stop or a position in market units rather than as an arbitrary percentage.",
        params: [
          "high — the highs, oldest to most recent.",
          "low — the lows, aligned with high.",
          "close — the closes, aligned with high.",
          "period — smoothing length. 14 is the usual value.",
        ],
        returns: "a number in the instrument's price unit, or null if the series are too short.",
        example: `const n = 60;
const atr = ta.atr(market.series("high", n), market.series("low", n), market.series("close", n), 14);
// A stop two ATRs below the price, whatever the current volatility:
const stop = atr === null ? null : market.close(0) - 2 * atr;`,
        caveat: "The three series must have the same length and be aligned bar by bar.",
      },
      {
        signature: "ta.macd(values, fastPeriod?, slowPeriod?, signalPeriod?)",
        keywords: ["ta.macd"],
        purpose:
          "Moving average convergence-divergence: the difference between a fast ema and a slow ema, its own average (the signal line), and the gap between the two (the histogram). It reads a change of trend regime — the crossing of the two lines is the classic signal, the histogram crossing zero carries the same information.",
        params: [
          "values — the prices, oldest to most recent.",
          "fastPeriod — length of the fast ema. Default 12.",
          "slowPeriod — length of the slow ema. Default 26.",
          "signalPeriod — length of the average applied to the difference. Default 9.",
        ],
        returns:
          "an object { macd, signal, histogram } — macd is a number, signal and histogram may be null until the signal average has enough values. The whole object is null if values is too short.",
        example: `const m = ta.macd(market.series("close", 120));
if (m !== null && m.histogram !== null && m.histogram > 0) plot.signal("haussier");`,
      },
      {
        signature: "ta.bollinger(values, period?, stdDev?)",
        keywords: ["ta.bollinger"],
        purpose:
          "Bollinger Bands: a moving average and two bounds placed N standard deviations on either side. They widen when the market gets agitated and tighten when it calms down, which makes them as much a volatility measure as a level marker.",
        params: [
          "values — the prices, oldest to most recent.",
          "period — length of the average and of the standard deviation. Default 20.",
          "stdDev — number of standard deviations between the average and each band. Default 2.",
        ],
        returns: "an object { upper, middle, lower } of three numbers, or null if values holds fewer than “period” values.",
        example: `const b = ta.bollinger(market.series("close", 60), 20, 2);
if (b !== null) plot.overlay("Bollinger").band("BB", b.upper, b.lower);`,
        caveat:
          "Touching a band is not a signal in itself: in a trend, the price “walks” along the upper band for a long time. It is the squeeze, then the expansion, that carry the information.",
      },
      {
        signature: "ta.stochastic(high, low, close, period?, signalPeriod?)",
        keywords: ["ta.stochastic"],
        purpose:
          "The stochastic oscillator: where the close sits within the window's high-low range, from 0 to 100, plus an average of that reading. It answers “are we closing at the top or the bottom of the recent range?” — useful in a directionless market, misleading in a trend.",
        params: [
          "high — the highs, oldest to most recent.",
          "low — the lows, aligned with high.",
          "close — the closes, aligned with high.",
          "period — length of the high-low window. Default 14.",
          "signalPeriod — length of the average applied to %K to get %D. Default 3.",
        ],
        returns: "an object { k, d } — k is the raw reading, d its average. null if the series are too short.",
        example: `const n = 60;
const st = ta.stochastic(market.series("high", n), market.series("low", n), market.series("close", n));
if (st !== null && st.k < 20 && st.k > st.d) plot.signal("achat");`,
      },
      {
        signature: "ta.adx(high, low, close, period?)",
        keywords: ["ta.adx"],
        purpose:
          "The average directional index, with its two components. adx measures the STRENGTH of a trend without saying its direction (above 25 a trend is considered present; below 20 the market is moving sideways). plusDI and minusDI give the direction: which of the two dominates. It is the tool for applying a trend-following strategy only when there is actually something to follow.",
        params: [
          "high — the highs, oldest to most recent.",
          "low — the lows, aligned with high.",
          "close — the closes, aligned with high.",
          "period — smoothing length. Default 14.",
        ],
        returns: "an object { adx, plusDI, minusDI } of three numbers, or null if the series are too short.",
        example: `const n = 80;
const a = ta.adx(market.series("high", n), market.series("low", n), market.series("close", n));
// Only follow the trend when there is one:
if (a !== null && a.adx > 25 && a.plusDI > a.minusDI) strategy.long("tendance haussière établie");`,
        caveat: "adx needs about twice the period to settle: ask market.series for plenty.",
      },
    ]),
  ],
};
