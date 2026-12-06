/** English text of the interactive tutorial. Mirrors `scriptTutorialSteps.ts` (the French reference): same track ids,
 *  same step ids, same number of paragraphs and list items. Merged into the French tracks at read time, so the code,
 *  diagrams and datasets stay defined once; only the prose and the code comments are swapped. */

export interface ScriptTutorialStepTextEn {
  title: string;
  paragraphs: string[];
  list?: string[];
}

export interface ScriptTutorialTrackTextEn {
  title: string;
  steps: Record<string, ScriptTutorialStepTextEn>;
}

export const SCRIPT_TUTORIAL_TEXT_EN: Record<string, ScriptTutorialTrackTextEn> = {
  indicator: {
    title: "Build an indicator",
    steps: {
      "first-plot": {
        title: "Step 1 — The very first plot",
        paragraphs: [
          "Before talking about prices or indicators, let's check that the whole loop works: write code, run it, see a result. plot.pane(name) creates a dedicated pane and returns an object to draw on; .line(name, value) draws a line in it — here a flat line at value 1, just to see something appear.",
          "The code next to this text has already run automatically — look at the chart: a new pane has appeared below the candles, with a flat line named “Test”. That is exactly what plot.pane(...).line(...) does: open (or update) a dedicated pane, one value per candle.",
        ],
      },
      "real-price": {
        title: "Step 2 — Replace the fixed value with a real price",
        paragraphs: [
          "1 was just for testing — a proper indicator reads the real price. market.close(0) returns the closing price of the current candle (the 0 in parentheses means “the current candle”).",
          "The flat line is replaced by a line that faithfully follows the closing price, candle after candle — the script has just replayed the whole visible history, one candle at a time.",
        ],
      },
      "moving-average": {
        title: "Step 3 — Compute a moving average",
        paragraphs: [
          "market.series(\"close\", 20) returns an array of the last 20 closes; math.sma turns it into a simple moving average. We also switch to plot.overlay instead of plot.pane: a moving average is a price, so it makes sense drawn directly over the candles rather than in its own pane.",
          "sma20 ?? market.close(0): the very first 19 candles of the history do not have 20 closes behind them yet, so math.sma returns null rather than a wrong value — the ?? shows the current price instead until the average has enough history, rather than leaving a gap in the line.",
        ],
      },
      "second-average": {
        title: "Step 4 — A second, faster average",
        paragraphs: [
          "An indicator with a single average does not say much; let's add a second, shorter and therefore more responsive one — the very principle of a moving-average crossover.",
          "Two lines are now drawn over the price. The signal we care about: the exact moment the short one (SMA 5) crosses the long one (SMA 20).",
        ],
      },
      "state-memory": {
        title: "Step 5 — Remember the previous candle",
        paragraphs: [
          "Detecting a crossover means comparing “where the two averages were a moment ago” with “where they are now” — but a script only sees one candle at a time. state.get/state.set exist exactly for that: carrying a value from one candle to the next.",
          "state.get(\"prevSma20\", null) reads the value stored on the previous candle (null if it has never been set — the very first candle of the replay). state.set writes the current value so the next candle can in turn read it as “prevSma20”.",
        ],
      },
      "cross-signal": {
        title: "Step 6 — Detect the crossover and signal it",
        paragraphs: [
          "Everything is in place to compare before/after and act at the right moment. bar.isNew() ensures the signal fires only once — on the very last candle of the replay — rather than on every re-read of the whole history.",
          "A green arrow appears at each bullish crossover, a red arrow at each bearish one, each with its own word displayed right next to it (text: \"BUY\"/\"SELL\"), and an alert is recorded every time — a complete, working indicator written in about ten lines.",
        ],
      },
      "cell-mode": {
        title: "Step 7 — Cell mode (Jupyter-style)",
        paragraphs: [
          "You have just built this indicator step by step, one tutorial step at a time. The same idea exists inside a single script, through cell mode: an @block comment at the start of a line delimits a “cell”, and Shift+Enter (or the “Run cell” button) runs the script from the very beginning up to the end of the cell containing the cursor — not the whole script, and not that cell on its own either (this engine keeps no variables between two runs, so an isolated cell reading a variable defined above it would fail immediately).",
          "Try it: put the cursor in Cell 1 next to this text and press Shift+Enter — only the two moving averages are displayed. Cursor in Cell 2, Shift+Enter: nothing more is displayed (it only stores a value), but the computation did take place. Cursor in Cell 3, Shift+Enter: the crossover is finally detected and the BUY/SELL arrows appear — exactly the result of the previous step, obtained this time cell by cell inside a single script rather than step by step in this tutorial.",
        ],
      },
      "save-and-more": {
        title: "Step 8 — Save your script",
        paragraphs: [
          "In the real editor (not this demo), Ctrl+S (or the “Save” button) saves the code. The very first time, it asks for a name (Script 1 lacks a bit of flair — call it “SMA crossover”, for example); after that, Ctrl+S saves directly without asking again. “Save as” lets you rename/duplicate at any time. Once saved, the script automatically appears in the indicator picker, under “My scripts” — just like any built-in RSI or MACD.",
          "You now know how to write a complete indicator from a single chart. Let's move on to a much more advanced example, which combines everything you have just learned with a capability you have not seen yet: reading several timeframes at once, to build a real multi-timeframe RSI correlation table.",
        ],
      },
      resample: {
        title: "Step 9 — Read another timeframe: market.resample",
        paragraphs: [
          "Until now, market.* has only ever read the candles shown on the chart (here, 5-minute candles). market.resample(interval) groups those same candles into wider ones — 15 minutes, 1 hour, 4 hours, 1 day — and returns an object with exactly the same functions as market.* itself (close, series, …), but read on that aggregated timeframe.",
          "It is not a new data source: this library fetches nothing from elsewhere, it simply recomputes wider candles from the ones already there — exactly what would happen if you changed the interval of the chart itself.",
        ],
      },
      "resample-loop": {
        title: "Step 10 — Repeat for the five timeframes",
        paragraphs: [
          "The goal: the RSI on 1D, 4H, 1H, 15min and 5min, all at once. Rather than writing the same computation five times, an array of timeframes and .map(): for each one, market.resample(tf.interval) gives that timeframe's candles and ta.rsi(...) computes its RSI.",
          "rows is now an array of five { label, rsi } — one per timeframe, ready to be displayed in the next step.",
        ],
      },
      "plot-table": {
        title: "Step 11 — Build the table with plot.table",
        paragraphs: [
          "For each row, a simple threshold-based signal: RSI ≥ 60 → \"BUY\" (overbought, i.e. bullish momentum), RSI ≤ 40 → \"SELL\", in between → \"WAIT\". The row color follows the same signal, for an at-a-glance read.",
          "plot.table(rows, options) then displays it all anchored at the top right of the chart — called unconditionally on every candle (no bar.isNew() here), since only the last call counts: the chart always shows the most recent version, never a pile of stacked tables.",
        ],
      },
      confluence: {
        title: "Step 12 — Detect the confluence and alert",
        paragraphs: [
          "Last piece: if all five timeframes suggest BUY (or all SELL), that is a real confluence — far more reliable than a single isolated timeframe. .every(...) checks that every row agrees; the table title reflects this overall verdict, and a signal plus an alert fire only once (bar.isNew()) at the moment the confluence appears.",
          "This is a complete multi-timeframe indicator: five RSIs computed on five different timeframes from a single chart, displayed in a table, with confluence detection — all in about thirty commented lines.",
        ],
      },
      "wrap-up": {
        title: "Step 13 — Going further",
        paragraphs: [
          "You have just built two complete indicators: a moving-average crossover, then a multi-timeframe RSI confluence table — both rely on exactly the same building blocks (market.*, ta.*, state.*, plot.*, bar.isNew()), combined differently. That is all most indicators need.",
        ],
        list: [
          "chart.indicator(id) reads an indicator already on the chart (an RSI, a MACD…) instead of recomputing everything yourself — see chart.* below.",
          "ta.* computes common technical indicators (RSI, MACD, Bollinger, stochastic…) on demand, without having to add them visually to the chart — see ta.* below.",
          "The “Examples” section below contains eight complete scripts ready to copy, each in a different style (composite score, band breakout, volume detector…).",
          "Each of the following sections documents one family of functions in full (market.*, chart.*, plot.*, state.*, bar.*, math.*, ta.*) — it is the complete reference, to look up as you need it rather than read in one go.",
        ],
      },
    },
  },
  math: {
    title: "Math functions",
    steps: {
      square: {
        title: "Step 1 — A simple function: the square",
        paragraphs: [
          "A script can plot any mathematical function, not just trading indicators — handy to see how a formula actually behaves without leaving the chart. Here, t is simply a counter that advances by one on each candle (state.*, already seen in the first tutorial), reset to zero every 40 steps to stay readable on screen.",
          "square is a lambda — an arrow function (x) => expression, the shortest way to write a function in JavaScript. The plotted result: a parabola, exactly the expected shape of x².",
        ],
      },
      affine: {
        title: "Step 2 — Linear function (y = ax + b)",
        paragraphs: [
          "A linear (affine) function is a straight line: a is the slope (how fast it rises), b the intercept (the starting value, at x = 0). Here a and b are default parameters of the lambda — just like any JavaScript function can have.",
        ],
      },
      logarithm: {
        title: "Step 3 — Logarithmic function",
        paragraphs: [
          "math.log(x) is the natural logarithm — fast growth at first, then slower and slower, and no value for x ≤ 0 (hence the +1, to avoid log(0) on the very first step, when t is still 0).",
        ],
      },
      gaussian: {
        title: "Step 4 — Gaussian curve (the bell)",
        paragraphs: [
          "The normal distribution formula: a peak centered on mu, wider or narrower depending on sigma. Both are themselves default parameters of the lambda (x, mu = 20, sigma = 8) — the same mechanism as a/b in the linear step.",
          "×100 only to enlarge the scale on screen (Math.exp(...) alone always stays between 0 and 1) — a purely visual choice, not a mathematical one.",
        ],
      },
      derivative: {
        title: "Step 5 — The derivative: the slope of a real curve",
        paragraphs: [
          "Enough abstract curves — the numerical derivative applies very concretely to the real price: how much it changed from one candle to the next, its “speed”. Positive, the price is rising; negative, it is falling; close to zero, it is flat.",
          "It is literally market.close(0) - market.close(1) — no fancy formula needed, the simplest numerical derivative is just the difference between two consecutive values.",
        ],
      },
      band: {
        title: "Step 6 — Fill between two curves: a home-made envelope",
        paragraphs: [
          "The building blocks seen so far (lambdas, standard deviation) are enough to build a real volatility envelope: moving average ± 2 standard deviations. .band colors the area between two curves directly — see plot.* below for the full details of this method.",
          "Here the envelope and its average share one and the same plot.overlay(\"Enveloppe\"): two series (.band then .line) in a single pane/single legend entry, rather than two independent calls — the same principle as plot.pane for dedicated panes. lineWidth: 3 thickens the moving average itself, to tell it apart from the edges of the envelope.",
        ],
      },
      matrix: {
        title: "Step 7 — A matrix: RSI correlation across timeframes",
        paragraphs: [
          "A matrix, in JavaScript, is just an array of arrays — nothing more exotic than that. Here: five series of closes (one per timeframe, via market.resample, already seen in the previous tutorial), then a 5×5 matrix where cell [i][j] is the correlation between series i and series j (always 1 on the diagonal: a series is perfectly correlated with itself).",
          "math.correlation(a, b) does the whole computation; two nested .map() calls (one for rows, one for columns) are enough to build the entire matrix. plot.table displays the result exactly like a real table of numbers. 20 points per series (no more): the widest timeframe (1D) does not have many more in total in this demo — math.correlation needs two series of the same length to compare the same 20 points everywhere, otherwise the comparison would be meaningless.",
        ],
      },
      "math-wrap-up": {
        title: "Step 8 — Going further",
        paragraphs: [
          "These seven functions (square, linear, logarithm, Gaussian, derivative, fill between two curves, matrix) cover most of what a mathematical script needs — the rest is just combinations of the same building blocks.",
        ],
        list: [
          "math.* (below) already covers standard deviation, variance, covariance, z-score and percentiles — no need to rewrite them by hand.",
          "Any standard JavaScript function (Math.sin, Math.cos, Math.tan, Math.pow, Math.abs…) can be used as is in a script — Math itself is never disabled by the sandbox (see “Security and limits” below).",
          "The first track of this tutorial (“Build an indicator”) applies these same ideas to concrete trading signals, if you have not done it yet.",
        ],
      },
    },
  },
  notebook: {
    title: "Notebook mode",
    steps: {
      "notebook-button": {
        title: "Step 1 — The ▶ button on the active cell",
        paragraphs: [
          "Cell mode (@block, already seen in the first tutorial) goes further than a keyboard shortcut: click inside a cell and a small ▶ button appears on it — clicking it does exactly what Shift+Enter does, without having to aim for the toolbar button. The real novelty is what happens next: the cell's result is displayed right below it, directly in the editor — notebook-style, not in a separate panel.",
          "Try it: click inside Cell 1 next to this text, then on the ▶ button that appears on its @block line. A short text appears right below the cell. Do the same with Cell 2.",
        ],
      },
      "notebook-value": {
        title: "Step 2 — console.log and the auto-displayed value",
        paragraphs: [
          "Two distinct things appear below a cell: the text of any console.log it contains, and — new and specific to notebook mode — the value of its very last line, if that line is a bare expression (neither assigned to a variable with =, nor already printed by a console.log). Exactly how a real notebook behaves: a cell ending with an expression displays its result automatically, without wrapping it in console.log.",
          "Try it: run Cell 1 (the console.log text appears), then Cell 2 — carre(6) is not wrapped in any console.log, and yet its value (36) is displayed anyway.",
        ],
      },
      "notebook-xy-line": {
        title: "Step 3 — plot.xy: plot a mathematical function",
        paragraphs: [
          "plot.xy(name, x, y, options?) is this engine's equivalent of matplotlib: a completely free chart, unrelated to the candles — you pass it two arrays of numbers, one point per index. It is the function made for visualizing a computation rather than a trading indicator, exactly what the “Math functions” tutorial was cobbling together candle by candle so far.",
          "Run Cell 2 to see the parabola y = x² appear, built in one go from an array of x values from -10 to 10.",
        ],
      },
      "notebook-xy-scatter": {
        title: "Step 4 — A scatter plot, with axis titles",
        paragraphs: [
          "draw: \"scatter\" plots independent points rather than a connected line — the right choice to spot a possible correlation between two series, rather than a continuous function. xLabel/yLabel/title label the axes and the chart, exactly like ax.set_xlabel/ax.set_ylabel/ax.set_title in matplotlib.",
          "Here: the volume and the price change (in %) of the last 30 candles, one point per candle — a rather scattered cloud reflects the absence of a simple link between the two.",
        ],
      },
      "notebook-wrap-up": {
        title: "Step 5 — Going further",
        paragraphs: [
          "The per-cell ▶ button, the inline output (text, auto-displayed value, chart) and plot.xy together form a real little notebook inside the script editor — handy to explore a computation or an idea before integrating it into a complete indicator.",
        ],
        list: [
          "plot.* (below) covers plot.xy in full, alongside plot.pane/plot.overlay for indicators that stay on the chart itself.",
          "The “Math functions” tutorial applies the same pure-computation ideas (lambdas, derivative, matrix…) to curves plotted on the chart rather than as cell output.",
          "The first tutorial (“Build an indicator”) explains @block and Shift+Enter from the start, if you have not done it yet.",
        ],
      },
    },
  },
  "kde-levels": {
    title: "Support/resistance levels (KDE)",
    steps: {
      histogram: {
        title: "Step 1 — The idea: a price histogram",
        paragraphs: [
          "A support/resistance level is a price zone where the market has lingered most often recently — the simplest way to spot it: split recent closes into price buckets (“bins”) and count how many closes fall into each. A bucket with many closes is a zone where the price has “parked”.",
          "plot.xy(name, x[], y[], options?) draws a free chart, independent of the candles — x and y are two arrays of the same length, one point per index. Here, the number of closes per bucket on x and each bucket's price on y: the result reads like a histogram lying on its side, price vertical, density horizontal — exactly the orientation of a real “market profile”.",
          "The resulting curve is jagged, almost noisy — normal, a raw histogram is very sensitive to the luck of which closes fall exactly into which bucket. That is precisely what the next step fixes.",
        ],
      },
      "kde-smooth": {
        title: "Step 2 — Smooth the histogram with a Gaussian kernel (KDE)",
        paragraphs: [
          "A histogram depends heavily on exactly where the bucket boundaries fall — changing BIN_COUNT changes the shape of the result. A KDE (kernel density estimation) solves this: instead of a close “voting” only for its own bucket, it votes for its whole neighborhood, with a weight that decreases along a Gaussian bell (Math.exp(-0.5 * z²)) as you move away from it.",
          "BANDWIDTH controls the width of that bell — larger is smoother (but less precise); smaller is closer to the data (but noisier). Fixed for now; next step: adapt it automatically to market volatility.",
        ],
      },
      "kde-weighted": {
        title: "Step 3 — Weight recent closes more heavily",
        paragraphs: [
          "For now every close in the window counts equally — a close from 60 candles ago weighs as much as yesterday's. FIRST_W changes that: the oldest close in the window weighs FIRST_W (close to 0 = almost ignored), the most recent always weighs 1 — a simple linear ramp between the two.",
          "Each term of the sum is now multiplied by its own weight (weights[i]) before being added — the rest of the computation (the Gaussian bell itself) does not change.",
        ],
      },
      "kde-atr-bandwidth": {
        title: "Step 4 — Adapt the kernel width to volatility (ATR)",
        paragraphs: [
          "A fixed BANDWIDTH is too narrow in a quiet market and too wide in a choppy one — the same width does not mean the same thing at different volatilities. ta.atr(...) gives the recent average range of the candles; using it as the basis of the bandwidth (multiplied by a factor, here 3) makes the kernel breathe with the market, automatically.",
          "ta.atr can return null until it has enough history (see ta.* below) — hence the ?? 1 right after it, a fallback value so the computation does not break during the very first candles of the replay.",
        ],
      },
      "find-peaks": {
        title: "Step 5 — Detect the profile's peaks: the levels",
        paragraphs: [
          "The profile is ready — what remains is to extract concrete levels rather than a curve to look at. A level is a local peak of the profile: a point higher than its two immediate neighbors. But a noisy profile has dozens of meaningless micro-peaks; prominence filters them out: the height of a peak above the higher of the two “troughs” around it before the curve comes back up to a point as high as the peak. A truly isolated top has high prominence; a mere ripple on the side of a wider peak has low prominence.",
          "PROM_THRESH sets the threshold, as a fraction of the highest peak of the whole profile — 0.12 keeps only peaks at least 12% as high as the highest one (a 60-candle window, as here, gives a noisier profile than a real production window of 365 — a more permissive threshold compensates). plot.table displays the detected prices in addition to the profile itself.",
          "The code is now long enough to be worth splitting into cells (@block, already seen in the “Build an indicator” tutorial) — put the cursor in a cell and Shift+Enter runs from the very beginning up to the end of that cell, not just that cell on its own (this engine keeps no variables between two runs). Handy to recompute only Cell 3 (the plotting) without rerunning everything when only the display changes.",
        ],
      },
      "levels-on-chart": {
        title: "Step 6 — Show the levels in a right-docked pane",
        paragraphs: [
          "plot.xy was perfect for understanding the profile itself, but a trader wants to see the levels next to the candles at all times, not on a separate chart that has to be reopened. plot.pane(name, { dock: \"right\" }) does that: instead of stacking below the price like a classic RSI/MACD pane, the pane docks on the right edge of the chart, which then shares the horizontal space with it — synchronized with the same candles (same zoom, same panning).",
          "A single pane named “Niveaux”, with one series per detected level inside it — the same principle as “several lines in one pane” seen above, just docked on the side rather than at the bottom. Since the number of levels varies from one computation to the next, each series is named by its rank (“Niveau 1”, “Niveau 2”…) rather than by its value.",
        ],
      },
      "recalc-throttle": {
        title: "Step 7 — Recompute only now and then",
        paragraphs: [
          "This script already works correctly, but it recomputes the ENTIRE profile on EVERY candle of the replay — on a real history of several thousand candles (not the 140 of this demo), that gets slow. A full replay has an 8-second budget; a new live candle, only 1.5 seconds. Measured on an equivalent production script: recomputing on every candle takes ~2.6s over ~2500 candles — well under the 8s of the initial replay, but already above the 1.5s of a live candle.",
          "state.get/set (already seen in the “Build an indicator” tutorial) solves this: a candle counter carried from one candle to the next, and the computation is redone only every RECALC_EVERY candles — the rest of the time, the last stored result is simply read back. Support/resistance levels do not move from one candle to the next anyway, so nothing is lost by refreshing them a little less often.",
        ],
      },
      "crossing-signal": {
        title: "Step 8 — Detect crossings",
        paragraphs: [
          "Last piece: signal when the price crosses a level, not just display it. sig stores (again via state) the direction of the last known crossing — 1 for an upward crossing, -1 for a downward one. On each candle, the previous and current closes are compared with each level; a signal fires only if sig has actually changed since the previous candle, not on every candle where it stays true.",
          "plot.signal({ type, price }) places a BUY/SELL arrow at the current close — the same function as in the very first tutorial, here triggered by level detection rather than by a moving-average crossover.",
        ],
      },
      "kde-wrap-up": {
        title: "Step 9 — Going further",
        paragraphs: [
          "A complete support/resistance indicator, from the simple idea of a histogram to a real crossing signal — eight steps, each adding one building block to the previous one, without ever rewriting everything. It is the best reflex when facing a complex script (whether written here or ported from elsewhere, such as an existing Python algorithm): break it into small steps that each display something, rather than trying to write the final version in one go.",
          "For a real deployment (not this 140-candle demo): WINDOW=365, GRID=200, RECALC_EVERY set around 15-20 — measured on a history of ~2500 candles, RECALC_EVERY=20 takes ~278ms (a wide margin under both timeouts), RECALC_EVERY=1 takes ~2.6s (over the 1.5s budget of a live candle, even if the initial replay just makes it).",
        ],
        list: [
          "state.* (below) documents state.get/set — the mechanism that made barIndex, levels and sig persist from one candle to the next in this track.",
          "ta.* (below) covers ta.atr and all the other ready-to-use technical indicators.",
          "plot.* (below) documents plot.xy (free profile), plot.pane (including its dock: \"left\"|\"right\" option) and plot.signal (crossing markers) in depth.",
          "The “Build an indicator” tutorial explains bar.isNew() and introduces cell mode (@block) for the first time, if how Shift+Enter works was not already clear here.",
        ],
      },
    },
  },
};

/** French code comment (exact text, one line at a time, as `codeComments()` reads it) → English. */
export const SCRIPT_TUTORIAL_COMMENTS_EN: Record<string, string> = {
  "label : ce qui s'affichera dans le tableau. interval : ce que market.resample() attend.":
    "label: what the table will show. interval: what market.resample() expects.",
  "Juste pour vérifier au passage : le RSI du plus grand timeframe (1J), dans son propre panneau.":
    "Just a quick check along the way: the RSI of the widest timeframe (1J = 1 day), in its own pane.",
  "Seuils simples : au-dessus de 60 on penche haussier, en dessous de 40 baissier, sinon on attend.":
    "Simple thresholds: above 60 we lean bullish, below 40 bearish, otherwise we wait.",
  "Confluence = les CINQ timeframes d'accord entre eux, pas juste la majorité.": "Confluence = ALL FIVE timeframes agree, not just the majority.",
  "Le titre du tableau affiche toujours le verdict global, même quand il vaut WAIT.": "The table title always shows the overall verdict, even when it is WAIT.",
  "Un seul signal + une seule alerte au moment précis où la confluence apparaît, pas à chaque":
    "A single signal + a single alert at the exact moment the confluence appears, not on every",
  "bougie où elle reste vraie.": "candle where it stays true.",
  "Une lambda : une fonction fléchée, la façon la plus courte d'écrire une fonction en JS.":
    "A lambda: an arrow function, the shortest way to write a function in JS.",
  "t avance de 1 à chaque bougie, et repart de 0 tous les 40 pas pour rester lisible à l'écran.":
    "t advances by 1 on each candle, and restarts from 0 every 40 steps to stay readable on screen.",
  "Une série de clôtures par timeframe — market.resample déjà vu dans le tutoriel précédent.":
    "One series of closes per timeframe — market.resample, already seen in the previous tutorial.",
  "Même longueur (20) pour les cinq, sans quoi math.correlation comparerait des séries de tailles":
    "Same length (20) for all five, otherwise math.correlation would compare series of different",
  "différentes et ne saurait pas quels points associer entre eux.": "sizes and would not know which points to pair together.",
  "La matrice : un tableau de tableaux — matrix[i][j] = corrélation entre la série i et la série j.":
    "The matrix: an array of arrays — matrix[i][j] = correlation between series i and series j.",
  "nombre de bougies utilisées pour construire le profil": "number of candles used to build the profile",
  "nombre de tranches de prix": "number of price buckets",
  "pas encore assez d'historique en tout début de rejeu": "not enough history yet at the very start of the replay",
  "toutes les clôtures identiques — rien à découper en tranches": "all closes identical — nothing to split into buckets",
  "résolution du profil (nombre de points où la densité est évaluée)": "profile resolution (number of points where the density is evaluated)",
  "largeur du noyau, en unités de prix — fixe pour l'instant": "kernel width, in price units — fixed for now",
  "Densité gaussienne : chaque clôture \"vote\" pour tout son voisinage, pas juste sa propre tranche.":
    "Gaussian density: each close \"votes\" for its whole neighborhood, not just its own bucket.",
  "poids de la clôture la plus ancienne de la fenêtre (1.0 = poids uniforme)": "weight of the oldest close in the window (1.0 = uniform weight)",
  "multiplicateur d'ATR utilisé comme largeur de bande": "ATR multiplier used as the bandwidth",
  "proéminence minimale d'un pic, en fraction du pic le plus haut": "minimum prominence of a peak, as a fraction of the highest peak",
  "ne recalculer les niveaux que tous les N bougies": "recompute the levels only every N candles",
};
