/** English counterpart of `../companyStateBarAlert.ts` (`company.*`, `state.*`, `bar.*`, `alert`). Mirrors the French
 *  file block for block: same section ids, same block kinds and order, same keywords, signatures and code. Keep both
 *  in step. */
import { fnsEn, t, type ScriptReferenceSection } from "../blocks";

export const COMPANY_SECTION_EN: ScriptReferenceSection = {
  id: "company",
  title: "company.*",
  group: "Script API",
  blocks: [
    t(
      "What the company published, read at the bar being executed. It is the fundamental counterpart of market.*: same bounds, same offsets, same guarantee of never seeing the future."
    ),
    t(
      "This library has no data source of its own: everything readable here was provided by the application (the chart's fundamentals prop). A field it did not pass does not exist — hence company.fields(), to query before assuming."
    ),
    t(
      "Each publication is projected onto the bars as a step function: the value stays that of the last report until the next one, and is null before the first. This is exactly what the chart's fundamental panes show, so a script and a pane can never display two different figures for the same bar."
    ),
    ...fnsEn([
      {
        signature: "company.value(field, offset?)",
        keywords: ["company.value"],
        purpose:
          "A published metric, at the current bar or further back. This is how you read revenue, net income, margins, CAPEX, taxes, debt, ROIC — everything the application passed.",
        params: [
          "field — the metric's name, as returned by company.fields(): \"totalRevenue\", \"netIncome\", \"capex\", \"taxExpense\", \"returnOnInvestedCapital\"…",
          "offset — how many bars to go back. 0 (default) = the current bar. A negative offset returns null: the future cannot be read.",
        ],
        returns:
          "a number, or null — if the field was never provided, if the targeted bar precedes the first publication, or if the offset falls outside the history.",
        example: `const ca = company.value("totalRevenue");
const caIlYAUnAn = company.value("totalRevenue", 252);
const croissance = ca !== null && caIlYAUnAn ? (ca / caIlYAUnAn - 1) * 100 : null;`,
        caveat:
          "The offset is counted in BARS, not in fiscal years. “A year ago” depends on the timeframe and the length of the history: derive your offsets from market.series(\"close\").length rather than assuming 252 sessions.",
      },
      {
        signature: "company.fields()",
        keywords: ["company.fields"],
        purpose:
          "The metrics actually available for this symbol. An honest report starts by looking at them: it is the difference between saying “CAPEX was not reported” and showing a dash with no explanation.",
        params: [],
        returns: "an array of field names. Empty if the application passed no fundamental data.",
        example: `const dispo = company.fields();
if (!dispo.includes("capex")) report.text("CAPEX non communiqué par la source de données.");`,
      },
    ]),
  ],
};

export const STATE_SECTION_EN: ScriptReferenceSection = {
  id: "state",
  title: "state.*",
  group: "Script API",
  blocks: [
    t(
      "A script's memory from one bar to the next. The script is re-executed on every bar, in a fresh scope: an ordinary variable does not survive from one call to the next. state.* is the only place to keep what must persist — a counter, a position's entry price, the state of a state machine."
    ),
    t(
      "This memory lives for one complete run, from the first candle to the last. It starts from scratch on every new run: it is not a save, it is a replay accumulator."
    ),
    ...fnsEn([
      {
        signature: "state.get(key, defaultValue?)",
        keywords: ["state.get"],
        purpose: "Reads back what was stored on previous bars.",
        params: [
          "key — a name of your choice, unique within this script.",
          "defaultValue — what is returned if the key was never written. Saves you from testing for absence on every bar.",
        ],
        returns: "the value as it was written, or defaultValue, or undefined if no default was given.",
        example: `const barresDepuisSignal = state.get("depuis", 0);
state.set("depuis", barresDepuisSignal + 1);`,
      },
      {
        signature: "state.set(key, value)",
        keywords: ["state.set"],
        purpose: "Writes a value that the following bars will read back.",
        params: [
          "key — the name to read it back under.",
          "value — any value: number, string, boolean, object, array. It is kept as is, without copying.",
        ],
        returns: "nothing.",
        caveat:
          "The value is not copied: if you store an object and modify it afterwards, the following bars will see the change. Handy for an accumulator, surprising for a snapshot — store a copy if you meant to freeze it.",
      },
    ]),
  ],
};

export const BAR_SECTION_EN: ScriptReferenceSection = {
  id: "bar",
  title: "bar.*",
  group: "Script API",
  blocks: [
    t(
      "Where the run stands: is this a bar seen for the first time, a closed bar, a replay or real time. Three questions that decide whether an action should be taken now or wait."
    ),
    ...fnsEn([
      {
        signature: "bar.isNew()",
        keywords: ["bar.isNew"],
        purpose:
          "True on the first evaluation of a given bar. Useful to act only once per candle, when the same candle can be re-evaluated several times in real time.",
        params: [],
        returns: "a boolean.",
        example: `if (bar.isNew()) state.set("compteur", state.get("compteur", 0) + 1);`,
      },
      {
        signature: "bar.isClosed()",
        keywords: ["bar.isClosed"],
        purpose:
          "True when the current bar is complete. It is a strategy's safeguard: acting on a bar still forming means acting on a price that can still cross back over the threshold before the close.",
        params: [],
        returns:
          "a boolean. Always true if the application did not state that the market is open (lastCandleOpen prop) — the conservative choice: a script waiting for the close must not stay stuck for lack of information.",
        example: `if (bar.isClosed() && market.close(0) > seuil) strategy.long("cassure confirmée");`,
      },
      {
        signature: "bar.isRealtime()",
        keywords: ["bar.isRealtime"],
        purpose:
          "Tells the history replay apart from a re-run triggered by a new bar. Useful to fire an alert only on live data, without emitting hundreds of them while replaying two years of archives.",
        params: [],
        returns: "a boolean: false during a historical replay or a manual run, true on a live tick.",
        example: `if (bar.isRealtime() && croisement) alert("croisement à l'instant");`,
      },
    ]),
  ],
};

export const ALERT_SECTION_EN: ScriptReferenceSection = {
  id: "alert",
  title: "alert(message)",
  group: "Script API",
  blocks: [
    t(
      "Reports an event to the application hosting the chart. The script produces the event; what becomes of it — a notification, a sound, a log line, an e-mail — belongs entirely to the application (onScriptAlert prop)."
    ),
    ...fnsEn([
      {
        signature: "alert(message)",
        keywords: ["alert"],
        purpose:
          "Emits an event timestamped at the current bar. It is the only way for a script to tell the outside world something.",
        params: ["message — the text to send. Converted to a string if it is not one."],
        returns: "nothing.",
        example: `if (rsi !== null && rsi > 80) alert("RSI au-dessus de 80 sur " + market.symbol());`,
        caveat:
          "The list of alerts is rebuilt from the first bar on every run: replaying the whole history produces every alert of that history. Guard with bar.isRealtime() if you only want live ones.",
      },
    ]),
  ],
};
