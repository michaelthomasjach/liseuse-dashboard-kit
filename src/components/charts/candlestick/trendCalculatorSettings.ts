import type { TrendCalcSettings } from "./trendCalculator";

/*
 * Réglages du « Calculateur tendance MTF », dans les groupes et sous les libellés du script Pine, avec les bulles
 * d'aide de ses `tooltip`. Les réglages propres au tableau Pine (position, quadrillage, mode téléphone, mode date,
 * épaisseurs de traits) n'ont pas d'équivalent : la grille du panneau défile et s'adapte d'elle-même.
 */

export type TrendCalcField =
  | { key: keyof TrendCalcSettings; type: "number"; label: string; min?: number; max?: number; step?: number; hint?: string }
  | { key: keyof TrendCalcSettings; type: "bool"; label: string; hint?: string }
  | { key: keyof TrendCalcSettings; type: "select"; label: string; options: string[]; hint?: string };

export interface TrendCalcGroup {
  title: string;
  fields: TrendCalcField[];
}

const MA_TYPES = ["SMA", "EMA"];

const maFields = (n: 1 | 2 | 3 | 4 | 5): TrendCalcField[] => [
  { key: `maT${n}` as keyof TrendCalcSettings, type: "select", label: `MM${n} : type`, options: MA_TYPES },
  { key: `maL${n}` as keyof TrendCalcSettings, type: "number", label: `MM${n} : longueur`, min: 1 },
];

export const TREND_CALC_GROUPS: TrendCalcGroup[] = [
  {
    title: "Affichage rapide",
    fields: [
      { key: "txtSize", type: "select", label: "Taille du texte", options: ["Tres petit", "Petit", "Normal", "Grand"], hint: "Taille du texte de la grille." },
      {
        key: "trFilt",
        type: "select",
        label: "Filtrer les statistiques 3LB / Supertrend par la tendance des moyennes mobiles",
        options: ["Non", "MM1 / MM2 (court terme)", "MM3 / MM4 (moyen terme)", "MM4 / MM5 (long terme)", "Les 3 alignees"],
        hint:
          "Filtre les statistiques du 3 Line Break et du Supertrend (moyenne / médiane, %, Bougies, Points) selon la tendance des moyennes mobiles de chaque UT. " +
          "Tendance des moyennes mobiles = même règle que le fond des cases MM : haussière si MMa > MMb et prix > MMa ; baissière si MMa < MMb et prix < MMa ; neutre sinon. " +
          "« Les 3 alignées » : haussière si les 3 paires sont haussières, baissière si les 3 sont baissières. " +
          "Chaque tendance terminée est classée selon la tendance des moyennes mobiles MAJORITAIRE pendant ses bougies ; les statistiques ne retiennent que les tendances du même sens ET de la même tendance des moyennes mobiles que la tendance ACTUELLE de l'UT. " +
          "Moins de tendances retenues = statistiques plus variables. Le Score et la Contre-tendance utilisent ces statistiques filtrées. Non : toutes les tendances du même sens.",
      },
    ],
  },
  {
    title: "Calcul RSI",
    fields: [
      { key: "rsiLen", type: "number", label: "Longueur RSI", min: 1 },
      { key: "smaLen", type: "number", label: "Longueur du lissage du RSI", min: 1 },
      {
        key: "smaLen2",
        type: "number",
        label: "Longueur du lissage rapide du RSI",
        min: 1,
        hint:
          "Colonne Liss. 4 : 2e lissage du RSI, plus court (même type que le lissage principal). Fond des cases : Liss. 4 et Liss. 14 en VERT si Liss. 4 > Liss. 14 et Liss. 14 > 50 ; en ROUGE si Liss. 4 < Liss. 14 et Liss. 14 < 50. " +
          "RSI en VERT si les lissages sont verts et RSI > Liss. 14 ; en ROUGE si les lissages sont rouges et RSI < Liss. 14.",
      },
      { key: "maType", type: "select", label: "Type de lissage appliqué au RSI", options: ["SMA", "EMA", "SMMA (RMA)", "WMA", "VWMA"] },
      { key: "src", type: "select", label: "Source", options: ["close", "open", "high", "low", "hl2", "hlc3", "ohlc4"] },
      { key: "lvl", type: "number", label: "Niveau de référence", step: 1 },
      {
        key: "useClosedHTF",
        type: "bool",
        label: "Utiliser uniquement les bougies clôturées des UT supérieures (anti-repaint)",
        hint: "Pour les UT plus larges que celle du graphique, les valeurs viennent de leur dernière bougie CLÔTURÉE : elles ne changent qu'à la clôture de leur bougie.",
      },
    ],
  },
  {
    title: "Pente du lissage RSI",
    fields: [
      { key: "riseLen", type: "number", label: "Nombre de barres de hausse consécutives requises", min: 1, max: 20, hint: "1 = le lissage doit simplement être supérieur à sa valeur précédente. 3 = il doit augmenter 3 barres d'affilée." },
      { key: "mirrorSell", type: "bool", label: "Exiger une pente en BAISSE pour le signal vendeur (RSI et MACD)" },
    ],
  },
  {
    title: "MACD",
    fields: [
      { key: "showMacd", type: "bool", label: "Afficher les colonnes MACD" },
      { key: "fastLen", type: "number", label: "Longueur rapide", min: 1 },
      { key: "slowLen", type: "number", label: "Longueur lente", min: 1 },
      { key: "sigLenM", type: "number", label: "Longueur de la ligne de signal", min: 1 },
      { key: "riseLenM", type: "number", label: "Nombre de barres de hausse consécutives (ligne de signal)", min: 1, max: 20 },
    ],
  },
  {
    title: "Moyennes mobiles",
    fields: [
      {
        key: "showMa",
        type: "bool",
        label: "Afficher les colonnes Moyennes mobiles",
        hint:
          "5 moyennes mobiles de la clôture de chaque UT. MM1 en VERT si MM1 > MM2 et prix > MM1, en ROUGE si MM1 < MM2 et prix < MM1 ; de même MM3 / MM4 et MM4 / MM5. " +
          "MM2 et MM5 servent de référence. Ces moyennes n'entrent pas dans le Score.",
      },
      ...maFields(1), ...maFields(2), ...maFields(3), ...maFields(4), ...maFields(5),
    ],
  },
  {
    title: "Supertrend",
    fields: [
      { key: "showSt", type: "bool", label: "Afficher les colonnes Supertrend" },
      { key: "stFactor", type: "number", label: "Facteur (multiplicateur ATR)", min: 0.1, step: 0.1 },
      { key: "stAtrLen", type: "number", label: "Période ATR", min: 1 },
      {
        key: "stAvgLen",
        type: "number",
        label: "Nombre de tendances pour la moyenne et la médiane (Bougies, Points)",
        min: 1,
        max: 200,
        hint:
          "Bougies act. : nombre de bougies de l'UT depuis le début de la tendance Supertrend en cours (bougie actuelle incluse). Points act. : variation du prix depuis la clôture de la bougie où le Supertrend a changé de direction. " +
          "(moy/med) : moyenne et médiane des N dernières tendances Supertrend TERMINÉES dans le même sens que la tendance actuelle.",
      },
      {
        key: "stProbLen",
        type: "number",
        label: "Fenêtre du % des Bougies (nombre de bougies de l'UT)",
        min: 50,
        max: 20000,
        hint: "% des tendances Supertrend TERMINÉES dans cette fenêtre, dans le même sens que la tendance actuelle, qui ont duré AU MOINS autant de bougies que la tendance actuelle. 1 bougie = toujours 100 %.",
      },
    ],
  },
  {
    title: "3 Line Break",
    fields: [
      { key: "showLb", type: "bool", label: "Afficher les colonnes 3 Line Break" },
      {
        key: "lbAvgLen",
        type: "number",
        label: "Nombre de tendances pour la moyenne et la médiane (AVG / MED)",
        min: 1,
        max: 200,
        hint: "Moyenne du nombre de lignes consécutives des N dernières tendances TERMINÉES dans le même sens que la tendance actuelle. La tendance en cours n'est pas incluse.",
      },
      { key: "lbView", type: "select", label: "Affichage des colonnes 3 Line Break", options: ["Simple", "Detaille"], hint: "Simple : valeur actuelle, puis (moyenne / médiane) sans libellés. Détaillé : libellés AVG / MED et % de la médiane." },
      {
        key: "lbProbLen",
        type: "number",
        label: "Fenêtre du % (nombre de bougies de l'UT)",
        min: 50,
        max: 20000,
        hint: "% des tendances TERMINÉES dans cette fenêtre, dans le même sens, qui ont atteint AU MOINS le nombre de lignes consécutives actuel. 1 ligne = toujours 100 %.",
      },
    ],
  },
  {
    title: "ATR et clôture estimée",
    fields: [
      { key: "showAmp", type: "bool", label: "Afficher la colonne ATR" },
      { key: "atrLen", type: "number", label: "Longueur ATR (nombre de bougies)", min: 1, hint: "Amplitude moyenne (haut − bas, gaps inclus) des N dernières bougies de chaque UT. Sert aussi à la pondération dynamique du score." },
      { key: "showAtrMa", type: "bool", label: "Afficher la colonne ATR SMA" },
      { key: "atrMaLen", type: "number", label: "Longueur de la SMA de l'ATR (nombre de bougies)", min: 1, hint: "ATR au-dessus de sa SMA : la volatilité augmente. En dessous : elle diminue." },
      { key: "riseLenA", type: "number", label: "Nombre de barres de hausse consécutives (pente de l'ATR SMA)", min: 1, max: 20, hint: "La colonne Pente est affichée avec la colonne ATR SMA." },
      { key: "showClose", type: "bool", label: "Afficher la colonne Clôture estimée" },
    ],
  },
  {
    title: "Score global",
    fields: [
      { key: "showScore", type: "bool", label: "Afficher la colonne Score" },
      { key: "wPenteRsi", type: "number", label: "Facteur - Pente RSI", min: 0, step: 0.5 },
      { key: "wSigRsi", type: "number", label: "Facteur - Signal RSI", min: 0, step: 0.5 },
      { key: "wPenteMac", type: "number", label: "Facteur - Pente MACD", min: 0, step: 0.5 },
      { key: "wSigMac", type: "number", label: "Facteur - Signal MACD", min: 0, step: 0.5 },
      { key: "wSt", type: "number", label: "Facteur - Supertrend", min: 0, step: 0.5 },
      {
        key: "wLb",
        type: "number",
        label: "Facteur - 3 Line Break",
        min: 0,
        step: 0.5,
        hint: "Chaque indicateur apporte son facteur à la part haussière, neutre ou baissière selon son état. Un facteur à 0 l'exclut du score ; un bloc masqué (MACD, Supertrend, 3 Line Break) aussi.",
      },
      { key: "dynWeight", type: "bool", label: "Pondération dynamique (Supertrend et 3 Line Break)", hint: "Réduit le facteur du Supertrend et du 3 Line Break quand le prix se rapproche de leur niveau de retournement. Le poids perdu passe dans la part neutre." },
      { key: "dynK", type: "number", label: "Vitesse de la pondération (k, en ATR)", min: 0.1, step: 0.1, hint: "Multiplicateur = 1 − exp(−(écart / ATR) / k). Avec k = 1 : 1 ATR → 63 %, 2 ATR → 86 %, 3 ATR → 95 %." },
      { key: "dynRsi", type: "bool", label: "Pondération dynamique (Pente RSI et Signal RSI)", hint: "Moyenne de 1 − exp(−|RSI − 50| / kDist) et 1 − exp(−|RSI − lissage| / kEcart), multipliée par le coefficient d'incohérence si la pente contredit la position du RSI." },
      { key: "kRsiDist", type: "number", label: "RSI - vitesse distance à 50 (kDist, en points)", min: 0.1, step: 0.5, hint: "Avec kDist = 10 : 5 pts → 39 %, 10 pts → 63 %, 20 pts → 86 %, 30 pts → 95 %." },
      { key: "kRsiGap", type: "number", label: "RSI - vitesse écart RSI / lissage (kEcart, en points)", min: 0.1, step: 0.5, hint: "Avec kEcart = 5 : 2 pts → 33 %, 5 pts → 63 %, 10 pts → 86 %, 15 pts → 95 %." },
      { key: "rsiIncoh", type: "number", label: "RSI - coefficient en cas d'incohérence pente / RSI", min: 0, max: 1, step: 0.05, hint: "Pente en baisse avec un RSI au-dessus de 50, ou en hausse en dessous. 1 = aucune réduction, 0 = RSI exclu du score dans ce cas." },
      { key: "dynMacd", type: "bool", label: "Pondération dynamique (Pente MACD et Signal MACD)", hint: "Même principe que le RSI, avec la distance du MACD à 0 et l'écart MACD / signal mesurés en ATR." },
      { key: "kMacDist", type: "number", label: "MACD - vitesse distance à 0 (kDist, en ATR)", min: 0.01, step: 0.05, hint: "Avec kDist = 0.5 : 0.25 ATR → 39 %, 0.5 ATR → 63 %, 1 ATR → 86 %." },
      { key: "kMacGap", type: "number", label: "MACD - vitesse écart MACD / signal (kEcart, en ATR)", min: 0.01, step: 0.05, hint: "Avec kEcart = 0.2 : 0.1 ATR → 39 %, 0.2 ATR → 63 %, 0.4 ATR → 86 %." },
      { key: "macIncoh", type: "number", label: "MACD - coefficient en cas d'incohérence pente / MACD", min: 0, max: 1, step: 0.05 },
      { key: "dynLbAvg", type: "bool", label: "Pondération 3 Line Break selon sa moyenne", hint: "Multiplicateur = exp(−((N − 1) / M) / k), N = lignes consécutives, M = moyenne historique du même sens. 100 % à la 1re ligne, puis diminue." },
      { key: "kLbAvg", type: "number", label: "3 Line Break - vitesse de réduction (k)", min: 0.1, step: 0.1, hint: "Avec k = 1 et M = 4 : N = 1 → 100 %, N = 2 → 78 %, N = 4 → 47 %, N = 8 → 17 %." },
      { key: "dynLbPts", type: "bool", label: "Pondération 3 Line Break selon les points gagnés", hint: "Multiplicateur = exp(−(P / Pmoy) / k). Si les deux options sont actives, le multiplicateur final est leur MOYENNE." },
      { key: "kLbPts", type: "number", label: "3 Line Break - vitesse de réduction points (k)", min: 0.1, step: 0.1, hint: "Avec k = 1 : 25 % de la moyenne → 78 %, 100 % → 37 %, 200 % → 14 %." },
    ],
  },
  {
    title: "Contre-tendance",
    fields: [
      {
        key: "showCt",
        type: "bool",
        label: "Afficher la colonne Contre-tendance",
        hint: "Indice (0-100 %) de conditions favorables à un trade CONTRE la tendance de chaque UT. Ce n'est PAS une probabilité mesurée : c'est un accord entre les UT supérieures, la maturité de la tendance 3LB et la proximité de son niveau de retournement.",
      },
      { key: "ctMin", type: "number", label: "Écart de score minimal pour définir une tendance (points de %)", min: 0, max: 100, step: 5, hint: "Tendance de l'UT = signe de (part haussière − part baissière). Écart inférieur : pas de tendance, « -- »." },
      { key: "wCtH", type: "number", label: "Poids - UT supérieures", min: 0, step: 0.05 },
      { key: "wCtM", type: "number", label: "Poids - maturité de la tendance 3LB", min: 0, step: 0.05 },
      { key: "wCtR", type: "number", label: "Poids - proximité du retournement 3LB", min: 0, step: 0.05, hint: "Les 3 poids sont normalisés. Pour l'UT la plus haute, seuls maturité et retournement sont utilisés." },
    ],
  },
  {
    title: "Tableau récapitulatif",
    fields: [
      { key: "compact", type: "bool", label: "Tableau compact (largeur minimale)", hint: "En-têtes courts, UT abrégées, nombres arrondis selon leur taille." },
      { key: "showGrp", type: "bool", label: "Séparations entre groupes d'UT (5m | 10m, 45m | 1h, 4h | 1J)" },
    ],
  },
  {
    title: "Clignotement de l'UT (évolution du score)",
    fields: [
      {
        key: "showBlink",
        type: "bool",
        label: "Faire clignoter la cellule UT selon l'évolution du score",
        hint: "À chaque mise à jour, la cellule de l'UT se colore selon la variation du score net (haussier − baissier) : vert = il s'améliore, rouge = il se dégrade. Plus la variation est forte, plus la couleur est intense. S'applique aussi aux lignes de consensus.",
      },
      { key: "blinkMin", type: "number", label: "Variation minimale pour colorer (points de %)", min: 0, step: 0.1 },
      { key: "blinkMax", type: "number", label: "Variation pour la couleur la plus intense (points de %)", min: 0.1, step: 0.5 },
    ],
  },
];
