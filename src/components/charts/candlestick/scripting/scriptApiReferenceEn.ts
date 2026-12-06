/** English mirror of `SCRIPT_API_REFERENCE` (`scriptApiReference.ts`): same sections, same order, same ids, and
 *  inside each section exactly the same blocks (kind, order, keywords, diagram keys). Code samples are identical
 *  to the French ones except for their comments. The French source stays the reference: a change there must be
 *  carried over here (checked by the scripting docs coverage test). */
import { t, c, l, d, h, type ScriptReferenceSection } from "./apiReference/blocks";
import { MARKET_SECTION_EN } from "./apiReference/en/market";
import { CHART_SECTION_EN, STRATEGY_SECTION_EN } from "./apiReference/en/chartStrategy";
import { PLOT_SECTION_EN } from "./apiReference/en/plot";
import { COMPANY_SECTION_EN, STATE_SECTION_EN, BAR_SECTION_EN, ALERT_SECTION_EN } from "./apiReference/en/companyStateBarAlert";
import { BOOK_SECTION_EN, TAPE_SECTION_EN } from "./apiReference/en/bookTape";
import { REPORT_SECTION_EN, AI_SECTION_EN } from "./apiReference/en/reportAi";
import { MATH_SECTION_EN } from "./apiReference/en/math";
import { FORMAT_SECTION_EN } from "./apiReference/en/format";
import { TA_SECTION_EN } from "./apiReference/en/ta";

export const SCRIPT_API_REFERENCE_EN: ScriptReferenceSection[] = [
  {
    id: "keywords",
    title: "Available keywords",
    group: "Getting started",
    blocks: [],
  },
  {
    id: "tutorial",
    title: "Tutorial",
    group: "Getting started",
    blocks: [
      t(
        "This tutorial builds two complete indicators from scratch — step by step, as if someone were explaining it next to you. Every step below can be edited and run directly: the code runs automatically as soon as you reach a step, against a small demo dataset, and the chart right beside it updates live — change it, click “Run”, look at the result, then move on to the next step. Every function used here is explained again in detail, with its own diagram, in its dedicated section further down — this tutorial is the common thread, not the exhaustive reference. Start here: it is the fastest way to understand how everything fits together."
      ),
    ],
  },
  {
    id: "overview",
    title: "Overview",
    group: "Getting started",
    blocks: [
      t(
        "A script is a JavaScript program that runs once per candle, from the start to the end of the visible history, exactly like a built-in indicator (RSI, MACD…) — except that you write its logic yourself. It can read the price and the indicators already on the chart, draw its own lines and signals, remember a state from one candle to the next, and fire alerts."
      ),
      d("replay"),
      t(
        "In practice, the engine replays the whole visible history candle by candle, from the oldest to the most recent: at each step, it re-runs your entire code with “the current candle” pointing at that candle, a bit like reading a diary day by day instead of jumping straight to the last page. It is this replay, not a global calculation over the whole array at once, that guarantees a script can never accidentally look at a candle beyond the current one."
      ),
      t("Three structural guarantees, whatever script you write:"),
      l([
        "No look-ahead — at candle i, no API function can ever return a value from a candle after i. This is not an after-the-fact check: it is structurally impossible, the functions simply have no access to future data.",
        "Guaranteed synchronization — market.close(0), chart.indicator(\"rsi\").value(0) and any other access to \"the current candle\" always point at exactly the same candle, whatever the order of the calls.",
        "Isolated sandbox — the script runs in a separate Web Worker, with no network access (fetch, XMLHttpRequest, WebSocket…), no access to browser storage (indexedDB, caches), and no way to reach the host application's internal code or data.",
      ]),
      t(
        "Once saved, a script re-runs automatically on every new candle (full replay, with a short debounce) — no need to click “Run” on every tick of a live market."
      ),
      t(
        "Each enabled script runs in its own Web Worker, independently of the others: a failing or slow script affects neither the other active scripts nor the rendering of the chart itself. In a workspace with several charts, a script picks a single target chart (see “Target” in the toolbar) — it only ever reads and affects that one, never the other panes open at the same time."
      ),
    ],
  },
  {
    id: "editor",
    title: "The editor",
    group: "Getting started",
    blocks: [
      t(
        "The code shown in the editor is a draft, separate from the code actually saved on the script until you click “Save”."
      ),
      l([
        "Run — runs the current draft as is, even unsaved. This is what lets you test a change before committing to it.",
        "Run cell (Shift+Enter) — runs only part of the script at a time, see “Cell mode” below.",
        "Stop — immediately interrupts a running execution (useful for an infinite loop) by terminating the underlying Worker, instead of waiting for it to finish on its own.",
        "Save — commits the draft as the script's official code (passed on to the host application).",
        "Reset — discards the draft and goes back to the last saved code.",
        "Format — lightly re-indents the code (not a full Prettier-style formatting).",
      ]),
      t(
        "If execution exceeds a time limit (8 seconds for a full replay, 1.5 seconds for a simple live re-evaluation), it is automatically interrupted and a timeout error is shown — this is the safety net against an infinite loop that a clumsy script might contain."
      ),
      t("Any error (syntax or runtime) is shown under the editor with its message and, when the JavaScript engine allows it, the exact line number."),
      h("Cell mode — run one block at a time (Jupyter-style)"),
      t(
        "@block at the start of a line delimits a “cell”; whatever follows on the same line is its title, free text. A thin border marks each cell, and the one containing the cursor is slightly tinted — instant visual orientation, without clicking anything. Like @description, it is a keyword read from the script text and removed before compiling, not JavaScript."
      ),
      c(
        `@block Étape 1 — les données de base
const closes = market.series("close", 20);
const sma = math.sma(closes, 20);

@block Étape 2 — le tracé
plot.overlay("SMA 20").line("SMA 20", sma ?? market.close(0));`
      ),
      t(
        "Shift+Enter (or the “Run cell” button) runs the code from the very start of the file to the end of the cell containing the cursor — not that cell alone. This is a deliberate difference from a real Jupyter notebook: this engine keeps no variables between two runs (state.* itself starts from scratch on every full run, see state.* below), so an isolated cell reading a variable defined higher up would fail immediately. “From the start up to here” reproduces exactly how a notebook is really used (you run its cells in order, top to bottom) without relying on a mechanism this engine does not have — write your script cell by cell, pressing Shift+Enter at each step to see its effect on the chart immediately, exactly as in Jupyter."
      ),
      t(
        "A small ▶ button appears directly on the active cell — clicking it does exactly the same as Shift+Enter, without having to aim for the “Run cell” button in the toolbar. Right below the cell, its own result is shown: the console.log text, the value of the cell's very last expression if it is neither assigned to a variable nor already displayed otherwise (exactly as a real notebook auto-displays the result of a cell ending with a bare expression), and a chart if the cell contains a call to plot.xy (see plot.* below). See the “Notebook mode” tutorial above for a step-by-step example."
      ),
      h("No-code mode — the script as connected blocks"),
      t(
        "The “Code / No-code” switch at the top of the toolbar shows the same script in two ways. In no-code, each @block cell becomes a box on a canvas: you drag a block from the palette on the left, connect boxes by dragging from one box's output point to another's input point, click a box to edit its code in the editor below, and each box's ▶ runs it."
      ),
      t(
        "It is not a second format: both views read and write the same text, and you can switch at any time, even mid-typing. What makes this possible is that everything the diagram knows is written on the @block line itself — an id, a position at x y, and the blocks it depends on with after. The keyword therefore keeps exactly its original form: @block Title stays valid, and a script written before no-code mode existed opens in it as is, as a chain."
      ),
      c(
        `@block(prix at 40 120) Charger les prix
const prix = market.close(0);

@block(moyenne at 340 120) Moyenne mobile
const sma = ta.sma(market.series("close", 60), 20);

// “after” is only needed when the intended order is not the writing order:
// without it, a block simply follows the one written just before.
@block(signal at 640 120 after moyenne prix) Signal
if (bar.isNew() && prix > sma) plot.signal("BUY");`
      ),
      t(
        "An arrow means “runs after”, not “sends its data to”. Blocks are the cells of a single script and share one scope: an arrow from A to B says that B may use what A declared, and sets the order accordingly. A block's ▶ therefore runs that block and everything it depends on, in order — the same rule as Shift+Enter in code mode, generalized to the graph."
      ),
      t(
        "The dashed “Preamble” box groups everything before the first @block: @indicator, @description, imports, new Variable(...) declarations. It runs before all blocks, cannot be deleted and does not need to be connected — which is why it stays in place instead of moving. Deleting a block in the middle of a chain connects its children to its parents: the chain closes up instead of breaking."
      ),
      h("Several files in one script"),
      t(
        "A script does not have to fit in a single file. The bar just above the code gives one tab per file: “Main” is the one that runs, the + button creates a new one, double-clicking a tab renames it and the cross deletes it. Files are saved with the script and travel with it."
      ),
      t(
        "A file is used with JavaScript module syntax: export in the file that provides, import in the one that consumes. A file's name is what follows ./ in the import — ./outils, outils and outils.js all refer to the file named outils."
      ),
      c(
        `import { Tracker } from "./outils";

const suivi = state.get("suivi") ?? new Tracker(20);
state.set("suivi", suivi);
plot.overlay("Plus haut").line("max", suivi.pousser(market.close(0)));`
      ),
      c(
        `// ./outils — a separate tab in the editor
export class Tracker {
  constructor(taille) {
    this.taille = taille;
    this.max = -Infinity;
  }

  pousser(valeur) {
    this.max = Math.max(this.max, valeur);
    return this.max;
  }
}`
      ),
      t(
        "The important rule fits in one sentence: the main file is re-run once per candle, imported files are evaluated only once per run. An instance created in an imported file therefore lives through the whole history, whereas a new written in the main file would start from scratch on every candle — which is why the example above stores its instance in state."
      ),
      l([
        "Accepted forms — import x from \"./f\", import { a, b as c } from \"./f\", import * as ns from \"./f\", import \"./f\" (for its side effect only), export const/let/var/function/class, export default, export { a, b as c }.",
        "export * from \"./f\" is rejected: re-exporting every name of a file requires knowing what it exports, which is only known once it has run. Re-export the names one by one.",
        "Two files importing each other are reported as a circular import instead of returning half-built exports.",
        "new Variable(...) works in any file: the setting appears in the same parameters window, whichever file declares it.",
        "An error's line numbers stay those of the file where it happened — the internal rewriting of import/export preserves the line layout.",
      ]),
    ],
  },
  {
    id: "script-meta",
    title: "Describing and configuring a script",
    group: "Getting started",
    blocks: [
      t(
        "Five keywords are not part of the executed API: they are read from the script text itself, before anything runs. @indicator, @strategy or @quant says what the script is, @description documents it, new Variable(...) exposes its settings, and @block splits it into cells (see “The editor” above). All of them are removed from the code before compiling — none exists at runtime."
      ),
      h("@indicator / @strategy / @quant — what the script is", ["@indicator", "@strategy"]),
      t(
        "A script is one of the three, declared on its own line, usually at the very top. @indicator draws on the chart: lines, bands, markers. @strategy does the same and also takes positions, which are replayed on a simulated account and read in a dedicated panel docked under the candles. @quant draws nothing at all."
      ),
      c(
        `@indicator
plot.overlay("SMA").line("SMA", math.sma(market.series("close", 20), 20));`
      ),
      c(
        `@strategy
if (market.close(0) > market.close(1)) strategy.long("Deux hausses");`
      ),
      t(
        "It is not a label: this decorator is what grants — or denies — access to strategy.*. An @indicator script simply does not have that object, and calling it fails by naming what is missing, instead of silently opening a position nobody asked for. A script that declares nothing is an indicator: that is what every script written before these decorators existed was, and what the vast majority of them remain. Declaring several is a contradiction, reported as such in the editor."
      ),
      h("@quant — an analysis that does not draw", ["@quant"]),
      t(
        "An @quant analysis has neither pane nor overlay: it produces nothing on the chart, and plot.* is not available in it — the editor reports it before running, and calling it fails by naming what to do instead. What it returns with return is its entire result."
      ),
      t(
        "It also does not run once per candle but once per symbol, positioned on each symbol's last candle — market.* therefore sees the whole history at once. Symbols are declared in parentheses; without a list, the analysis runs on the chart's symbol. Other symbols' candles come from the application (quantData prop): this library has no data source, and a symbol without data comes back with its own “no data” row instead of failing the whole analysis."
      ),
      c(
        `@quant(AAPL, MSFT, NVDA)
const closes = market.series("close", 260);
const last = closes[closes.length - 1];
return { cours: last, "plus haut": Math.max(...closes) };`
      ),
      t(
        "The result is shown in the editor, next to the code, one section per symbol. An analysis can be long and its answer is a dated finding, not a live reading: each calculation can therefore be saved and read again later without being redone, from the same section."
      ),
      h("@report — writing a document", ["@report"]),
      t(
        "An @report draws nothing either, and returns nothing: it writes a document. It runs once, positioned on the last candle — market.* and company.* therefore see the whole history — and each call to report.* adds a section, in the order it will be read."
      ),
      t(
        "Seven blocks, and no more: a title, subheadings, text, a grid of key figures, a table, a small drawn series, and a box to conclude. That is what a report contains; everything else is written out in words. The document is shown next to the code and exports to PDF — the browser does the printing, so the text stays selectable and the pagination is the real one."
      ),
      c(
        `@report
report.title("Analyse fondamentale", { symbol: market.symbol() });
report.metrics([{ label: "Chiffre d'affaires", value: company.value("totalRevenue") }]);
report.table(["Exercice", "CA"], [["N", company.value("totalRevenue")]]);
report.callout("positive", "Rentabilité élevée", "Le ROIC dépasse 20 % depuis quatre ans.");`
      ),
      h("ai.* — in a script", []),
      t(
        "An @quant and an @report can query a model and wait for its answer — it is the only sandbox call that leaves the worker. See the ai.* section for the three functions, their parameters and their pitfalls."
      ),
      h("@description — documenting the script", ["@description"]),
      t(
        "Written at the very top of the script, @description \"…\" gives the text shown when clicking the small “?” circle in the header of a pane produced by this script. A script declares only one."
      ),
      c(
        `@description "///Mon indicateur///
Un paragraphe d'explication. Une ligne seule passe à la ligne,
une ligne vide ouvre un nouveau paragraphe.

//Un sous-titre//
**gras**, *italique*, __souligné__, --rayé--.
"`
      ),
      t("The accepted markup, deliberately limited to six marks:"),
      l([
        "///title/// — a large title.",
        "//subtitle// — a subtitle.",
        "**text** — bold.",
        "*text* — italic.",
        "__text__ — underlined.",
        "--text-- — strikethrough.",
      ]),
      t(
        "A blank line separates two paragraphs; a single line break stays in the same paragraph. This is not Markdown and the text is never interpreted as HTML: only these six marks produce anything, everything else is shown as is."
      ),
      h("new Variable — exposing a setting", ["Variable"]),
      t(
        "A constant declared with new Variable(type, default value) appears as an adjustable field in two places: the editor's “Parameters” panel, and the “Inputs” tab of the settings window of each pane produced by the script. Changing a value re-runs the script on its own — no need to click “Run” again."
      ),
      c(
        `const ATR_MULT = new Variable("number", 3.0, { description: "Largeur du noyau, en multiples d'ATR.", min: 0.1, max: 10 });
const PALIERS = new Variable("Array[number]", [0.5, 1, 2]);
const COULEUR = new Variable("color", "#3b82f6");
const AFFICHER_SIGNAUX = new Variable("boolean", true);

// The variable is used like the constant it is:
const highs = market.series("high", 14);
const lows = market.series("low", 14);
const closes = market.series("close", 14);
const bandwidth = (ta.atr(highs, lows, closes, 14) ?? 1) * ATR_MULT;
if (AFFICHER_SIGNAUX) plot.signal("BUY");`
      ),
      t("The six available types, and what the default value must be:"),
      l([
        '"number" — a number, negative allowed. Number field.',
        '"string" — a text in quotes. Text field.',
        '"boolean" — true or false, without quotes. Checkbox.',
        '"color" — a hexadecimal color, #rrggbb or #rgb. Color picker.',
        '"Array[number]" — an array of numbers, for example [1, 2, 3].',
        '"Array[string]" — an array of texts, for example ["a", "b"].',
      ]),
      t(
        "The third argument is optional: { description: \"…\" }, whose text is shown under the matching field, and — only for \"number\" — { min, max }, which bound both the field (its +/- buttons stop at the limit, a value typed out of range is brought back inside) and the default value itself. All three combine freely: { description: \"…\", min: 0, max: 100 }."
      ),
      t("Rules, reported as errors directly in the editor, before even running:"),
      l([
        "The declaration must be a const. let and var are rejected — a setting does not change along the way.",
        'The default value must match the declared type: new Variable("string", 5) is an error, new Variable("string", "5") is not.',
        "min/max only apply to a \"number\" — setting them on another type is an error, as is min greater than max or a default value outside that range.",
        "A declared variable can no longer be reassigned elsewhere in the script — neither with =, nor +=, nor ++ or --. Its value is changed in the settings, not in the code.",
      ]),
      t(
        "At runtime, each new Variable(...) is replaced by the effective value — the one from the settings, or the one written in the code if it was never changed. The variable is therefore a genuine ordinary JavaScript constant: it is used directly in a calculation, with no .value or anything to unwrap."
      ),
      h("DEBOUNCE_MS — pacing live ticks", ["DEBOUNCE_MS"]),
      t(
        "DEBOUNCE_MS is the only name the engine reads itself, instead of merely substituting it into the code like everything else: it sets the debounce delay before a recalculation triggered by a live market tick on the candle still forming. Without a declaration, this delay is 300 ms for every script."
      ),
      c(`const DEBOUNCE_MS = new Variable("number", 0, { min: 0 });
// With 0, the script re-runs on every live tick, without debounce.`),
      t(
        "No effect on replay or on the arrival of a new candle, which always re-run the script immediately whatever this value — only a real tick with neither a new candle nor a replay move goes through this delay."
      ),
    ],
  },
  MARKET_SECTION_EN,
  CHART_SECTION_EN,
  PLOT_SECTION_EN,
  STRATEGY_SECTION_EN,
  COMPANY_SECTION_EN,
  REPORT_SECTION_EN,
  AI_SECTION_EN,
  STATE_SECTION_EN,
  ALERT_SECTION_EN,
  BAR_SECTION_EN,
  BOOK_SECTION_EN,
  TAPE_SECTION_EN,
  MATH_SECTION_EN,
  FORMAT_SECTION_EN,
  TA_SECTION_EN,
  {
    id: "console",
    title: "console.log",
    group: "Utility functions",
    blocks: [
      t("console.log(...) works normally and is shown in the editor console, under the chart — handy for debugging a script while writing it. Other console methods are not captured."),
    ],
  },
  {
    id: "security",
    title: "Security and limits",
    group: "Reference",
    blocks: [
      l([
        "No network access — fetch, XMLHttpRequest, WebSocket, importScripts and navigator.sendBeacon are blocked and throw an explicit error if a script tries to call them.",
        "No access to browser storage — indexedDB and the Cache API are blocked the same way.",
        "No sub-Worker — a script cannot create its own Worker (which would have been a way around the restrictions above).",
        "Neither eval nor Function — the two other routes to code that appears nowhere in the script text are blocked too.",
        "No access to the host application's variables or code — the script receives only the APIs documented here, nothing else.",
        "Execution time limit — 8 seconds for a full replay, 1.5 seconds for a real-time tick; beyond that, execution is forcibly interrupted.",
        "market.series() is capped at 5000 points, whatever length is requested.",
        "plot.xy() and pane.profile() are capped at 2000 points each — beyond that, silently truncated rather than rejected.",
        "plot.table() is capped at 50 rows and 200 characters per cell — beyond that, silently truncated rather than rejected.",
        "The live-tick debounce (DEBOUNCE_MS, see above) defaults to 300 ms for any script that does not declare it.",
      ]),
      t("Math, Date, JSON, Array, Map and Set remain fully usable — they are pure computation building blocks, with no risk."),
      h("Common errors"),
      t("What the editor shows exactly when something goes wrong, to recognize each case:"),
      l([
        "“Le script a dépassé le délai d'exécution autorisé et a été arrêté.” (the script exceeded the allowed execution time and was stopped) — the script is too slow (a loop running too long, a heavy calculation re-run on every candle), not a syntax error. See the limits above.",
        '“"fetch" n\'est pas accessible depuis un script.” (“fetch” is not accessible from a script; or XMLHttpRequest/WebSocket/importScripts/Worker/indexedDB/caches/Notification/postMessage/Function/eval depending on what was called) — one of the security restrictions above, not a bug in the script.',
        "A syntax error (before the first run even starts) never has a line number, on any engine — only the message is available for that one.",
        "On Safari/WebKit, no error occurring *during* execution gives a line number either, whatever the error — only the message does. Chrome and Firefox provide one in most cases.",
      ]),
    ],
  },
  {
    id: "examples",
    title: "Examples",
    group: "Reference",
    // Whole-section override, same as the French source: ScriptExamplesSection.tsx renders the examples.
    blocks: [],
  },
];
