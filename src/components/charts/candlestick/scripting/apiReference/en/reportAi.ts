import { fnsEn, t, c, type ScriptReferenceSection } from "../blocks";

/** `report.*` and `ai.*` — English counterpart of `../reportAi.ts`. It mirrors the French file block for block (same
 *  ids, keywords, signatures, code): keep both in step when either changes. */
export const REPORT_SECTION_EN: ScriptReferenceSection = {
  id: "report",
  title: "report.*",
  group: "Script API",
  blocks: [
    t(
      "Only available in a script that declared @report. A report draws nothing and returns nothing: it WRITES A DOCUMENT, section after section, in the order they will be read. It runs only once, positioned on the last bar — so market.* and company.* see the whole history at once."
    ),
    t(
      "Seven blocks, and no more. That is what a report contains: a title, headings, text, a grid of key figures, a table, a small drawn series, and a callout to conclude. Everything else is spelled out in words — each extra form would be one more thing that the panel, the printed page and the model would all have to understand the same way."
    ),
    t(
      "The document is shown next to the code and exports to PDF. The browser does the printing: the text stays selectable and the pagination is real, not an image."
    ),
    ...fnsEn([
      {
        signature: "report.title(title, options?)",
        keywords: ["report.title"],
        purpose:
          "Names the report. Called several times, the last call wins — so a script that computes its title from the data it has just read does not need to know it in advance.",
        params: [
          "title — the document title.",
          "options.subtitle — a line under the title: the period covered, the kind of analysis.",
          "options.symbol — the symbol the report is about, shown next to the generation date.",
        ],
        returns: "nothing.",
        example: `report.title("Analyse fondamentale", { subtitle: "Quatre exercices", symbol: market.symbol() });`,
      },
      {
        signature: "report.heading(text, options?)",
        keywords: ["report.heading"],
        purpose: "Opens a section. This is what gives the document its structure, and the reader something to hold on to.",
        params: ["text — the heading.", "options.level — 2 (default) for a section, 3 for a subsection."],
        returns: "nothing.",
      },
      {
        signature: "report.text(text)",
        keywords: ["report.text"],
        purpose:
          "A paragraph. This is where you say what the numbers don't: why a change matters, what is missing, what you are unsure about.",
        params: ["text — the paragraph."],
        returns: "nothing.",
      },
      {
        signature: "report.metrics(metrics)",
        keywords: ["report.metrics"],
        purpose:
          "A grid of key figures — what a reader looks at before reading anything. Put it at the top rather than in the middle of the text.",
        params: [
          "metrics — an array of objects { label, value, note?, tone? }.",
          "label — the name of the measure.",
          "value — its value, ALREADY FORMATTED: the script decides units and decimals, the report rounds nothing behind your back.",
          "note — a detail under the value: a comparison, a reference date.",
          'tone — "up", "down" or "neutral" (default): colours the value.',
        ],
        returns: "nothing. Beyond 24 entries, the extra ones are ignored — it would no longer be a grid of key figures.",
        example: `report.metrics([
  { label: "Chiffre d'affaires", value: "138 Md", tone: "up" },
  { label: "ROIC", value: "27,3 %", note: "vs 21,4 % il y a quatre ans" },
]);`,
      },
      {
        signature: "report.table(columns, rows, options?)",
        keywords: ["report.table"],
        purpose: "A table of figures. The form to prefer as soon as you compare several periods or several line items.",
        params: [
          "columns — the headers, in order.",
          "rows — an array of rows, each row being an array of cells aligned with columns. A cell can be a string, a number, or null for missing data (shown as “—”).",
          "options.title — a title above the table: the unit, the scope.",
        ],
        returns: "nothing. Beyond 400 rows, the extra ones are ignored.",
        example: `report.table(
  ["Exercice", "CA", "Résultat net"],
  [["N-1", 121, 27], ["N", 138, 32]],
  { title: "En milliards" }
);`,
      },
      {
        signature: "report.series(title, labels, values, options?)",
        keywords: ["report.series"],
        purpose:
          "A small drawn series — revenue over eight years, CAPEX over four. It is not a full chart: a report is meant to be read, and a reader who wants to explore a series has the chart for that.",
        params: [
          "title — what the series represents.",
          "labels — the axis labels, in order.",
          "values — the values, aligned with labels. null for a missing point.",
          "options.unit — the unit, shown next to the last value.",
        ],
        returns: "nothing. Beyond 400 points, the extra ones are ignored.",
        example: `report.series("CAPEX", ["N-3", "N-2", "N-1", "N"], [7.0, 8.2, 9.1, 10.4], { unit: "Md" });`,
      },
      {
        signature: "report.callout(tone, title, text)",
        keywords: ["report.callout"],
        purpose:
          "A box set apart: the only place where a report is allowed to CONCLUDE rather than report. Keep it for judgement, not for one more fact.",
        params: [
          'tone — "positive", "negative" or "neutral": colours the box.',
          "title — the conclusion in a few words.",
          "text — what justifies it.",
        ],
        returns: "nothing.",
        example: `report.callout("positive", "Rentabilité durablement élevée",
  "Un ROIC au-dessus de 20 % pendant quatre ans sans dilution est le signe d'une barrière à l'entrée.");`,
      },
    ]),
  ],
};

export const AI_SECTION_EN: ScriptReferenceSection = {
  id: "ai",
  title: "ai.*",
  group: "Script API",
  blocks: [
    t(
      "The only call in the whole sandbox that leaves the worker. The script asks a question, the main window passes it on to the model configured by the application (the chart's ai prop), and returns the answer. The worker never sees a key and never opens a connection: a string goes out, a string comes back."
    ),
    t(
      "It has to be awaited, which is why ai.* only exists in a @quant or a @report: those run only once. An @indicator or a @strategy runs once per candle — waiting for a network response on every candle would no longer be a replay. The editor flags it before running."
    ),
    t(
      "A question that fails — no engine configured, refused by the provider — throws an ordinary error, to be caught with try/catch: a report that asks the model about a side point should not die because that point went unanswered. And the script's time limit keeps running while waiting: a slow answer is still a slow run."
    ),
    ...fnsEn([
      {
        signature: "await ai.ask(prompt, options?)",
        keywords: ["ai.ask"],
        purpose: "Asks a question and waits for the text answer.",
        params: [
          "prompt — the question.",
          "options.search — when true, turns on the provider's web search for this question. False by default: a search the author did not ask for is a cost they did not plan for.",
          "options.system — replaces the default role instructions, if you want to frame the answer differently.",
        ],
        returns: "a promise of a string. Throws if no engine is configured or if the provider refuses.",
        example: `const resume = await ai.ask("Résume l'activité de " + market.symbol() + " en trois phrases.");
report.text(resume);`,
      },
      {
        signature: "await ai.search(query)",
        keywords: ["ai.search"],
        purpose:
          "A question that needs the web. Exact shorthand for ai.ask(query, { search: true }) — it exists because “search the internet” is an intent in its own right and reads better as a verb.",
        params: ["query — what you are looking for."],
        returns: "a promise of a string.",
        example: `const actus = await ai.search("résultats trimestriels " + market.symbol());`,
        caveat:
          "Only has an effect if the application has enabled the provider's tools (the ai.serverTools prop). Otherwise the question goes out without a search.",
      },
      {
        signature: "await ai.json(prompt, options?)",
        keywords: ["ai.json"],
        purpose:
          "Asks for a structure rather than text, and parses it. Useful when the answer must feed a calculation or a table rather than a paragraph.",
        params: ["prompt — the question, stating the expected shape.", "options.search / options.system — as for ask."],
        returns:
          "a promise of the parsed value, or null if the answer was not valid JSON. The code fence a model often wraps JSON in is removed automatically.",
        example: `const note = await ai.json("Note la solidité du bilan sur 10. Réponds au format { note, raison }.");
if (note !== null) report.metrics([{ label: "Solidité", value: String(note.note) + "/10", note: note.raison }]);`,
        caveat: "Returns null rather than throwing: a model that answered in prose did answer, just not in the requested shape.",
      },
    ]),
    c(`@report
// The three forms, in a report.
const resume = await ai.ask("Résume l'activité en trois phrases.");
const actus = await ai.search("actualités récentes " + market.symbol());
const note = await ai.json("Note la solidité du bilan sur 10, format { note, raison }.");`),
  ],
};
