/** English counterpart of `../chartStrategy.ts` (`chart.*`, `strategy.*`). Mirrors the French file block for block:
 *  same section ids, same block kinds and order, same keywords, diagrams, signatures and code (only comments
 *  translated). Keep both in step. */
import { fnsEn, t, c, d, type ScriptReferenceSection } from "../blocks";

const HANDLE_OFFSET = "offset — how many bars to go back. 0 (default) = the current bar.";
const HANDLE_NULL =
  "a number, or null — if the indicator has no such component, if it has no value yet at this bar (warm-up period), or if the offset falls outside the history.";

/** The handle-method signatures start with “…” followed by a zero-width space, exactly as in the French file. */
const HANDLE = "…​";

export const CHART_SECTION_EN: ScriptReferenceSection = {
  id: "chart",
  title: "chart.*",
  group: "Script API",
  blocks: [
    t(
      "Reads the indicators ALREADY displayed on the chart, instead of computing them again. The difference with ta.* matters: ta.rsi computes an RSI nobody sees, chart.indicator(\"rsi\") reads the one the user added, with the settings they chose. If you want your script to react to what is on screen, this is the way."
    ),
    t(
      "An indicator produced by another script does not appear here: only built-in indicators can be read. This is a deliberate limit, not an oversight — without it, two scripts could read each other in a loop."
    ),
    d("chartIndicator"),
    ...fnsEn([
      {
        signature: "chart.listIndicators()",
        keywords: ["chart.listIndicators"],
        purpose:
          "The ids of the indicators currently on the chart. Call it before assuming an indicator is there: the user may have removed it.",
        params: [],
        returns: 'an array of ids, for example ["sma", "rsi", "macd"]. Empty if the chart displays none.',
        example: `if (chart.listIndicators().includes("rsi")) {
  const rsi = chart.indicator("rsi").value();
}`,
      },
      {
        signature: "chart.indicator(id)",
        keywords: ["chart.indicator"],
        purpose:
          "A read handle on a displayed indicator. The methods it exposes depend on the indicator's shape — a single line has one value, a band has three, a MACD three others.",
        params: ["id — the id returned by chart.listIndicators()."],
        returns:
          "always a handle, never null. An unknown id returns a handle whose methods all return null: a typo does not break the script, it makes it silent.",
        example: `const rsi = chart.indicator("rsi");
const maintenant = rsi.value();
const ilYAUneBarre = rsi.value(1);`,
      },
      {
        signature: `${HANDLE}.value(offset?)`,
        keywords: [".value"],
        purpose:
          "Reads a single-line indicator — sma, ema, rsi, atr… On a band indicator, it is the middle line, by the same convention as the chart's hover labels.",
        params: [HANDLE_OFFSET],
        returns: HANDLE_NULL,
      },
      {
        signature: `${HANDLE}.upper(offset?) / .middle(offset?) / .lower(offset?)`,
        keywords: [".upper", ".middle", ".lower"],
        purpose:
          "The three lines of a band indicator — Bollinger Bands, Keltner Channel. upper and lower are the bounds, middle is the average they spread around.",
        params: [HANDLE_OFFSET],
        returns: HANDLE_NULL,
        example: `const bb = chart.indicator("bollinger");
const haut = bb.upper();
if (haut !== null && market.close(0) > haut) plot.signal("au-dessus de la bande");`,
      },
      {
        signature: `${HANDLE}.line(offset?) / .signal(offset?) / .histogram(offset?)`,
        keywords: [".signal"],
        purpose:
          "The three components of a MACD: the main line, its signal average, and the gap between the two. The histogram crossing zero is exactly the crossing of the two lines.",
        params: [HANDLE_OFFSET],
        returns: HANDLE_NULL,
      },
      {
        signature: `${HANDLE}.adx(offset?) / .plusDI(offset?) / .minusDI(offset?)`,
        keywords: [".adx", ".plusDI", ".minusDI"],
        purpose:
          "The three components of a displayed ADX: the trend strength, and the two directional lines that give its direction.",
        params: [HANDLE_OFFSET],
        returns: HANDLE_NULL,
      },
    ]),
  ],
};

export const STRATEGY_SECTION_EN: ScriptReferenceSection = {
  id: "strategy",
  title: "strategy.*",
  group: "Script API",
  blocks: [
    t(
      "Only available in a script that declared @strategy. This is the API that takes positions: the engine replays them on a simulated account bar after bar, and the panel docked under the chart shows the P&L curve, the statistics and the list of trades."
    ),
    t(
      "It is not a label: an @indicator script simply does not have this object, and calling it fails by naming what is missing rather than silently opening a position nobody asked for."
    ),
    t(
      "Orders are never filled in the middle of a bar. Everything a pass decides is executed AFTER that pass, at the bar's settlement price: a script that changes its mind three times within the same bar produces a single trade, not three."
    ),
    ...fnsEn([
      {
        signature: "strategy.long(comment?, options?)",
        keywords: ["strategy.long"],
        purpose:
          "Opens — or adds to — a long position. If the current position is short, it is reversed: closed then reopened long, which is what “going long” means to anyone reading the phrase.",
        params: [
          "comment — the trade's label, shown on the marker placed on the chart and in the list of trades. Optional but strongly recommended: it is what makes a backtest readable.",
          "options — the entry size. Without options, the default size from the strategy settings applies.",
        ],
        returns: "nothing.",
        example: `if (rapide > lente && strategy.position() === "flat") strategy.long("croisement haussier");`,
      },
      {
        signature: "strategy.short(comment?, options?)",
        keywords: ["strategy.short"],
        purpose: "The exact mirror of long: opens or adds to a short position, and reverses a current long position.",
        params: [
          "comment — the trade's label.",
          "options — the entry size.",
        ],
        returns: "nothing.",
      },
      {
        signature: "strategy.close(comment?)",
        keywords: ["strategy.close"],
        purpose: "Closes everything that is open, at the bar's settlement price. No effect if the position is already flat.",
        params: ["comment — the exit's label, shown on the marker and in the list of trades."],
        returns: "nothing.",
        example: `if (rapide < lente && strategy.position() === "long") strategy.close("croisement inverse");`,
      },
      {
        signature: "strategy.position()",
        keywords: ["strategy.position"],
        purpose:
          "The direction of the current position. This is the question to ask before acting: without it, a condition true several bars in a row reopens the same position on every pass.",
        params: [],
        returns: '"long", "short" or "flat".',
        example: `if (signal && strategy.position() === "flat") strategy.long("entrée");`,
        caveat: 'Returns a STRING, not a number: comparing to 0 does not work, compare to "flat".',
      },
      {
        signature: "strategy.positionSize()",
        keywords: ["strategy.positionSize"],
        purpose: "The number of units held. Always positive: position() carries the direction.",
        params: [],
        returns: "a number, 0 when the position is flat.",
      },
      {
        signature: "strategy.averagePrice()",
        keywords: ["strategy.averagePrice"],
        purpose:
          "The average entry price of the open position, multiple entries included. This is the reference for a stop or a target computed from the actual entry rather than from the first one.",
        params: [],
        returns: "a number, or null when the position is flat.",
        example: `const entree = strategy.averagePrice();
if (entree !== null && market.close(0) < entree * 0.95) strategy.close("stop à -5 %");`,
      },
      {
        signature: "strategy.unrealizedProfit()",
        keywords: ["strategy.unrealizedProfit"],
        purpose:
          "The unrealized gain or loss of the open position, at the current price. Useful to exit on a profit target, or to cut a loss, without recomputing it yourself from the entry price.",
        params: [],
        returns: "a number in the simulated account's currency. 0 when the position is flat.",
      },
    ]),
    c(`// A complete strategy fits in a few lines.
@strategy
const closes = market.series("close", 60);
const rapide = ta.ema(closes, 12);
const lente = ta.ema(closes, 26);
if (rapide !== null && lente !== null && bar.isClosed()) {
  if (rapide > lente && strategy.position() === "flat") strategy.long("croisement haussier");
  if (rapide < lente && strategy.position() === "long") strategy.close("croisement baissier");
}`),
  ],
};
