import type { IndicatorKind } from "./interfaces/IndicatorKind.interface";
import type { IndicatorHelpDetails, IndicatorHelpParam } from "./indicatorHelp";

/** English counterpart of `INDICATOR_HELP_DETAILS` (indicatorHelp.ts): same keys, same structure, formulas and settings
 *  in English. `tab` keeps its internal values ("Entrées" / "Style"), which the article only uses to sort the settings.
 *  The French file stays the reference: a change there must be carried over here (indicatorDescriptionsLanguage.test.ts
 *  checks the coverage). Read through `indicatorHelpPage`, which picks the language of the interface. */

export const FUNDAMENTAL_PARAMS: IndicatorHelpParam[] = [
  {
    label: "Value shown",
    defaultValue: "Value",
    description:
      "“Value” plots the figure as the application provides it, in its own unit (amount, percentage or ratio). “1-year change (%)” plots instead its percentage change from the release at least one year earlier: choose it to judge a growth rate, strip out seasonality or compare measures of very different scales.",
    tab: "Entrées",
  },
  {
    label: "Curve (color and width)",
    defaultValue: "Shown, palette color, 1.5 px",
    range: "Width 1 to 4 px",
    description:
      "The line in the “Plot” section, under the indicator's name. The checkbox mirrors the legend's eye icon (show or hide); the picker sets the color of the curve, and of the area with that plot type, as well as its width. Without a setting, the color depends on the indicator's position among those on the chart.",
    tab: "Style",
  },
  {
    label: "Plot type",
    defaultValue: "Line",
    description:
      "“Line” joins the values from candle to candle, with a short slope at each release. “Step” draws a flat stretch then a vertical step, faithful to a figure that only changes on release dates. “Area” adds a light fill under the line down to zero: useful to read an amount (revenue, earnings, cash flow) or spot moves below zero.",
    tab: "Style",
  },
  {
    label: "Value format",
    defaultValue: "Automatic (k / M / B)",
    description:
      "How the pane's axis, the hover badges and the legend write the values, with a preview on the right. “Automatic” keeps the measure's unit: compact dollar amount for cash flows, earnings and revenue, percentage with one decimal for margins, dollars with two decimals for EPS, two decimals for ratios, signed percentage for the 1-year change. “Integer”, “Fixed decimals”, “Percent” and “Raw” replace this format.",
    tab: "Style",
  },
  {
    label: "Precision",
    defaultValue: "2",
    range: "0 to 10 decimals",
    description: "Number of decimals written. Offered only with the “Fixed decimals” format.",
    tab: "Style",
  },
  {
    label: "Show in the legend",
    defaultValue: "Yes",
    description: "Unchecked, the pane header shrinks to a handle that lets you show it again. Useful to save space when several panes are stacked.",
    tab: "Style",
  },
  {
    label: "Pane watermark",
    defaultValue: "No",
    description:
      "Writes a text in the pane's background, like the symbol name behind the candles: handy to recognize several stacked fundamentals panes at a glance. Checked, it reveals the text, opacity and size settings.",
    tab: "Style",
  },
  {
    label: "Watermark: text",
    defaultValue: "Indicator name",
    range: "80 characters at most",
    description: "The text written in the background. Left empty, it is the indicator's name.",
    tab: "Style",
  },
  { label: "Watermark: opacity", defaultValue: "8%", range: "2 to 40%", description: "The higher it is, the more the text stands out; too high, it gets in the way of reading the curve.", tab: "Style" },
  { label: "Watermark: size", defaultValue: "100%", range: "30 to 150%", description: "Text size, relative to the watermark's normal size.", tab: "Style" },
  {
    label: "Conditional style",
    defaultValue: "No rule",
    description:
      "Rules that color the curve, the area between it and a level, or the pane background, or that place an icon, when a condition is true: for example marking when free cash flow drops below zero, or coloring the net margin below a threshold. Each rule reads like a sentence; they are painted in order, the last one on top.",
    tab: "Style",
  },
];

export const FUNDAMENTAL_NOTES = `This figure is **not calculated by the chart**: it is provided by the application, at each release date. The formula above gives its accounting definition; the data source may apply it with its own conventions.

Between two releases, the last known value is **carried forward on every candle**, hence the stepped plot; nothing is drawn before the first release.

As a **1-year change**: 100 × (value − last value released at least 365 days earlier) / that earlier value. No change is computed when the earlier value is zero or negative (the percentage would be meaningless): the previous change then stays displayed. For a margin, it is a **relative** change, not a difference in points (from 10% to 12%, +20%).`;

export const FUNDAMENTAL_RELATED: IndicatorKind[] = ["totalRevenue", "netIncome", "netMargin", "grossMargin", "freeCashFlow", "eps", "peRatio", "debtToEquity"];

export function fundamental(formula: string[], self: IndicatorKind): IndicatorHelpDetails {
  return { formula, formulaNotes: FUNDAMENTAL_NOTES, params: FUNDAMENTAL_PARAMS, related: FUNDAMENTAL_RELATED.filter((k) => k !== self).slice(0, 4) };
}

export const PERIOD = (def: number, description: string): IndicatorHelpParam => ({ label: "Period", defaultValue: String(def), range: "1 to 500", description, tab: "Entrées" });

/** "Projection" section of the Inputs tab, shared by indicators whose values are a level that can be extended
 *  (`supportsProjection`, indicatorProjection.ts). The settings after the checkbox only appear once it is checked. */
export const PROJECTION_HELP_PARAMS: IndicatorHelpParam[] = [
  { label: "Extend the indicator with a dotted line", defaultValue: "No", description: "“Projection” section: extends the indicator's lines beyond the last candle, dotted. It is an extrapolation of its own past values, not a market forecast; the following settings only appear once the box is checked.", tab: "Entrées" },
  { label: "Method", defaultValue: "Linear regression", description: "Linear regression (a straight line fitted to the history used, which follows a steady slope well), drift (last value plus the average step, calmer), Holt smoothing (level and trend updated, the recent past weighs more: useful after a regime change) or last value held (often the best reference for a series that reverts to its mean, such as an oscillator).", tab: "Entrées" },
  { label: "Projected candles", defaultValue: "12", range: "1 to 200", description: "Length of the extension. The longer it is, the further the extrapolation strays from what can actually be measured.", tab: "Entrées" },
  { label: "History used", defaultValue: "30", range: "2 to 500 candles", description: "Number of latest values the method relies on. Short, the projection follows the very recent slope; long, it keeps the underlying trend.", tab: "Entrées" },
  { label: "Damping", defaultValue: "0.85", range: "0 to 1", description: "Share of the slope kept at each projected candle: 1 keeps all of it, 0 drops it at once; in between, the projection gradually flattens. Not shown with “Last value held”.", tab: "Entrées" },
];

/** Style tab, "Display" section: the legend checkbox, shared by all indicators. */
export const LEGEND_HELP_PARAM: IndicatorHelpParam = { label: "Show in the legend", defaultValue: "Yes", description: "“Display” section: the checkbox shows or removes the indicator from the chart legend, without touching its plot.", tab: "Style" };

/** Style tab, collapsible "Conditional style" section (IndicatorStyleRulesEditor), shared by all indicators. */
export const STYLE_RULES_HELP_PARAM: IndicatorHelpParam = { label: "Conditional style", defaultValue: "No rule", description: "Collapsible section at the bottom of the tab: rules that color a curve, the space between two curves or the background, or place an icon, wherever a condition is true (a crossover, a threshold being crossed). The rules are painted in order, the last one on top; “Start from a template” offers ready-made ones.", tab: "Style" };

/** Style tab, "Values" section: the number format, for indicators in a separate pane. */
export const VALUE_FORMAT_HELP_PARAM: IndicatorHelpParam = { label: "Format", defaultValue: "Automatic (k / M / B)", description: "“Values” section: how the pane's axis, the hover badges and the legend write the values. Automatic, integer, fixed decimals (with a precision of 0 to 10 decimals, 2 by default), percent or raw; a preview is shown on the right.", tab: "Style" };

/** Style tab, "Display" section: the watermark of a separate pane (IndicatorWatermarkField). */
export const PANE_WATERMARK_HELP_PARAM: IndicatorHelpParam = { label: "Pane watermark", defaultValue: "No", description: "“Display” section: a text in the pane's background, like the symbol behind the candles. Once the box is checked, you can set the text (the indicator's name if left empty), the opacity (2 to 40%, 8% by default) and the size (30 to 150%, 100% by default).", tab: "Style" };

/** "Divergences" option of the RSI and the MACD (divergences.ts): its settings, in both tabs. `series`: the curve
 *  compared with price ("the RSI", "the MACD line"). */
export const DIVERGENCE_HELP_PARAMS = (series: string): IndicatorHelpParam[] => [
  {
    label: "Show bullish and bearish divergences",
    defaultValue: "No",
    description: `“Divergences” section. Checked, it looks for the **pivots** of ${series} (a peak rises above the candles around it, a trough sits below them) and compares each one with the previous pivot of the same type. **Bearish**: price makes a higher high (highest high of the two candles) while ${series} makes a lower peak. **Bullish**: price makes a lower low (lowest low of the two candles) while ${series} makes a higher trough. Each divergence is a segment between the two pivots, in the pane and on the price chart, ending with a label: “B” (bearish, from the French *baissière*, above) or “H” (bullish, from the French *haussière*, below); on the price chart, it also carries the indicator's name (“B RSI”, “H MACD”).`,
    tab: "Entrées",
  },
  {
    label: "Hidden divergences too",
    defaultValue: "No",
    description: `Adds the continuation divergences, dotted, labeled “H c” and “B c”: hidden bullish when price makes a higher trough and ${series} a lower trough (the uptrend resumes), hidden bearish when price makes a lower peak and ${series} a higher peak.`,
    tab: "Entrées",
  },
  {
    label: "Pivot: candles on the left / on the right",
    defaultValue: "5 / 5",
    range: "1 to 50 candles",
    description: "How many candles before and after a pivot must be lower than it (peak) or higher than it (trough). Larger, only significant pivots count. A pivot is only known once the right-hand candles have passed: a divergence appears with that delay, then no longer moves.",
    tab: "Entrées",
  },
  {
    label: "Minimum / maximum gap between two pivots",
    defaultValue: "5 / 60 candles",
    range: "1 to 500 candles",
    description: "Two pivots that are too close (noise) or too far apart (two unrelated episodes) are not compared. 5 and 60 are the usual bounds, those of TradingView's RSI.",
    tab: "Entrées",
  },
  {
    label: "Divergences",
    defaultValue: "Bullish green, bearish red, 1.5 px",
    description: "“Plot” section: one picker per direction sets the color, opacity and width of the segments and labels. In the e-reader theme, they take the text color (the H and B labels tell them apart).",
    tab: "Style",
  },
  {
    label: "Divergences on the price chart too",
    defaultValue: "Yes",
    description: "“Display” section: unchecked, divergences are only drawn in the indicator's pane.",
    tab: "Style",
  },
  {
    label: "Divergence labels",
    defaultValue: "Yes",
    description: "“Display” section: the “H” (bullish) or “B” (bearish) label at the end of each segment.",
    tab: "Style",
  },
];

export const INDICATOR_HELP_DETAILS_EN: Partial<Record<IndicatorKind, IndicatorHelpDetails>> = {
  sma: {
    formula: ["SMA(t) = (C(t) + C(t−1) + … + C(t−N+1)) / N"],
    formulaNotes: "Each close in the window weighs 1/N. The first value appears on the **Nth candle** of the loaded history.",
    params: [
      PERIOD(20, "Number of closes averaged. **20** follows the short-term trend (about a month of sessions on daily data), **50** the intermediate trend, **200** the long-term trend. The longer the period, the smoother and more lagging the line; you need at least N candles of history to see the first value. Placed on a pane (right-click, “Add indicator on…”), the average starts at 14."),
      ...PROJECTION_HELP_PARAMS,
      { label: "SMA(20)", defaultValue: "Shown, palette color, 1.5 px", description: "The average's line, under the name it carries on screen (it follows the period). The checkbox shows or hides it without removing it from the chart; the picker sets its color, opacity and width (1 to 4 px). Without a choice, the color comes from the chart palette, based on the indicator's rank.", tab: "Style" },
      LEGEND_HELP_PARAM,
      STYLE_RULES_HELP_PARAM,
    ],
    related: ["ema", "wma", "bollinger", "vwap"],
  },
  ema: {
    formula: ["k = 2 / (N + 1)", "EMA(N) = simple average of the first N closes", "EMA(t) = k × C(t) + (1 − k) × EMA(t−1)"],
    formulaNotes:
      "The calculation starts from the **first loaded candle**: the very first value is a simple average, then each close is added with weight k. The effect of this seeding fades over the candles, but two histories of different lengths can give very slightly different values at the start.",
    params: [
      PERIOD(20, "Sets the smoothing factor k = 2 / (N + 1): the weight of the latest close, about 9.5% for 20 and 4% for 50. Short (9 to 21), the EMA hugs price for fast signals; long (50, 200), it describes the long-term trend. Placed on a pane (right-click, “Add indicator on…”), it starts at 14."),
      ...PROJECTION_HELP_PARAMS,
      { label: "EMA(20)", defaultValue: "Shown, palette color, 1.5 px", description: "The average's line, under the name it carries on screen (it follows the period). The checkbox shows or hides it without removing it from the chart; the picker sets its color, opacity and width (1 to 4 px). Without a choice, the color comes from the chart palette, based on the indicator's rank.", tab: "Style" },
      LEGEND_HELP_PARAM,
      STYLE_RULES_HELP_PARAM,
    ],
    related: ["sma", "wma", "macd"],
  },
  wma: {
    formula: ["WMA(t) = (1 × C(t−N+1) + 2 × C(t−N+2) + … + N × C(t)) / (N × (N + 1) / 2)"],
    formulaNotes: "The most recent close weighs N times more than the oldest. First value on the **Nth candle**.",
    params: [
      PERIOD(20, "Number of weighted closes: the most recent weighs N times more than the oldest. For the same period, the WMA reacts faster than the SMA; for a smoother line, lengthen the period rather than switching averages. Placed on a pane (right-click, “Add indicator on…”), it starts at 14."),
      ...PROJECTION_HELP_PARAMS,
      { label: "WMA(20)", defaultValue: "Shown, palette color, 1.5 px", description: "The average's line, under the name it carries on screen (it follows the period). The checkbox shows or hides it without removing it from the chart; the picker sets its color, opacity and width (1 to 4 px). Without a choice, the color comes from the chart palette, based on the indicator's rank.", tab: "Style" },
      LEGEND_HELP_PARAM,
      STYLE_RULES_HELP_PARAM,
    ],
    related: ["sma", "ema"],
  },
  vwap: {
    formula: ["Typical price TP(i) = (H(i) + L(i) + C(i)) / 3", "VWAP(t) = Σ TP(i) × V(i) / Σ V(i), sums from the first loaded candle up to t"],
    formulaNotes:
      "The accumulation starts at the **first candle of the loaded history** and is never reset (neither per session nor per day). Without volume, the quotient is undefined and nothing is drawn.",
    params: [
      ...PROJECTION_HELP_PARAMS,
      { label: "VWAP", defaultValue: "Shown, palette color, 1.5 px", description: "The VWAP line. It has no period: the accumulation always starts from the first loaded candle, and the Inputs tab only offers the projection. The checkbox shows or hides the line; the picker sets its color, opacity and width (1 to 4 px). Without a choice, the color comes from the chart palette, based on the indicator's rank.", tab: "Style" },
      LEGEND_HELP_PARAM,
      STYLE_RULES_HELP_PARAM,
    ],
    related: ["sma", "tpo"],
  },
  bollinger: {
    formula: [
      "Middle(t) = SMA(N) of the closes",
      "σ(t) = √( Σ (C(i) − Middle(t))² / N ), over the last N closes",
      "Upper band = Middle + k × σ",
      "Lower band = Middle − k × σ",
    ],
    formulaNotes:
      "σ is the **population** standard deviation (divided by N, not N − 1). First value on the Nth candle. Placed on a pane (right-click → “Add indicator on…”), the bands are calculated the same way on that pane's series — the indicator's main value (RSI, MACD line…) or the volume — instead of the closes.",
    params: [
      PERIOD(20, "Window of the middle band (an SMA) and of the standard deviation. **20** is the reference setting; a shorter period (10) hugs price and tightens the bands, a longer one (50) widens them and makes them more stable. Nothing is shown before N candles of history."),
      { label: "Standard deviation", defaultValue: "2", range: "0.5 to 5 σ, in steps of 0.1", description: "The multiplier k: the bands' distance from the middle, in standard deviations. Widening to 2.5 makes touches much rarer; tightening to 1.5 multiplies them. With a longer period, it is common to widen slightly (2.1 for 50), with a shorter one to tighten (1.9 for 10).", tab: "Entrées" },
      ...PROJECTION_HELP_PARAMS,
      { label: "BB(20,2)", defaultValue: "Shown, palette color, 1 px", description: "The three lines and the background, under the name the indicator carries on screen (it follows the settings). The checkbox shows or hides them; the picker sets the shared color, its opacity and the bands' width (1 to 4 px), the middle line being drawn half a pixel thicker. The background between the bands uses the same color, very transparent (8%).", tab: "Style" },
      LEGEND_HELP_PARAM,
      STYLE_RULES_HELP_PARAM,
    ],
    related: ["sma", "atr", "chop"],
  },
  rsi: {
    formula: [
      "Gain(t) = max(C(t) − C(t−1), 0) ; Loss(t) = max(C(t−1) − C(t), 0)",
      "Initial AvgG, AvgL = simple average of the first N gains and the first N losses",
      "AvgG(t) = (AvgG(t−1) × (N − 1) + Gain(t)) / N, same for AvgL (Wilder smoothing)",
      "RS = AvgG / AvgL ; RSI = 100 − 100 / (1 + RS)",
    ],
    formulaNotes:
      "It takes **N + 1 closes** for the first value. RSI = 100 when the average loss is zero, 0 when the average gain is. The value is rounded to two decimals.",
    params: [
      PERIOD(14, "Length of the smoothing of gains and losses. **14** is Wilder's value and the common reference. Shorter (7 to 9), the RSI becomes jumpy and often hits the extreme zones; longer (21, 25), it smooths out and hardly ever reaches them. It takes N + 1 closes for the first value."),
      { label: "Overbought", defaultValue: "70", range: "50 to 99", description: "“Thresholds” section: level of the pane's upper horizontal line. It plays no part in the calculation: it is a reading guide. It is often raised to 80 on a stock or in an uptrend, where the RSI spends a lot of time above 70.", tab: "Entrées" },
      { label: "Oversold", defaultValue: "30", range: "1 to 50", description: "“Thresholds” section: level of the pane's lower horizontal line, with no effect on the calculation. It is often lowered to 20 in a downtrend, to keep only marked extremes.", tab: "Entrées" },
      { label: "Computed overbought and oversold lines", defaultValue: "No", description: "Adds to the RSI the lines of the “RSI: oversold and overbought zones”: the average and the highest of the latest peaks above the overbought threshold, the average and the lowest of the latest troughs below the oversold threshold. Once checked, you can set the number of peaks (30 by default) and, in the Style tab, the display, color, width, style and opacity of each line.", tab: "Entrées" },
      ...DIVERGENCE_HELP_PARAMS("the RSI").filter((p) => p.tab === "Entrées"),
      ...PROJECTION_HELP_PARAMS,
      { label: "RSI(14)", defaultValue: "Shown, palette color, 1.5 px", description: "The RSI curve, under the name it carries on screen (it follows the period). The checkbox shows or hides it; the picker sets its color, opacity and width (1 to 4 px). Without a choice, the color comes from the chart palette, based on the indicator's rank.", tab: "Style" },
      { label: "Overbought threshold (70)", defaultValue: "Gray at 60%", description: "The dotted line of the overbought threshold (its level is set in the Inputs tab). The picker sets its color and opacity, for example to tint it red or fade it. In the e-reader theme, it takes the grid color.", tab: "Style" },
      { label: "Oversold threshold (30)", defaultValue: "Gray at 60%", description: "The dotted line of the oversold threshold: color and opacity in the picker, as for the overbought threshold.", tab: "Style" },
      { label: "Midline (50)", defaultValue: "Hidden, gray at 40%", description: "The checkbox adds a dotted line at 50, the boundary between bullish and bearish bias; the picker sets its color and opacity. Useful to read the RSI as a trend filter.", tab: "Style" },
      ...DIVERGENCE_HELP_PARAMS("the RSI").filter((p) => p.tab === "Style"),
      VALUE_FORMAT_HELP_PARAM,
      LEGEND_HELP_PARAM,
      PANE_WATERMARK_HELP_PARAM,
      STYLE_RULES_HELP_PARAM,
    ],
    related: ["macd", "chop", "adx"],
  },
  donchian: {
    formula: [
      "Upper band(t) = highest H over the last N candles, t included",
      "Lower band(t) = lowest L over the last N candles, t included",
      "Basis(t) = (Upper band(t) + Lower band(t)) / 2",
      "With an offset d: the value plotted on candle t is the one calculated at candle t − d",
    ],
    formulaNotes:
      "First value on the **Nth candle**, once the window is full. The extremes are those of the wicks (highs and lows), not of the closes. A positive offset pushes the channels to the right; values that would fall outside the history are not drawn.",
    params: [
      PERIOD(20, "Number of candles over which the highest high and lowest low are taken. **20** is the most common value (about a month of sessions on daily data); **55** gives a slower channel, for following the long-term trend; **10** a more responsive channel, often used for exits."),
      { label: "Offset", defaultValue: "0", range: "−500 to 500 candles", description: "Shifts the channels to the right (positive value) or to the left (negative value) relative to the candles. With an offset of 1, each candle is compared with the previous candle's channel: a close above the upper band is then a genuine breakout of the prior high.", tab: "Entrées" },
      { label: "Base", defaultValue: "Shown, orange", description: "The checkbox shows or hides the basis (the middle of the channel). The picker sets its color and width; its style (solid, dashed, dotted) and opacity are set in “Lines and background”.", tab: "Style" },
      { label: "Upper band", defaultValue: "Shown, blue", description: "The checkbox shows or hides the upper band (the highest high of the period). Color and width in the picker; style and opacity in “Lines and background”.", tab: "Style" },
      { label: "Lower band", defaultValue: "Shown, blue", description: "The checkbox shows or hides the lower band (the lowest low of the period). Color and width in the picker; style and opacity in “Lines and background”.", tab: "Style" },
      { label: "Background between the bands", defaultValue: "Shown, blue at 8%", description: "The checkbox shows or hides the background color that fills the channel. The picker sets the color, “Background: opacity” its transparency.", tab: "Style" },
      { label: "Indicator values", defaultValue: "Per chart setting", description: "With the chart's “Indicator values” setting, each line's current value is shown on the price scale, in its color; clicking the indicator also shows its values and range on the axes.", tab: "Style" },
      LEGEND_HELP_PARAM,
      STYLE_RULES_HELP_PARAM,
      ...PROJECTION_HELP_PARAMS,
    ],
    related: ["bollinger", "atr", "supertrend", "adx"],
  },
  rsiZones: {
    formula: [
      "RSI(t): same calculation as the RSI (Wilder smoothing over N closes)",
      "Peak of an overbought run = highest RSI of a sequence of consecutive candles with RSI ≥ overbought threshold",
      "Trough of an oversold run = lowest RSI of a sequence of consecutive candles with RSI ≤ oversold threshold",
      "Overbought average = average of the last P peaks ; overbought high = the highest of those P peaks",
      "Oversold average = average of the last P troughs ; oversold low = the lowest of those P troughs",
    ],
    formulaNotes:
      "The four levels are drawn as **horizontal lines** across the whole pane, with their value. A zone the RSI has never entered has no line; a run still in progress counts with its current peak. The levels are measured up to the last candle of the history (or up to the replay cut-off), not over the visible part: they do not move when you scroll the chart.",
    params: [
      PERIOD(14, "Length of the smoothing of gains and losses."),
      { label: "Number of peaks used", defaultValue: "30", range: "1 to 500", description: "The latest runs into the zone that are kept: their peaks (overbought) and troughs (oversold) give the average and the extreme. Larger, steadier reference levels; smaller, levels that follow the recent regime.", tab: "Entrées" },
      { label: "Overbought threshold", defaultValue: "70", range: "50 to 99", description: "Above it, a value counts in the overbought zone.", tab: "Entrées" },
      { label: "Oversold threshold", defaultValue: "30", range: "1 to 50", description: "Below it, a value counts in the oversold zone.", tab: "Entrées" },
      ...DIVERGENCE_HELP_PARAMS("the RSI").filter((p) => p.tab === "Entrées"),
      { label: "RSI", defaultValue: "Shown", description: "The RSI curve: color and width in the picker of the “RSI” line.", tab: "Style" },
      { label: "Overbought and oversold thresholds", defaultValue: "Gray at 60%", description: "The two dotted threshold lines: color and opacity of each. The midline (50) is shown by default in the theme gray, and can be hidden.", tab: "Style" },
      { label: "Overbought: highest peak", defaultValue: "Shown, red, dotted, 80%", description: "The checkbox shows or hides the line of the highest of the latest overbought peaks. Color and width in the picker, then style (solid, dashed, dotted) and opacity just below.", tab: "Style" },
      { label: "Overbought: average of peaks", defaultValue: "Shown, red, dashed, 80%", description: "The average of the latest overbought peaks. Same settings: display, color, width, style, opacity.", tab: "Style" },
      { label: "Oversold: average of troughs", defaultValue: "Shown, green, dashed, 80%", description: "The average of the latest oversold troughs. Same settings: display, color, width, style, opacity.", tab: "Style" },
      { label: "Oversold: lowest trough", defaultValue: "Shown, green, dotted, 80%", description: "The lowest of the latest oversold troughs. Same settings: display, color, width, style, opacity.", tab: "Style" },
      ...DIVERGENCE_HELP_PARAMS("the RSI").filter((p) => p.tab === "Style"),
      VALUE_FORMAT_HELP_PARAM,
      LEGEND_HELP_PARAM,
      PANE_WATERMARK_HELP_PARAM,
      STYLE_RULES_HELP_PARAM,
      ...PROJECTION_HELP_PARAMS,
    ],
    related: ["rsi", "chop", "adx"],
  },
  chop: {
    formula: [
      "TR(t) = max(H(t) − L(t), |H(t) − C(t−1)|, |L(t) − C(t−1)|) ; for the first candle, H − L",
      "CHOP(t) = 100 × log10( Σ TR over N / (highest H over N − lowest L over N) ) / log10(N)",
    ],
    formulaNotes: "First value on the Nth candle. No value when the window has no range (highest = lowest). The period must be at least 2 (log10(1) = 0).",
    params: [
      PERIOD(14, "Window over which the path travelled (sum of the ranges) is compared with the span covered. Short, the index reacts fast but only sees small swings; long (20 to 50), it judges the regime over a wider horizon, at the cost of more lag. Keep at least 2: at 1, the calculation is meaningless (log10(1) = 0)."),
      { label: "Reading zones: lines at the thresholds and a label in each zone", defaultValue: "Yes", description: "“Thresholds” section: draws two horizontal lines at the upper and lower thresholds (61.8 and 38.2 by default) and writes in each zone how to read it: above the upper threshold, “Choppy market (consolidation / range)”; between the two, “Transition zone, no clear verdict”; below the lower threshold, “Directional market (trend)”. On by default, including on a CHOP added before this option. Unchecked, the lines and labels disappear. The labels follow the interface language; a zone outside the pane, or too narrow for its label, shows none.", tab: "Entrées" },
      { label: "High (choppy market)", defaultValue: "61.8", range: "50 to 99, in steps of 0.1", description: "“Thresholds” section: level of the horizontal line above which the market is read as choppy. It plays no part in the calculation. Raising it (65, 70) keeps only the clearest consolidations.", tab: "Entrées" },
      { label: "Low (trending)", defaultValue: "38.2", range: "1 to 50, in steps of 0.1", description: "“Thresholds” section: level of the horizontal line below which the market is read as trending, with no effect on the calculation. Lowering it (30, 35) keeps only the strongest trends.", tab: "Entrées" },
      ...PROJECTION_HELP_PARAMS,
      { label: "CHOP(14)", defaultValue: "Shown, palette color, 1.5 px", description: "The index curve, under the name it carries on screen (it follows the period). The checkbox shows or hides it; the picker sets its color, opacity and width (1 to 4 px). ", tab: "Style" },
      { label: "Upper threshold, choppy market (61.8)", defaultValue: "Shown, grid color, 1 px, dotted", description: "The upper threshold line (its level is set in the Inputs tab), present when the reading zones are on. The checkbox shows or hides it; the two menus set its width (1 to 4 px) and style (solid, dashed, dotted); the picker its color and opacity. In the e-reader theme, it takes the grid color.", tab: "Style" },
      { label: "Lower threshold, directional market (38.2)", defaultValue: "Shown, grid color, 1 px, dotted", description: "The lower threshold line: same settings as the upper one (visibility, width, style, color and opacity).", tab: "Style" },
      { label: "Zone labels", defaultValue: "Shown, muted theme color", description: "“Zone labels” section, present when the reading zones are on. The checkbox shows or hides the three labels; the picker sets their color and opacity (by default the theme's muted color, readable in day and night modes; in the e-reader theme, the text color).", tab: "Style" },
      { label: "Text size", defaultValue: "11 px", range: "8 to 24 px", description: "Size of the zone labels, multiplied by the chart's “Text in the chart” setting.", tab: "Style" },
      { label: "Horizontal position", defaultValue: "Center", description: "Left, center or right of the pane. On the left, the top zone's label goes below the pane header; on the right, it stops before the value axis.", tab: "Style" },
      { label: "Position in the zone", defaultValue: "Middle", description: "Top, middle or bottom of each zone, a few pixels away from the threshold lines and the pane edges.", tab: "Style" },
      { label: "Bold text", defaultValue: "No", description: "Writes the zone labels in bold.", tab: "Style" },
      VALUE_FORMAT_HELP_PARAM,
      LEGEND_HELP_PARAM,
      PANE_WATERMARK_HELP_PARAM,
      STYLE_RULES_HELP_PARAM,
    ],
    related: ["adx", "atr", "bollinger"],
  },
  macd: {
    formula: ["MACD(t) = EMA(fast)(t) − EMA(slow)(t), on the closes", "Signal(t) = EMA(signal) of the MACD line", "Histogram(t) = MACD(t) − Signal(t)"],
    formulaNotes:
      "All three averages are **exponential**, seeded with a simple average like the EMA. The MACD line appears once the slow average is seeded; the signal and the histogram, after the signal period on top of that.",
    params: [
      { label: "Fast average", defaultValue: "12", range: "1 to 200 candles", description: "Period of the fast EMA of the closes. Shortening it makes the MACD line more responsive, and noisier. It must stay clearly shorter than the slow average, otherwise the gap between the two no longer makes sense.", tab: "Entrées" },
      { label: "Slow average", defaultValue: "26", range: "1 to 400 candles", description: "Period of the slow EMA, the trend reference. Lengthening it (for example 50) gives a MACD that only keeps the major moves; the MACD line only appears once this average is seeded.", tab: "Entrées" },
      { label: "Signal", defaultValue: "9", range: "1 to 200 candles", description: "Period of the EMA of the MACD line. Shorter, the signal line hugs the MACD line and crossovers multiply; longer, they become rarer and come later. The 12, 26, 9 combination is the reference setting; shortening all three periods together gains responsiveness, at the cost of more false signals.", tab: "Entrées" },
      { label: "Lines of the highs, the lows and their average", defaultValue: "No", description: "The counterpart of the RSI's computed overbought and oversold lines. The MACD has no fixed thresholds: a **peak** is the highest point of the MACD line during a run above 0 (from one zero crossing to the next), a **trough** the lowest point of a run below 0. Four horizontal lines: the highest and the average of the latest peaks, the average and the lowest of the latest troughs, with their value on the right. Measured over the whole history (up to the replay cut-off), they do not move when scrolling, and the pane's scale widens to keep them visible. A run still in progress counts with its current extreme.", tab: "Entrées" },
      { label: "Number of peaks used", defaultValue: "30", range: "1 to 500", description: "Offered once the option is checked: the latest peaks (and the latest troughs) whose average and extreme are taken. Larger, steadier reference levels; smaller, levels that follow the recent regime. Since the MACD is expressed in price units, a long history over which the price level has changed a lot gives less meaningful levels: reduce this number in that case.", tab: "Entrées" },
      ...DIVERGENCE_HELP_PARAMS("the MACD line").filter((p) => p.tab === "Entrées"),
      ...PROJECTION_HELP_PARAMS,
      { label: "MACD", defaultValue: "Shown, palette color, 1.5 px", description: "The MACD line. The checkbox shows or hides the indicator; the picker sets its color, opacity and width (1 to 4 px). The signal line, thin and gray, and the dotted zero line cannot be adjusted.", tab: "Style" },
      { label: "Histogram", defaultValue: "Shown, chart's up and down colors", description: "The checkbox shows or hides the bars of the MACD − signal gap (the lines remain). Two pickers: “Up” for positive bars (MACD above its signal), “Down” for negative ones. In the e-reader theme, the bars take the text color.", tab: "Style" },
      { label: "MACD by signal", defaultValue: "No", description: "Checked, the MACD line changes color at each crossover with its signal line: “Above” (up color by default) and “Below” (down color) are set on the right. Handy to see crossovers without reading the histogram.", tab: "Style" },
      { label: "Peaks: highest / Peaks: average", defaultValue: "Shown, red, dotted / dashed, 80%", description: "“Peak and trough lines” section (with the option checked): for each line, the checkbox shows or hides it, the picker sets its color and width, then its style (solid, dashed, dotted) and opacity just below.", tab: "Style" },
      { label: "Troughs: average / Troughs: lowest", defaultValue: "Shown, green, dashed / dotted, 80%", description: "Same settings for the two trough lines: display, color, width, style, opacity.", tab: "Style" },
      ...DIVERGENCE_HELP_PARAMS("the MACD line").filter((p) => p.tab === "Style"),
      VALUE_FORMAT_HELP_PARAM,
      LEGEND_HELP_PARAM,
      PANE_WATERMARK_HELP_PARAM,
      STYLE_RULES_HELP_PARAM,
    ],
    related: ["ema", "rsi", "adx"],
  },
  zigzag: {
    formula: [
      "s = deviation / 100 (at least 0.01%)",
      "A provisional peak M is confirmed as soon as a close C satisfies (M − C) / M ≥ s",
      "A provisional trough m is confirmed as soon as a close C satisfies (C − m) / m ≥ s",
      "After a confirmed peak, a trough is sought, and vice versa",
      "HH / LH: peak higher / lower than the previous confirmed peak ; HL / LL: trough higher / lower than the previous trough",
    ],
    formulaNotes: "Calculated on the **closes**, not the wicks. The current leg, not yet confirmed, is not drawn.",
    params: [
      { label: "Deviation", defaultValue: "5%", range: "0.5 to 50%", description: "Minimum pullback, as a percentage of the current extreme, to confirm a peak or a trough. A low threshold (1 to 3%) follows short-term swings but brings back the noise you were trying to filter out; a high threshold (8 to 10% and above) keeps only the major structure. Adapt it to the instrument's volatility and the timeframe: 5% is a lot intraday, little for a very volatile stock on weekly data.", tab: "Entrées" },
      { label: "Zig Zag", defaultValue: "Shown, palette color", description: "The checkbox shows or hides the indicator. The picker sets the color of the zigzag line and the labels; the line is drawn at a fixed width.", tab: "Style" },
      { label: "Indicator values", defaultValue: "Per chart setting", description: "With the chart's “Indicator values” setting, the price of the last confirmed pivot is shown on the price scale, with its label (HH, LL…).", tab: "Style" },
      LEGEND_HELP_PARAM,
      STYLE_RULES_HELP_PARAM,
      { label: "HH / HL / LH / LL labels", defaultValue: "Yes", description: "Writes above each confirmed peak and below each confirmed trough how it compares with the previous pivot of the same kind. Uncheck to keep only the line, for example when the Zig Zag is only used to anchor retracements.", tab: "Style" },
    ],
    related: ["supportResistance", "patternRecognition", "pivotPoints"],
  },
  atr: {
    formula: [
      "TR(t) = max(H(t) − L(t), |H(t) − C(t−1)|, |L(t) − C(t−1)|), from the 2nd candle",
      "Initial ATR = simple average of the first N TRs",
      "ATR(t) = ATR(t−1) + (TR(t) − ATR(t−1)) / N (Wilder smoothing)",
      "As % of price: 100 × ATR(t) / C(t)",
    ],
    formulaNotes: "The first value arrives on candle N + 1 (the first TR needs a previous close).",
    params: [
      PERIOD(14, "Number of candles of the Wilder smoothing. **14** is Wilder's value; a short period (5 to 10) reacts quickly to a volatility shock, a long period (20 to 50) gives a steadier underlying measure, for sizing positions or placing long-term stops."),
      ...PROJECTION_HELP_PARAMS,
      { label: "ATR", defaultValue: "Shown, palette color", description: "The checkbox shows or hides the curve; the picker sets its color and width.", tab: "Style" },
      VALUE_FORMAT_HELP_PARAM,
      { label: "As % of price", defaultValue: "No", description: "“Values” section: expresses each value relative to its candle's close. The ATR then becomes comparable from one instrument to another, and over a long period during which the price has changed a lot.", tab: "Style" },
      { label: "Indicator values", defaultValue: "Per chart setting", description: "With the chart's “Indicator values” setting, the ATR's last value is shown on its pane's axis, in its color.", tab: "Style" },
      LEGEND_HELP_PARAM,
      PANE_WATERMARK_HELP_PARAM,
      STYLE_RULES_HELP_PARAM,
    ],
    related: ["supertrend", "chandelierExit", "bollinger", "chop"],
  },
  confluence: {
    formula: [
      "Levels: for every active source, its levels on the last candle of its timeframe (average, bands, retracements, pivots, high / low, VWAP, POC / VAH / VAL, swing highs and lows, round numbers)",
      "Tolerance T = k × ATR_n of the chart's timeframe (k = 0.25, n = 14), or T = p % × last price",
      "Zones: levels sorted by price; a zone starts at the lowest remaining level L0 and takes every level ≤ L0 + T",
      "Level weight = source weight × timeframe weight (< 1H 0.75; 1H 1; 4H 1.25; 1D 1.5; 1W 2; 1 month 2.5) when timeframe weighting is on",
      "Zone score = Σ over the zone's distinct sources of the largest weight of their levels; ×N = number of distinct sources",
      "Zones kept: N ≥ minimum sources (2) and score ≥ minimum score (2), then the 3 nearest above price and the 3 nearest below",
      "Fibonacci: up swing (low before high): high − r × (high − low); down swing: low + r × (high − low), r = 23.6 %, 38.2 %, 50 %, 61.8 %, 78.6 %",
    ],
    formulaNotes: "Automatic round numbers: step = 5 × 10^(price magnitude − 2), only over the span of the other levels. Period VWAP and profile on a 1D or longer chart: computed on 1-hour candles. A source with no loaded candles or too short a history is ignored.",
    params: [
      { label: "Level sources", defaultValue: "SMA 50 (1H), SMA 200 (1D), EMA 21, Fibonacci 100 candles, daily and weekly pivots, Bollinger 20/2, previous day and week high / low, round numbers, daily VWAP, previous day TPO profile, swing highs and lows", description: "The source list: each one can be ticked, tuned (period, timeframe, formula…), weighted and removed; \"Add a source\" adds more, several of the same type if needed.", tab: "Entrées" },
      { label: "Tolerance", defaultValue: "0.25 × ATR 14", range: "0.01 to 5 × ATR, or 0.001 to 10 %", description: "Largest gap between the levels of a zone. Larger: more, wider confluences; smaller: thin but rarer zones.", tab: "Entrées" },
      { label: "Higher timeframes weigh more", defaultValue: "Yes", description: "Multiplies each level's weight by its timeframe's (from 0.75 under 1H to 2.5 for the month).", tab: "Entrées" },
      { label: "Minimum sources and score", defaultValue: "2 sources, score 2", range: "1 to 20 sources, score 0 to 100", description: "A zone must gather at least this many distinct sources and reach this score to be drawn.", tab: "Entrées" },
      { label: "Zones above and below price", defaultValue: "3 and 3", range: "0 to 20", description: "Number of zones kept on each side, the nearest to price.", tab: "Entrées" },
      { label: "Display", defaultValue: "Labels, 30 % opacity, no levels", description: "Label on the right of each zone, each source level as a thin line, opacity of the strongest zone, support / resistance colors.", tab: "Entrées" },
      LEGEND_HELP_PARAM,
    ],
    related: ["pivotPoints", "supportResistance", "bollinger"],
  },
  mtfInertia: {
    formula: [
      "For each timeframe u, on its own candles: slope(t) = slope of the linear regression of C(t−N+1 … t) (or ROC: (C(t) − C(t−N+1)) / (N − 1))",
      "r(t) = slope(t) / ATR_N(t) of the same timeframe (or / standard deviation of C changes over N, or / 1 % of C)",
      "Inertia_u(t) = 100 × tanh(r(t) / s), s = sensitivity (0.3); Acc_u(t) = Inertia_u(t) − Inertia_u(t−K), K = 3",
      "Mapped onto chart candle i: last candle of u closed by the end of i (no repaint)",
      "Score = Σ w_u × Inertia_u / Σ w_u; Acc = Σ w_u × Acc_u / Σ w_u (available timeframes only)",
      "Sync = 100 × Σ w_u [sign(Inertia_u) = sign(Score) and |Inertia_u| ≥ F] / Σ w_u",
      "Small = shortest half of the timeframes, large = longest half; P, G = their weighted averages",
      "Phase: P and G opposite, |P| and |G| ≥ F → Possible reversal; else |Score| < S → Stagnation; else Acc × sign(Score) ≤ −A → Possible reversal; else Sync ≥ Y and Acc × sign(Score) ≥ −0.1 × A → Continuation; else Exhaustion",
      "Nested plot: Y(longest timeframe) = smoothed Inertia; Y(u) = Y(timeframe just above) + a_d × (Inertia_u − Inertia_above), a_d = a × 0.7^(d−1), a = amplitude (0.3), d = rank below the reference; timeframes longer than the chart interpolated (monotone cubic) between their closes (absolute: Y(u) = Inertia_u)",
      "Automatic width: timeframes sorted by duration, from 1 px (shortest) to 3.5 px (longest) in equal steps; a single timeframe: 2.25 px",
      "Phase direction (▲ green / ▼ red): sign(Score) for Continuation and Exhaustion; for Possible reversal, the expected reversal direction = sign(P) (opposite-timeframes rule) or sign(Acc) (acceleration rule); Stagnation: bias = sign(Score) if |Score| ≥ S / 2, otherwise none",
    ],
    formulaNotes: "Default weights: 5 min 1, 15 min 1, 1 h 1.5, 4 h 2, 1 day 2. A timeframe with no candles loaded or a history shorter than N is left out, and the other weights renormalized. Default thresholds: F = 25, S = 15, Y = 60 %, A = 20.",
    params: [
      { label: "Timeframes and weights", defaultValue: "5m, 15m, 1H, 4H, 1D (weights 1, 1, 1.5, 2, 2)", range: "1 min to 1 week, weight 0 to 10", description: "The timeframes computed, each on its own candles, and their share in the score and the sync.", tab: "Entrées" },
      { label: "Candles (N)", defaultValue: "14", range: "3 to 200", description: "Length of the regression and of the ATR of each timeframe. Short: reactive but noisy; long: slower, steadier.", tab: "Entrées" },
      { label: "Move measure", defaultValue: "Regression slope", description: "The regression slope uses every close in the window; ROC only looks at the first and the last.", tab: "Entrées" },
      { label: "Normalization", defaultValue: "Timeframe ATR", description: "ATR (or the standard deviation of changes) makes the score unitless and comparable; \"1 % of price\" is not comparable across timeframes.", tab: "Entrées" },
      { label: "Sensitivity", defaultValue: "0.3", range: "0.01 to 5", description: "Normalized slope per candle giving an inertia of 76. Smaller, scores saturate sooner.", tab: "Entrées" },
      { label: "Acceleration over", defaultValue: "3 candles", range: "1 to 50", description: "Gap, in candles of each timeframe, between the two inertias compared.", tab: "Entrées" },
      { label: "Closed candles only", defaultValue: "Yes", description: "No repaint: each chart candle only sees the closed candles of the other timeframes.", tab: "Entrées" },
      { label: "Thresholds", defaultValue: "Strength 25, stagnation 15, sync 60 %, opposite acceleration 20", description: "Thresholds of the phase rules and of the sync band.", tab: "Entrées" },
      { label: "Oscillation amplitude", defaultValue: "0.3", range: "0.05 to 2", description: "Nested: share of the gap to the higher timeframe drawn around its curve (× 0.7 at each lower level). Small: tight curves; large: gaps stand out.", tab: "Entrées" },
      { label: "Display", defaultValue: "Nested, automatic width by timeframe", description: "Nested: each timeframe oscillates around the higher timeframe's curve; absolute: all around 0. Automatic width: from thinnest (shortest timeframe) to thickest (longest); unticked, one adjustable width.", tab: "Entrées" },
      { label: "Display and colors", defaultValue: "Everything shown, in the pane and on the price chart", description: "Timeframes as lines or histograms, elements shown in the pane (score, band, badges) and on the price chart (slopes, ± 1 ATR band, phase changes, synchronized background), color of each timeframe, of the score and of the band (up / down).", tab: "Entrées" },
      LEGEND_HELP_PARAM,
    ],
    related: ["trendCalculator", "adx", "macd"],
  },
  longSignal: {
    formula: [
      "RSI = Wilder RSI of closes over N candles (14); SMAf = SMA(RSI, 14); SMAs = SMA(RSI, 50)",
      "MACD = EMA(C, 12) − EMA(C, 26); signal = EMA(MACD, 9)",
      "3 Line Break on closes: bullish brick if C > high of the last brick (uptrend) or C > highest of the last 3 bricks (reversal); mirror on the way down",
      "1. current 3LB brick bullish, at least one bullish brick drawn",
      "2. SMAf(t) > SMAs(t); 3. SMAf(t) > SMAf(t−1)",
      "4. RSI(t) > 50; 5. RSI(t) > RSI(t−3)",
      "6. MACD(t) > signal(t)",
      "LONG(t) = all six true; badge if LONG(t) and not LONG(t−1)",
    ],
    formulaNotes: "The first candle draws the starting Line Break brick, which does not count as a bullish brick. While a value is warming up (fewer than 50 RSI candles for the slow SMA), its criterion is false.",
    params: [
      PERIOD(14, "RSI period."),
      { label: "Fast and slow SMA of the RSI", defaultValue: "14 / 50", range: "1 to 500 candles", description: "Criteria 2 and 3: the fast one above the slow one, and rising.", tab: "Entrées" },
      { label: "MACD", defaultValue: "12 / 26 / 9", range: "1 to 500 candles", description: "Fast EMA, slow EMA and signal of criterion 6.", tab: "Entrées" },
      { label: "Line Break lines", defaultValue: "3", range: "1 to 10", description: "Number of bricks whose extreme must be exceeded to reverse the trend.", tab: "Entrées" },
      { label: "RSI threshold", defaultValue: "50", range: "0 to 100", description: "Criterion 4.", tab: "Entrées" },
      { label: "RSI compared with N candles earlier", defaultValue: "3", range: "1 to 100", description: "Criterion 5.", tab: "Entrées" },
      { label: "L badge", defaultValue: "Green", description: "Badge color; the checkbox hides it.", tab: "Style" },
      { label: "Badge on every valid candle", defaultValue: "No", description: "No: one badge on the first candle of each LONG run. Yes: one on every LONG candle.", tab: "Style" },
      LEGEND_HELP_PARAM,
    ],
    related: ["rsi", "macd", "trendCalculator"],
  },
  supertrend: {
    formula: [
      "Mid(t) = (H(t) + L(t)) / 2 ; ATR(t) over N periods (see ATR)",
      "Basic upper = Mid + m × ATR ; basic lower = Mid − m × ATR",
      "Final upper = basic upper if it is below the previous final upper or if C(t−1) > previous final upper ; otherwise the previous one",
      "Final lower = basic lower if it is above the previous final lower or if C(t−1) < previous final lower ; otherwise the previous one",
      "Trend: turns bearish if C(t) < final lower, bullish if C(t) > final upper, otherwise unchanged",
      "Plotted line = final lower in an uptrend, final upper in a downtrend",
    ],
    formulaNotes: "On the first calculated candle, the trend is bullish if the close is above the lower band.",
    params: [
      PERIOD(10, "Period of the ATR that sets the bands' distance. Short, the distance adapts quickly to a pickup in volatility; long, it stays stable and the line moves forward more steadily."),
      { label: "Multiplier", defaultValue: "3 × ATR", range: "0.5 to 10 × ATR", description: "Distance of the bands from the middle of the candle, in ATRs — the tool's main trade-off. Around 2, the line hugs price and flips early, at the cost of many false signals; around 4 or 5, it gives the trend room to breathe and **flips only rarely, but late**. 3 is the most common value on daily data.", tab: "Entrées" },
      { label: "Trend", defaultValue: "Shown, chart's up and down colors", description: "The checkbox shows or hides the line. Two colors: “Up” for the line below price (uptrend), “Down” for the line above. Without a choice, they follow the candles' up and down colors. The line is drawn at a fixed width.", tab: "Style" },
      { label: "Indicator values", defaultValue: "Per chart setting", description: "With the chart's “Indicator values” setting, the line's current level — the active stop — is shown on the price scale.", tab: "Style" },
      LEGEND_HELP_PARAM,
      STYLE_RULES_HELP_PARAM,
    ],
    related: ["atr", "chandelierExit", "parabolicSar"],
  },
  parabolicSar: {
    formula: [
      "SAR(t) = SAR(t−1) + AF × (EP − SAR(t−1))",
      "EP = extreme point of the current trend: highest high reached in an uptrend, lowest low in a downtrend",
      "AF starts at the step, increases by the step at each new extreme, without exceeding the max",
      "In an uptrend, the SAR is pulled back below the lowest low of the two previous candles ; in a downtrend, above their highest high",
      "If L(t) falls below the SAR (uptrend) or H(t) rises above it (downtrend): reversal, SAR = EP, AF = step",
    ],
    formulaNotes: "Only highs and lows enter the calculation. The series starts in an uptrend, with the first candle's low as the first SAR.",
    params: [
      { label: "Step", defaultValue: "0.02", range: "0.01 to 1", description: "Starting value of the acceleration factor, and increment added at each new extreme of the trend. **Raising the step makes the tool more aggressive**: the dots catch up with price faster and exits come earlier, with more premature reversals. A smaller step (0.01) gives slow trends more room.", tab: "Entrées" },
      { label: "Maximum", defaultValue: "0.2", range: "0.05 to 1", description: "Cap on the acceleration factor: beyond it, the dots no longer close in any faster. A low cap keeps the stop at a distance in long trends; a high cap keeps it tight to price in fast moves. 0.02 and 0.2 are Wilder's values.", tab: "Entrées" },
      { label: "Points", defaultValue: "Shown, chart's up and down colors", description: "The checkbox shows or hides the dots. “Up” colors the dots below the close, “Down” those above. Without a choice, they follow the candles' up and down colors.", tab: "Style" },
      { label: "Indicator values", defaultValue: "Per chart setting", description: "With the chart's “Indicator values” setting, the level of the last dot — the active stop — is shown on the price scale.", tab: "Style" },
      LEGEND_HELP_PARAM,
      STYLE_RULES_HELP_PARAM,
    ],
    related: ["supertrend", "chandelierExit", "adx"],
  },

  gaps: {
    formula: [
      "Gap up at t: L(t) > H(t−1) and (L(t) − H(t−1)) / H(t−1) ≥ threshold",
      "Gap down at t: H(t) < L(t−1) and (L(t−1) − H(t)) / L(t−1) ≥ threshold",
      "Empty zone: from H(t−1) to L(t) (gap up), from H(t) to L(t−1) (gap down)",
      "Filled at the first following candle whose [L, H] range overlaps the zone; otherwise the zone runs to the last candle",
    ],
    params: [
      { label: "Minimum gap", defaultValue: "0.1%", range: "0 to 20%", description: "Minimum size of the empty zone, as a percentage of the previous candle's price (its high for a gap up, its low for a gap down). At 0, the slightest gap counts; raising it filters out the trivial gaps of a noisy intraday series. On daily data, 0.5 to 1% keeps only the gaps that matter.", tab: "Entrées" },
      { label: "Gaps", defaultValue: "Shown", description: "The checkbox shows or hides the rectangles. They always take the chart's up color (gap up) or down color (gap down), paler once the gap is filled; the picker's color only colors the indicator's name in the legend.", tab: "Style" },
      LEGEND_HELP_PARAM,
      STYLE_RULES_HELP_PARAM,
    ],
    related: ["supportResistance", "pivotPoints", "candleDetection"],
  },
  patternRecognition: {
    formula: [
      "Window: at most the 20 candles ending at the end date",
      "Pivot: candle whose high (or low) strictly exceeds that of its two immediate neighbours",
      "Double top / bottom: two pivots less than 1.5% apart, separated by a trough (a peak) of at least 2%",
      "Head and shoulders: head at least 1% beyond both shoulders, shoulders less than 3% apart",
      "Triangles: slopes of the first → last peak and first → last trough lines, “flat” below 0.15% of the last price per candle",
      "Flag: move of the 1st half ≥ 3 × the average range of its candles, range of the 2nd half < half of that move",
      "Cup and handle: rim less than 5% from the start, handle retracing at most half of the cup's depth",
      "Diamond: swing amplitude widening by more than 15%, then narrowing by more than 15%",
      "Support and resistance: pivots grouped when they are less than 2% of the pivots' span apart",
    ],
    formulaNotes: "Each family is tested separately; the Wolfe wave is searched for over five successive pivots alternating peaks and troughs, each extreme exceeding the previous one of the same kind.",
    params: [
      { label: "End date", defaultValue: "Last candle", description: "End of the analysed window (the 20 candles ending on that date). Without a date, it follows the last candle and moves forward by itself with each new candle. A past date shows what the indicator detected that day, to study what came next; the “last candle” link restores automatic tracking.", tab: "Entrées" },
      { label: "Pattern Recognition", defaultValue: "Shown, palette color", description: "The checkbox shows or hides the patterns. Bullish patterns take the chart's up color, bearish ones its down color; the picker's color is used for neutral patterns (symmetrical triangle, diamond) and for the name in the legend. The lines have a fixed width.", tab: "Style" },
      LEGEND_HELP_PARAM,
      STYLE_RULES_HELP_PARAM,
    ],
    related: ["candleDetection", "supportResistance", "zigzag"],
  },
  candleRecognition: {
    formula: [
      "Body = |C − O|; range = H − L; wicks = H − max(O, C) and min(O, C) − L",
      "Prior trend: C(t−1) − C(t−5), up above +0.1% of C(t−5), down below −0.1%",
      "Morning / evening star: 1st candle with body > 50% of its range; 2nd with body < 30% of the smaller range of the other two; 3rd of the opposite color closing beyond the middle of the 1st's body",
      "Three inside up / down: 2nd's body contained in the 1st's; 3rd closing beyond the 1st's open",
      "Engulfing: candle of the opposite color, with a larger body, that opens and closes beyond the previous body",
      "Hammer / hanging man: body ≤ 35% of the range, lower wick ≥ 2 × body, upper wick ≤ body / 2 (inverted hammer / shooting star: wicks reversed)",
      "Hammer and inverted hammer after a decline; hanging man and shooting star after a rise; nothing in a flat trend",
      "Doji: body ≤ 10% of the range",
    ],
    formulaNotes: "Test order: star, three inside, engulfing, hammers, doji. **Only one pattern** is kept, at the end date.",
    params: [
      { label: "End date", defaultValue: "Last candle", description: "The analysed candle. Without a date, it is the last candle, and the analysis updates with each new candle. A past date shows which pattern had formed that day, and lets you see what followed; the “last candle” link restores automatic tracking.", tab: "Entrées" },
      { label: "Candle Recognition", defaultValue: "Shown", description: "The checkbox shows or hides the label. Its color follows the pattern: up color for a bullish pattern, down color for a bearish one, neutral for the doji; the picker's color only colors the indicator's name in the legend.", tab: "Style" },
      LEGEND_HELP_PARAM,
      STYLE_RULES_HELP_PARAM,
    ],
    related: ["patternRecognition", "gaps"],
  },
  candleDetection: {
    formula: [
      "Body = |C − O|; range = H − L; wicks = H − max(O, C) and min(O, C) − L",
      "Doji: body ≤ 10% of the range; dragonfly: upper wick ≤ 10% and lower wick ≥ 60% of the range; gravestone: the reverse",
      "Hammer / hanging man: body ≤ 35% of the range, lower wick ≥ 2 × body, upper wick ≤ max(body / 2, 10% of the range); inverted hammer / shooting star: wicks reversed",
      "Trend: C(t−1) − C(t−N), N = 5 by default, up above +0.1%, down below −0.1%",
      "Long candle: body ≥ 50% of its range",
      "Harami: 2nd's body ≤ half of the 1st's (long) and contained in it, opposite color",
      "Piercing line: 1st long bearish, 2nd bullish opening below its close and closing between the middle of its body and its open (dark cloud cover: the mirror image)",
      "Star: 1st long, 2nd with body ≤ 30% of the 1st's and beyond its close, 3rd opposite closing beyond the middle of the 1st; abandoned baby: 2nd a doji separated from the other two by gaps",
      "Three white soldiers / black crows: three long candles of the same color, opposite wick ≤ 30% of the range, each opening inside the previous body and closing further",
      "Three inside: 2nd's body contained in the 1st's; 3rd, opposite in direction to the 1st, closing beyond its open (a star takes precedence)",
    ],
    formulaNotes: "By default, only the last candle (or the one at the end date) is examined; “Full history” examines them all. A candle can carry **several patterns**, stacked; an abandoned baby replaces the star it also is.",
    params: [
      { label: "Candles analysed", defaultValue: "Last candle", description: "“Last candle”: the pattern formed by the current candle, updated with each new candle; an end date lets you read a past candle. “Full history”: a tag on every past candle that completes a pattern.", tab: "Entrées" },
      { label: "Patterns shown", defaultValue: "All except the plain doji", description: "One checkbox per pattern. The plain doji is hidden by default: very frequent and directionless, it would drown out the other patterns.", tab: "Entrées" },
      { label: "Doji body", defaultValue: "10%", range: "1 to 30%", description: "Maximum size of a doji's body, as a percentage of the candle's range. Also used for the abandoned baby.", tab: "Entrées" },
      { label: "Long wick", defaultValue: "2 × the body", range: "1 to 5", description: "Minimum length of the long wick of the hammer, the hanging man, the inverted hammer and the shooting star.", tab: "Entrées" },
      { label: "Body of a long candle", defaultValue: "50%", range: "20 to 90%", description: "Minimum share of the body in the range for the first candle of a harami, a star, a piercing line, and for each soldier or crow.", tab: "Entrées" },
      { label: "Trend read before the candle", defaultValue: "5 candles", range: "2 to 50 candles", description: "Candles read before a hammer or an inverted hammer to judge the trend it interrupts.", tab: "Entrées" },
      LEGEND_HELP_PARAM,
    ],
    related: ["patternRecognition", "supportResistance"],
  },
  ichimoku: {
    formula: [
      "Mid(p) = (highest H + lowest L over p candles) / 2",
      "Tenkan = Mid(conversion); Kijun = Mid(base)",
      "Senkou A = (Tenkan + Kijun) / 2, plotted “displacement” candles ahead",
      "Senkou B = Mid(span B), plotted “displacement” candles ahead",
      "Chikou = close, plotted “displacement” candles back",
    ],
    formulaNotes:
      "The cloud is plotted over the history, at the place its shift gives it; the part that would fall **beyond the last candle** (the “future” cloud) is not drawn.",
    params: [
      { label: "Conversion", defaultValue: "9", range: "1 to 100 candles", description: "Period of the Tenkan, the conversion line: midpoint between the high and the low of these candles. Shorter, it hugs the price and crosses the Kijun more often; longer, it filters out small swings.", tab: "Entrées" },
      { label: "Base", defaultValue: "26", range: "1 to 200 candles", description: "Period of the Kijun, the base line and medium-term equilibrium. It also enters the Senkou A calculation, and therefore the cloud.", tab: "Entrées" },
      { label: "Span B", defaultValue: "52", range: "1 to 300 candles", description: "Period of the Senkou B, the slow edge of the cloud. The longer it is, the thicker and more stable the cloud, and the more its flat stretches act as lasting support and resistance.", tab: "Entrées" },
      { label: "Displacement", defaultValue: "26", range: "1 to 200 candles", description: "Forward shift of the cloud and backward shift of the Chikou. The values 9, 26, 52 and 26 come from the old six-session Japanese trading week; if you adapt them, change them together to keep their proportions.", tab: "Entrées" },
      { label: "Ichimoku", defaultValue: "Shown", description: "The checkbox shows or hides the indicator. The lines and the cloud have fixed colors: Tenkan orange, Kijun blue, Senkou A in the chart's up color, Senkou B in its down color, Chikou grey and dashed; the cloud takes the up color when Senkou A is above Senkou B, the down color otherwise. The picker's color only colors the indicator's name in the legend.", tab: "Style" },
      { label: "Indicator values", defaultValue: "Per chart setting", description: "With the chart's “Indicator values” setting, the latest values of the Tenkan, the Kijun and the Senkou A are shown on the price scale.", tab: "Style" },
      LEGEND_HELP_PARAM,
      STYLE_RULES_HELP_PARAM,
    ],
    related: ["sma", "supertrend", "adx"],
  },
  pivotPoints: {
    formula: [
      "H, L, C: high, low and last close of the previous period; R = H − L",
      "Classic: PP = (H + L + C) / 3; R1 = 2PP − L; S1 = 2PP − H; R2 = PP + R; S2 = PP − R; R3 = H + 2(PP − L); S3 = L − 2(H − PP)",
      "Fibonacci: PP = (H + L + C) / 3; R1/S1 = PP ± 0.382R; R2/S2 = PP ± 0.618R; R3/S3 = PP ± R",
      "Woodie: PP = (H + L + 2C) / 4, then the Classic levels",
      "Camarilla: R1/S1 = C ± 1.1R / 12; R2/S2 = C ± 1.1R / 6; R3/S3 = C ± 1.1R / 4 (PP = (H + L + C) / 3)",
    ],
    formulaNotes:
      "The levels stay constant throughout the current period. The week starts on Monday, the month on the 1st, in UTC time. The first period of the history has no previous period: nothing is plotted there.",
    params: [
      { label: "Type", defaultValue: "Classic", description: "The grid's formula: **Classic** (the reference, the most watched), **Fibonacci** (levels at 38.2%, 61.8% and 100% of the range), **Woodie** (close counted twice, grid pulled closer to the last price) or **Camarilla** (tight levels around the close, for the very short term). Pick the one followed by the participants in your market.", tab: "Entrées" },
      { label: "Reference period", defaultValue: "Weekly", description: "Daily, weekly or monthly: the period whose high, low and close feed the calculation, and during which the grid stays fixed. Daily for intraday, weekly or monthly on daily candles (a daily grid would change with every candle there).", tab: "Entrées" },
      { label: "Pivots (plot line)", defaultValue: "Shown, palette color", description: "The checkbox shows or hides the indicator. The picker sets the color of the central pivot (PP); the supports and resistances keep a neutral tint, so that the pivot stands out.", tab: "Style" },
      { label: "Show in the legend", defaultValue: "Yes", description: "Shows or removes the indicator from the legend at the top of the chart, without changing the plot.", tab: "Style" },
      { label: "Last pivot only", defaultValue: "No", description: "Keeps only the grid of the current period and hides those of past periods. Useful to declutter the chart when only today's (or this week's) levels matter.", tab: "Style" },
    ],
    related: ["supportResistance", "gaps", "tpo"],
  },
  supportResistance: {
    formula: [
      "Window: the last max(10, N) candles",
      "Local extreme: H (or L) strictly above (below) that of the 3 candles on each side",
      "Extremes sorted by price; new group as soon as the gap to the previous one exceeds 1% of the window's range",
      "Level = average price of the group; touches = number of extremes in the group",
      "Groups of at least 2 touches, ranked by number of touches; the first K are plotted",
    ],
    formulaNotes: "The last 3 candles cannot be extremes yet: they lack neighbours on the right.",
    params: [
      PERIOD(100, "Number of candles, counting back from the most recent, in which peaks and troughs are searched for (10 at minimum, even if a smaller value is entered). A longer window brings out older, more tested levels; a shorter window sticks to the recent structure."),
      { label: "Number of levels", defaultValue: "6", range: "1 to 20", description: "Maximum number of levels plotted, the most touched first. Raising it brings in less touched, and therefore less structural, levels; lowering it keeps only the essentials.", tab: "Entrées" },
      { label: "S/R (plot line)", defaultValue: "Shown", description: "The checkbox shows or hides the indicator. The colors are specific to the indicator: up color for a level below the last close (support), down color for a level above (resistance).", tab: "Style" },
      { label: "Show in the legend", defaultValue: "Yes", description: "Shows or removes the indicator from the legend at the top of the chart, without changing the plot.", tab: "Style" },
    ],
    related: ["pivotPoints", "zigzag", "patternRecognition"],
  },
  adx: {
    formula: [
      "+DM(t) = H(t) − H(t−1) if that rise is positive and exceeds L(t−1) − L(t), otherwise 0; −DM symmetrical",
      "TR, +DM and −DM smoothed (Wilder): S = sum of the first N, then S(t) = S(t−1) − S(t−1) / N + value(t)",
      "+DI = 100 × smoothed +DM / smoothed TR; −DI = 100 × smoothed −DM / smoothed TR",
      "DX = 100 × |+DI − −DI| / (+DI + −DI)",
      "ADX = Wilder average of DX over N (seeded with the simple average of the first N DX)",
    ],
    formulaNotes: "+DI and −DI appear after N + 1 candles; the ADX, smoothed a second time, after about 2N.",
    params: [
      PERIOD(14, "Length of the Wilder smoothings, for both DIs as for the ADX. 14 is the original value; a shorter period makes the ADX more responsive but choppier, a longer period makes it more stable and later."),
      { label: "Strong trend", defaultValue: "25", range: "5 to 60", description: "Level of the pane's dotted line, above which a trend is considered established. 25 is the usual benchmark; some prefer 20 to be warned earlier, or 30 to keep only clear trends.", tab: "Entrées" },
      { label: "Extend the indicator with a dotted line", defaultValue: "No", description: "“Projection” section: extends the lines beyond the last candle, dotted. It is an extrapolation of the indicator's past values, not a market forecast.", tab: "Entrées" },
      { label: "Method", defaultValue: "Linear regression", description: "Projection: linear regression, drift (average step), Holt smoothing or last value held. On a bounded series like the ADX, “Last value held” is often the most honest reference.", tab: "Entrées" },
      { label: "Projected candles", defaultValue: "12", range: "1 to 200", description: "Projection: number of candles over which the line is extended.", tab: "Entrées" },
      { label: "History used", defaultValue: "30", range: "2 to 500 candles", description: "Projection: number of past values on which the projection is fitted.", tab: "Entrées" },
      { label: "Damping", defaultValue: "0.85", range: "0 to 1", description: "Projection (except “Last value held”): 1 keeps the whole slope, 0 drops it at once; in between, the projection gradually flattens.", tab: "Entrées" },
      { label: "ADX", defaultValue: "Shown, palette color", description: "The checkbox shows or hides the indicator. The picker sets the color of the ADX line, drawn thicker than the two DIs.", tab: "Style" },
      { label: "+DI / −DI", defaultValue: "Chart's up and down colors", description: "Colors of the two directional lines: +DI (buying pressure) and −DI (selling pressure).", tab: "Style" },
      { label: "Format", defaultValue: "Automatic (k / M / B)", description: "“Values” section: number format of the pane's axis and legend — automatic, whole number, fixed decimals (with their precision, 2 by default), percentage or raw.", tab: "Style" },
      { label: "Show in the legend", defaultValue: "Yes", description: "Shows or removes the indicator from the pane's legend, without changing the plot.", tab: "Style" },
      { label: "Pane watermark", defaultValue: "No", description: "Writes a large text in the pane's background, by default the indicator's name. Once checked, the text, the opacity (8% by default) and the size can be set.", tab: "Style" },
      { label: "Conditional style", defaultValue: "No rules", description: "Colors a line, the space between two lines or the background, or places an icon, when a condition is true: for example the ADX above 25, or +DI crossing −DI.", tab: "Style" },
    ],
    related: ["chop", "atr", "macd", "parabolicSar"],
  },
  chandelierExit: {
    formula: [
      "A(t) = m × ATR(t) over N periods",
      "Raw long stop = highest over N (of closes, or of highs) − A",
      "Raw short stop = lowest over N (of closes, or of lows) + A",
      "Long stop = max(raw, previous long stop) if C(t−1) > previous long stop, otherwise the raw value",
      "Short stop = min(raw, previous short stop) if C(t−1) < previous short stop, otherwise the raw value",
      "Direction: long if C(t) > previous short stop, short if C(t) < previous long stop, otherwise unchanged",
    ],
    formulaNotes: "A change of direction gives a **Buy** signal (to long) or a **Sell** signal (to short). Adapted from the Pine script “Chandelier Exit”.",
    params: [
      PERIOD(22, "Number of candles over which the high and the low are taken, and the ATR period. 22 is about a month of sessions; shorter, the stop hugs the price more and flips more often."),
      { label: "Multiplier", defaultValue: "3", range: "0.5 to 10 × ATR", description: "Distance between the extreme and the stop, in ATR. 3 gives an ordinary trend room to breathe; a smaller multiplier protects gains better but exits for nothing more often, a larger one suits volatile markets and long-term positions.", tab: "Entrées" },
      { label: "Extremes on closes", defaultValue: "Yes", description: "Checked, the window's high and low are taken from the closes, as in the original script: the stop ignores isolated wicks. Unchecked, they are taken from the wicks (highs and lows), which places the stop a little further from the price.", tab: "Entrées" },
      { label: "Stop", defaultValue: "Shown, up and down colors", description: "The checkbox shows or hides the indicator. Two colors: “Up” for the long stop (below prices) and buy signals, “Down” for the short stop (above) and sell signals.", tab: "Style" },
      { label: "Show in the legend", defaultValue: "Yes", description: "Shows or removes the indicator from the legend at the top of the chart, without changing the plot.", tab: "Style" },
      { label: "Buy / Sell labels", defaultValue: "Yes", description: "A “Buy” or “Sell” label at each change of direction. Unchecked, only a dot on the stop remains, more discreet on a busy chart.", tab: "Style" },
      { label: "Highlight the state (fill)", defaultValue: "Yes", description: "Lightly tints the area between the price and the active stop, in the color of the current direction, to read the regime at a glance.", tab: "Style" },
    ],
    related: ["supertrend", "atr", "parabolicSar"],
  },
  expectedVolatility: {
    formula: [
      "Period: a day from 00:00 to 23:59 in the chosen time zone (“1 day”), a candle of the chosen timeframe (15 min to 4 h), or each candle (current timeframe)",
      "Timeframe candles: O = 1st open, H = high, L = low, C = last close of the period's candles",
      "TR(k) = H(k) − L(k) on the 1st candle, then max(H(k) − L(k), |H(k) − C(k−1)|, |L(k) − C(k−1)|)",
      "ATR(k): simple average of the first N TR, then ATR(k) = (ATR(k−1) × (N − 1) + TR(k)) / N (Wilder)",
      "SMA(k) = simple average of the last M ATR",
      "For period k: A = ATR(k−1), S = SMA(k−1) (last closed candle of the timeframe); O = open of the period",
      "Midline = O; ATR high / low = O ± A; SMA high / low = O ± S",
    ],
    formulaNotes:
      "The values are **frozen** for the whole period. The current period is extended to its expected end (as many candles as complete periods most often contain). Only the last N periods are plotted; except with “1 day”, only the last one keeps its labels. Ported from the Pine script “Expected daily volatility (ATR)”.",
    params: [
      { label: "ATR period", defaultValue: "9", range: "1 to 500 candles", description: "Length of the ATR's Wilder smoothing, on the candles of the chosen timeframe. Shorter, the ATR band closely follows the volatility of recent periods; longer, it moves closer to the average's band.", tab: "Entrées" },
      { label: "Period of the ATR's SMA", defaultValue: "14", range: "1 to 500 candles", description: "Number of ATR values averaged for the second band, the usual range over a longer horizon. The gap between the two bands tells whether recent volatility is above or below its norm.", tab: "Entrées" },
      { label: "ATR timeframe (and line duration)", defaultValue: "Current timeframe", description: "Current timeframe, 15 minutes, 30 minutes, 1 hour, 4 hours or 1 day: the unit of the candles on which the ATR is calculated, and the time during which each set of levels stays fixed. “1 day” on an intraday chart gives the day's expected volatility; a timeframe that is not wider than the chart's falls back to the current timeframe.", tab: "Entrées" },
      { label: "Time zone of the day (00:00 → 23:59)", defaultValue: "Europe/Paris", description: "Time zone that splits the days with the “1 day” timeframe: a day runs from 00:00 to 23:59 in that zone. IANA name (Europe/Paris, America/New_York…); an unknown name counts as UTC.", tab: "Entrées" },
      { label: "Number of sessions shown", defaultValue: "5", range: "1 to 60", description: "Number of periods, the most recent, for which the levels are plotted. Raise it to compare the expected range and the actual range over more sessions.", tab: "Entrées" },
      { label: "ATR (open ± ATR)", defaultValue: "Shown, orange", description: "The checkbox shows or hides the indicator. The picker sets the color of the open + ATR and open − ATR levels, drawn as solid lines.", tab: "Style" },
      { label: "SMA of the ATR", defaultValue: "Shown, cyan", description: "The checkbox shows or hides the open ± ATR average levels, dashed; the picker sets their color.", tab: "Style" },
      { label: "Midline (open of the period)", defaultValue: "Shown, grey", description: "The checkbox shows or hides the dotted line at each period's open; the picker sets its color.", tab: "Style" },
      { label: "Line width", defaultValue: "2 px", range: "1 to 5 px", description: "Width shared by all of the indicator's lines.", tab: "Style" },
      { label: "Show in the legend", defaultValue: "Yes", description: "Shows or removes the indicator from the legend at the top of the chart, without changing the plot. The legend gives the ATR and its average for the hovered period.", tab: "Style" },
      { label: "Also show the expected low (open − ATR)", defaultValue: "Yes", description: "Unchecked, only the upper levels (open + ATR and open + average) are plotted: useful when trading only the long side, or to declutter the chart.", tab: "Style" },
      { label: "Show value labels", defaultValue: "Yes", description: "A “Expected volatility - …” label with the level, at the end of each line. Except with the “1 day” timeframe, only the last period keeps its labels.", tab: "Style" },
    ],
    related: ["atr", "bollinger", "pivotPoints", "supertrend"],
  },
  rangeDetection: {
    formula: [
      "Volume: Vs = SMA(volume, 10), Vl = SMA(volume, 30); established if Vs < 0.9 × Vl, starting if Vs falls over s candles and Vs < Vl",
      "Volatility: A = ATR(14) / close, R = percentile rank of A over the last 100 candles; established if R ≤ 25, starting if A falls over s candles and (its decline accelerates or R ≤ 50)",
      "CHOP: C = 100 × log10(Σ TR(14) / (highest high − lowest low over 14)) / log10(14); established if C ≥ 61.8, starting if C ≥ 50 and C rises over s candles",
      "Score = (Σ conditions: 1 if established, ½ if starting) / computable conditions × 100",
      "Probable range: at least 2 conditions triggered (starting or established), on 2 candles in a row if none is established yet; confirmed range: all triggered and at least 2 established; no range if C < 38.2 (clear trend)",
      "Zone: from the 1st detected candle to the end of the range; top = highest high of the zone's candles, bottom = lowest low",
      "End of zone: close > top + k × ATR or < bottom − k × ATR (breakout), or more than g candles without a signal",
    ],
    formulaNotes:
      "A **high** CHOP signals a range: the indicator therefore relies on its **rise** above 50 then 61.8 (a “falling CHOP” in the usual sense instead heralds a trend). Without volume for the symbol, the volume condition does not count and the other two must agree. A finished zone shorter than the minimum length is discarded; the current zone is always plotted.",
    params: [
      { label: "CHOP period", defaultValue: "14", range: "2 to 200 candles", description: "Window of the Choppiness Index. Longer, the CHOP reacts less to jolts and signals only more lasting ranges; shorter, it spots briefer pauses.", tab: "Entrées" },
      { label: "ATR period", defaultValue: "14", range: "1 to 200 candles", description: "Wilder smoothing of the ATR, relative to the price, which measures volatility. It is also used to measure the breakout distance.", tab: "Entrées" },
      { label: "Volatility comparison window", defaultValue: "100", range: "20 to 1000 candles", description: "Number of candles among which the current ATR is ranked. A long window compares volatility with a broad history; a short window with the recent regime only.", tab: "Entrées" },
      { label: "Short volume average", defaultValue: "10", range: "1 to 200 candles", description: "The average of recent volume, compared with the long average: when it drops clearly below, volumes are contracting.", tab: "Entrées" },
      { label: "Long volume average", defaultValue: "30", range: "2 to 500 candles", description: "The reference for usual volume. It must stay clearly longer than the short average.", tab: "Entrées" },
      { label: "Slope gap (earliness)", defaultValue: "3", range: "1 to 20 candles", description: "Number of candles over which the slopes are read (falling volume, falling ATR, rising CHOP). Shorter, detection is earlier, at the cost of false alerts; longer, it is more reliable but later.", tab: "Entrées" },
      { label: "CHOP: range start (if rising)", defaultValue: "50", range: "30 to 90", description: "Above this level, a rising CHOP makes the condition “start”. Lowered, it warns earlier; raised, it waits for a more clearly choppy market.", tab: "Entrées" },
      { label: "CHOP: established range", defaultValue: "61.8", range: "40 to 99", description: "Above this level, the CHOP condition is established. 61.8 is the usual upper bound of the Choppiness Index.", tab: "Entrées" },
      { label: "CHOP: clear trend (no range) below", defaultValue: "38.2", range: "1 to 50", description: "Veto: below this level, and as long as it does not rise back, the market is judged directional and no range is announced, whatever volume and volatility say. 38.2 is the usual lower bound of the CHOP.", tab: "Entrées" },
      { label: "Volatility contracted below percentile", defaultValue: "25%", range: "5 to 60%", description: "Volatility is judged contracted when the current ATR ranks within this percentage of the lowest values of its window. Lower, only marked compressions count.", tab: "Entrées" },
      { label: "Breakout beyond", defaultValue: "1 × ATR", range: "0 to 5 × ATR", description: "Closing distance outside the rectangle that ends the zone with a breakout. Checked once the zone has reached the minimum length; before that, the rectangle widens. Larger, the zone tolerates overshoots; at 0, the first close outside is enough.", tab: "Entrées" },
      { label: "Candles without signal tolerated", defaultValue: "5", range: "0 to 30", description: "Number of candles without a range that the zone goes through before being closed. Higher, rectangles survive brief interruptions; at 0, the zone stops at the first candle without a signal.", tab: "Entrées" },
      { label: "Minimum length of a finished zone", defaultValue: "5", range: "1 to 100 candles", description: "A shorter finished zone is discarded, as noise. The current zone is always shown.", tab: "Entrées" },
      { label: "Confirmed range zones", defaultValue: "Shown, blue", description: "The checkbox shows or hides the indicator. The picker sets the color of confirmed zones, drawn with a solid line.", tab: "Style" },
      { label: "Probable range zones (early detection)", defaultValue: "Shown, orange", description: "The checkbox shows or hides the zones that stayed at the probable stage, drawn dashed; the picker sets their color. Hide them to keep only confirmed ranges.", tab: "Style" },
      { label: "Background opacity", defaultValue: "12%", range: "0 to 100%", description: "Opacity of the rectangles' background. At 0, only the outlines remain.", tab: "Style" },
      { label: "Show in the legend", defaultValue: "Yes", description: "Shows or removes the indicator from the legend at the top of the chart. The legend gives the state and score of the hovered candle.", tab: "Style" },
      { label: "Zone labels (state, score, breakout)", defaultValue: "Yes", description: "Writes above each rectangle its state (probable or confirmed), the score of the current zone, and the breakout that ended it (“breakout ↑” or “breakout ↓”).", tab: "Style" },
      { label: "Zone midline", defaultValue: "Yes", description: "A dotted line through the middle of each rectangle, halfway between its high and its low: the pivot around which the range oscillates.", tab: "Style" },
    ],
    related: ["chop", "atr", "bollinger", "supportResistance"],
  },
  srBounce: {
    formula: [
      "Pivots: candle whose high (or low) exceeds that of the s candles on each side, over the last P candles",
      "Zone: pivots grouped by price within 0.5 × ATR, at least 2 pivots; minimum thickness 0.25 × ATR",
      "Past touch held: the price moves at least 1 ATR away on the side it came from, within h candles; broken: close more than 0.5 ATR on the other side",
      "Score = logit((held + 1) / (held + broken + 2)) + pivots + ADX + ATR + averages in the zone + averages' trend + Bollinger",
      "Bounce probability = 1 / (1 + e^(−Score)), bounded between 5 and 95%",
    ],
    formulaNotes:
      "Factors, in logit: **pivots** +0.12 per pivot beyond 2 (at most +0.5); **ADX** ≥ 25 heading toward the zone −0.4 to −0.9, ≥ 25 heading away +0.2, < 20 +0.3; **ATR** above 130% of its 50-candle average −0.4, below 80% +0.15; **averages** +0.25 per EMA, SMA or long SMA within half an ATR of the zone; **trend** ±0.25 (price versus the long SMA) and ±0.15 (EMA versus the SMA) depending on whether or not the trend supports the zone's role; **Bollinger** +0.3 if the band on the right side is inside the zone, −0.3 if the bands' width is in the lowest 20% of the last 120 candles. The zones kept are the closest to the price. The displayed effect of each factor is the gap, in points, between the final probability and the one obtained without it.",
    params: [
      { label: "Candles analysed", defaultValue: "200", range: "30 to 2000", description: "The window in which zones are searched for and their past touches counted. Longer, it finds old levels and a richer history; shorter, it sticks to the recent structure.", tab: "Entrées" },
      { label: "Number of zones", defaultValue: "6", range: "1 to 20", description: "How many zones to show: the closest to the current price are kept, because that is where the next touch will play out.", tab: "Entrées" },
      { label: "Pivot width", defaultValue: "3 candles", range: "1 to 10", description: "A peak or trough must exceed this number of candles on each side. Larger, only significant pivots count and zones are fewer.", tab: "Entrées" },
      { label: "Touch horizon", defaultValue: "10 candles", range: "2 to 60", description: "The time given to the price, after a past touch, to bounce by 1 ATR or break the zone. Beyond it, the touch counts neither as a bounce nor as a break.", tab: "Entrées" },
      { label: "ATR period", defaultValue: "14", range: "2 to 200", description: "The ATR is the unit everywhere: pivot grouping, minimum zone thickness, bounce (1 ATR) and break (0.5 ATR), volatility regime.", tab: "Entrées" },
      { label: "ADX period", defaultValue: "14", range: "2 to 200", description: "Trend strength and direction of the ±DI: a strong trend heading toward the zone lowers the bounce probability.", tab: "Entrées" },
      { label: "EMA period", defaultValue: "20", range: "2 to 500", description: "The short exponential moving average: confluence with the zone and, versus the SMA, direction of the short-term trend.", tab: "Entrées" },
      { label: "SMA period", defaultValue: "50", range: "2 to 500", description: "The intermediate simple moving average: confluence with the zone and reference for the short-term trend.", tab: "Entrées" },
      { label: "Long SMA period", defaultValue: "200", range: "2 to 1000", description: "The underlying trend: a support holds better above it, a resistance below it.", tab: "Entrées" },
      { label: "Bollinger period and standard deviation", defaultValue: "20 and 2", range: "2 to 500; 0.5 to 5", description: "Position of the bands relative to the zone (stretched price) and band squeeze (breakout to come).", tab: "Entrées" },
      { label: "Supports", defaultValue: "Green", description: "The checkbox shows or hides the indicator; the picker sets the color of the zones below the price.", tab: "Style" },
      { label: "Resistances", defaultValue: "Red", description: "The color of the zones above the price.", tab: "Style" },
      { label: "Background opacity", defaultValue: "14%", range: "0 to 100", description: "Transparency of the zones' background, modulated by the probability: a solid zone is more marked than a fragile one.", tab: "Style" },
      { label: "Zone labels", defaultValue: "Yes", description: "Writes to the right of each zone its role, its price and its bounce probability.", tab: "Style" },
      { label: "Calculation detail", defaultValue: "No", description: "Writes under each label the three factors that weigh most on the probability, with their effect in points (for example “Zone history +28 · ADX −9”).", tab: "Style" },
      LEGEND_HELP_PARAM,
    ],
    related: ["supportResistance", "adx", "atr", "bollinger"],
  },
  correlation: {
    formula: [
      "B(t) = close of the comparison symbol, carried onto each candle (last known value)",
      "r(t) = Σ (C(i) − C̄)(B(i) − B̄) / √( Σ (C(i) − C̄)² × Σ (B(i) − B̄)² ), over the last N candles",
    ],
    formulaNotes:
      "It is the Pearson coefficient, calculated on closing **levels** (not on changes). No value as long as the compared series has not started, nor when one of the two series is constant over the window.",
    params: [
      { label: "Comparison symbol", defaultValue: "To be chosen", description: "The second instrument, asked for when the indicator is added; it does not appear in the settings window. To compare with another symbol, add a new correlation indicator.", tab: "Entrées" },
      PERIOD(20, "Length of the rolling window. A short window reacts quickly but gives unstable values; a long window smooths to the point of hiding a recent break. 20 candles are about a month of sessions on daily data."),
      { label: "Strong correlation", defaultValue: "0.7", range: "0.1 to 1", description: "Position of the two dotted lines, at plus and minus this threshold. 0.7 is a common benchmark; raise it to keep only very tight relationships.", tab: "Entrées" },
      { label: "Extend the indicator with a dotted line", defaultValue: "No", description: "“Projection” section: extends the line beyond the last candle, dotted. It is an extrapolation of the indicator's past values, not a market forecast.", tab: "Entrées" },
      { label: "Method", defaultValue: "Linear regression", description: "Projection: linear regression, drift (average step), Holt smoothing or last value held. On a bounded series like correlation, “Last value held” is often the most honest reference.", tab: "Entrées" },
      { label: "Projected candles", defaultValue: "12", range: "1 to 200", description: "Projection: number of candles over which the line is extended.", tab: "Entrées" },
      { label: "History used", defaultValue: "30", range: "2 to 500 candles", description: "Projection: number of past values on which the projection is fitted.", tab: "Entrées" },
      { label: "Damping", defaultValue: "0.85", range: "0 to 1", description: "Projection (except “Last value held”): 1 keeps the whole slope, 0 drops it at once; in between, the projection gradually flattens.", tab: "Entrées" },
      { label: "Corr (plot line)", defaultValue: "Shown, palette color", description: "The checkbox shows or hides the indicator. The picker sets the line's color and width.", tab: "Style" },
      { label: "Format", defaultValue: "Automatic (k / M / B)", description: "“Values” section: number format of the pane's axis and legend — automatic, whole number, fixed decimals (with their precision, 2 by default), percentage or raw.", tab: "Style" },
      { label: "Show in the legend", defaultValue: "Yes", description: "Shows or removes the indicator from the pane's legend, without changing the plot.", tab: "Style" },
      { label: "Pane watermark", defaultValue: "No", description: "Writes a large text in the pane's background, by default the indicator's name — handy as a reminder of the compared symbol. Once checked, the text, the opacity (8% by default) and the size can be set.", tab: "Style" },
      { label: "Conditional style", defaultValue: "No rules", description: "Colors the line or the background, or places an icon, when a condition is true: for example a correlation above 0.7 or below −0.7.", tab: "Style" },
    ],
    related: ["atr", "bollinger"],
  },
  tpo: {
    formula: [
      "Session = one calendar day; its range (low → high) is split into L equal rows",
      "Block = b minutes; each block marks every row its candles touched, with its letter or number",
      "Candle longer than a block: split into synthetic blocks (approximation)",
      "POC = most marked row",
      "Value area: starts from the POC and extends toward the most marked neighbouring row until it covers v% of the marks",
    ],
    formulaNotes: "The profile is calculated on the displayed candles, session by session.",
    params: [
      { label: "Block size", defaultValue: "30 min", range: "1 to 1440 min", description: "Duration of a block, the time unit that leaves a mark. 30 minutes is the historical Market Profile value. Shorter blocks give more marks and a finer profile; longer blocks, a coarser profile.", tab: "Entrées" },
      { label: "Price rows", defaultValue: "24", range: "5 to 100", description: "Number of equal rows between the low and the high of each session. More rows refine the profile, but scatter the marks and make the POC less clear-cut.", tab: "Entrées" },
      { label: "Value area", defaultValue: "70%", range: "1 to 100%", description: "Share of the marks the value area must gather around the POC. 70% is the Market Profile convention; higher, the area widens toward the extremes.", tab: "Entrées" },
      { label: "Labels", defaultValue: "Letters", description: "Letters (A, B, C…, starting over after Z) or numbers (1, 2, 3…) to name the blocks in the cells. Labels only appear if the cells are large enough.", tab: "Entrées" },
      { label: "TPO (plot line)", defaultValue: "Shown", description: "The checkbox shows or hides the indicator. The colors are specific to the indicator: a gradient that shifts from the first to the last block of each session, with paler marks outside the value area.", tab: "Style" },
      { label: "Opacity", defaultValue: "100%", range: "10 to 100%", description: "Transparency of the whole profile; marks outside the value area stay paler than those inside, whatever the opacity. Lower it to keep the candles readable under the profile.", tab: "Style" },
      { label: "Show in the legend", defaultValue: "Yes", description: "Shows or removes the indicator from the legend at the top of the chart, without changing the plot.", tab: "Style" },
      { label: "Split the blocks", defaultValue: "Yes", description: "A slight space between the cells of two neighbouring blocks, to tell each block apart. Unchecked, the marks of a row form a continuous bar, closer to a histogram.", tab: "Style" },
    ],
    related: ["vwap", "pivotPoints", "supportResistance"],
  },
  freeCashFlow: fundamental(["FCF = operating cash flow − capital expenditures"], "freeCashFlow"),
  netIncome: fundamental(["Net income = revenue − all expenses, interest and taxes"], "netIncome"),
  totalRevenue: fundamental(["Revenue = total sales invoiced over the period"], "totalRevenue"),
  netMargin: fundamental(["Net margin (%) = 100 × net income / revenue"], "netMargin"),
  grossMargin: fundamental(["Gross margin (%) = 100 × (revenue − cost of goods sold) / revenue"], "grossMargin"),
  peRatio: fundamental(["P/E = share price / earnings per share"], "peRatio"),
  eps: fundamental(["EPS = net income / shares outstanding"], "eps"),
  debtToEquity: fundamental(["Debt / equity = total debt / shareholders' equity"], "debtToEquity"),
};
