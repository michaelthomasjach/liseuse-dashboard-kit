/** English counterpart of `../format.ts` (`format.*`). Mirrors the French file block for block: same section id,
 *  same block kinds and order, same keywords, signatures and code. Keep both in step. */
import { fnsEn, t, type ScriptReferenceSection } from "../blocks";

export const FORMAT_SECTION_EN: ScriptReferenceSection = {
  id: "format",
  title: "format.*",
  group: "Utility functions",
  blocks: [
    t(
      "Writes a number into a text — a label, a plot.table cell, an alert message, a console.log — with the same rules as the chart's axes and legends: the number as is below 10,000, then k (thousands), M (millions), B (billions, never G), T (trillions), with at most three significant digits and no useless zeros. 100 → 100 · 1000 → 1000 · 10000 → 10k · 100000 → 100k · 1000000 → 1M · 1000000000 → 1B · 10100000000 → 10.1B · −200000000 → −200M."
    ),
    t(
      "These functions return text and draw nothing. To choose the value format of a whole pane (its axis, its badges, its legend), use the format option of plot.pane."
    ),
    ...fnsEn([
      {
        signature: "format.compact(value, decimals?)",
        keywords: ["format.compact"],
        purpose: "The chart's compact notation: the number as is below 10,000, k / M / B / T above.",
        params: ["value — the number to write.", "decimals — decimals for numbers below 10,000 (2 by default); no effect on 12.3k or 1.5B."],
        returns: "a text: “54.30”, “12.3k”, “1.95B”, “−200M”.",
        example: `const vol = market.volume(0);
plot.table([{ cells: ["Volume", format.compact(vol, 0)] }]);`,
      },
      {
        signature: "format.integer(value)",
        keywords: ["format.integer"],
        purpose: "Like format.compact, without decimals below 10,000: the right way to write a volume or a number of trades.",
        params: ["value — the number to write."],
        returns: "a text: “1235”, “160M”.",
      },
      {
        signature: "format.percent(value, decimals?)",
        keywords: ["format.percent"],
        purpose: "A value already expressed as a percentage, followed by “%”. Does not multiply by 100: pass 21.5 for 21.5%.",
        params: ["value — the percentage.", "decimals — decimals (2 by default)."],
        returns: "a text: “21.46%”, “−3.10%”.",
      },
      {
        signature: "format.number(value, format?)",
        keywords: ["format.number"],
        purpose: "With any format accepted by plot.pane(name, { format }): \"auto\", \"integer\", \"percent\", \"raw\" or { decimals, compact, prefix, suffix }.",
        params: ["value — the number to write.", "format — the format; omitted: \"auto\"."],
        returns: "a text: format.number(1.2e9, { prefix: \"$\" }) → “$1.2B”; format.number(3562067169, \"raw\") → “3562067169”.",
      },
    ]),
  ],
};
