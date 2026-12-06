import { fnsEn, t, c, d, type ScriptReferenceSection } from "../blocks";
import { MARKER_ICONS } from "../../../../../icons/markerIcons";

/** `plot.*` — English counterpart of `../plot.ts`. It mirrors the French file block for block (same ids, keywords,
 *  signatures, diagrams, code): keep both in step when either changes. */

/** The marker icon names accepted by the `icon` option of plot.signal / plot.point. */
const MARKER_ICON_IDS = MARKER_ICONS.map((i) => `"${i.id}"`).join(", ");

const SERIES_OPTIONS = [
  "options.color — CSS colour of the line.",
  "options.lineWidth — stroke width, in pixels.",
  'options.lineStyle — "solid" (default), "dashed" or "dotted".',
  "options.format — the format of the pane's values, like plot.pane's options.format (the series of a pane share its axis: the last format given applies to the whole pane).",
];

export const PLOT_SECTION_EN: ScriptReferenceSection = {
  id: "plot",
  title: "plot.*",
  group: "Script API",
  blocks: [
    t(
      "Everything a script draws goes through here. Two families not to mix up: SERIES, which accumulate one point per bar and form a line, and MARKERS, which place a single element where you are. One call to line() over five hundred bars gives a line of five hundred points; one call to signal() over five hundred bars gives five hundred markers."
    ),
    t(
      "A series lives in a pane. plot.pane() creates one below the candles, with its own scale — that is what an RSI needs, since it has nothing to do with the price scale. plot.overlay() draws on the candles themselves, on the price scale — that is what a moving average needs."
    ),
    t(
      "Neither exists in a @quant or a @report: those two draw nothing, and calling plot.* there fails with a message naming what to do instead."
    ),
    d("plotOwnPane"),
    ...fnsEn([
      {
        signature: "plot.pane(name, options?)",
        keywords: ["plot.pane"],
        purpose:
          "Creates — or finds again — a pane below the candles, with its own scale. Called again with the same name, even on another bar, it returns the same pane: that is what lets you write plot.pane(\"RSI\").line(...) on every bar without creating five hundred panes.",
        params: [
          "name — the pane's name, shown in its header. It is also its identity: same name, same pane.",
          'options.dock — where to attach it: "bottom" (default) stacks it below the prices; "left" or "right" puts it in a vertical column next to the chart, which is what a profile needs.',
          "options.priceOverlay — true: the pane is shown straight away on the price chart (overlay), on its own hidden scale (its units are not the price's), instead of in a pane of its own; its series joins the indicator legend at the top left. The user can send it back to its pane (pane settings, “Show on price chart”). Bottom panes only (no left / right dock), read on the first call.",
          'options.format — how the pane\'s axis, its hover badges and the value in its legend write numbers. "auto" (default): the number as is below 10,000, then k / M / B / T with at most three digits (100 → 100, 1000 → 1000, 10000 → 10k, 100000 → 100k, 1e9 → 1B, 10.1e9 → 10.1B). "integer": the same without decimals. "percent": the value is already a percentage, written 21.46%. "raw": the full number, unabbreviated. Or an object { decimals, compact, prefix, suffix }: { decimals: 4 } for a MACD, { prefix: "$" } for amounts, { compact: false, decimals: 0 } to write everything in full.',
        ],
        returns: "a handle exposing line, area, histogram, dots, band, label and profile.",
        caveat:
          "The format chosen by the script is only a default: the user can override it in the indicator settings (Style tab, “Value format”). To write a number the same way in a label, a table or an alert, see format.*.",
        example: `plot.pane("RSI").line("RSI", ta.rsi(market.series("close", 60), 14));
plot.pane("Volume", { format: "integer" }).histogram("Volume", market.volume(0));
plot.pane("Rendement", { format: "percent" }).line("Rendement", (market.close(0) / market.close(1) - 1) * 100);`,
      },
      {
        signature: "plot.overlay(name)",
        keywords: ["plot.overlay"],
        purpose:
          "The same handle, but drawn ON the candles, on the price scale. Use it for anything compared directly with the price: averages, bands, levels.",
        params: ["name — the group's name, shown in the legend at the top left."],
        returns: "the same handle as plot.pane.",
        example: `plot.overlay("Moyennes").line("SMA 20", ta.sma(market.series("close", 60), 20));`,
      },
      {
        signature: "…​.line(name, value, options?)",
        keywords: [".line"],
        purpose: "Adds a point to a continuous line. The most common call in the whole drawing API.",
        params: [
          "name — the line's name within this pane. Same name = same line, one more point.",
          "value — the value at this bar, or null for a GAP: the line is not drawn there and the two sides are not joined.",
          ...SERIES_OPTIONS,
        ],
        returns: "nothing.",
        caveat:
          "null is not zero. Passing 0 when the value is unavailable draws a line that dives to zero; passing null leaves the honest gap that it is.",
      },
      {
        signature: "…​.area(name, value, options?)",
        keywords: [".area"],
        purpose:
          "Like line, but filled down to the bottom of the pane. Use it when the quantity reads as an accumulated amount rather than as a level.",
        params: ["name — the series name.", "value — the value, or null for a gap.", ...SERIES_OPTIONS],
        returns: "nothing.",
      },
      {
        signature: "…​.histogram(name, value, options?)",
        keywords: [".histogram"],
        purpose:
          "One bar per candle, from zero. The right form for a quantity that changes sign — a MACD histogram, a volume delta: the zero crossing is visible, which a line does not show.",
        params: ["name — the series name.", "value — the value, or null for a gap.", ...SERIES_OPTIONS],
        returns: "nothing.",
      },
      {
        signature: "…​.dots(name, value, options?)",
        keywords: [".dots"],
        purpose:
          "One isolated point per bar, not joined. It is the honest form for a value that does not exist on every bar — a trailing stop, a detected level: a line would join two points with nothing in between.",
        params: ["name — the series name.", "value — the value at this bar.", ...SERIES_OPTIONS],
        returns: "nothing.",
      },
      {
        signature: "…​.band(name, upper, lower, options?)",
        keywords: [".band"],
        purpose:
          "A filled area between two lines, with both edges drawn and a computed midline. It is a single series, not two: it is read, hidden and deleted as one.",
        params: [
          "name — the band's name.",
          "upper — the upper edge at this bar.",
          "lower — the lower edge.",
          "options.color — colour of the fill and edges.",
          "options.lineWidth — edge width.",
        ],
        returns: "nothing. null for BOTH edges leaves a gap; one alone is not enough to draw anything.",
        example: `const b = ta.bollinger(market.series("close", 60), 20, 2);
if (b !== null) plot.overlay("Bollinger").band("BB", b.upper, b.lower);`,
      },
      {
        signature: "…​.label(name, text, options)",
        keywords: [".label"],
        purpose:
          "Text placed precisely in the pane: a title, a numeric reading, an annotation. Unlike series, it is not one point per bar — the last call with a given name replaces the previous one.",
        params: [
          "name — the label's identity. Same name = same label, replaced.",
          "text — what is written.",
          "options.x / options.y — the position in the pane.",
          'options.unit — "px" for pixels from the top-left corner, "%" for a fraction of the pane size.',
          "options.bar / options.price — anchor to a bar and a price rather than to a fixed position: the label then follows the chart when it is moved.",
          "options.rotation — rotation in degrees.",
          "options.color / options.fontSize — text colour and size.",
          'options.align — "left", "center" or "right".',
        ],
        returns: "nothing.",
      },
      {
        signature: "…​.watermark(text?, options?)",
        keywords: [".watermark", "filigrane"],
        purpose:
          "A watermark in the pane's background: large pale text behind the lines, like the symbol name behind the candles. Handy for recognising a pane at a glance, or for writing the data source on it.",
        params: [
          "text — the text written. Missing or empty: the pane's name.",
          "options.opacity — from 0.02 to 0.6; 0.08 by default, the same discretion as the price watermark.",
          "options.size — the size as a % of the default size (100), from 20 to 200. Text too long for the pane's width is shrunk until it fits.",
          "options.visible — false removes the watermark.",
        ],
        returns: "nothing.",
        caveat:
          "plot.pane() panes only: on plot.overlay() the call does nothing, the price watermark is the symbol's (Chart settings). The last call wins (calling it on every bar costs nothing). The user can change or hide it in the indicator settings (Style tab, “Watermark”).",
        example: `plot.pane("RSI").line("RSI", ta.rsi(market.series("close", 60), 14));
plot.pane("RSI").watermark("RSI 14", { opacity: 0.1, size: 80 });`,
      },
      {
        signature: "…​.fillBetween(a, b, options?)",
        keywords: [".fillBetween", "fill between", "zone remplie", "remplir entre", "aire"],
        purpose:
          "A filled area between two lines of the same pane, or between a line and a level (0: the bottom of the pane) — the “fill between” of trading platforms. One colour when line a is above the other edge, another when it is below, split at the exact crossing points, drawn behind the lines.",
        params: [
          "a — the name of a series in this pane (line, area, histogram, dots).",
          "b — the name of another series in this pane, or a number: a level on the pane's scale (0 to fill under the line down to the bottom).",
          "options.above — the colour when a is above b. null: nothing on that side. Default: green.",
          "options.below — the colour when a is below b. null: nothing on that side. Default: red.",
          "options.color — a single colour for both sides (when above / below are not given).",
          "options.opacity — from 0 to 1, 0.25 by default; applied to colours that do not already carry their own opacity (#rrggbbaa, rgba()).",
        ],
        returns: "nothing.",
        caveat:
          "The same pair (a, b) refers to the same area: the last call wins (calling it on every bar costs nothing). Several areas per pane are possible; they are painted in call order. A band series cannot be referenced. The user can edit, add or delete these areas in the pane settings (indicator tab, Style section, “Filled areas”): their settings then replace the script's.",
        example: `const close = market.series("close", 120);
const rapide = plot.pane("Moyennes");
rapide.line("SMA 14", ta.sma(close, 14), { color: "#2962ff" });
rapide.line("SMA 50", ta.sma(close, 50), { color: "#ff9800" });
rapide.fillBetween("SMA 14", "SMA 50", { above: "#26a69a", below: "#ef5350", opacity: 0.2 });`,
      },
      {
        signature: "…​.profile(name, values, prices, options?)",
        keywords: [".profile"],
        purpose:
          "A horizontal profile — market profile, volume profile: how much happened at each PRICE LEVEL, regardless of time. It is not a time series: it is computed once over a price range and has no bar to attach to.",
        params: [
          "name — the profile's name.",
          "values — the weight of each level (volume, time spent…).",
          "prices — the price levels, aligned with values.",
          "options.color / options.lineWidth — appearance of the bars.",
          "options.headroom — the fraction of the pane's width the profile leaves free, so it does not touch the edge.",
        ],
        returns: "nothing.",
        caveat: "values and prices must have the same length. Use it in a pane docked to the left or right (dock).",
      },
      {
        signature: "…​.heatmap(name, cells, options)",
        keywords: [".heatmap"],
        purpose:
          "A time × price field: one column per bar, one cell per level, the colour giving the intensity. It is the shape of a liquidity map — the order book drawn over time — and more generally of anything that has a value at a price AND at a bar. Unlike every other plotting method, a cell is not a value AT a bar but a value at a (bar, price) pair: so you pass a whole column on each call, not a number.",
        params: [
          "name — the field's name.",
          "cells — this bar's column: an array of { price, value }. A cell with a zero or negative value is ignored: it is not a cell but the absence of one.",
          "options.bucket — the height of a cell in price units. REQUIRED and deliberately not inferred: only the script knows what a level is for this instrument, and a grid derived from the data would change height as soon as the feed skips a price.",
          "options.max — the value painted in the hottest colour. Without it, the strongest cell of the whole run sets the scale — which is right for reading one symbol and wrong as soon as you compare two.",
          "options.colors — the ramp, from coldest to hottest. Without it, the depth ramp: near black, blue, cyan, yellow, red.",
          "options.opacity — 0 to 1, 0.85 by default. Below 1, the candles stay readable through it, which is the whole reason the map sits UNDER the price rather than in its place.",
        ],
        returns: "nothing.",
        caveat:
          "Call it on every bar, like a line: columns accumulate in order of arrival. The field is drawn before the candles — it is a background, not a curtain — and it is rasterised once into an image and then resized, so moving or zooming the chart never recomputes it.",
        example: `const cellules = book.levels().map((n) => ({ price: n.price, value: n.size }));
plot.overlay("BOOKMAP").heatmap("Liquidité", cellules, { bucket: 0.05 });`,
      },
      {
        signature: "plot.signal(arg)",
        keywords: ["plot.signal"],
        purpose:
          "A marker at the current bar: this is how an indicator says “here”. The most common form of one-off annotation.",
        params: [
          'arg — either a short string ("BUY", "SELL", "achat"…), or an object { type, price, color, shape, icon, text } to choose the anchor price, the colour, the shape and the label.',
          `arg.icon — a kit marker icon drawn above the point instead of the arrow: ${MARKER_ICON_IDS}. An unknown name is ignored (the arrow stays).`,
        ],
        returns: "nothing.",
        example: `if (croisement) plot.signal("achat");
plot.signal({ type: "SELL", price: market.high(0), text: "divergence" });
plot.signal({ price: market.low(0), icon: "rocket", color: "#26a69a" });`,
      },
      {
        signature: "plot.point(value, options?)",
        keywords: ["plot.point"],
        purpose: "A point at a chosen price, at the current bar. Like signal, but when the LEVEL matters rather than the event.",
        params: [
          "value — the price at which to place the point.",
          "options.color / options.shape / options.text — appearance and label.",
          "options.icon — a kit marker icon instead of the pin (same names as for plot.signal: \"rocket\", \"star-filled\", \"bell\", \"triangle-up\"…).",
        ],
        returns: "nothing.",
      },
      {
        signature: "plot.horizontal(price, options?)",
        keywords: ["plot.horizontal"],
        purpose: "A horizontal line across the full width, at a given price: a support, a resistance, a target.",
        params: ["price — the price.", "options.color — CSS colour."],
        returns: "nothing.",
      },
      {
        signature: "plot.vertical(options?)",
        keywords: ["plot.vertical"],
        purpose: "A vertical line at the current bar: marks a moment rather than a level — an announcement, a regime change.",
        params: ["options.color — CSS colour."],
        returns: "nothing.",
      },
      {
        signature: "plot.table(rows, options?)",
        keywords: ["plot.table"],
        purpose:
          "A table placed in a corner of the chart. Neither a series nor a marker: a summary display, replaced on every run rather than accumulated.",
        params: [
          "rows — the table rows, each with its cells and optionally a colour.",
          "options.title — a title.",
          "options.columns — the column headers.",
          "options.position — which corner to anchor it to.",
        ],
        returns: "nothing.",
      },
      {
        signature: "plot.xy(name, x, y, options?)",
        keywords: ["plot.xy"],
        purpose:
          "An X/Y chart independent of the bar-by-bar replay: you pass it two whole arrays. It is the form for a scatter plot or a relationship between two quantities, which the time axis cannot show.",
        params: [
          "name — the chart's name.",
          "x — the x values.",
          "y — the y values, aligned with x.",
          'options.draw — "line" or "scatter".',
          "options.color / options.title / options.xLabel / options.yLabel — appearance and labels.",
        ],
        returns: "nothing.",
        example: `plot.xy("Rendement vs volume", volumes, rendements, { draw: "scatter" });`,
      },
      {
        signature: "plot.candleColor(color, options?)",
        keywords: ["plot.candleColor", "candleColor", "barcolor", "couleur des bougies", "colorer les bougies"],
        purpose:
          "Colours the CURRENT candle — the equivalent of barcolor in Pine Script. This is how an indicator applies a business rule to the candles themselves: “a candle that gained more than 0.3 % in bright green”, “high-volume candles in blue”. The script runs once per candle: a call colours that pass's candle, and a candle you don't colour keeps its usual colours. The last call on a given candle wins, so there is no need to guard it with bar.isNew(): the current candle changes colour live when its condition changes.",
        params: [
          "color — the CSS colour of the body (\"#00c853\", \"orange\", \"rgba(…)\"). null clears the colour set earlier on this candle by the same script.",
          "options.wick — the wick colour; missing: the body's.",
          "options.border — the body border colour; missing: the body's.",
        ],
        returns: "nothing.",
        caveat:
          "Priority: the “Conditional style” rules in the chart settings (Candles tab) take precedence over the script — a candle coloured by an active rule keeps the rule's colour. Between two scripts, the last one added wins. Applies to Candles, Heikin Ashi and Bars modes; in Line mode the coloured candle becomes a point of that colour on the line; Renko and Line Break are not affected. Closing the script's pane (or disabling it) gives the candles back their colours.",
        example: `const variation = (market.close(0) - market.open(0)) / market.open(0) * 100;
if (variation > 0.3) plot.candleColor("#00c853");
else if (variation < -0.3) plot.candleColor("#d50000", { wick: "#7f0000" });`,
      },
    ]),
    d("plotOverlay"),
    d("plotSignal"),
    c(`// One pane, one band, one marker — the most common trio.
const closes = market.series("close", 60);
const b = ta.bollinger(closes, 20, 2);
if (b !== null) {
  plot.overlay("Bollinger").band("BB", b.upper, b.lower, { color: "#3b7dd8" });
  if (market.close(0) > b.upper) plot.signal({ type: "SELL", text: "au-dessus de la bande" });
}
plot.pane("RSI").line("RSI", ta.rsi(closes, 14));`),
  ],
};
