import { getIndicatorLanguage, type IndicatorLanguage } from "../indicatorLanguage";
import { scriptDocsLanguage } from "./scriptDocsLanguage";
import { SCRIPT_API_COMPLETION_DETAILS_EN } from "./scriptApiCompletionsEn";

/** One entry in the editor's own lightweight autocomplete list — a plain static table, not a real
 *  TypeScript language service (too heavy for what this needs: the sandboxed API surface is small
 *  and fixed, see `buildScriptApi.ts`/`buildPlotApi.ts`/`mathLib.ts`/`taLib.ts`/`buildStateApi.ts`/
 *  `buildAlertApi.ts`/`buildBarApi.ts` — this file is just those same names, spelled out once for
 *  the editor instead of introspected from them at runtime). Kept in sync by hand; a new API
 *  surface added to the engine should get an entry here too. */
export interface ScriptApiCompletion {
  label: string;
  type: "function" | "keyword";
  /** Shown in the completion popup's own detail column. */
  detail: string;
  /** Inserted instead of `label` when accepted, if it differs — every function entry gets its own
   *  parameter list here so accepting a completion leaves the cursor ready to fill in arguments
   *  rather than just the bare name. */
  apply?: string;
}

export const SCRIPT_API_COMPLETIONS: ScriptApiCompletion[] = [
  // Not part of the injected sandbox API like everything below it: `Variable` is resolved away
  // before the script ever compiles (see scriptVariables.ts). It's listed here because from the
  // author's point of view it's just another name they type.
  {
    label: "@description",
    type: "keyword",
    detail: "\"…\" — texte d'aide du script, affiché derrière le « ? » de l'en-tête de pane",
    apply: '@description ""',
  },
  {
    label: "@indicator",
    type: "keyword",
    detail: "déclare un script qui dessine sur la chart — le cas par défaut",
    apply: "@indicator",
  },
  {
    label: "@strategy",
    type: "keyword",
    detail: "déclare un script qui prend des positions — donne accès à strategy.* et ouvre le panneau de test",
    apply: "@strategy",
  },
  {
    label: "ai.ask",
    type: "function",
    detail: "await ai.ask(question) — interroge le modèle configuré. @quant et @report uniquement",
    apply: "await ai.ask(",
  },
  {
    label: "ai.search",
    type: "function",
    detail: "await ai.search(requête) — interroge le modèle avec la recherche web activée",
    apply: "await ai.search(",
  },
  {
    label: "ai.json",
    type: "function",
    detail: "await ai.json(question) — demande du JSON et le parse ; null si la réponse n'en est pas",
    apply: "await ai.json(",
  },
  {
    label: "@report",
    type: "keyword",
    detail: "déclare un script qui écrit un document — report.* au lieu de plot.*, exportable en PDF",
    apply: "@report",
  },
  {
    label: "@quant",
    type: "keyword",
    detail: "déclare une analyse qui ne dessine rien — une exécution par symbole, le résultat est ce que le script renvoie",
    apply: "@quant(",
  },
  {
    label: "strategy",
    type: "keyword",
    detail: "long/short/close + position/positionSize/averagePrice/unrealizedProfit — scripts @strategy uniquement",
  },
  { label: "strategy.long", type: "function", detail: '(commentaire?, { size?, unit? }?) — ouvre ou renforce une position longue' },
  { label: "strategy.short", type: "function", detail: '(commentaire?, { size?, unit? }?) — ouvre ou renforce une position courte' },
  { label: "strategy.close", type: "function", detail: "(commentaire?) — ferme toute la position ouverte" },
  { label: "strategy.position", type: "function", detail: '() => "long" | "short" | "flat"' },
  { label: "strategy.positionSize", type: "function", detail: "() => number — unités détenues" },
  { label: "strategy.averagePrice", type: "function", detail: "() => number | null — prix moyen d'entrée" },
  { label: "strategy.unrealizedProfit", type: "function", detail: "() => number — P&L latent au cours courant" },
  {
    label: "@block",
    type: "keyword",
    detail:
      "titre — ouvre une cellule ; Maj+Entrée exécute du début du script jusqu'à la fin de celle du curseur. @block(id at x y after autre) porte en plus la position et les dépendances du bloc en mode no-code.",
    apply: "@block ",
  },
  {
    label: "Variable",
    type: "keyword",
    detail:
      '(type, défaut, { description?, min?, max? }) — paramètre réglable : "string" | "number" | "boolean" | "Array[string]" | "Array[number]" | "color". min/max uniquement pour "number".',
    apply: 'new Variable("number", 1, { description: "" })',
  },
  // Also resolved away before compilation, like Variable itself — but instead of only ever being
  // substituted into the code, this one specific name is also read directly by useScriptEngine to
  // pace its own live-tick re-trigger (see that hook's own `debounceMs` doc). Every other declared
  // name has no meaning to the engine beyond its own substituted value.
  {
    label: "DEBOUNCE_MS",
    type: "keyword",
    detail:
      'const DEBOUNCE_MS = new Variable("number", 300) — délai (ms) d\'anti-rafale avant un recalcul déclenché par un tick de marché en direct sur la bougie en formation. 0 = aucun anti-rafale. Sans effet sur le replay ou une nouvelle bougie. Défaut 300 si non déclaré.',
    apply: 'const DEBOUNCE_MS = new Variable("number", 300, { min: 0 });',
  },
  { label: "market.open", type: "function", detail: "(offset?) => number | null", apply: "market.open()" },
  { label: "market.high", type: "function", detail: "(offset?) => number | null", apply: "market.high()" },
  { label: "market.low", type: "function", detail: "(offset?) => number | null", apply: "market.low()" },
  { label: "market.close", type: "function", detail: "(offset?) => number | null", apply: "market.close()" },
  { label: "market.volume", type: "function", detail: "(offset?) => number | null", apply: "market.volume()" },
  { label: "market.time", type: "function", detail: "(offset?) => Date | null", apply: "market.time()" },
  {
    label: "market.series",
    type: "function",
    detail: '("open"|"high"|"low"|"close"|"volume", count?) => number[]',
    apply: 'market.series("close", 20)',
  },
  {
    label: "market.heikinAshi",
    type: "function",
    detail: "(count?) => {open,high,low,close} — séries Heikin-Ashi, plus ancienne d'abord",
    apply: "market.heikinAshi(200)",
  },
  { label: "market.availableTimeframes", type: "function", detail: "() => string[]", apply: "market.availableTimeframes()" },
  { label: "market.resample", type: "function", detail: '("5m"|"15m"|"1h"|"4h"|"1d"|...) => handle for another timeframe', apply: 'market.resample("1h")' },
  {
    label: "company.value",
    type: "function",
    detail: '(champ, offset?) => number | null — ce que la société a publié, à la bougie courante',
    apply: 'company.value("eps")',
  },
  { label: "company.fields", type: "function", detail: "() => string[] — les métriques disponibles sur ce graphe", apply: "company.fields()" },
  { label: "chart.indicator", type: "function", detail: '(id) => handle — see chart.listIndicators()', apply: 'chart.indicator("rsi")' },
  { label: "chart.listIndicators", type: "function", detail: "() => string[]", apply: "chart.listIndicators()" },
  { label: ".value", type: "function", detail: "(offset?) => number | null — plain/band indicators" },
  { label: ".line", type: "function", detail: "(offset?) => number | null — MACD  ·  (name, value, options?) — pane.line/overlay.line" },
  { label: ".signal", type: "function", detail: "(offset?) => number | null — MACD" },
  { label: ".histogram", type: "function", detail: "(offset?) => number | null — MACD  ·  (name, value, options?) — pane.histogram/overlay.histogram" },
  {
    label: ".profile",
    type: "function",
    detail: "(nom, valeurs, prix, options?) — profil tourné à 90°, sur un panneau ancré à gauche/droite",
    apply: 'profile("Densité", valeurs, prix)',
  },
  {
    label: ".dots",
    type: "function",
    detail:
      "(name, value, options?) — points non reliés (scatter), avec de vrais trous quand le script n'émet pas. Taille du point : options.lineWidth (rayon = lineWidth × 0,9, plancher 0,75 px ; défaut 1,5).",
    apply: 'dots("Niveaux", valeur)',
  },
  { label: ".upper", type: "function", detail: "(offset?) => number | null — band" },
  { label: ".middle", type: "function", detail: "(offset?) => number | null — band" },
  { label: ".lower", type: "function", detail: "(offset?) => number | null — band" },
  { label: ".adx", type: "function", detail: "(offset?) => number | null — ADX" },
  { label: ".plusDI", type: "function", detail: "(offset?) => number | null — ADX" },
  { label: ".minusDI", type: "function", detail: "(offset?) => number | null — ADX" },
  {
    label: "plot.pane",
    type: "function",
    detail: '(name, { dock?, format?, priceOverlay? }) => handle — sub-pane dédié (bottom/left/right, ou sur les prix avec priceOverlay: true), format des valeurs "auto" (k / M / B) | "integer" | "percent" | "raw" | { decimals, prefix, suffix } ; dessiner via .line/.area/.histogram/.band/.label/.profile',
    apply: 'plot.pane("")',
  },
  {
    label: "plot.overlay",
    type: "function",
    detail: "(name) => handle — pane prix, dessiner via .line/.area/.histogram/.band/.label",
    apply: 'plot.overlay("")',
  },
  { label: ".area", type: "function", detail: "(name, value, options?) — pane.area/overlay.area" },
  { label: ".band", type: "function", detail: "(name, upper, lower, options?) — pane.band/overlay.band, remplit entre deux courbes" },
  {
    label: ".label",
    type: "function",
    detail: "(name, texte, { x, y, unit?, rotation?, ... }) — pane.label/overlay.label, élément positionné librement",
    apply: '.label("", "", { x: 50, y: 50 })',
  },
  {
    label: ".watermark",
    type: "function",
    detail: "(texte?, { opacity?, size?, visible? }?) — pane.watermark, filigrane en fond du panneau (texte par défaut : son nom)",
    apply: '.watermark("")',
  },
  {
    label: ".fillBetween",
    type: "function",
    detail: "(a, b | niveau, { above?, below?, color?, opacity? }?) — pane.fillBetween, zone remplie entre deux séries du panneau (ou une série et 0), une couleur au-dessus, une autre en dessous",
    apply: '.fillBetween("", "")',
  },
  { label: "plot.signal", type: "function", detail: '("BUY"|"SELL" | {type,price?,color?,shape?,icon?,text?}) — icon : une icône repère du kit ("rocket", "star-filled", "bell"…)', apply: 'plot.signal("BUY")' },
  { label: "plot.point", type: "function", detail: "(value, { color?, shape?, icon?, text? }?) — icon : une icône repère du kit", apply: "plot.point()" },
  { label: "plot.horizontal", type: "function", detail: "(price, options?)", apply: "plot.horizontal()" },
  { label: "plot.vertical", type: "function", detail: "(options?)", apply: "plot.vertical()" },
  { label: "plot.table", type: "function", detail: "(rows, options?) — table overlay anchored to a corner", apply: 'plot.table([], { title: "", columns: [] })' },
  {
    label: "plot.xy",
    type: "function",
    detail: '(name, x[], y[], options?) — graphique X/Y libre, mode notebook uniquement',
    apply: 'plot.xy("", [], [])',
  },
  {
    label: "plot.candleColor",
    type: "function",
    detail: "(couleur | null, { wick?, border? }?) — colore la bougie en cours (barcolor)",
    apply: 'plot.candleColor("#00c853")',
  },
  { label: "state.get", type: "function", detail: "(key, defaultValue?) => any", apply: 'state.get("", )' },
  { label: "state.set", type: "function", detail: "(key, value) => void", apply: 'state.set("", )' },
  { label: "alert", type: "function", detail: "(message) => void", apply: "alert()" },
  { label: "console.log", type: "function", detail: "(...) => void — capturé dans la console de l'éditeur", apply: "console.log()" },
  { label: "bar.isNew", type: "function", detail: "() => boolean", apply: "bar.isNew()" },
  { label: "bar.isClosed", type: "function", detail: "() => boolean", apply: "bar.isClosed()" },
  { label: "bar.isRealtime", type: "function", detail: "() => boolean", apply: "bar.isRealtime()" },

  // Le carnet d'ordres et le tape. Absents de la plupart des graphiques — `available()` le dit, et
  // tout le reste répond vide plutôt que d'inventer.
  { label: "book.available", type: "function", detail: "() => boolean", apply: "book.available()" },
  { label: "book.bids", type: "function", detail: "() => { price, size }[]", apply: "book.bids()" },
  { label: "book.asks", type: "function", detail: "() => { price, size }[]", apply: "book.asks()" },
  { label: "book.levels", type: "function", detail: "() => { price, size }[]", apply: "book.levels()" },
  { label: "book.best", type: "function", detail: "() => { bid, ask, spread }", apply: "book.best()" },
  { label: "book.sizeAt", type: "function", detail: "(price, tolerance?) => number — taille AFFICHÉE max sur la bougie", apply: "book.sizeAt(${price})" },
  { label: "book.pressure", type: "function", detail: "(depth) => { bid, ask }", apply: "book.pressure(${depth})" },
  { label: "tape.available", type: "function", detail: "() => boolean", apply: "tape.available()" },
  { label: "tape.prints", type: "function", detail: "() => { time, price, size, aggressor }[]", apply: "tape.prints()" },
  { label: "tape.volumeAt", type: "function", detail: "(price, tolerance?) => number — volume EXÉCUTÉ au prix", apply: "tape.volumeAt(${price})" },
  { label: "tape.delta", type: "function", detail: "() => number — acheteur moins vendeur", apply: "tape.delta()" },
  { label: "tape.volume", type: "function", detail: "() => number", apply: "tape.volume()" },
  { label: "format.compact", type: "function", detail: "(value, decimals?) => string — 100 → 100, 12345 → 12.3k, 1e9 → 1B", apply: "format.compact()" },
  { label: "format.integer", type: "function", detail: "(value) => string — 1234.56 → 1235, 1.6e8 → 160M", apply: "format.integer()" },
  { label: "format.percent", type: "function", detail: "(value, decimals?) => string — 21.456 → 21.46%", apply: "format.percent()" },
  { label: "format.number", type: "function", detail: "(value, format?) => string — même format que plot.pane(nom, { format })", apply: "format.number(, )" },
  { label: "math.sma", type: "function", detail: "(values, period) => number | null", apply: "math.sma(, )" },
  { label: "math.ema", type: "function", detail: "(values, period) => number | null", apply: "math.ema(, )" },
  { label: "math.std", type: "function", detail: "(values) => number | null", apply: "math.std()" },
  { label: "math.variance", type: "function", detail: "(values) => number | null", apply: "math.variance()" },
  { label: "math.mean", type: "function", detail: "(values) => number | null", apply: "math.mean()" },
  { label: "math.median", type: "function", detail: "(values) => number | null", apply: "math.median()" },
  { label: "math.percentile", type: "function", detail: "(values, p) => number | null", apply: "math.percentile(, )" },
  { label: "math.zscore", type: "function", detail: "(values) => number | null", apply: "math.zscore()" },
  { label: "math.correlation", type: "function", detail: "(a, b) => number | null", apply: "math.correlation(, )" },
  { label: "math.covariance", type: "function", detail: "(a, b) => number | null", apply: "math.covariance(, )" },
  { label: "math.min", type: "function", detail: "(values) => number | null", apply: "math.min()" },
  { label: "math.max", type: "function", detail: "(values) => number | null", apply: "math.max()" },
  { label: "math.abs", type: "function", detail: "(x) => number", apply: "math.abs()" },
  { label: "math.sqrt", type: "function", detail: "(x) => number", apply: "math.sqrt()" },
  { label: "math.pow", type: "function", detail: "(x, y) => number", apply: "math.pow(, )" },
  { label: "math.exp", type: "function", detail: "(x) => number", apply: "math.exp()" },
  { label: "math.log", type: "function", detail: "(x) => number", apply: "math.log()" },
  { label: "ta.sma", type: "function", detail: "(values, period) => number | null", apply: "ta.sma(, )" },
  { label: "ta.ema", type: "function", detail: "(values, period) => number | null", apply: "ta.ema(, )" },
  { label: "ta.rsi", type: "function", detail: "(values, period) => number | null", apply: "ta.rsi(, )" },
  { label: "ta.roc", type: "function", detail: "(values, period) => number | null", apply: "ta.roc(, )" },
  { label: "ta.atr", type: "function", detail: "(high, low, close, period) => number | null", apply: "ta.atr(, , , )" },
  { label: "ta.macd", type: "function", detail: "(values, fast?, slow?, signal?) => {macd,signal,histogram} | null", apply: "ta.macd()" },
  { label: "ta.bollinger", type: "function", detail: "(values, period?, stdDev?) => {upper,middle,lower} | null", apply: "ta.bollinger()" },
  { label: "ta.stochastic", type: "function", detail: "(high, low, close, period?, signalPeriod?) => {k,d} | null", apply: "ta.stochastic(, , )" },
  { label: "ta.adx", type: "function", detail: "(high, low, close, period?) => {adx,plusDI,minusDI} | null", apply: "ta.adx(, , )" },
  { label: "ta.wma", type: "function", detail: "(values, period) => number | null", apply: "ta.wma(, )" },
  { label: "ta.hma", type: "function", detail: "(values, period) => number | null", apply: "ta.hma(, )" },
  { label: "ta.alma", type: "function", detail: "(values, period, offset?, sigma?) => number | null", apply: "ta.alma(, )" },
  { label: "ta.swma", type: "function", detail: "(values) => number | null — fenêtre fixe de 4 barres", apply: "ta.swma()" },
  { label: "ta.vwma", type: "function", detail: "(values, volumes, period) => number | null", apply: "ta.vwma(, , )" },
  { label: "ta.zlema", type: "function", detail: "(values, period) => number | null", apply: "ta.zlema(, )" },
];

let englishCompletions: ScriptApiCompletion[] | null = null;

/** The completions with their `detail` in the documentation's language (English: `scriptApiCompletionsEn.ts`).
 *  Labels and inserted text never change: they are the script API's own names. */
export function getScriptApiCompletions(language: IndicatorLanguage = getIndicatorLanguage()): ScriptApiCompletion[] {
  if (scriptDocsLanguage(language) === "fr") return SCRIPT_API_COMPLETIONS;
  englishCompletions ??= SCRIPT_API_COMPLETIONS.map((entry) => ({ ...entry, detail: SCRIPT_API_COMPLETION_DETAILS_EN[entry.label] ?? entry.detail }));
  return englishCompletions;
}
