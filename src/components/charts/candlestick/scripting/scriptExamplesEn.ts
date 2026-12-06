/** English text of the runnable script examples (`scriptExamples.ts`), chosen at read time by `getScriptExamples`.
 *
 *  The example code itself is never duplicated here: only its titles, descriptions and comments are translated.
 *  The comments are swapped in at read time by `translateCodeComments` (`scriptDocsLanguage.ts`), keyed by the exact
 *  French comment text, one entry per comment line — identifiers and strings in the code stay as written. */

/** Title and description of each example, keyed by `ScriptExample.id`. */
export const SCRIPT_EXAMPLE_TEXT_EN: Record<string, { title: string; description: string }> = {
  "report-company": {
    title: "@report report — fundamental analysis of a company",
    description:
      "A `@report` draws nothing and returns nothing: it *writes a document*, section by section, with `report.*`. It runs once, positioned on the last bar, so `market.*` and `company.*` see the whole history. This one reads the financial statements supplied by the application — revenue, earnings, CAPEX, taxes, ROIC — and builds an income statement, a cash-flow bridge and a discussion of competitive advantage from them, then concludes. The result is shown next to the code and can be exported to PDF.",
  },
  "quant-cross-section": {
    title: "@quant analysis — comparing several symbols",
    description:
      "A `@quant` analysis draws nothing: it runs once per symbol in the list it declares, and what it returns *is* its result. This one measures, for each stock, its performance over three horizons, its annualized volatility and its distance from its one-year high — enough to sort a watchlist without opening a chart. Symbols other than the chart's own need their own candles, supplied by the application through `quantData`; a symbol without data comes back with its own “no data” row instead of making the whole analysis fail.",
  },
  "quant-score": {
    title: "Quant Score — RSI + MACD + moving average",
    description:
      "Combines RSI, MACD and a moving average into a score from 0 to 3, plotted in its own pane, with a buy signal when all three conditions are met:",
  },
  "golden-death-cross": {
    title: "Moving average crossover (Golden / Death Cross)",
    description:
      "SMA 50 and SMA 200 overlaid on the price, with a signal and an alert at the exact moment the short one crosses the long one — the previous value of each average is stored via state.* to detect the cross, not recomputed alongside.",
  },
  "bollinger-breakout": {
    title: "Bollinger Band breakout",
    description:
      "Bands overlaid on the price; signal when the price closes beyond either band:",
  },
  "pane-watermark": {
    title: "Pane watermark (pane.watermark)",
    description:
      "An RSI in its own pane, with its name large and faint in the background — like the symbol behind the candles. The text, opacity and size are set here; the user can change them later in the indicator settings:",
  },
  "pane-fill-between": {
    title: "Filled areas between two averages (pane.fillBetween)",
    description:
      "Two volume averages in their own pane, the space between them green when the fast one is above the slow one, red below, and the fast one filled down to 0 in pale blue. The areas are drawn behind the lines; the user can edit them in the pane settings (Style section, “Filled areas”).",
  },
  "candle-color-threshold": {
    title: "Candles > +0.3% in color (plot.candleColor)",
    description:
      "Applies a business rule to the candles themselves: those that gained more than 0.3% between open and close turn bright green, those that lost more than 0.3% turn red, the others keep their colors. `plot.candleColor` colors the current candle; the threshold and colors are set in the script settings. The chart settings' “Conditional style” rules, if you have any, take precedence:",
  },
  "value-format": {
    title: "Value units — k / M / B (format option, format.compact)",
    description:
      "A volume reads better as “160M” than as “160000000.00”. The `format` option of `plot.pane` sets how the pane's values are written — its axis, its hover badges and the value in its legend: 100 → 100, 1000 → 1000, 10000 → 10k, 100000 → 100k, 1e9 → 1B. `format.compact` writes a number the same way in a label or a table. The user can always change the format in the indicator settings (Style tab):",
  },
  "volume-spike": {
    title: "Volume spike detector",
    description:
      "Marks the current bar when its volume exceeds the mean + 2 standard deviations of the last 20 bars:",
  },
  "momentum-score": {
    title: "Momentum score (RSI + Stochastic)",
    description:
      "A second composite score variant, independent of the Quant Score above — combines RSI and the stochastic oscillator instead of MACD:",
  },
  "donchian-channel": {
    title: "Breakout channel",
    description:
      "A Donchian-style channel — rolling highest high and lowest low — with a signal when the price closes outside the channel:",
  },
  "docked-pane-skeleton": {
    title: "Pane docked on the right (skeleton)",
    description:
      "The smallest script that produces a pane docked on the side: a named pane, `dock: \"right\"`, and one series to plot in it. No logic — it is the starting point to copy when you want your own side column, not an indicator. A docked pane takes its own column to the right of the chart, resizable by its edge, and opens collapsed on the touch layout (a 220 px column on a phone would leave nothing for the candles). `dock: \"left\"` does the same on the other side; without `dock`, the pane stacks under the price like any indicator:",
  },
  "trend-indicator-a": {
    title: "Trend Indicator A (v2.3) — Pine Script port",
    description:
      "A faithful port of DZIV's “Trend Indicator A (v2.3)” (CC BY-NC-SA 4.0), written in the scripting language. It smooths the four Heikin-Ashi series with the same moving average — eight types to choose from, including ALMA, HMA, SWMA and ZLEMA — then reads the resulting average candle: the smoothed close in trend color, a cloud between open and close whose thickness is the conviction, and two gray clouds for the wicks. Two deliberate departures from the original, both commented in the code: its “WMA” branch actually computes a VWMA (a copy-paste), fixed here; and the value of `trend` gets its own pane, where the original only keeps its sign.",
  },
  "kde-support-resistance": {
    title: "Support/resistance levels (Gaussian KDE)",
    description:
      "A faithful port of computeMarketProfile from the market-profile-levels project (itself a port of find_levels() from its Python notebook): Gaussian KDE in log-price space, kernel width in the manner of scipy.gaussian_kde(bw_method=scalar) — h = mean log-ATR × ATR_MULT × weighted standard deviation of the log-closes — a grid of GRID points covering exactly the observed range, and peak detection by prominence. The profile is shown in a pane docked on the right (plot.pane(..., { dock: \"right\" })), recomputed every RECALC_EVERY bars to stay within the execution budget, with a signal at the exact moment the price crosses a level. The fourteen constants of cell 1 are declared with new Variable(type, default): they appear in the settings window (the editor's as well as the pane's), can be tuned without touching the code, and any attempt to reassign them elsewhere in the script is reported as an error. The “Support/resistance levels (KDE)” tutorial above builds the same idea step by step, on raw prices rather than log — that is the teaching version, this one is the production version:",
  },
  "kde-modules": {
    title: "The same, split into several files and with classes",
    description:
      "The previous script split into three files imported by the main one, and rewritten with classes. The computation is identical; what changes is the organization: noyau holds the Gaussian KDE, pics the peak detection by prominence (on any array of numbers, knowing nothing about prices), and niveaux imports both to build a SuiviNiveaux object that keeps its memory from one bar to the next. The main file now only declares the settings and displays. Worth remembering about execution: the main file is replayed once per bar, imported files are evaluated only once per run — so an instance created in an imported file lives through the whole history. In the editor, the bar above the code gives one tab per file and the + button creates a new one:",
  },
  "macd-strategy": {
    title: "Strategy — MACD crossover",
    description:
      "A complete and deliberately simple strategy: long when the MACD histogram crosses above zero, short when it crosses back below, and nothing else. Its first purpose is to show the mechanics — @strategy, strategy.long/short/close, and the tester that opens at the bottom of the chart — on a rule short enough to be read at a glance. Note that a cross is detected by comparing with the previous bar's value, stored with state.*: without it, you would enter on every bar where the histogram is positive, not at the moment it becomes so.",
  },
  "sma-cross-strategy": {
    title: "Strategy — moving average crossover",
    description:
      "The simplest strategy that holds up, and the right starting point for understanding the tester: long when the short average crosses above the long one, exit when it crosses back below. Nothing more. The whole point is to see what the panel says about it — a moving average crossover rarely wins on profit factor, but it produces few trades, hence few fees, which makes it an honest baseline to compare more elaborate rules against.",
  },
  "bookmap-liquidity": {
    title: "BOOKMAP — liquidity map and iceberg detection",
    description:
      "The liquidity map: the order book drawn over time, one column per bar, one cell per price level, the color giving the resting size. What it shows that a price chart cannot tell: where supply and demand are *waiting*. A horizontal band that persists over hundreds of bars is a wall — a passive order the market has to consume to get through; a bright cell that appears and disappears is a level pulled before being hit. The script also detects **icebergs**: a level that displays almost nothing and absorbs a huge amount, refilled every time it is hit. It is the one thing here that no price or volume aggregate can reveal, because displayed size and executed size are two different numbers and you need both. Requires the host to supply `depth` and `tape`: this library ships no order book feed and does not invent one.",
  },
  "permutation-entropy": {
    title: "Permutation entropy — measuring the disorder of a series",
    description:
      "A measure from the literature (Bandt & Pompe, refined by Unakafova & Keller 2013) that looks not at the levels but at the ORDER of the bars: it slices the window into patterns of d consecutive bars, counts how often each of the d! possible orders appears, and summarizes that distribution by its Shannon entropy scaled between 0 and 1. Close to 0, the same sequences keep coming back — the series is trending, or mechanical; close to 1, all sequences are equally frequent. It is a filtering indicator: it does not say buy, it says which regime you are in. The port follows the published definition, not a line-by-line transcoding: the pattern numbering differs (Lehmer code), which changes no value since entropy only reads the shape of the distribution, never the labels. Checked against a second, independent implementation on four regimes (noise, strict trend, alternation, random walk) and three depths: identical to machine precision, with exactly 0 on a strictly rising trend and ~0.99 on noise.",
  },
  "trend-survival-matrix": {
    title: "Trend Survival Matrix — how much longer the trend can last",
    description:
      "Port of a Pine Script v6 indicator. Three timescales (8/21, 21/55, 55/200) run in parallel; each tracks the age of its current trend and archives the length of every finished trend in one of the three volatility buckets it was born in (low, normal, high ATR percentile). What is displayed is an EMPIRICAL survival, not a model: the share of past trends in the same bucket that outlasted the current age plus k bars, relative to those that at least reached the current age. Three things from the original have no equivalent here and are stated rather than simulated: the chart background tint does not exist in this API, the table colors a whole row rather than each cell, and the exhaustion labels are replaced by an alert and a marker, low reliability being flagged by “(?)” in the State column.",
  },
};

/** French comment text (one line of a comment, as written in the example code) → English. */
export const SCRIPT_EXAMPLE_COMMENTS_EN: Record<string, string> = {
  "Quatre exercices, lus en remontant. company.value(champ, décalage) renvoie ce que l'entreprise":
    "Four fiscal years, read going back in time. company.value(field, offset) returns what the company",
  "avait publié il y a N bougies — les décalages se déduisent donc de l'historique réellement":
    "had published N bars ago — so the offsets are derived from the history actually",
  "disponible, jamais d'un « 252 séances = un an » qui tombe dans le vide dès que la chart est plus":
    "available, never from a “252 sessions = one year” that misses as soon as the chart is",
  "courte que ce qu'on suppose.":
    "shorter than assumed.",
  "--- Chiffres clés : ce qu'on regarde avant de lire quoi que ce soit ---":
    "--- Key figures: what you look at before reading anything ---",
  "--- Compte de résultat ---":
    "--- Income statement ---",
  "--- Investissement et trésorerie ---":
    "--- Investment and cash flow ---",
  "--- Avantage concurrentiel ---":
    "--- Competitive advantage ---",
  "Une analyse @quant tourne UNE fois par symbole, positionnée sur la dernière bougie — market.*":
    "A @quant analysis runs ONCE per symbol, positioned on the last bar — market.*",
  "voit donc tout l'historique. Aucun plot n'est disponible ici : le résultat, c'est le return.":
    "therefore sees the whole history. No plot is available here: the result is the return value.",
  "Volatilité annualisée à partir des rendements quotidiens, en supposant 252 séances.":
    "Annualized volatility from daily returns, assuming 252 sessions.",
  "Lit un RSI et un MACD déjà présents sur la chart plutôt que de les recalculer ici —":
    "Reads an RSI and a MACD already on the chart instead of recomputing them here —",
  "voir \"Indicateurs disponibles\" dans l'éditeur pour les identifiants réels de votre chart.":
    "see \"Available indicators\" in the editor for your chart's actual ids.",
  "Un point par condition remplie : 0 à 3, jamais négatif.":
    "One point per condition met: 0 to 3, never negative.",
  "momentum haussier":
    "bullish momentum",
  "MACD au-dessus de son signal":
    "MACD above its signal",
  "prix au-dessus de sa moyenne 20":
    "price above its 20-bar average",
  "Le score dans son propre panneau, la moyenne mobile superposée au prix.":
    "The score in its own pane, the moving average overlaid on the price.",
  "Un seul signal par bougie (bar.isNew()), uniquement quand les trois conditions sont réunies.":
    "A single signal per bar (bar.isNew()), only when all three conditions are met.",
  "La valeur des deux moyennes à la bougie PRÉCÉDENTE — nécessaire pour détecter le moment exact":
    "The value of both averages on the PREVIOUS bar — needed to detect the exact moment",
  "du croisement (avant/après), pas juste \"laquelle est au-dessus en ce moment\".":
    "of the cross (before/after), not just \"which one is above right now\".",
  "Croisement = la courte était en dessous (ou égale) avant, et est au-dessus maintenant (ou l'inverse).":
    "Cross = the short one was below (or equal) before, and is above now (or the reverse).",
  "Mémorise la valeur de cette bougie pour que la PROCHAINE puisse à son tour la lire comme \"prev*\".":
    "Stores this bar's value so the NEXT one can in turn read it as \"prev*\".",
  "Calculé \"à la volée\" via ta.* — pas besoin d'avoir ajouté de Bollinger à la chart.":
    "Computed \"on the fly\" via ta.* — no need to have added Bollinger Bands to the chart.",
  "null tant qu'il n'y a pas encore 20 clôtures d'historique (période de chauffe) — on ne trace":
    "null until there are 20 closes of history (warm-up period) — nothing is plotted",
  "et ne signale rien avant que le calcul ait un sens.":
    "or signaled before the computation makes sense.",
  "Rupture = clôture strictement au-delà d'une des deux bandes.":
    "Breakout = close strictly beyond one of the two bands.",
  "Le filigrane : le dernier appel l'emporte, l'appeler à chaque bougie ne coûte rien.":
    "The watermark: the last call wins, calling it on every bar costs nothing.",
  "Sous la rapide jusqu'à la base du panneau, puis entre les deux moyennes.":
    "Under the fast one down to the bottom of the pane, then between the two averages.",
  "Seuils réglables depuis la fenêtre des paramètres du script.":
    "Thresholds adjustable from the script's settings window.",
  "Appelé à chaque bougie, sans bar.isNew() : le dernier appel sur une bougie l'emporte, la bougie en cours":
    "Called on every bar, without bar.isNew(): the last call on a bar wins, so the current bar",
  "change donc de couleur en direct quand sa variation franchit le seuil.":
    "changes color live when its change crosses the threshold.",
  "Sinon : rien, la bougie garde ses couleurs habituelles.":
    "Otherwise: nothing, the candle keeps its usual colors.",
  "\"integer\" : sans décimales sous 10 000, puis 12.3k, 160M, 1.2B. Autres formats : \"auto\" (défaut, deux décimales":
    "\"integer\": no decimals under 10,000, then 12.3k, 160M, 1.2B. Other formats: \"auto\" (default, two decimals",
  "sous 10 000), \"percent\", \"raw\" (le nombre complet) ou { decimals: 4 }, { prefix: \"$\" }…":
    "under 10,000), \"percent\", \"raw\" (the full number) or { decimals: 4 }, { prefix: \"$\" }…",
  "Le même format dans un texte du script.":
    "The same format inside a script text.",
  "Seuil statistique plutôt qu'un chiffre fixe : \"anormalement haut\" dépend de l'instrument":
    "A statistical threshold rather than a fixed number: \"abnormally high\" depends on the instrument",
  "(un volume de 1M peut être énorme pour l'un, minuscule pour un autre).":
    "(a volume of 1M can be huge for one, tiny for another).",
  "Même principe de score que le Quant Score plus haut, mais avec deux indicateurs différents —":
    "Same scoring principle as the Quant Score above, but with two different indicators —",
  "preuve que le score composite n'est pas lié à une combinaison précise d'indicateurs.":
    "proof that a composite score is not tied to one specific combination of indicators.",
  "RSI franchement au-dessus du milieu":
    "RSI clearly above the midline",
  "%K au-dessus de sa ligne de signal":
    "%K above its signal line",
  "évite la zone de surachat extrême":
    "avoids the extreme overbought zone",
  "Le plus haut plus haut et le plus bas plus bas des 20 dernières bougies — le canal lui-même.":
    "The highest high and the lowest low of the last 20 bars — the channel itself.",
  "Rupture = clôture qui égale ou dépasse une borne du canal (>= / <=, pas > / < : toucher la":
    "Breakout = close that equals or exceeds a channel bound (>= / <=, not > / <: touching the",
  "borne compte déjà comme une rupture, pas seulement la dépasser).":
    "bound already counts as a breakout, not only exceeding it).",
  "La pane est créée par son nom au premier appel, puis retrouvée par ce même nom à chaque bougie":
    "The pane is created by its name on the first call, then found again by that same name on every bar",
  "— \"le dernier appel gagne\" pour chaque série qu'elle contient.":
    "— \"the last call wins\" for each series it holds.",
  "Une pane vide ne s'affiche pas : il lui faut au moins une série. Le prix de clôture fait un":
    "An empty pane is not displayed: it needs at least one series. The closing price makes an",
  "contenu de remplacement honnête, à remplacer par ce que vous voulez vraiment y voir.":
    "honest placeholder, to replace with whatever you actually want to see there.",
  "Pourquoi Heikin-Ashi//":
    "Why Heikin-Ashi//",
  "Ce qui est tracé//":
    "What is plotted//",
  "Tous les réglages de l'original, déclarés en Variable : ils apparaissent dans le panneau":
    "All the original's settings, declared as Variable: they appear in the",
  "« Paramètres » et se changent sans toucher au code.":
    "“Settings” panel and can be changed without touching the code.",
  "L'opacité de chaque famille de traits, réglable une par une. 0 masque sans supprimer : la série":
    "The opacity of each family of lines, adjustable one by one. 0 hides without removing: the series",
  "reste listée dans la légende, et il suffit de remonter le curseur pour la revoir.":
    "stays listed in the legend, and raising the slider brings it back.",
  "Les traits DROITS que l'on voyait traverser tout un mouvement, rouges dans une phase haussière":
    "The STRAIGHT lines you used to see crossing a whole move, red in a bullish phase",
  "et verts dans une phase baissière. Ce ne sont pas des moyennes : c'est la série de l'autre sens":
    "and green in a bearish phase. They are not averages: it is the opposite-direction series",
  "qui, n'ayant aucune valeur sur cette portion, relie ses deux extrémités en ligne droite par-":
    "which, having no value over that stretch, joins its two ends with a straight line",
  "dessus le trou. Masquées par défaut, elles n'ont rien à dire de la tendance en cours.":
    "over the gap. Hidden by default, they say nothing about the current trend.",
  "Les remplissages, couleur et opacité séparées des lignes : un nuage peut prendre sa propre":
    "The fills, with color and opacity separate from the lines: a cloud can take its own",
  "teinte sans que le trait qui le borde change.":
    "tint without the line bordering it changing.",
  "market.heikinAshi() rend les quatre séries d'un coup, les plus anciennes en premier. Ce n'est":
    "market.heikinAshi() returns the four series at once, oldest first. This is",
  "pas quelque chose qu'un script peut recalculer lui-même : l'ouverture HA dépend de la bougie":
    "not something a script can recompute itself: the HA open depends on the previous HA",
  "HA précédente, donc de toutes celles d'avant — voir sa doc.":
    "bar, hence on all the ones before it — see its docs.",
  "Le switch de l'original. Une seule fonction appliquée aux quatre séries, exactement comme f(x).":
    "The original's switch. A single function applied to the four series, exactly like f(x).",
  "L'original écrit ici `ta.vwma(x, ma_period)` — un copier-coller depuis la ligne VWMA":
    "The original writes `ta.vwma(x, ma_period)` here — a copy-paste from the VWMA line",
  "juste au-dessus, qui fait que « WMA » calcule en réalité une VWMA. On corrige : une WMA":
    "just above, which makes “WMA” actually compute a VWMA. Fixed here: a WMA",
  "pondère par l'ancienneté, pas par le volume.":
    "weights by age, not by volume.",
  "trend = 100 × (clôture − ouverture) / (haut − bas) : la part du chemin parcouru sur la bougie":
    "trend = 100 × (close − open) / (high − low): the share of the path covered on the average",
  "moyenne qui l'a été dans le sens du corps. Seul son signe sert au tracé, mais la valeur elle-":
    "bar that went in the direction of the body. Only its sign drives the plot, but the value",
  "même se lit comme une force, d'où le panneau séparé plus bas.":
    "itself reads as a strength, hence the separate pane further down.",
  "Deux séries pour une seule courbe : la couleur d'une série est fixée à sa première valeur et ne":
    "Two series for a single line: a series' color is set by its first value and never",
  "change plus ensuite. Une courbe bicolore se fait donc avec deux séries, chacune à null là où":
    "changes afterwards. A two-color line is therefore made of two series, each null where",
  "l'autre s'affiche — sans le null, la série relierait ses points par-dessus le trou.":
    "the other is shown — without the null, the series would join its points over the gap.",
  "Les options de tracé n'ont pas de champ opacity, et le rendu passe par un canvas, dont":
    "Plot options have no opacity field, and rendering goes through a canvas, whose",
  "l'analyseur de couleurs ne comprend pas color-mix(). Un suffixe alpha sur un hex à six":
    "color parser does not understand color-mix(). An alpha suffix on a six-digit hex,",
  "chiffres, lui, est compris partout — et toute autre écriture de couleur ressort inchangée,":
    "however, is understood everywhere — and any other color notation comes out unchanged,",
  "pleine opacité, ce qui se voit tout de suite au lieu de disparaître sans explication.":
    "fully opaque, which shows immediately instead of vanishing without explanation.",
  "L'opacité tombe à zéro sur la série qui ne correspond pas au sens en cours : c'est elle qui":
    "Opacity drops to zero on the series that does not match the current direction: that is the one",
  "dessinait le segment droit, et l'éteindre la retire sans toucher à celle qui, elle, a quelque":
    "that drew the straight segment, and turning it off removes it without touching the one that",
  "chose à tracer ici.":
    "actually has something to plot here.",
  "L'autre bord du corps. Le nuage ci-dessous va de l'ouverture à la clôture : sans cette":
    "The other edge of the body. The cloud below goes from open to close: without this",
  "ligne-là, la zone colorée n'était bordée que d'un côté.":
    "line, the colored area was bordered on one side only.",
  "Le nuage entre ouverture et clôture, en deux séries pour la même raison que la courbe.":
    "The cloud between open and close, in two series for the same reason as the line.",
  "Et surtout : les deux sont émises à *chaque* bougie, celle qui ne s'applique pas recevant null.":
    "And above all: both are emitted on *every* bar, the one that does not apply receiving null.",
  "Ne rien émettre du tout n'est pas la même chose — une série sans valeur sur une bougie prolonge":
    "Emitting nothing at all is not the same thing — a series with no value on a bar extends",
  "sa dernière, ce qui donnait de longs paliers horizontaux là où la couleur changeait. null est":
    "its last one, which produced long horizontal steps where the color changed. null is",
  "ce qui perce un trou.":
    "what punches a hole.",
  "Même règle ici : la valeur est null quand l'option est éteinte, jamais l'appel qui disparaît.":
    "Same rule here: the value is null when the option is off, never the call that disappears.",
  "Les deux bordures extrêmes : présentes pour fermer les nuages, à peine visibles pour ne pas":
    "The two outer borders: present to close the clouds, barely visible so as not to",
  "concurrencer les bords du corps, qui sont la lecture utile.":
    "compete with the body edges, which are the useful reading.",
  "Deux nuages très pâles : du haut jusqu'au sommet du corps, et du bas du corps jusqu'au bas.":
    "Two very pale clouds: from the high to the top of the body, and from the bottom of the body to the low.",
  "Ils disent jusqu'où le marché est allé sans y rester.":
    "They show how far the market went without staying there.",
  "Absent de l'original, qui n'affiche que la couleur. La valeur de `trend` est une échelle de":
    "Not in the original, which only shows the color. The value of `trend` is a scale from",
  "-100 à +100 qui se lit bien seule : au-delà de ±50, le corps de la bougie moyenne occupe plus":
    "-100 to +100 that reads well on its own: beyond ±50, the body of the average bar takes up more",
  "de la moitié de son amplitude, ce qui est une tendance franche.":
    "than half of its range, which is a clear trend.",
  "Pourquoi en log-prix//":
    "Why log-price//",
  "Ce que le script affiche//":
    "What the script displays//",
  "Les réglages qui comptent//":
    "The settings that matter//",
  "new Variable(type, défaut, { description }) expose la constante dans la fenêtre de réglages :":
    "new Variable(type, default, { description }) exposes the constant in the settings window:",
  "on peut la régler sans rouvrir le code, et le script se relance tout seul à chaque changement.":
    "it can be tuned without reopening the code, and the script reruns by itself on every change.",
  "La description s'affiche sous le champ correspondant.":
    "The description is shown under the matching field.",
  "DEBOUNCE_MS est le seul nom que le moteur lit lui-même plutôt que de se contenter de le":
    "DEBOUNCE_MS is the only name the engine reads itself rather than just",
  "substituer dans le code compilé (voir la doc de useScriptEngine) : il règle le délai d'anti-":
    "substituting it into the compiled code (see useScriptEngine's docs): it sets the debounce",
  "rafale avant un recalcul déclenché par un tick de marché en direct qui ne fait que mettre à jour":
    "delay before a recompute triggered by a live market tick that only updates",
  "la bougie encore en formation. Sans effet sur le replay ou l'arrivée d'une nouvelle bougie, qui":
    "the bar still forming. No effect on replay or on the arrival of a new bar, which",
  "relancent toujours le script immédiatement, quelle que soit cette valeur.":
    "always rerun the script immediately, whatever this value.",
  "True Range moyen en espace log — une simple moyenne, pas le lissage de Wilder de ta.atr : ici":
    "Average True Range in log space — a plain mean, not ta.atr's Wilder smoothing: here",
  "l'ATR ne sert qu'à donner un ordre de grandeur à la largeur de bande, et une moyenne franche est":
    "the ATR only gives an order of magnitude for the bandwidth, and a plain mean is",
  "plus facile à raisonner qu'une exponentielle qui traîne son propre historique.":
    "easier to reason about than an exponential dragging its own history along.",
  "Pics par proéminence : on part du sommet et on descend de chaque côté jusqu'à rencontrer un point":
    "Peaks by prominence: start from the top and walk down each side until meeting a point",
  "PLUS HAUT que lui — là, ce n'est plus sa vallée mais celle d'un pic voisin plus grand. La plus":
    "HIGHER than it — there, it is no longer its valley but that of a larger neighboring peak. The",
  "haute des deux vallées ainsi trouvées donne la hauteur réelle du pic, ce qui distingue un vrai":
    "higher of the two valleys found this way gives the peak's real height, which tells a true",
  "sommet d'une simple bosse posée sur le flanc d'un autre.":
    "summit apart from a mere bump sitting on the flank of another.",
  "Poids linéaires : la plus ancienne bougie pèse FIRST_W, la plus récente 1, puis on normalise":
    "Linear weights: the oldest bar weighs FIRST_W, the most recent 1, then normalized",
  "pour que la somme fasse 1 — la densité obtenue est alors une vraie densité de probabilité,":
    "so the sum is 1 — the resulting density is then a true probability density,",
  "comparable d'une fenêtre à l'autre quelle que soit la valeur de WINDOW.":
    "comparable from one window to the next whatever the value of WINDOW.",
  "Écart-type pondéré des log-clôtures : l'échelle naturelle des données. La largeur de bande en":
    "Weighted standard deviation of the log-closes: the natural scale of the data. The bandwidth",
  "est un multiple, exactement comme scipy.gaussian_kde(bw_method=scalaire) pose h = scalaire ×":
    "is a multiple of it, exactly as scipy.gaussian_kde(bw_method=scalar) sets h = scalar ×",
  "std(données) — d'où une largeur qui s'adapte à la fois à la volatilité (par l'ATR) et à":
    "std(data) — hence a width that adapts both to volatility (through the ATR) and to",
  "l'étalement de la fenêtre (par cet écart-type).":
    "the spread of the window (through this standard deviation).",
  "La grille couvre exactement l'amplitude observée, sans marge : la densité aux deux bords est":
    "The grid covers exactly the observed range, with no margin: the density at both edges is",
  "celle des clôtures extrêmes elles-mêmes, et le profil se lit sur la même plage que le prix.":
    "that of the extreme closes themselves, and the profile reads over the same range as the price.",
  "Somme des cloches, normalisée par 1 / (racine(2π) × h) — le facteur qui fait d'une somme de":
    "Sum of the bells, normalized by 1 / (sqrt(2π) × h) — the factor that turns a sum of",
  "gaussiennes une densité dont l'intégrale vaut 1.":
    "Gaussians into a density whose integral is 1.",
  "Retour en prix (exp) au tout dernier moment : le calcul entier s'est fait en log.":
    "Back to price (exp) at the very last moment: the whole computation was done in log.",
  "Le profil complet est mémorisé lui aussi, pas seulement ses pics : c'est lui qu'on affiche.":
    "The full profile is stored too, not just its peaks: it is what gets displayed.",
  "pane.profile(nom, valeurs, prix) prend les deux tableaux d'un coup, comme plot.xy : un profil":
    "pane.profile(name, values, prices) takes both arrays at once, like plot.xy: a profile",
  "n'est pas une série temporelle. Il est dessiné transposé — prix en vertical, densité en":
    "is not a time series. It is drawn transposed — price vertical, density",
  "horizontal — sur l'échelle de prix du graphe principal, donc chaque bosse est exactement à la":
    "horizontal — on the main chart's price scale, so each bump sits exactly at the",
  "hauteur du prix qu'elle désigne.":
    "height of the price it points to.",
  "headroom réserve un peu de largeur au-delà du pic le plus haut, pour que la courbe ne vienne":
    "headroom keeps a little width beyond the highest peak, so the curve never",
  "jamais coller à la barre de séparation. Ça ne peut pas se faire en divisant les densités avant":
    "touches the divider bar. This cannot be done by dividing the densities before",
  "de les passer : l'échelle de la colonne va toujours de 0 au maximum du tableau reçu, donc son":
    "passing them: the column's scale always goes from 0 to the maximum of the array received, so its",
  "maximum retombe sur le bord quel que soit le facteur appliqué — c'est l'échelle qu'il faut":
    "maximum lands on the edge whatever factor is applied — it is the scale that has to",
  "élargir, pas les valeurs.":
    "be widened, not the values.",
  "Les niveaux (les pics du profil) sont relus ici : la cellule 3 dessine le profil, celle-ci":
    "The levels (the profile's peaks) are read back here: cell 3 draws the profile, this one",
  "surveille les franchissements.":
    "watches for crossings.",
  "Le profil de droite montre OÙ sont les niveaux ; ces points les ramènent sur les bougies, à la":
    "The right-hand profile shows WHERE the levels are; these dots bring them back onto the candles, at the",
  "même hauteur que la bosse qui les a produits.":
    "same height as the bump that produced them.",
  ".dots, et pas .line, pour une raison de fond : les niveaux sont recalculés à intervalle régulier":
    ".dots, not .line, for a fundamental reason: the levels are recomputed at regular intervals",
  "et rien ne garantit que le « niveau n° 3 » d'aujourd'hui soit le même objet que le « niveau n° 3 »":
    "and nothing guarantees that today's “level #3” is the same object as yesterday's “level #3”",
  "d'hier — un niveau peut apparaître, se décaler, disparaître, et tous ceux du dessus changent":
    "— a level can appear, shift, disappear, and all those above it then change",
  "alors de rang. Une ligne relierait ces valeurs entre elles et inventerait une continuité qui":
    "rank. A line would join these values and invent a continuity that",
  "n'existe pas ; des points ne relient rien, donc un changement de rang ne se voit tout simplement":
    "does not exist; dots join nothing, so a change of rank simply does not",
  "pas. C'est exactement ce que fait le scatter de l'implémentation Python d'origine.":
    "show. That is exactly what the scatter of the original Python implementation does.",
  ".dots est aussi le seul tracé qui laisse de vrais trous : les autres prolongent leur dernière":
    ".dots is also the only plot that leaves real gaps: the others extend their last",
  "valeur jusqu'au bord droit du graphe, celui-ci ne dessine rien tant que le script n'émet pas.":
    "value up to the right edge of the chart, this one draws nothing while the script emits nothing.",
  "C'est ce qui permet à un segment de s'arrêter net quand son niveau cesse d'être détecté, au lieu":
    "That is what lets a segment stop dead when its level is no longer detected, instead",
  "de filer à l'horizontale pour toujours. Appelé à chaque bougie (pas seulement sur la dernière),":
    "of running horizontally forever. Called on every bar (not only the last one),",
  "il laisse donc derrière lui la trace de l'historique des niveaux.":
    "it therefore leaves behind a trace of the levels' history.",
  "Un profil bruité peut sortir trente pics ; les tracer tous couvrirait les bougies et donnerait":
    "A noisy profile can produce thirty peaks; plotting them all would cover the candles and give",
  "trente entrées de légende. On garde les plus proches du cours — ceux contre lesquels le prix":
    "thirty legend entries. Keep the ones closest to the price — those the price",
  "est effectivement en train de jouer — puis on les remet dans l'ordre des prix pour que les":
    "is actually playing against — then put them back in price order so the",
  "numéros de série se lisent de bas en haut.":
    "series numbers read from bottom to top.",
  "Une couleur unique pour tous, comme la vidéo de référence : la couleur d'une série est fixée à":
    "A single color for all, like the reference video: a series' color is set at",
  "son premier point, alors qu'un même niveau passe de résistance à support (et inversement) selon":
    "its first point, while the same level switches from resistance to support (and back) depending",
  "de quel côté du cours il se trouve — la teindre par rôle mentirait dès le premier croisement.":
    "on which side of the price it is — tinting it by role would lie from the first cross.",
  "Ce que fait chaque fichier//":
    "What each file does//",
  "La règle à retenir//":
    "The rule to remember//",
  "L'instance vit dans state parce que CE fichier-ci est rejoué à chaque bougie : un `new` écrit":
    "The instance lives in state because THIS file is replayed on every bar: a `new` written",
  "directement ici reconstruirait un objet vide à chaque passage, et le suivi n'aurait aucune":
    "directly here would rebuild an empty object on every pass, and the tracker would have no",
  "mémoire. Les fichiers importés, eux, ne sont évalués qu'une fois — une instance créée là-bas":
    "memory. Imported files, on the other hand, are evaluated only once — an instance created there",
  "n'aurait pas eu besoin de ce détour.":
    "would not have needed this detour.",
  "Le calcul de densité, isolé du reste : ce fichier ne sait rien des paniques d'affichage, des":
    "The density computation, isolated from the rest: this file knows nothing about display panes,",
  "pics ni des franchissements — on lui donne des bougies, il rend un profil.":
    "peaks or crossings — give it candles, it returns a profile.",
  "Un fichier n'est évalué qu'UNE FOIS par exécution, pas une fois par bougie comme le fichier":
    "A file is evaluated only ONCE per run, not once per bar like the main",
  "principal. C'est ce qui rend une classe utile ici : l'instance construite au premier passage":
    "file. That is what makes a class useful here: the instance built on the first pass",
  "traverse tout l'historique.":
    "lives through the whole history.",
  " l'ATR ne sert qu'à donner un ordre de grandeur à la largeur de bande, et une moyenne franche est":
    " the ATR only gives an order of magnitude for the bandwidth, and a plain mean is",
  " plus facile à raisonner qu'une exponentielle qui traîne son propre historique.":
    " easier to reason about than an exponential dragging its own history along.",
  "Une KDE gaussienne en espace log-prix, à la manière de scipy.gaussian_kde(bw_method=scalaire).":
    "A Gaussian KDE in log-price space, in the manner of scipy.gaussian_kde(bw_method=scalar).",
  " Les réglages sont passés une fois au constructeur plutôt qu'à chaque appel : ils ne changent":
    " The settings are passed once to the constructor rather than on every call: they do not change",
  " pas d'une bougie à l'autre, et les garder sur l'instance évite de les faire circuler.":
    " from one bar to the next, and keeping them on the instance avoids passing them around.",
  "Poids linéaires : la plus ancienne bougie pèse premierPoids, la plus récente 1.":
    "Linear weights: the oldest bar weighs premierPoids, the most recent 1.",
  "Le profil complet, ou null si la fenêtre ne permet pas de largeur de bande exploitable.":
    "The full profile, or null if the window does not allow a usable bandwidth.",
  "Normalisés pour que la somme fasse 1 : la densité obtenue est alors une vraie densité de":
    "Normalized so the sum is 1: the resulting density is then a true probability",
  "probabilité, comparable d'une fenêtre à l'autre quelle que soit la taille de la fenêtre.":
    "density, comparable from one window to the next whatever the window size.",
  "est un multiple, exactement comme scipy pose h = scalaire × std(données).":
    "is a multiple of it, exactly as scipy sets h = scalar × std(data).",
  "La grille couvre exactement l'amplitude observée, sans marge : le profil se lit sur la même":
    "The grid covers exactly the observed range, with no margin: the profile reads over the same",
  "plage que le prix.":
    "range as the price.",
  "La détection de pics, seule. Aucune notion de prix ici : ce fichier prend un tableau de nombres":
    "Peak detection, on its own. No notion of price here: this file takes an array of numbers",
  "et rend des indices — ce qui le rend testable et réutilisable pour n'importe quelle courbe.":
    "and returns indices — which makes it testable and reusable for any curve.",
  "Pics par proéminence : on part du sommet et on descend de chaque côté jusqu'à rencontrer un":
    "Peaks by prominence: start from the top and walk down each side until meeting a",
  " point PLUS HAUT que lui — là, ce n'est plus sa vallée mais celle d'un pic voisin plus grand. La":
    " point HIGHER than it — there, it is no longer its valley but that of a larger neighboring peak. The",
  " plus haute des deux vallées ainsi trouvées donne la hauteur réelle du pic, ce qui distingue un":
    " higher of the two valleys found this way gives the peak's real height, which tells a",
  " vrai sommet d'une simple bosse posée sur le flanc d'un autre.":
    " true summit apart from a mere bump sitting on the flank of another.",
  "@param seuil fraction du pic le plus haut qu'une bosse doit dépasser pour compter.":
    "@param seuil fraction of the highest peak a bump must exceed to count.",
  "Un fichier peut en importer un autre : celui-ci assemble le noyau et le détecteur de pics en un":
    "A file can import another one: this one assembles the kernel and the peak detector into a",
  "seul objet qui garde sa mémoire d'une bougie à l'autre.":
    "single object that keeps its memory from one bar to the next.",
  "Appelé à chaque bougie. Ne recalcule qu'une fois sur recalculTous — entre deux recalculs, le":
    "Called on every bar. Only recomputes once every recalculTous — between two recomputes, the",
  " dernier profil obtenu est réutilisé tel quel, ce qui garde l'exécution sous le budget du":
    " last profile obtained is reused as is, which keeps the run under the engine's",
  " moteur sans rien changer à ce qui est affiché (les niveaux ne bougent pratiquement pas d'une":
    " budget without changing anything displayed (the levels barely move from one",
  " bougie à l'autre).":
    " bar to the next).",
  "\"BUY\" / \"SELL\" au moment exact où le prix franchit un niveau, null le reste du temps. Le":
    "\"BUY\" / \"SELL\" at the exact moment the price crosses a level, null the rest of the time. The",
  " signal précédent vit sur l'instance : c'est tout l'intérêt d'avoir un objet plutôt qu'une":
    " previous signal lives on the instance: that is the whole point of having an object rather than a",
  " fonction, il se souvient sans que l'appelant ait à lui repasser son propre état.":
    " function, it remembers without the caller having to pass its own state back.",
  "Les niveaux les plus proches du cours, remis dans l'ordre des prix — un profil bruité peut en":
    "The levels closest to the price, put back in price order — a noisy profile can produce",
  " sortir trente, et les tracer tous couvrirait les bougies.":
    " thirty of them, and plotting them all would cover the candles.",
  "Ce que ça montre//":
    "What it shows//",
  "Ce que ça n'est pas//":
    "What it is not//",
  "Un croisement, pas un état : on compare à la bougie précédente. Sans ce test, la condition":
    "A cross, not a state: compare with the previous bar. Without this test, the condition",
  "\"histogramme positif\" serait vraie sur toute une tendance et déclencherait une entrée par":
    "\"histogram positive\" would be true throughout a trend and trigger one entry per",
  "bougie, que le pyramiding se contenterait ensuite d'ignorer en silence.":
    "bar, which pyramiding would then just silently ignore.",
  "Une stratégie reste un script : elle peut tracer ce qu'elle veut. Voir l'histogramme sous les":
    "A strategy is still a script: it can plot whatever it wants. Seeing the histogram under the",
  "bougies est ce qui permet de comprendre *pourquoi* un trade s'est déclenché là.":
    "candles is what lets you understand *why* a trade was triggered there.",
  "À quoi ça sert//":
    "What it is for//",
  "Ce qu'il faut regarder dans le panneau//":
    "What to look at in the panel//",
  "Un croisement se détecte par un CHANGEMENT de position relative, pas par la position elle-même.":
    "A cross is detected by a CHANGE in relative position, not by the position itself.",
  "Sans cette mémoire, \"courte au-dessus de longue\" resterait vrai pendant toute une tendance et on":
    "Without this memory, \"short above long\" would stay true throughout a trend and we would",
  "tenterait une entrée à chaque bougie — que le pyramiding se contenterait d'ignorer en silence.":
    "attempt an entry on every bar — which pyramiding would just silently ignore.",
  "Une stratégie reste un script : voir les deux courbes est ce qui permet de comprendre pourquoi":
    "A strategy is still a script: seeing both lines is what lets you understand why",
  "un trade s'est déclenché à cet endroit-là plutôt qu'un autre.":
    "a trade was triggered at that spot rather than another.",
  "Le même signal, vu autrement : l'écart passe par zéro exactement là où les deux courbes se":
    "The same signal, seen differently: the spread goes through zero exactly where the two lines",
  "croisent. La superposition montre QUE les moyennes se croisent ; la pane montre DE COMBIEN on":
    "cross. The overlay shows THAT the averages cross; the pane shows HOW CLOSE they",
  "s'en approche — sur un instrument où les deux courbes restent collées l'une à l'autre, c'est la":
    "get — on an instrument where both lines stay glued to each other, it is the",
  "seule des deux vues qui soit lisible.":
    "only one of the two views that is readable.",
  "Une pane et une superposition posées par le même script sont un seul objet : fermer l'une ferme":
    "A pane and an overlay created by the same script are a single object: closing one closes",
  "l'autre, et le testeur de stratégie avec elles.":
    "the other, and the strategy tester with them.",
  "Ce qu'on y lit//":
    "What you read in it//",
  "Ce que ça demande//":
    "What it requires//",
  "Dit une fois, et seulement si le script tourne pour rien : un graphique sans flux de carnet est":
    "Said once, and only if the script is running for nothing: a chart without an order book feed is",
  "le cas normal, pas une erreur.":
    "the normal case, not an error.",
  "Le pas de la grille est le pas du carnet lui-même, mesuré une fois sur les deux meilleurs":
    "The grid step is the order book's own tick, measured once on the two best",
  "niveaux. Une grille déduite autrement changerait de hauteur dès que le flux saute un niveau.":
    "levels. A grid derived any other way would change height as soon as the feed skips a level.",
  "Une colonne par bougie. Les cellules sont les niveaux du carnet tels quels — pas une moyenne,":
    "One column per bar. The cells are the book levels as they are — not an average,",
  "pas un lissage : la carte est une observation, et interpoler entre deux niveaux inventerait de":
    "not a smoothing: the map is an observation, and interpolating between two levels would invent",
  "la liquidité là où il n'y en avait aucune.":
    "liquidity where there was none.",
  "La carte EST le fond dans son étendue, et remplace les bougies : sur un fond opaque, des":
    "The map IS the background over its extent, and replaces the candles: on an opaque background,",
  "bougies à l'encre sombre ne seraient plus qu'une tache. Ce qui les remplace, c'est la traîne":
    "dark-ink candles would be nothing but a smudge. What replaces them is the trail",
  "des exécutions ci-dessous.":
    "of executions below.",
  "Les exécutions de la bougie, en disques : où la taille est allée, par-dessus la carte de là où":
    "The bar's executions, as discs: where size went, on top of the map of where",
  "elle attendait. Le rayon vient du volume, la couleur du côté qui a traversé le spread.":
    "it was waiting. The radius comes from volume, the color from the side that crossed the spread.",
  "Un iceberg se trahit par un rapport, pas par une taille : ce qui a traversé le niveau contre ce":
    "An iceberg gives itself away through a ratio, not a size: what traded through the level versus what",
  "qu'il a jamais montré. Un gros niveau qui absorbe beaucoup est juste un gros niveau ; un petit":
    "it ever showed. A big level that absorbs a lot is just a big level; a small",
  "niveau qui absorbe autant n'est pas ce qu'il prétend être.":
    "level that absorbs as much is not what it claims to be.",
  "Les deux nombres viennent de sources différentes et c'est le fond du sujet : «book.sizeAt» est":
    "The two numbers come from different sources and that is the heart of the matter: “book.sizeAt” is",
  "la taille *affichée* la plus grande vue sur la bougie, «tape.volumeAt» le volume *exécuté* au":
    "the largest *displayed* size seen on the bar, “tape.volumeAt” the *executed* volume at the",
  "même prix. Un flux qui confondrait les deux rendrait cette détection vide de sens.":
    "same price. A feed that mixed the two up would make this detection meaningless.",
  "Un iceberg dure : tant qu'il absorbe, il est réapprovisionné et redétecté à chaque bougie.":
    "An iceberg lasts: as long as it absorbs, it is refilled and detected again on every bar.",
  "Marquer chaque bougie donnerait des centaines de pastilles sur un seul niveau — mesuré, et":
    "Marking every bar would give hundreds of dots on a single level — measured, and",
  "c'est un détecteur qui a cessé de détecter quelque chose. On ne marque donc que le DÉBUT d'un":
    "that is a detector that has stopped detecting anything. So only the START of an",
  "épisode : le niveau devient suspect, il le reste en silence, et il redevient marquable une fois":
    "episode is marked: the level becomes suspect, stays so silently, and becomes markable again once",
  "qu'il a cessé de l'être.":
    "it has stopped being so.",
  "Un iceberg est PETIT : c'est ce qu'il affiche qui ment, pas ce qu'il absorbe. Un gros niveau":
    "An iceberg is SMALL: it is what it displays that lies, not what it absorbs. A big level",
  "qui encaisse beaucoup est juste un gros niveau, et le signaler noierait le vrai signal sous":
    "that takes in a lot is just a big level, and flagging it would drown the real signal under",
  "les murs. On compare donc chaque niveau à la médiane de la bougie avant de regarder le rapport.":
    "the walls. So each level is compared with the bar's median before looking at the ratio.",
  "La pression de chaque côté du touch, dans sa propre pane : la carte montre où la taille est, ce":
    "The pressure on each side of the touch, in its own pane: the map shows where size is, this",
  "tracé dit de quel côté elle penche. Les deux répondent à des questions différentes et se lisent":
    "plot says which side it leans to. The two answer different questions and read",
  "mieux l'une à côté de l'autre qu'empilées.":
    "better side by side than stacked.",
  "Une barre de plus que la fenêtre par motif : le premier motif a besoin de d valeurs.":
    "One bar more than the window per pattern: the first pattern needs d values.",
  "Un motif ordinal, c'est l'ORDRE de d valeurs consécutives, pas leurs niveaux :":
    "An ordinal pattern is the ORDER of d consecutive values, not their levels:",
  "[12, 15, 14] et [3, 9, 8] sont le même motif. Il y a d! ordres possibles, et le code":
    "[12, 15, 14] and [3, 9, 8] are the same pattern. There are d! possible orders, and the",
  "de Lehmer ci-dessous en numérote chacun une fois et une seule, de 0 à d!-1 : pour":
    "Lehmer code below numbers each of them exactly once, from 0 to d!-1: for",
  "chaque position, on compte combien de valeurs la SUIVENT en lui étant inférieures.":
    "each position, count how many values FOLLOWING it are lower than it.",
  "Quelle numérotation exactement n'a aucune importance pour la suite, et c'est ce qui":
    "Which numbering exactly does not matter for what follows, and that is what",
  "permet de l'écrire autrement que l'implémentation de référence sans changer le":
    "allows writing it differently from the reference implementation without changing the",
  "résultat : l'entropie ne lit que la forme de la distribution, jamais les étiquettes.":
    "result: entropy only reads the shape of the distribution, never the labels.",
  "Entropie de Shannon de cette distribution, divisée par son maximum log2(d!) pour":
    "Shannon entropy of this distribution, divided by its maximum log2(d!) so it",
  "atterrir entre 0 et 1. Ce maximum est atteint quand les d! motifs sont équiprobables.":
    "lands between 0 and 1. That maximum is reached when all d! patterns are equally likely.",
  "Un motif jamais vu ne contribue rien : 0 x log2(0) vaut 0, alors que log2(0) seul":
    "A pattern never seen contributes nothing: 0 x log2(0) is 0, whereas log2(0) alone",
  "vaut -Infini et empoisonnerait toute la somme.":
    "is -Infinity and would poison the whole sum.",
  "L'opacité s'écrit dans la couleur : les options de tracé n'ont pas de champ opacity et le rendu":
    "Opacity is written into the color: plot options have no opacity field and rendering",
  "passe par un canvas, qui ne comprend pas color-mix().":
    "goes through a canvas, which does not understand color-mix().",
  "Le dénominateur et le numérateur de la survie : combien de tendances passées ont atteint v.":
    "The denominator and numerator of survival: how many past trends reached v.",
  "La survie conditionnelle empirique, en pourcentage. null quand aucune tendance passée n'a même":
    "The empirical conditional survival, as a percentage. null when no past trend even",
  "atteint l'âge actuel : il n'y a alors rien sur quoi conditionner, et 0 % serait un mensonge.":
    "reached the current age: there is then nothing to condition on, and 0 % would be a lie.",
  "Le percentile d'ATR sur la fenêtre : sa place, en pourcentage, parmi les ATR récents.":
    "The ATR percentile over the window: its rank, as a percentage, among recent ATRs.",
  "Une avance par barre, sans garde. Le réflexe venu de Pine serait d'écrire bar.isNew() ici,":
    "One step per bar, unguarded. The reflex from Pine would be to write bar.isNew() here,",
  "comme son barstate.isconfirmed — ce serait faux : bar.isNew() n'est vrai que sur la DERNIÈRE":
    "like its barstate.isconfirmed — that would be wrong: bar.isNew() is only true on the LAST",
  "barre du rejeu, parce que ce moteur reconstruit l'état depuis la barre 0 à chaque exécution":
    "bar of the replay, because this engine rebuilds state from bar 0 on every run",
  "(voir buildBarApi). Avec ce garde, la machine n'avançait qu'une fois et le tableau restait":
    "(see buildBarApi). With that guard, the machine advanced only once and the table stayed",
  "vide. Rejouer tout l'historique à chaque fois est précisément ce qui rend cette boucle sûre.":
    "empty. Replaying the whole history every time is precisely what makes this loop safe.",
  "La tendance vient de se retourner : on archive sa longueur dans le seau où elle est née,":
    "The trend has just reversed: archive its length in the bucket where it was born,",
  "puis on repart à un.":
    "then start again at one.",
  "L'état de maturité, dans l'ordre où il est décidé : l'absence de données passe avant tout le":
    "The maturity state, in the order it is decided: missing data comes before everything",
  "reste, parce qu'un âge sans rien à quoi le comparer ne dit rien du tout.":
    "else, because an age with nothing to compare it to says nothing at all.",
  "L'opacité du remplissage dit la durabilité : plus la survie est haute, plus le ruban est franc.":
    "The fill's opacity shows durability: the higher the survival, the bolder the ribbon.",
  "Le marqueur est posé sur chaque barre de retournement : c'est un point par barre, il doit":
    "The marker is placed on every reversal bar: it is one point per bar, it must",
  "s'accumuler sur tout l'historique. L'alerte, elle, ne sort que sur la dernière barre —":
    "accumulate over the whole history. The alert, however, only fires on the last bar —",
  "bar.isNew() est ici à sa vraie place, sinon un rejeu en enverrait des centaines.":
    "bar.isNew() is in its rightful place here, otherwise a replay would send hundreds of them.",
  "Une seule alerte d'épuisement par tendance : le drapeau se remet à zéro au retournement suivant.":
    "A single exhaustion alert per trend: the flag resets on the next reversal.",
  "La couleur porte le sens de la tendance ; le « (?) » porte la fiabilité, parce que les":
    "The color carries the trend direction; the “(?)” carries the reliability, because the",
  "deux sont des informations différentes et qu'une seule couleur ne peut pas dire les deux.":
    "two are different pieces of information and a single color cannot say both.",
};
