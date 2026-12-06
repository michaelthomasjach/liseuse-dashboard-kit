/** English text of the no-code palette (`scriptBlockTemplates.ts`), keyed by template `key`, and the English
 *  version of each comment in the templates' code (French comment text → English). Mirrors the French source,
 *  which stays the reference; the code itself (identifiers, strings) is never translated. */
export const SCRIPT_BLOCK_TEMPLATE_TEXT_EN: Record<string, { group: string; title: string; hint: string }> = {
  price: { group: "Data", title: "Price", hint: "The closing price of the current candle." },
  series: { group: "Data", title: "History", hint: "The last N closes, for a windowed calculation." },
  "chart-indicator": { group: "Data", title: "Chart indicator", hint: "Reads an indicator already placed on the chart." },
  sma: { group: "Calculations", title: "Moving average", hint: "A simple average over the last N candles." },
  rsi: { group: "Calculations", title: "RSI", hint: "The relative strength index, computed here." },
  custom: { group: "Calculations", title: "Custom calculation", hint: "An empty block, to write from scratch." },
  condition: { group: "Decisions", title: "Condition", hint: "True or false, based on what comes before." },
  threshold: { group: "Decisions", title: "Threshold", hint: "Compares a value with an adjustable level." },
  signal: { group: "Outputs", title: "Buy / sell signal", hint: "Places a BUY or SELL arrow on the chart." },
  overlay: { group: "Outputs", title: "Line on the price", hint: "Overlays a line on the price chart." },
  pane: { group: "Outputs", title: "Separate pane", hint: "Draws a line in its own pane, below the price." },
  alert: { group: "Outputs", title: "Alert", hint: "Fires an alert when the condition becomes true." },
};

export const SCRIPT_BLOCK_TEMPLATE_COMMENTS_EN: Record<string, string> = {
  "Le prix de clôture de la bougie en cours.": "The closing price of the current candle.",
  "Les 50 dernières clôtures, la plus récente en premier.": "The last 50 closes, most recent first.",
  "Lit un indicateur déjà présent sur la chart plutôt que de le recalculer.": "Reads an indicator already on the chart instead of recomputing it.",
  "L'identifiant exact se trouve dans « Indicateurs disponibles ».": "The exact id is listed in “Available indicators”.",
  "Deux moyennes : une rapide et une lente.": "Two averages: a fast one and a slow one.",
  "RSI sur 14 périodes, calculé à partir des clôtures.": "14-period RSI, computed from the closes.",
  "À vous d'écrire.": "Your code here.",
  "Vrai quand la moyenne rapide passe au-dessus de la lente.": "True when the fast average is above the slow one.",
  "Le seuil est un paramètre : il apparaît dans le panneau « Paramètres ».": "The threshold is a parameter: it appears in the “Parameters” panel.",
  "Un seul signal par bougie close — sans bar.isNew(), il serait reposé à chaque tick.":
    "A single signal per closed candle — without bar.isNew(), it would be placed again on every tick.",
};
