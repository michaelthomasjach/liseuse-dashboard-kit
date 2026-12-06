/** English counterpart of `../market.ts`. Mirrors the French file block for block: same section id, same block
 *  kinds and order, same keywords, diagrams, signatures and code (only comments translated). Keep both in step. */
import { fnsEn, t, c, d, type ScriptReferenceSection } from "../blocks";

const OFFSET = "offset — how many bars to go back. 0 (default) = the bar being executed, 1 = the previous one, and so on.";
const NULL_OFFSET =
  "a number, or null if the offset falls outside the available history. A negative offset always returns null: a script cannot read the future, and this limit is structural, not a check someone could have forgotten.";

export const MARKET_SECTION_EN: ScriptReferenceSection = {
  id: "market",
  title: "market.*",
  group: "Script API",
  blocks: [
    t(
      "Prices, read from the bar being executed. The script is replayed bar by bar from the start of the history: on each pass, “the current bar” moves forward one step, and every accessor below moves with it."
    ),
    t(
      "This is what makes the absence of look-ahead structural: a script cannot move the current index forward. A negative offset does not raise an error, it returns null — there is nothing there."
    ),
    d("marketOffset"),
    ...fnsEn([
      {
        signature: "market.open(offset?)",
        keywords: ["market.open"],
        purpose: "The opening price of a bar.",
        params: [OFFSET],
        returns: NULL_OFFSET,
      },
      {
        signature: "market.high(offset?)",
        keywords: ["market.high"],
        purpose: "The highest price reached during the bar.",
        params: [OFFSET],
        returns: NULL_OFFSET,
      },
      {
        signature: "market.low(offset?)",
        keywords: ["market.low"],
        purpose: "The lowest price reached during the bar.",
        params: [OFFSET],
        returns: NULL_OFFSET,
      },
      {
        signature: "market.close(offset?)",
        keywords: ["market.close"],
        purpose:
          "The closing price. This is the most used accessor: unless there is a reason not to, calculations are done on closes, the only price the market actually agreed on.",
        params: [OFFSET],
        returns: NULL_OFFSET,
        example: `const variation = market.close(0) - market.close(1);`,
      },
      {
        signature: "market.volume(offset?)",
        keywords: ["market.volume"],
        purpose: "The volume traded during the bar.",
        params: [OFFSET],
        returns:
          "a number, null if the offset falls outside the history, and also null if the application did not provide volume — not every instrument has it.",
      },
      {
        signature: "market.time(offset?)",
        keywords: ["market.time"],
        purpose:
          "The timestamp of a bar, as a Date object. Useful to bound a calculation in time, or to label an output with the date it belongs to.",
        params: [OFFSET],
        returns: "a Date object, or null if the offset falls outside the history.",
        example: `const jour = market.time(0);
if (jour !== null && jour.getUTCDay() === 1) plot.signal("lundi");`,
      },
      {
        signature: "market.series(field, count?)",
        keywords: ["market.series"],
        purpose:
          "A whole window of values at once, rather than bar-by-bar access. This is what every ta.* and math.* function expects, and it is much faster than a loop of individual calls.",
        params: [
          'field — which quantity: "open", "high", "low", "close" or "volume".',
          "count — how many bars, going back from the current bar. The returned array is ordered from OLDEST to NEWEST.",
        ],
        returns:
          "an array of numbers, possibly shorter than count if the history is not long enough, possibly empty. Never null.",
        example: `const closes = market.series("close", 60);
const dernier = closes[closes.length - 1]; // same as market.close(0)`,
        caveat:
          "The number of points is capped by the engine (see “Security and limits”): asking for a hundred thousand bars does not return a hundred thousand. And check the actual length before indexing: early in the history, the array is shorter than requested.",
      },
      {
        signature: "market.heikinAshi(count?)",
        keywords: ["market.heikinAshi"],
        purpose:
          "Heikin-Ashi candles computed on the same bars: a smoothing that dampens noise and makes the trend easier to read. It is an accessor rather than something to compute yourself, because the Heikin-Ashi open depends on the previous one, hence on every earlier bar — a script reading a fixed window cannot reproduce it.",
        params: ["count — how many bars to return, going back from the current bar."],
        returns:
          "an object { open, high, low, close } of four arrays aligned bar by bar, ordered from oldest to newest.",
        example: `const ha = market.heikinAshi(60);
const corpsHaussier = ha.close[ha.close.length - 1] > ha.open[ha.open.length - 1];`,
      },
      {
        signature: "market.symbol()",
        keywords: ["market.symbol"],
        purpose:
          "The displayed symbol, as the application named it. A @report uses it for its title; a @quant analysis, which runs once per symbol, uses it to know which one it is processing.",
        params: [],
        returns: "a string, or null if the application named no symbol.",
        example: `report.title("Analyse", { symbol: market.symbol() });`,
        caveat: "Read-only: knowing a symbol's name gives no access to its data.",
      },
      {
        signature: "market.availableTimeframes()",
        keywords: ["market.availableTimeframes"],
        purpose:
          "The timeframes offered by the chart's selector. Lets a script adapt to what the application provides rather than assume.",
        params: [],
        returns: 'an array of strings in the "<n><unit>" format, for example ["5m", "1h", "1d"]. Empty if none was configured.',
      },
      {
        signature: "market.resample(interval)",
        keywords: ["market.resample"],
        purpose:
          "Aggregates the chart's bars into a larger timeframe, and returns an accessor that reads exactly like market.* itself. This is how you look at the daily trend while working on hourly bars, without ever leaving the displayed data.",
        params: [
          'interval — the wanted timeframe, in the "<n><unit>" format with the unit among "m", "h" or "d": "15m", "4h", "1d".',
        ],
        returns:
          "an object exposing open, high, low, close, volume, time, series and heikinAshi, with the same signature as market.* — but on the aggregated bars.",
        example: `const journalier = market.resample("1d");
const tendance = ta.ema(journalier.series("close", 100), 50);`,
        caveat:
          "Two cases return an accessor that answers “no data” (null and empty arrays) rather than throwing: an unreadable interval, and an interval FINER than the chart's — there is nothing real to subdivide a bar into, and making up precision would be worse than saying no. Aggregated bars are only built up to the current bar: here again, no look-ahead is possible.",
      },
    ]),
    d("resample"),
    c(`// The complete pattern: read wide, compute, plot.
const closes = market.series("close", 100);
const rapide = ta.ema(closes, 12);
const lente = ta.ema(closes, 26);
if (rapide !== null && lente !== null) {
  plot.overlay("Moyennes").line("Rapide", rapide);
  plot.overlay("Moyennes").line("Lente", lente);
}`),
  ],
};
