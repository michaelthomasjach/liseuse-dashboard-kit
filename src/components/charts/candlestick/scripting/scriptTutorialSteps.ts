import type { Candle } from "../interfaces/Candle.interface";
import { SCRIPT_TUTORIAL_INTRADAY_DATA } from "./scriptTutorialIntradaySampleData";
import { getIndicatorLanguage, type IndicatorLanguage } from "../indicatorLanguage";
import { scriptDocsLanguage, translateCodeComments } from "./scriptDocsLanguage";
import { SCRIPT_TUTORIAL_COMMENTS_EN, SCRIPT_TUTORIAL_TEXT_EN } from "./scriptTutorialStepsEn";

/** Steps for `ScriptInteractiveTutorial.tsx` — plain data, same "no JSX" convention as
 *  `scriptApiReference.ts` (see its own doc), migrated from that file's former static "tutorial"
 *  section (steps 2-9 of the original walkthrough; step 1, "open the editor", no longer applies once
 *  the tutorial embeds a working editor of its own). Each step with `code` set auto-runs that code
 *  the moment it becomes current (see `ScriptInteractiveTutorial.tsx`) — the reader sees the
 *  "expected" result before touching anything, then can edit and re-run freely.
 *
 *  Two parts: steps 1-6 build a simple SMA-crossover indicator against the daily-spaced
 *  `SCRIPT_TUTORIAL_DATA`; steps 8-11 build a genuinely more advanced one (a multi-timeframe RSI
 *  confluence table, exercising `market.resample`/`plot.table`) against the finer intraday
 *  `SCRIPT_TUTORIAL_INTRADAY_DATA` (see `data` below) — step 7 bridges the two, step 12 closes. */
export interface ScriptTutorialStep {
  id: string;
  title: string;
  paragraphs: string[];
  /** Key into `SCRIPT_DIAGRAM_REGISTRY` (`scriptDiagramRegistry.ts`). */
  diagramKey?: string;
  /** Only the closing step — the "pour aller plus loin" pointers back into the full reference. */
  list?: string[];
  /** Absent = no runnable code for this step (the transition and closing steps) — the editor/
   *  preview column is hidden entirely rather than shown empty. */
  code?: string;
  /** Overrides `SCRIPT_TUTORIAL_DATA` as this step's own preview dataset — the multi-timeframe
   *  steps need real intraday bars (`SCRIPT_TUTORIAL_INTRADAY_DATA`) for `market.resample(...)` to
   *  have anything to aggregate; every other step keeps using the default daily-spaced one. */
  data?: Candle[];
}

/** One selectable tutorial track — `ScriptInteractiveTutorial.tsx` shows a small tab strip above
 *  the step pills to switch between tracks, resetting to that track's own step 1 on switch. Each
 *  track is a fully independent narrative with its own step numbering (a track's own steps start
 *  back at "Étape 1"), not a continuation of the other. */
export interface ScriptTutorialTrack {
  id: string;
  title: string;
  steps: ScriptTutorialStep[];
}

const INDICATOR_TRACK_STEPS: ScriptTutorialStep[] = [
  {
    id: "first-plot",
    title: "Étape 1 — Le tout premier tracé",
    paragraphs: [
      "Avant même de parler de prix ou d'indicateur, vérifions que le circuit complet fonctionne : écrire du code, l'exécuter, voir un résultat. plot.pane(nom) crée un panneau dédié et renvoie un objet sur lequel dessiner ; .line(nom, valeur) y trace une courbe — ici une droite plate à la valeur 1, juste pour voir apparaître quelque chose.",
      "Le code ci-contre s'est déjà exécuté automatiquement — regardez la chart : un nouveau panneau est apparu sous les bougies, avec une ligne plate nommée « Test ». C'est exactement ce que fait plot.pane(...).line(...) : ouvrir (ou mettre à jour) un panneau dédié, une valeur par bougie.",
    ],
    diagramKey: "plotOwnPane",
    code: `plot.pane("Test").line("Test", 1);\n`,
  },
  {
    id: "real-price",
    title: "Étape 2 — Remplacer la valeur fixe par un vrai prix",
    paragraphs: [
      "1, c'était pour tester — un indicateur digne de ce nom lit le prix réel. market.close(0) retourne le cours de clôture de la bougie courante (le 0 entre parenthèses veut dire « la bougie en cours »).",
      "La ligne plate est remplacée par une courbe qui suit fidèlement le prix de clôture, bougie après bougie — le script vient de rejouer tout l'historique visible, une bougie à la fois.",
    ],
    code: `plot.pane("Clôture").line("Clôture", market.close(0));\n`,
  },
  {
    id: "moving-average",
    title: "Étape 3 — Calculer une moyenne mobile",
    paragraphs: [
      "market.series(\"close\", 20) retourne un tableau des 20 dernières clôtures ; math.sma en fait la moyenne mobile simple. On passe aussi en plot.overlay plutôt que plot.pane : une moyenne mobile est un prix, elle a donc du sens directement superposée aux bougies plutôt que dans son propre panneau.",
      "sma20 ?? market.close(0) : les 19 toutes premières bougies de l'historique n'ont pas encore 20 clôtures disponibles derrière elles, math.sma renvoie alors null plutôt qu'une valeur fausse — le ?? affiche le prix courant à la place le temps que la moyenne ait assez de recul, plutôt que de laisser un trou dans la courbe.",
    ],
    diagramKey: "plotOverlay",
    code: `const closes = market.series("close", 20);\nconst sma20 = math.sma(closes, 20);\nplot.overlay("SMA 20").line("SMA 20", sma20 ?? market.close(0));\n`,
  },
  {
    id: "second-average",
    title: "Étape 4 — Une seconde moyenne, plus rapide",
    paragraphs: [
      "Un indicateur à une seule moyenne ne dit pas grand-chose ; ajoutons-en une seconde, plus courte, donc plus réactive — le principe même d'un croisement de moyennes mobiles.",
      "Deux courbes se superposent maintenant au prix. Le signal qui nous intéresse : le moment précis où la courte (SMA 5) croise la longue (SMA 20).",
    ],
    code: `const closes = market.series("close", 20);\nconst sma20 = math.sma(closes, 20);\nconst sma5 = math.sma(market.series("close", 5), 5);\n\nplot.overlay("SMA 20").line("SMA 20", sma20 ?? market.close(0));\nplot.overlay("SMA 5").line("SMA 5", sma5 ?? market.close(0));\n`,
  },
  {
    id: "state-memory",
    title: "Étape 5 — Se souvenir de la bougie précédente",
    paragraphs: [
      "Détecter un croisement demande de comparer « où en étaient les deux moyennes à l'instant précédent » à « où elles en sont maintenant » — or, un script ne voit qu'une bougie à la fois. state.get/state.set servent exactement à ça : faire porter une valeur d'une bougie à la suivante.",
      "state.get(\"prevSma20\", null) lit la valeur mémorisée à la bougie précédente (null si elle n'a encore jamais été définie — la toute première bougie du rejeu). state.set écrit la valeur actuelle pour que la bougie suivante puisse à son tour la lire comme « prevSma20 ».",
    ],
    diagramKey: "stateMemory",
    code: `const sma20 = math.sma(market.series("close", 20), 20);\nconst sma5 = math.sma(market.series("close", 5), 5);\nconst prevSma20 = state.get("prevSma20", null);\nconst prevSma5 = state.get("prevSma5", null);\n\nplot.overlay("SMA 20").line("SMA 20", sma20 ?? market.close(0));\nplot.overlay("SMA 5").line("SMA 5", sma5 ?? market.close(0));\n\nstate.set("prevSma20", sma20);\nstate.set("prevSma5", sma5);\n`,
  },
  {
    id: "cross-signal",
    title: "Étape 6 — Détecter le croisement et signaler",
    paragraphs: [
      "Tout est en place pour comparer avant/après et agir au bon moment. bar.isNew() garantit qu'on ne déclenche le signal qu'une seule fois — sur la toute dernière bougie du rejeu — plutôt qu'à chaque relecture de tout l'historique.",
      "Une flèche verte apparaît à chaque croisement haussier, une flèche rouge à chaque croisement baissier, chacune avec son propre mot affiché juste à côté (text: \"BUY\"/\"SELL\"), et une alerte est enregistrée à chaque fois — c'est un indicateur complet, fonctionnel, écrit en une dizaine de lignes.",
    ],
    diagramKey: "plotSignal",
    code: `const sma20 = math.sma(market.series("close", 20), 20);\nconst sma5 = math.sma(market.series("close", 5), 5);\nconst prevSma20 = state.get("prevSma20", null);\nconst prevSma5 = state.get("prevSma5", null);\n\nplot.overlay("SMA 20").line("SMA 20", sma20 ?? market.close(0));\nplot.overlay("SMA 5").line("SMA 5", sma5 ?? market.close(0));\n\nif (bar.isNew() && prevSma5 !== null && prevSma20 !== null && sma5 !== null && sma20 !== null) {\n  if (prevSma5 <= prevSma20 && sma5 > sma20) {\n    plot.signal({ type: "BUY", text: "BUY" });\n    alert("Croisement haussier : SMA 5 dépasse SMA 20");\n  }\n  if (prevSma5 >= prevSma20 && sma5 < sma20) {\n    plot.signal({ type: "SELL", text: "SELL" });\n    alert("Croisement baissier : SMA 5 repasse sous SMA 20");\n  }\n}\n\nstate.set("prevSma20", sma20);\nstate.set("prevSma5", sma5);\n`,
  },
  {
    id: "cell-mode",
    title: "Étape 7 — Le mode cellules (façon Jupyter)",
    paragraphs: [
      "Vous venez de construire cet indicateur pas à pas, une étape du tutoriel à la fois. Le même principe existe à l'intérieur d'un seul script, via le mode cellules : un commentaire @block en début de ligne délimite une « cellule », et Maj+Entrée (ou le bouton « Exécuter la cellule ») exécute le script depuis le tout début jusqu'à la fin de la cellule où se trouve le curseur — pas le script entier, et pas non plus cette seule cellule isolée (ce moteur n'a pas de mémoire de variables entre deux exécutions, donc une cellule isolée qui lirait une variable définie plus haut échouerait aussitôt).",
      "Essayez : placez le curseur dans la Cellule 1 ci-contre et appuyez sur Maj+Entrée — seules les deux moyennes mobiles s'affichent. Curseur dans la Cellule 2, Maj+Entrée : rien de plus ne s'affiche (elle ne fait que mémoriser une valeur), mais le calcul a bien eu lieu. Curseur dans la Cellule 3, Maj+Entrée : le croisement est enfin détecté, les flèches BUY/SELL apparaissent — exactement le résultat de l'étape précédente, obtenu cette fois cellule par cellule à l'intérieur d'un seul script plutôt qu'étape par étape dans ce tutoriel.",
    ],
    code: `@block Cellule 1 — les deux moyennes mobiles
const sma20 = math.sma(market.series("close", 20), 20);
const sma5 = math.sma(market.series("close", 5), 5);
plot.overlay("SMA 20").line("SMA 20", sma20 ?? market.close(0));
plot.overlay("SMA 5").line("SMA 5", sma5 ?? market.close(0));

@block Cellule 2 — mémoriser la bougie précédente
const prevSma20 = state.get("prevSma20", null);
const prevSma5 = state.get("prevSma5", null);
state.set("prevSma20", sma20);
state.set("prevSma5", sma5);

@block Cellule 3 — détecter le croisement
if (bar.isNew() && prevSma5 !== null && prevSma20 !== null && sma5 !== null && sma20 !== null) {
  if (prevSma5 <= prevSma20 && sma5 > sma20) plot.signal({ type: "BUY", text: "BUY" });
  if (prevSma5 >= prevSma20 && sma5 < sma20) plot.signal({ type: "SELL", text: "SELL" });
}
`,
  },
  {
    id: "save-and-more",
    title: "Étape 8 — Enregistrer votre script",
    paragraphs: [
      "Dans le vrai éditeur (pas cette démo), Ctrl+S (ou le bouton « Enregistrer ») sauvegarde le code. La toute première fois, ça demande un nom (Script 1, ça manque un peu de panache — appelez-le « Croisement SMA » par exemple) ; les fois suivantes, Ctrl+S enregistre directement sans redemander. « Enregistrer sous » permet de renommer/dupliquer à tout moment. Une fois enregistré, le script apparaît automatiquement dans le sélecteur d'indicateurs, sous « Mes scripts » — comme n'importe quel RSI ou MACD intégré.",
      "Vous savez maintenant écrire un indicateur complet à partir d'une seule chart. Passons à un exemple nettement plus avancé, qui combine tout ce que vous venez d'apprendre avec une capacité que vous n'avez pas encore vue : lire plusieurs timeframes à la fois, pour construire un vrai tableau de corrélation RSI multi-timeframe.",
    ],
  },
  {
    id: "resample",
    title: "Étape 9 — Lire un autre timeframe : market.resample",
    paragraphs: [
      "Jusqu'ici, market.* n'a jamais lu que les bougies affichées sur la chart (ici, des bougies de 5 minutes). market.resample(interval) regroupe ces mêmes bougies en bougies plus larges — 15 minutes, 1 heure, 4 heures, 1 jour — et retourne un objet avec exactement les mêmes fonctions que market.* lui-même (close, series, …), mais lues sur ce timeframe agrégé.",
      "Ce n'est pas une nouvelle source de données : cette bibliothèque ne va rien chercher ailleurs, elle recalcule simplement des bougies plus larges à partir de celles déjà là — exactement ce qui se passerait si vous changiez l'intervalle de la chart elle-même.",
    ],
    diagramKey: "resample",
    code: `const h4 = market.resample("4h");\nplot.pane("Clôture 4H").line("Clôture 4H", h4.close(0));\n`,
    data: SCRIPT_TUTORIAL_INTRADAY_DATA,
  },
  {
    id: "resample-loop",
    title: "Étape 10 — Répéter pour les cinq timeframes",
    paragraphs: [
      "L'objectif : le RSI de 1J, 4H, 1H, 15min et 5min, tous à la fois. Plutôt que d'écrire cinq fois le même calcul, un tableau de timeframes et .map() : pour chacun, market.resample(tf.interval) donne les bougies de ce timeframe, ta.rsi(...) calcule son RSI.",
      "rows est maintenant un tableau de cinq { label, rsi } — un par timeframe, prêt à être affiché à l'étape suivante.",
    ],
    code: `// label : ce qui s'affichera dans le tableau. interval : ce que market.resample() attend.
const timeframes = [
  { label: "1J", interval: "1d" },
  { label: "4H", interval: "4h" },
  { label: "1H", interval: "1h" },
  { label: "15min", interval: "15m" },
  { label: "5min", interval: "5m" },
];

const rows = timeframes.map((tf) => {
  const tfMarket = market.resample(tf.interval);
  const rsi = ta.rsi(tfMarket.series("close", 60), 14);
  return { label: tf.label, rsi };
});

// Juste pour vérifier au passage : le RSI du plus grand timeframe (1J), dans son propre panneau.
plot.pane("RSI 1J (contrôle)").line("RSI 1J (contrôle)", rows[0].rsi ?? 50);
`,
    data: SCRIPT_TUTORIAL_INTRADAY_DATA,
  },
  {
    id: "plot-table",
    title: "Étape 11 — Construire le tableau avec plot.table",
    paragraphs: [
      "Pour chaque ligne, un signal simple selon des seuils : RSI ≥ 60 → \"BUY\" (survendu... non, sur-acheté, momentum haussier), RSI ≤ 40 → \"SELL\", entre les deux → \"WAIT\". La couleur de la ligne suit le même signal, pour un coup d'œil immédiat.",
      "plot.table(rows, options) affiche ensuite tout ça ancré en haut à droite de la chart — appelé sans condition à chaque bougie (pas de bar.isNew() ici), puisque seul le dernier appel compte : la chart affiche toujours la version la plus récente, jamais un historique de tableaux empilés.",
    ],
    diagramKey: "plotTable",
    code: `const timeframes = [
  { label: "1J", interval: "1d" },
  { label: "4H", interval: "4h" },
  { label: "1H", interval: "1h" },
  { label: "15min", interval: "15m" },
  { label: "5min", interval: "5m" },
];

const rows = timeframes.map((tf) => {
  const tfMarket = market.resample(tf.interval);
  const rsi = ta.rsi(tfMarket.series("close", 60), 14);

  // Seuils simples : au-dessus de 60 on penche haussier, en dessous de 40 baissier, sinon on attend.
  let signal = "WAIT";
  if (rsi !== null) {
    if (rsi >= 60) signal = "BUY";
    else if (rsi <= 40) signal = "SELL";
  }
  const color = signal === "BUY" ? "#3ea377" : signal === "SELL" ? "#e8391c" : undefined;

  return { cells: [tf.label, rsi !== null ? rsi.toFixed(1) : "—", signal], color };
});

plot.table(rows, { title: "RSI multi-timeframe", columns: ["Timeframe", "RSI", "Signal"] });
`,
    data: SCRIPT_TUTORIAL_INTRADAY_DATA,
  },
  {
    id: "confluence",
    title: "Étape 12 — Détecter la confluence et alerter",
    paragraphs: [
      "Dernière pièce : si les cinq timeframes suggèrent tous BUY (ou tous SELL), c'est une vraie confluence — bien plus fiable qu'un seul timeframe isolé. .every(...) vérifie que toutes les lignes sont d'accord ; le titre du tableau reflète ce verdict global, et un signal + une alerte se déclenchent une seule fois (bar.isNew()) au moment où la confluence apparaît.",
      "C'est un indicateur multi-timeframe complet : cinq RSI calculés sur cinq timeframes différents à partir d'une seule chart, affichés en tableau, avec une détection de confluence — le tout en une trentaine de lignes commentées.",
    ],
    code: `const timeframes = [
  { label: "1J", interval: "1d" },
  { label: "4H", interval: "4h" },
  { label: "1H", interval: "1h" },
  { label: "15min", interval: "15m" },
  { label: "5min", interval: "5m" },
];

const rows = timeframes.map((tf) => {
  const tfMarket = market.resample(tf.interval);
  const rsi = ta.rsi(tfMarket.series("close", 60), 14);
  let signal = "WAIT";
  if (rsi !== null) {
    if (rsi >= 60) signal = "BUY";
    else if (rsi <= 40) signal = "SELL";
  }
  const color = signal === "BUY" ? "#3ea377" : signal === "SELL" ? "#e8391c" : undefined;
  return { cells: [tf.label, rsi !== null ? rsi.toFixed(1) : "—", signal], color };
});

// Confluence = les CINQ timeframes d'accord entre eux, pas juste la majorité.
const allBuy = rows.every((r) => r.cells[2] === "BUY");
const allSell = rows.every((r) => r.cells[2] === "SELL");
const overall = allBuy ? "BUY" : allSell ? "SELL" : "WAIT";

// Le titre du tableau affiche toujours le verdict global, même quand il vaut WAIT.
plot.table(rows, { title: "RSI multi-timeframe — " + overall, columns: ["Timeframe", "RSI", "Signal"] });

// Un seul signal + une seule alerte au moment précis où la confluence apparaît, pas à chaque
// bougie où elle reste vraie.
if (bar.isNew() && overall !== "WAIT") {
  plot.signal({ type: overall, text: overall });
  alert("Confluence RSI multi-timeframe : " + overall);
}
`,
    data: SCRIPT_TUTORIAL_INTRADAY_DATA,
  },
  {
    id: "wrap-up",
    title: "Étape 13 — Pour aller plus loin",
    paragraphs: [
      "Vous venez de construire deux indicateurs complets : un croisement de moyennes mobiles, puis un tableau de confluence RSI multi-timeframe — les deux s'appuient sur exactement les mêmes briques (market.*, ta.*, state.*, plot.*, bar.isNew()), combinées différemment. C'est tout ce dont la plupart des indicateurs ont besoin.",
    ],
    list: [
      "chart.indicator(id) permet de lire un indicateur déjà présent sur la chart (un RSI, un MACD…) plutôt que de tout recalculer soi-même — voir chart.* plus bas.",
      "ta.* calcule des indicateurs techniques usuels (RSI, MACD, Bollinger, stochastique…) à la demande, sans avoir à les ajouter visuellement à la chart — voir ta.* plus bas.",
      "La section « Exemples » plus bas contient huit scripts complets prêts à copier, chacun dans un style différent (score composite, rupture de bande, détecteur de volume…).",
      "Chaque section qui suit détaille exhaustivement une famille de fonctions (market.*, chart.*, plot.*, state.*, bar.*, math.*, ta.*) — c'est la référence complète, à consulter au fur et à mesure des besoins plutôt qu'à lire d'un bloc.",
    ],
  },
];

const MATH_TRACK_STEPS: ScriptTutorialStep[] = [
  {
    id: "square",
    title: "Étape 1 — Une fonction simple : le carré",
    paragraphs: [
      "Un script peut tracer n'importe quelle fonction mathématique, pas seulement des indicateurs de trading — pratique pour comprendre comment une formule se comporte réellement, sans quitter la chart. Ici, t est simplement un compteur qui avance d'une unité à chaque bougie (state.*, déjà vu dans le premier tutoriel), remis à zéro tous les 40 pas pour rester lisible à l'écran.",
      "square est une lambda — une fonction fléchée (x) => expression, la façon la plus courte d'écrire une fonction en JavaScript. Le résultat tracé : une parabole, exactement la forme attendue de x².",
    ],
    code: `// Une lambda : une fonction fléchée, la façon la plus courte d'écrire une fonction en JS.
const square = (x) => x * x;

// t avance de 1 à chaque bougie, et repart de 0 tous les 40 pas pour rester lisible à l'écran.
const t = state.get("t", 0);
state.set("t", (t + 1) % 40);

plot.pane("x²").line("x²", square(t));
`,
  },
  {
    id: "affine",
    title: "Étape 2 — Fonction affine (y = ax + b)",
    paragraphs: [
      "Une fonction affine est une droite : a est la pente (à quelle vitesse ça monte), b l'ordonnée à l'origine (la valeur de départ, à x = 0). a et b sont ici des paramètres par défaut de la lambda — exactement comme n'importe quelle fonction JavaScript peut en avoir.",
    ],
    code: `const affine = (x, a = 0.5, b = 10) => a * x + b;

const t = state.get("t", 0);
state.set("t", (t + 1) % 40);

plot.pane("Affine").line("Affine", affine(t));
`,
  },
  {
    id: "logarithm",
    title: "Étape 3 — Fonction logarithmique",
    paragraphs: [
      "math.log(x) est le logarithme népérien — croissance rapide au début, puis de plus en plus lente, jamais de valeur pour x ≤ 0 (d'où le +1, pour éviter log(0) au tout premier pas, quand t vaut encore 0).",
    ],
    code: `const logFn = (x) => math.log(x + 1) * 10;

const t = state.get("t", 0);
state.set("t", (t + 1) % 60);

plot.pane("Log").line("Log", logFn(t));
`,
  },
  {
    id: "gaussian",
    title: "Étape 4 — Courbe de Gauss (la cloche)",
    paragraphs: [
      "La formule de la loi normale : un pic centré sur mu, plus ou moins large selon sigma. Les deux sont eux-mêmes des paramètres par défaut de la lambda (x, mu = 20, sigma = 8) — même mécanique que a/b à l'étape affine.",
      "×100 uniquement pour agrandir l'échelle à l'écran (Math.exp(...) seul reste toujours entre 0 et 1) — un choix purement visuel, pas mathématique.",
    ],
    code: `const gaussian = (x, mu = 20, sigma = 8) => Math.exp(-((x - mu) ** 2) / (2 * sigma ** 2));

const t = state.get("t", 0);
state.set("t", (t + 1) % 40);

plot.pane("Cloche de Gauss").line("Cloche de Gauss", gaussian(t) * 100);
`,
  },
  {
    id: "derivative",
    title: "Étape 5 — La dérivée : la pente d'une courbe réelle",
    paragraphs: [
      "Assez de courbes abstraites — la dérivée numérique s'applique très concrètement au vrai prix : combien il a changé d'une bougie à l'autre, sa « vitesse ». Positive, le prix monte ; négative, il baisse ; proche de zéro, il stagne.",
      "C'est littéralement market.close(0) - market.close(1) — pas besoin d'une formule savante, la dérivée numérique la plus simple est juste une différence entre deux valeurs consécutives.",
    ],
    code: `const price = market.close(0);
const prevPrice = market.close(1);
const derivative = prevPrice !== null ? price - prevPrice : 0;

plot.pane("Dérivée du prix").line("Dérivée du prix", derivative);
`,
  },
  {
    id: "band",
    title: "Étape 6 — Remplir entre deux courbes : une enveloppe maison",
    paragraphs: [
      "Les briques déjà vues (lambdas, écart-type) suffisent à construire une vraie enveloppe de volatilité : moyenne mobile ± 2 écarts-types. .band colore directement la surface entre deux courbes — voir plot.* plus bas pour le détail complet de cette méthode.",
      "L'enveloppe et sa moyenne partagent ici un seul et même plot.overlay(\"Enveloppe\") : deux séries (.band puis .line) dans un seul panneau/une seule entrée de légende, plutôt que deux appels indépendants — le même principe que plot.pane pour les panneaux dédiés. lineWidth: 3 épaissit la moyenne mobile elle-même, pour bien la distinguer des bords de l'enveloppe.",
    ],
    code: `const closes = market.series("close", 20);
const sma = math.sma(closes, 20);
const std = math.std(closes);

const upper = sma !== null && std !== null ? sma + 2 * std : market.close(0);
const lower = sma !== null && std !== null ? sma - 2 * std : market.close(0);

const overlay = plot.overlay("Enveloppe");
overlay.band("Enveloppe", upper, lower, { color: "#3ea377" });
overlay.line("Moyenne", sma ?? market.close(0), { lineWidth: 3 });
`,
  },
  {
    id: "matrix",
    title: "Étape 7 — Une matrice : corrélation du RSI entre timeframes",
    paragraphs: [
      "Une matrice, en JavaScript, c'est juste un tableau de tableaux — rien de plus exotique que ça. Ici : cinq séries de clôtures (une par timeframe, via market.resample déjà vu dans le tutoriel précédent), puis une matrice 5×5 où la case [i][j] est la corrélation entre la série i et la série j (toujours 1 sur la diagonale : une série est parfaitement corrélée à elle-même).",
      "math.correlation(a, b) fait tout le calcul ; deux .map() imbriqués (un pour les lignes, un pour les colonnes) suffisent à construire la matrice entière. plot.table affiche le résultat exactement comme un vrai tableau de nombres. 20 points par série (pas plus) : le timeframe le plus large (1J) n'en a pas beaucoup plus au total sur cette démo — math.correlation a besoin de deux séries de même longueur pour comparer les mêmes 20 points partout, sans quoi la comparaison n'aurait pas de sens.",
    ],
    code: `const timeframes = ["1d", "4h", "1h", "15m", "5m"];
const labels = ["1J", "4H", "1H", "15min", "5min"];

// Une série de clôtures par timeframe — market.resample déjà vu dans le tutoriel précédent.
// Même longueur (20) pour les cinq, sans quoi math.correlation comparerait des séries de tailles
// différentes et ne saurait pas quels points associer entre eux.
const closesByTf = timeframes.map((tf) => market.resample(tf).series("close", 20));

// La matrice : un tableau de tableaux — matrix[i][j] = corrélation entre la série i et la série j.
const matrix = closesByTf.map((seriesA) => closesByTf.map((seriesB) => math.correlation(seriesA, seriesB)));

const rows = matrix.map((row, i) => ({
  cells: [labels[i], ...row.map((c) => (c !== null ? c.toFixed(2) : "—"))],
}));

plot.table(rows, { title: "Corrélation RSI (matrice)", columns: ["", ...labels] });
`,
    data: SCRIPT_TUTORIAL_INTRADAY_DATA,
  },
  {
    id: "math-wrap-up",
    title: "Étape 8 — Pour aller plus loin",
    paragraphs: [
      "Ces sept fonctions (carré, affine, logarithme, gaussienne, dérivée, remplissage entre deux courbes, matrice) couvrent l'essentiel de ce dont un script mathématique a besoin — le reste n'est que des combinaisons des mêmes briques.",
    ],
    list: [
      "math.* (plus bas) couvre déjà l'écart-type, la variance, la covariance, le z-score, les percentiles — pas besoin de les réécrire à la main.",
      "Toute fonction JavaScript standard (Math.sin, Math.cos, Math.tan, Math.pow, Math.abs…) est utilisable telle quelle dans un script — Math lui-même n'est jamais neutralisé par le bac à sable (voir « Sécurité et limites » plus bas).",
      "Le premier parcours de ce tutoriel (« Construire un indicateur ») applique ces mêmes idées à des signaux de trading concrets, si ce n'est pas déjà fait.",
    ],
  },
];

const NOTEBOOK_TRACK_STEPS: ScriptTutorialStep[] = [
  {
    id: "notebook-button",
    title: "Étape 1 — Le bouton ▶ sur la cellule active",
    paragraphs: [
      "Le mode cellules (@block, déjà vu dans le premier tutoriel) va plus loin qu'un simple raccourci clavier : cliquez dans une cellule et un petit bouton ▶ apparaît dessus — cliquer dessus fait exactement ce que fait Maj+Entrée, sans avoir à viser le bouton de la barre d'outils. La vraie nouveauté est ce qui se passe ensuite : le résultat de la cellule s'affiche juste en dessous d'elle, directement dans l'éditeur — façon notebook, pas dans un panneau à part.",
      "Essayez : cliquez dans la Cellule 1 ci-contre, puis sur le bouton ▶ qui apparaît sur sa ligne @block. Un court texte apparaît juste sous la cellule. Faites de même avec la Cellule 2.",
    ],
    code: `@block Cellule 1 — un prix
const price = market.close(0);
if (bar.isNew()) console.log("Dernier prix :", price);

@block Cellule 2 — une moyenne mobile, superposée au prix
const sma = math.sma(market.series("close", 20), 20);
plot.overlay("SMA 20").line("SMA 20", sma ?? price);
`,
  },
  {
    id: "notebook-value",
    title: "Étape 2 — console.log et la valeur auto-affichée",
    paragraphs: [
      "Deux choses distinctes apparaissent sous une cellule : le texte de tout console.log qu'elle contient, et — nouveauté propre au mode notebook — la valeur de sa toute dernière ligne, si celle-ci est une expression seule (ni affectée à une variable avec =, ni déjà affichée par un console.log). Exactement le comportement d'un vrai notebook : une cellule qui se termine par une expression affiche automatiquement son résultat, sans avoir à l'entourer de console.log.",
      "Essayez : exécutez la Cellule 1 (le texte de console.log apparaît), puis la Cellule 2 — carre(6) n'est entourée d'aucun console.log, et pourtant sa valeur (36) s'affiche quand même.",
    ],
    code: `@block Cellule 1 — un calcul, avec console.log
const a = 2;
const b = 3;
console.log("a + b =", a + b);

@block Cellule 2 — une expression seule, sans console.log
function carre(x) {
  return x * x;
}
carre(6);
`,
  },
  {
    id: "notebook-xy-line",
    title: "Étape 3 — plot.xy : tracer une fonction mathématique",
    paragraphs: [
      "plot.xy(name, x, y, options?) est l'équivalent de matplotlib pour ce moteur : un graphique complètement libre, sans lien avec les bougies — on lui passe deux tableaux de nombres, un point par indice. C'est la fonction faite pour visualiser un calcul plutôt qu'un indicateur de trading, exactement l'usage que le tutoriel « Fonctions mathématiques » bricolait jusqu'ici bougie par bougie.",
      "Exécutez la Cellule 2 pour voir apparaître la parabole y = x², construite d'un coup à partir d'un tableau de x allant de -10 à 10.",
    ],
    code: `@block Cellule 1 — un domaine x, et y = x²
const x = [];
for (let i = -10; i <= 10; i++) x.push(i);
const y = x.map((v) => v * v);

@block Cellule 2 — le graphique
plot.xy("Parabole", x, y, { xLabel: "x", yLabel: "y", title: "y = x²" });
`,
  },
  {
    id: "notebook-xy-scatter",
    title: "Étape 4 — un nuage de points, avec titres d'axes",
    paragraphs: [
      "draw: \"scatter\" trace des points indépendants plutôt qu'une courbe reliée — le bon choix pour repérer une éventuelle corrélation entre deux séries, plutôt qu'une fonction continue. xLabel/yLabel/title étiquettent les axes et le graphique, exactement comme ax.set_xlabel/ax.set_ylabel/ax.set_title en matplotlib.",
      "Ici : le volume et la variation de prix (en %) des 30 dernières bougies, un point par bougie — un nuage assez dispersé traduit l'absence de lien simple entre les deux.",
    ],
    code: `@block Cellule 1 — volume et variation de prix des 30 dernières bougies
const closes = market.series("close", 31);
const volumes = market.series("volume", 30);
const changes = closes.slice(1).map((c, i) => ((c - closes[i]) / closes[i]) * 100);

@block Cellule 2 — nuage de points
plot.xy("Volume vs variation", volumes, changes, {
  draw: "scatter",
  xLabel: "Volume",
  yLabel: "Variation (%)",
  title: "Volume vs variation de prix",
});
`,
  },
  {
    id: "notebook-wrap-up",
    title: "Étape 5 — Pour aller plus loin",
    paragraphs: [
      "Le bouton ▶ par cellule, la sortie en ligne (texte, valeur auto-affichée, graphique) et plot.xy forment ensemble un vrai petit notebook à l'intérieur de l'éditeur de script — pratique pour explorer un calcul ou une idée avant de l'intégrer à un indicateur complet.",
    ],
    list: [
      "plot.* (plus bas) couvre le détail complet de plot.xy, à côté de plot.pane/plot.overlay pour les indicateurs qui restent sur la chart elle-même.",
      "Le tutoriel « Fonctions mathématiques » applique les mêmes idées de calcul pur (lambdas, dérivée, matrice…) à des courbes tracées sur la chart plutôt qu'en sortie de cellule.",
      "Le premier tutoriel (« Construire un indicateur ») explique @block et Maj+Entrée depuis le début, si ce n'est pas déjà fait.",
    ],
  },
];

// Fenêtre/résolution volontairement petites (pas les 365/200 d'un script de production réel) pour
// tenir dans les 140 bougies de SCRIPT_TUTORIAL_DATA et rester instantané à chaque étape — l'étape
// de clôture donne les constantes d'un vrai déploiement, avec les temps mesurés qui vont avec.
const KDE_LEVELS_TRACK_STEPS: ScriptTutorialStep[] = [
  {
    id: "histogram",
    title: "Étape 1 — Le principe : un histogramme du prix",
    paragraphs: [
      "Un niveau de support/résistance, c'est une zone de prix où le marché s'est le plus souvent attardé récemment — l'idée la plus simple pour la repérer : découper les clôtures récentes en tranches de prix (des « bins ») et compter combien de clôtures tombent dans chacune. Une tranche avec beaucoup de clôtures est une zone où le prix a « stationné ».",
      "plot.xy(nom, x[], y[], options?) trace un graphique libre, indépendant des bougies — x et y sont deux tableaux de même longueur, un point par indice. Ici, le nombre de clôtures par tranche en x, le prix de chaque tranche en y : le résultat se lit comme un histogramme couché sur le côté, prix en vertical, densité en horizontal — exactement l'orientation d'un vrai « market profile ».",
      "La courbe obtenue est dentelée, presque bruitée — normal, un histogramme brut est très sensible au hasard de quelles clôtures tombent exactement dans quelle tranche. C'est précisément ce que l'étape suivante corrige.",
    ],
    diagramKey: "marketProfile",
    code: `const WINDOW = 60; // nombre de bougies utilisées pour construire le profil
const BIN_COUNT = 12; // nombre de tranches de prix

const closes = market.series("close", WINDOW);
if (closes.length < 10) return; // pas encore assez d'historique en tout début de rejeu

const minP = Math.min(...closes);
const maxP = Math.max(...closes);
if (maxP <= minP) return; // toutes les clôtures identiques — rien à découper en tranches

const binSize = (maxP - minP) / BIN_COUNT;
const counts = new Array(BIN_COUNT).fill(0);
for (const c of closes) {
  const bin = Math.min(BIN_COUNT - 1, Math.floor((c - minP) / binSize));
  counts[bin]++;
}
const prices = counts.map((_, i) => minP + (i + 0.5) * binSize);

plot.xy("Profil (histogramme)", counts, prices, {
  xLabel: "Nombre de clôtures",
  yLabel: "Prix",
  title: "Où le prix a-t-il le plus stationné ?",
});
`,
  },
  {
    id: "kde-smooth",
    title: "Étape 2 — Lisser l'histogramme avec un noyau gaussien (KDE)",
    paragraphs: [
      "Un histogramme dépend violemment de l'endroit exact où tombent les frontières des tranches — décaler BIN_COUNT change la forme du résultat. Une KDE (kernel density estimation) résout ça : au lieu qu'une clôture ne « vote » que pour sa seule tranche, elle vote pour tout son voisinage, avec un poids qui décroît en cloche de Gauss (Math.exp(-0.5 * z²)) à mesure qu'on s'en éloigne.",
      "BANDWIDTH contrôle la largeur de cette cloche — plus grand, plus lisse (mais moins précis) ; plus petit, plus fidèle aux données (mais plus bruité). Fixe pour l'instant, prochaine étape : l'adapter automatiquement à la volatilité du marché.",
    ],
    code: `const WINDOW = 60;
const GRID = 60; // résolution du profil (nombre de points où la densité est évaluée)
const BANDWIDTH = 2; // largeur du noyau, en unités de prix — fixe pour l'instant

const closes = market.series("close", WINDOW);
if (closes.length < 10) return;

const minP = Math.min(...closes);
const maxP = Math.max(...closes);
if (maxP <= minP) return;

const step = (maxP - minP) / GRID;
const priceGrid = [];
for (let p = minP; p < maxP; p += step) priceGrid.push(p);

// Densité gaussienne : chaque clôture "vote" pour tout son voisinage, pas juste sa propre tranche.
const density = priceGrid.map((p) => {
  let sum = 0;
  for (const c of closes) {
    const z = (p - c) / BANDWIDTH;
    sum += Math.exp(-0.5 * z * z);
  }
  return sum;
});

plot.xy("Profil (KDE)", density, priceGrid, { xLabel: "Densité", yLabel: "Prix", title: "Profil lissé (noyau gaussien)" });
`,
  },
  {
    id: "kde-weighted",
    title: "Étape 3 — Pondérer les clôtures récentes plus fortement",
    paragraphs: [
      "Toutes les clôtures de la fenêtre comptent pour l'instant à égalité — une clôture vieille de 60 bougies pèse autant qu'une d'hier. FIRST_W change ça : la plus ancienne clôture de la fenêtre pèse FIRST_W (proche de 0 = presque ignorée), la plus récente pèse toujours 1 — une simple rampe linéaire entre les deux.",
      "Chaque terme de la somme est maintenant multiplié par son propre poids (weights[i]) avant d'être additionné — le reste du calcul (la cloche de Gauss elle-même) ne change pas.",
    ],
    code: `const WINDOW = 60;
const GRID = 60;
const BANDWIDTH = 2;
const FIRST_W = 0.2; // poids de la clôture la plus ancienne de la fenêtre (1.0 = poids uniforme)

const closes = market.series("close", WINDOW);
if (closes.length < 10) return;

const minP = Math.min(...closes);
const maxP = Math.max(...closes);
if (maxP <= minP) return;

const weights = closes.map((_, i) => FIRST_W + (i / closes.length) * (1 - FIRST_W));

const step = (maxP - minP) / GRID;
const priceGrid = [];
for (let p = minP; p < maxP; p += step) priceGrid.push(p);

const density = priceGrid.map((p) => {
  let sum = 0;
  for (let i = 0; i < closes.length; i++) {
    const z = (p - closes[i]) / BANDWIDTH;
    sum += weights[i] * Math.exp(-0.5 * z * z);
  }
  return sum;
});

plot.xy("Profil (KDE pondéré)", density, priceGrid, { xLabel: "Densité", yLabel: "Prix", title: "Profil lissé — clôtures récentes pondérées" });
`,
  },
  {
    id: "kde-atr-bandwidth",
    title: "Étape 4 — Adapter la largeur du noyau à la volatilité (ATR)",
    paragraphs: [
      "Un BANDWIDTH fixe est trop étroit sur un marché calme et trop large sur un marché agité — la même largeur ne veut pas dire la même chose selon la volatilité. ta.atr(...) donne l'amplitude moyenne récente des bougies ; l'utiliser comme base du bandwidth (multipliée par un facteur, ici 3) fait respirer le noyau avec le marché, automatiquement.",
      "ta.atr peut renvoyer null tant qu'il n'a pas assez d'historique (voir ta.* plus bas) — d'où le ?? 1 juste après, une valeur de repli pour ne pas casser le calcul pendant les toutes premières bougies du rejeu.",
    ],
    code: `const WINDOW = 60;
const GRID = 60;
const FIRST_W = 0.2;
const ATR_MULT = 3.0; // multiplicateur d'ATR utilisé comme largeur de bande

const closes = market.series("close", WINDOW);
const highs = market.series("high", WINDOW);
const lows = market.series("low", WINDOW);
if (closes.length < 15) return;

const minP = Math.min(...closes);
const maxP = Math.max(...closes);
if (maxP <= minP) return;

const atr = ta.atr(highs, lows, closes, 14);
const bandwidth = (atr ?? 1) * ATR_MULT;

const weights = closes.map((_, i) => FIRST_W + (i / closes.length) * (1 - FIRST_W));

const step = (maxP - minP) / GRID;
const priceGrid = [];
for (let p = minP; p < maxP; p += step) priceGrid.push(p);

const density = priceGrid.map((p) => {
  let sum = 0;
  for (let i = 0; i < closes.length; i++) {
    const z = (p - closes[i]) / bandwidth;
    sum += weights[i] * Math.exp(-0.5 * z * z);
  }
  return sum;
});

plot.xy("Profil (KDE, bandwidth = ATR)", density, priceGrid, { xLabel: "Densité", yLabel: "Prix", title: "Bandwidth adapté à la volatilité" });
`,
  },
  {
    id: "find-peaks",
    title: "Étape 5 — Détecter les pics du profil : les niveaux",
    paragraphs: [
      "Le profil est prêt — reste à en extraire des niveaux concrets plutôt qu'une courbe à regarder. Un niveau, c'est un pic local du profil : un point plus haut que ses deux voisins immédiats. Mais un profil bruité a des dizaines de micro-pics sans intérêt ; la proéminence (prominence) les filtre : la hauteur d'un pic au-dessus du plus haut des deux « creux » qui l'encadrent avant de retomber jusqu'à un point aussi haut que lui. Un vrai sommet isolé a une forte proéminence ; une simple ondulation sur le flanc d'un pic plus large en a une faible.",
      "PROM_THRESH fixe le seuil, en fraction du pic le plus haut du profil entier — 0.12 ne garde que les pics faisant au moins 12% de la hauteur du plus haut (une fenêtre de 60 bougies, comme ici, donne un profil plus bruité qu'une vraie fenêtre de production à 365 — un seuil plus permissif compense). plot.table affiche les prix détectés en plus du profil lui-même.",
      "Le code est maintenant assez long pour valoir la peine d'être découpé en cellules (@block, déjà vu dans le tutoriel « Construire un indicateur ») — placez le curseur dans une cellule et Maj+Entrée exécute depuis le tout début jusqu'à la fin de celle-ci, pas seulement cette cellule isolée (ce moteur n'a pas de mémoire de variables entre deux exécutions). Pratique pour ne recalculer que la Cellule 3 (le tracé) sans tout relancer quand seul l'affichage change.",
    ],
    code: `@block Cellule 1 — constantes et détection de pics
const WINDOW = 60;
const GRID = 60;
const FIRST_W = 0.2;
const ATR_MULT = 3.0;
const PROM_THRESH = 0.12; // proéminence minimale d'un pic, en fraction du pic le plus haut

function findPeaks(values, minProminence) {
  const peaks = [];
  for (let i = 1; i < values.length - 1; i++) {
    if (values[i] <= values[i - 1] || values[i] < values[i + 1]) continue;
    let leftMin = values[i];
    for (let j = i - 1; j >= 0 && values[j] <= values[i]; j--) leftMin = Math.min(leftMin, values[j]);
    let rightMin = values[i];
    for (let j = i + 1; j < values.length && values[j] <= values[i]; j++) rightMin = Math.min(rightMin, values[j]);
    if (values[i] - Math.max(leftMin, rightMin) >= minProminence) peaks.push(i);
  }
  return peaks;
}

@block Cellule 2 — construire le profil et en extraire les niveaux
const closes = market.series("close", WINDOW);
const highs = market.series("high", WINDOW);
const lows = market.series("low", WINDOW);
if (closes.length < 15) return;

const minP = Math.min(...closes);
const maxP = Math.max(...closes);
if (maxP <= minP) return;

const atr = ta.atr(highs, lows, closes, 14);
const bandwidth = (atr ?? 1) * ATR_MULT;
const weights = closes.map((_, i) => FIRST_W + (i / closes.length) * (1 - FIRST_W));

const step = (maxP - minP) / GRID;
const priceGrid = [];
for (let p = minP; p < maxP; p += step) priceGrid.push(p);

const density = priceGrid.map((p) => {
  let sum = 0;
  for (let i = 0; i < closes.length; i++) {
    const z = (p - closes[i]) / bandwidth;
    sum += weights[i] * Math.exp(-0.5 * z * z);
  }
  return sum;
});

const peakIdx = findPeaks(density, Math.max(...density) * PROM_THRESH);
const levels = peakIdx.map((i) => priceGrid[i]);

@block Cellule 3 — afficher le profil et les niveaux détectés
plot.xy("Profil (KDE)", density, priceGrid, { xLabel: "Densité", yLabel: "Prix", title: "Profil — niveaux détectés" });
plot.table(
  levels.map((lv) => ({ cells: [lv.toFixed(2)] })),
  { title: "Niveaux détectés", columns: ["Prix"] }
);
`,
  },
  {
    id: "levels-on-chart",
    title: "Étape 6 — Afficher les niveaux dans une pane ancrée à droite",
    paragraphs: [
      "plot.xy était parfait pour comprendre le profil lui-même, mais un trader veut voir les niveaux à côté des bougies en permanence, pas sur un graphique à part qu'il faut rouvrir. plot.pane(nom, { dock: \"right\" }) fait ça : au lieu de s'empiler sous le prix comme un panneau RSI/MACD classique, la pane s'ancre sur le bord droit de la chart, qui partage alors l'espace horizontal avec elle — synchronisée avec les mêmes bougies (même zoom, même déplacement).",
      "Une seule pane nommée « Niveaux », avec une série par niveau détecté à l'intérieur — le même principe que « plusieurs courbes dans un même panneau » vu plus haut, juste ancré sur le côté plutôt qu'en bas. Comme le nombre de niveaux varie d'un calcul à l'autre, chaque série est nommée par son rang (« Niveau 1 », « Niveau 2 »…) plutôt que par sa valeur.",
    ],
    diagramKey: "plotOwnPane",
    code: `@block Cellule 1 — constantes et détection de pics
const WINDOW = 60;
const GRID = 60;
const FIRST_W = 0.2;
const ATR_MULT = 3.0;
const PROM_THRESH = 0.12;

function findPeaks(values, minProminence) {
  const peaks = [];
  for (let i = 1; i < values.length - 1; i++) {
    if (values[i] <= values[i - 1] || values[i] < values[i + 1]) continue;
    let leftMin = values[i];
    for (let j = i - 1; j >= 0 && values[j] <= values[i]; j--) leftMin = Math.min(leftMin, values[j]);
    let rightMin = values[i];
    for (let j = i + 1; j < values.length && values[j] <= values[i]; j++) rightMin = Math.min(rightMin, values[j]);
    if (values[i] - Math.max(leftMin, rightMin) >= minProminence) peaks.push(i);
  }
  return peaks;
}

@block Cellule 2 — construire le profil et en extraire les niveaux
const closes = market.series("close", WINDOW);
const highs = market.series("high", WINDOW);
const lows = market.series("low", WINDOW);
if (closes.length < 15) return;

const minP = Math.min(...closes);
const maxP = Math.max(...closes);
if (maxP <= minP) return;

const atr = ta.atr(highs, lows, closes, 14);
const bandwidth = (atr ?? 1) * ATR_MULT;
const weights = closes.map((_, i) => FIRST_W + (i / closes.length) * (1 - FIRST_W));

const step = (maxP - minP) / GRID;
const priceGrid = [];
for (let p = minP; p < maxP; p += step) priceGrid.push(p);

const density = priceGrid.map((p) => {
  let sum = 0;
  for (let i = 0; i < closes.length; i++) {
    const z = (p - closes[i]) / bandwidth;
    sum += weights[i] * Math.exp(-0.5 * z * z);
  }
  return sum;
});

const peakIdx = findPeaks(density, Math.max(...density) * PROM_THRESH);
const levels = peakIdx.map((i) => priceGrid[i]);

@block Cellule 3 — afficher les niveaux dans une pane ancrée à droite
const levelsPane = plot.pane("Niveaux", { dock: "right" });
for (let k = 0; k < levels.length; k++) {
  levelsPane.line("Niveau " + (k + 1), levels[k]);
}
`,
  },
  {
    id: "recalc-throttle",
    title: "Étape 7 — Ne recalculer que de temps en temps",
    paragraphs: [
      "Ce script tourne déjà correctement, mais recalcule le profil ENTIER à CHAQUE bougie du rejeu — sur un vrai historique de plusieurs milliers de bougies (pas les 140 de cette démo), ça devient lent. Un replay complet a un budget de 8 secondes ; une nouvelle bougie en direct, 1.5 seconde seulement. Mesuré sur un script de production équivalent : recalculer à chaque bougie prend ~2.6s sur ~2500 bougies — largement sous les 8s du replay initial, mais déjà au-dessus des 1.5s d'une bougie live.",
      "state.get/set (déjà vu dans le tutoriel « Construire un indicateur ») résout ça : un compteur de bougies mémorisé d'une bougie à l'autre, et le calcul ne se refait que tous les RECALC_EVERY bougies — le reste du temps, on relit simplement le dernier résultat mémorisé. Les niveaux d'un support/résistance ne bougent de toute façon pas d'une bougie à l'autre, donc rien n'est perdu à les rafraîchir un peu moins souvent.",
    ],
    diagramKey: "stateMemory",
    code: `@block Cellule 1 — constantes et détection de pics
const WINDOW = 60;
const GRID = 60;
const FIRST_W = 0.2;
const ATR_MULT = 3.0;
const PROM_THRESH = 0.12;
const RECALC_EVERY = 10; // ne recalculer les niveaux que tous les N bougies

function findPeaks(values, minProminence) {
  const peaks = [];
  for (let i = 1; i < values.length - 1; i++) {
    if (values[i] <= values[i - 1] || values[i] < values[i + 1]) continue;
    let leftMin = values[i];
    for (let j = i - 1; j >= 0 && values[j] <= values[i]; j--) leftMin = Math.min(leftMin, values[j]);
    let rightMin = values[i];
    for (let j = i + 1; j < values.length && values[j] <= values[i]; j++) rightMin = Math.min(rightMin, values[j]);
    if (values[i] - Math.max(leftMin, rightMin) >= minProminence) peaks.push(i);
  }
  return peaks;
}

@block Cellule 2 — ne recalculer que tous les RECALC_EVERY bougies
const barIndex = state.get("barIndex", 0);
state.set("barIndex", barIndex + 1);

if (barIndex >= WINDOW && barIndex % RECALC_EVERY === 0) {
  const closes = market.series("close", WINDOW);
  const highs = market.series("high", WINDOW);
  const lows = market.series("low", WINDOW);
  const minP = Math.min(...closes);
  const maxP = Math.max(...closes);
  if (maxP > minP) {
    const atr = ta.atr(highs, lows, closes, 14);
    const bandwidth = (atr ?? 1) * ATR_MULT;
    const weights = closes.map((_, i) => FIRST_W + (i / closes.length) * (1 - FIRST_W));

    const step = (maxP - minP) / GRID;
    const priceGrid = [];
    for (let p = minP; p < maxP; p += step) priceGrid.push(p);

    const density = priceGrid.map((p) => {
      let sum = 0;
      for (let i = 0; i < closes.length; i++) {
        const z = (p - closes[i]) / bandwidth;
        sum += weights[i] * Math.exp(-0.5 * z * z);
      }
      return sum;
    });

    const peakIdx = findPeaks(density, Math.max(...density) * PROM_THRESH);
    state.set("levels", peakIdx.map((i) => priceGrid[i]));
  }
}

@block Cellule 3 — relire le dernier résultat mémorisé et l'afficher
const levels = state.get("levels", []);
const levelsPane = plot.pane("Niveaux", { dock: "right" });
for (let k = 0; k < levels.length; k++) {
  levelsPane.line("Niveau " + (k + 1), levels[k]);
}
`,
  },
  {
    id: "crossing-signal",
    title: "Étape 8 — Détecter les franchissements",
    paragraphs: [
      "Dernière pièce : signaler quand le prix franchit un niveau, pas juste l'afficher. sig mémorise (encore via state) le sens du dernier franchissement connu — 1 pour un franchissement vers le haut, -1 vers le bas. À chaque bougie, on compare la clôture précédente et la clôture actuelle à chaque niveau ; un signal ne se déclenche que si sig a réellement changé de valeur depuis la bougie précédente, pas à chaque bougie où il reste vrai.",
      "plot.signal({ type, price }) pose une flèche BUY/SELL à la clôture courante — la même fonction que le tout premier tutoriel, ici armée par la détection de niveaux plutôt que par un croisement de moyennes mobiles.",
    ],
    diagramKey: "plotSignal",
    code: `@block Cellule 1 — constantes et détection de pics
const WINDOW = 60;
const GRID = 60;
const FIRST_W = 0.2;
const ATR_MULT = 3.0;
const PROM_THRESH = 0.12;
const RECALC_EVERY = 10;

function findPeaks(values, minProminence) {
  const peaks = [];
  for (let i = 1; i < values.length - 1; i++) {
    if (values[i] <= values[i - 1] || values[i] < values[i + 1]) continue;
    let leftMin = values[i];
    for (let j = i - 1; j >= 0 && values[j] <= values[i]; j--) leftMin = Math.min(leftMin, values[j]);
    let rightMin = values[i];
    for (let j = i + 1; j < values.length && values[j] <= values[i]; j++) rightMin = Math.min(rightMin, values[j]);
    if (values[i] - Math.max(leftMin, rightMin) >= minProminence) peaks.push(i);
  }
  return peaks;
}

@block Cellule 2 — ne recalculer que tous les RECALC_EVERY bougies
const barIndex = state.get("barIndex", 0);
state.set("barIndex", barIndex + 1);

if (barIndex >= WINDOW && barIndex % RECALC_EVERY === 0) {
  const closes = market.series("close", WINDOW);
  const highs = market.series("high", WINDOW);
  const lows = market.series("low", WINDOW);
  const minP = Math.min(...closes);
  const maxP = Math.max(...closes);
  if (maxP > minP) {
    const atr = ta.atr(highs, lows, closes, 14);
    const bandwidth = (atr ?? 1) * ATR_MULT;
    const weights = closes.map((_, i) => FIRST_W + (i / closes.length) * (1 - FIRST_W));

    const step = (maxP - minP) / GRID;
    const priceGrid = [];
    for (let p = minP; p < maxP; p += step) priceGrid.push(p);

    const density = priceGrid.map((p) => {
      let sum = 0;
      for (let i = 0; i < closes.length; i++) {
        const z = (p - closes[i]) / bandwidth;
        sum += weights[i] * Math.exp(-0.5 * z * z);
      }
      return sum;
    });

    const peakIdx = findPeaks(density, Math.max(...density) * PROM_THRESH);
    state.set("levels", peakIdx.map((i) => priceGrid[i]));
  }
}

@block Cellule 3 — relire le dernier résultat mémorisé et l'afficher
const levels = state.get("levels", []);
const levelsPane = plot.pane("Niveaux", { dock: "right" });
for (let k = 0; k < levels.length; k++) {
  levelsPane.line("Niveau " + (k + 1), levels[k]);
}

@block Cellule 4 — détecter un franchissement et signaler
const prevClose = market.close(1);
const currClose = market.close(0);
if (prevClose !== null && currClose !== null) {
  let sig = state.get("sig", 0);
  const prevSig = sig;
  for (const level of levels) {
    if (currClose > level && prevClose <= level) sig = 1;
    else if (currClose < level && prevClose >= level) sig = -1;
  }
  if (sig !== prevSig) {
    plot.signal({ type: sig > 0 ? "BUY" : "SELL", price: currClose });
  }
  state.set("sig", sig);
}
`,
  },
  {
    id: "kde-wrap-up",
    title: "Étape 9 — Pour aller plus loin",
    paragraphs: [
      "Un indicateur de support/résistance complet, de la simple idée d'un histogramme jusqu'à un vrai signal de franchissement — huit étapes, chacune une brique de plus sur la précédente, sans jamais tout réécrire. C'est le meilleur réflexe face à un script complexe (que ce soit ici ou porté d'ailleurs, comme un algorithme Python existant) : décomposer en petites étapes qui affichent chacune quelque chose, plutôt que d'essayer d'écrire la version finale d'un coup.",
      "Pour un vrai déploiement (pas cette démo à 140 bougies) : WINDOW=365, GRID=200, RECALC_EVERY réglé autour de 15-20 — mesuré sur un historique de ~2500 bougies, RECALC_EVERY=20 prend ~278ms (large marge sous les deux timeouts), RECALC_EVERY=1 prend ~2.6s (dépasse le budget d'1.5s d'une bougie live, même si le replay initial passe de justesse).",
    ],
    list: [
      "state.* (plus bas) détaille state.get/set — le mécanisme qui a permis de faire persister barIndex, levels et sig d'une bougie à l'autre dans cette étape.",
      "ta.* (plus bas) couvre ta.atr et tous les autres indicateurs techniques prêts à l'emploi.",
      "plot.* (plus bas) détaille plot.xy (profil libre), plot.pane (dont l'option dock: \"left\"|\"right\") et plot.signal (marqueurs de franchissement) en profondeur.",
      "Le tutoriel « Construire un indicateur » explique bar.isNew() et introduit le mode cellules (@block) pour la première fois, si le fonctionnement de Maj+Entrée n'était pas déjà clair ici.",
    ],
  },
];

export const SCRIPT_TUTORIAL_TRACKS: ScriptTutorialTrack[] = [
  { id: "indicator", title: "Construire un indicateur", steps: INDICATOR_TRACK_STEPS },
  { id: "math", title: "Fonctions mathématiques", steps: MATH_TRACK_STEPS },
  { id: "notebook", title: "Mode notebook", steps: NOTEBOOK_TRACK_STEPS },
  { id: "kde-levels", title: "Niveaux de support/résistance (KDE)", steps: KDE_LEVELS_TRACK_STEPS },
];

let englishTracks: ScriptTutorialTrack[] | null = null;

/** The tutorial in the documentation's language: French as written above, or the same tracks and steps with their
 *  English text and code comments (`scriptTutorialStepsEn.ts`). Code is never duplicated, only its comments are
 *  translated at read time. */
export function getScriptTutorialTracks(language: IndicatorLanguage = getIndicatorLanguage()): ScriptTutorialTrack[] {
  if (scriptDocsLanguage(language) === "fr") return SCRIPT_TUTORIAL_TRACKS;
  if (!englishTracks) {
    englishTracks = SCRIPT_TUTORIAL_TRACKS.map((track) => {
      const text = SCRIPT_TUTORIAL_TEXT_EN[track.id];
      return {
        ...track,
        title: text?.title ?? track.title,
        steps: track.steps.map((step) => {
          const stepText = text?.steps[step.id];
          return {
            ...step,
            title: stepText?.title ?? step.title,
            paragraphs: stepText?.paragraphs ?? step.paragraphs,
            list: step.list ? (stepText?.list ?? step.list) : undefined,
            code: step.code === undefined ? undefined : translateCodeComments(step.code, SCRIPT_TUTORIAL_COMMENTS_EN),
          };
        }),
      };
    });
  }
  return englishTracks;
}
