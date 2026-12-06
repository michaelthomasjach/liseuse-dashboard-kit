import { fnsEn, t, type ScriptReferenceSection } from "../blocks";

/** `math.*` — English counterpart of `../math.ts`. It mirrors the French file block for block (same ids, keywords,
 *  signatures, code): keep both in step when either changes. */
export const MATH_SECTION_EN: ScriptReferenceSection = {
  id: "math",
  title: "math.*",
  group: "Utility functions",
  blocks: [
    t(
      "Statistics on arrays of numbers, plus the basic numeric functions. Unlike ta.*, nothing here assumes the values are prices: these are general-purpose tools, just as useful on returns, volumes or spreads."
    ),
    t(
      "Every statistical function returns null on an empty array, or on one too short for what it computes. None of them modifies the array passed in."
    ),
    ...fnsEn([
      {
        signature: "math.mean(values)",
        keywords: ["math.mean"],
        purpose: "The arithmetic mean: the sum divided by the number of values. The series' centre of gravity.",
        params: ["values — array of numbers."],
        returns: "a number, or null if the array is empty.",
        example: `const moyenne = math.mean(market.series("close", 20));`,
      },
      {
        signature: "math.median(values)",
        keywords: ["math.median"],
        purpose:
          "The median: the value that splits the series in two. Unlike the mean, a single outlier does not move it — it is the centre to prefer when the series contains spikes.",
        params: ["values — array of numbers."],
        returns: "a number, or null if the array is empty. With an even number of values, the mean of the two middle values.",
        example: `const volumeTypique = math.median(market.series("volume", 60));`,
      },
      {
        signature: "math.std(values)",
        keywords: ["math.std"],
        purpose:
          "The standard deviation: how far, on average, the values stray from their mean. It is the most common measure of dispersion, and the building block of every volatility measure.",
        params: ["values — array of numbers."],
        returns: "a positive number, or null if the array is empty.",
        example: `// Annualised volatility from daily returns:
const closes = market.series("close", 260);
const rendements = closes.slice(1).map((c, i) => c / closes[i] - 1);
const vol = math.std(rendements) * Math.sqrt(252) * 100;`,
      },
      {
        signature: "math.variance(values)",
        keywords: ["math.variance"],
        purpose:
          "The variance: the standard deviation squared. Same information, in a unit that adds up — it is the form to use when combining the dispersions of several series.",
        params: ["values — array of numbers."],
        returns: "a positive number, or null if the array is empty.",
      },
      {
        signature: "math.percentile(values, p)",
        keywords: ["math.percentile"],
        purpose:
          "The value below which p % of the series lies. Use it to place a reading within its own history: “is today's volume high for this stock?” is answered by comparing it with its 90th percentile, not with a constant.",
        params: ["values — array of numbers.", "p — the percentile wanted, between 0 and 100."],
        returns: "a number, or null if the array is empty.",
        example: `const vols = market.series("volume", 250);
const seuil = math.percentile(vols, 90);
if (seuil !== null && market.volume(0) > seuil) alert("volume dans le décile supérieur");`,
      },
      {
        signature: "math.zscore(values, value?)",
        keywords: ["math.zscore"],
        purpose:
          "How many standard deviations a value lies from the mean. It is the way to compare quantities that do not share a unit: a z-score of 2 on volume and a z-score of 2 on volatility mean the same thing, “unusually high”.",
        params: [
          "values — array of numbers used as the reference.",
          "value — the value to place. Omitted, the last value of the array is used.",
        ],
        returns: "a number (negative below the mean), or null if the array is empty or its standard deviation is zero.",
        example: `const z = math.zscore(market.series("volume", 200));`,
      },
      {
        signature: "math.correlation(a, b)",
        keywords: ["math.correlation"],
        purpose:
          "The correlation coefficient between two series: how much they rise and fall together. Use it to measure real diversification, or to spot that two positions assumed independent are not.",
        params: ["a — first series.", "b — second series, aligned with the first, of the same length."],
        returns: "a number between −1 and 1, or null if the arrays are empty, of different lengths, or if one is constant.",
        example: `const r = math.correlation(market.series("close", 120), autreSerie);`,
        caveat:
          "A strong correlation says nothing about cause. And it is computed here on the values as they are: on prices, two series that both rise will show a high correlation even with no link — compare returns instead.",
      },
      {
        signature: "math.covariance(a, b)",
        keywords: ["math.covariance"],
        purpose:
          "The covariance: the correlation before normalisation, hence expressed in the product of the two series' units. Useful as a building block (a beta, a portfolio variance); unreadable on its own.",
        params: ["a — first series.", "b — second series, of the same length."],
        returns: "a number, or null if the arrays are empty or of different lengths.",
      },
      {
        signature: "math.min(values) / math.max(values)",
        keywords: ["math.min", "math.max"],
        purpose: "The smallest and largest element of an array. They take the array itself, not a list of arguments.",
        params: ["values — array of numbers."],
        returns: "a number, or null if the array is empty.",
        example: `const plusHaut = math.max(market.series("high", 252)); // one-year high`,
        caveat:
          "Not to be confused with the language's Math.max(...), which takes separate arguments: math.max(array) works, Math.max(array) returns NaN.",
      },
      {
        signature: "math.sma(values, period) / math.ema(values, period)",
        keywords: ["math.sma", "math.ema"],
        purpose:
          "The same two averages as ta.sma and ta.ema. They exist here because a moving average is not only an indicator: you also smooth a volume, a band width, a composite score. The computation is identical.",
        params: ["values — array of numbers.", "period — window length."],
        returns: "a number, or null if the array is shorter than the window.",
      },
      {
        signature: "math.abs / sqrt / pow / exp / log",
        keywords: ["math.abs", "math.sqrt", "math.pow", "math.exp", "math.log"],
        purpose:
          "The language's numeric functions, exposed under the same prefix so you never have to mix math.* and Math.* in one expression. Behaviour strictly identical to Math.abs, Math.sqrt, Math.pow, Math.exp and Math.log.",
        params: ["The same as their Math.* equivalents: one number, except pow, which takes two."],
        returns: "a number.",
      },
    ]),
  ],
};
