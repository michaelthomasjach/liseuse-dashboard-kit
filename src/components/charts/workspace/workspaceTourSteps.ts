import type { WorkspaceTourStep } from "./WorkspaceTour";
import { getIndicatorLanguage, type IndicatorLanguage } from "../candlestick/indicatorLanguage";
import { uiTable } from "../candlestick/uiText";
import { railLabels } from "./WorkspaceSideRail";

/** What the tour points at, in the order a first-time reader meets it.
 *
 *  The chart first, because that is what they came for; then the two rails, which is where
 *  everything else lives; then the way back to this tour. Each step is one sentence about what the
 *  thing is *for* — not a list of its buttons, which the buttons themselves already answer once
 *  the reader knows they are worth hovering.
 *
 *  A step whose target is absent is skipped, so the same list serves a bare workspace and a fully
 *  equipped one without either being told about something it does not have. */
export function workspaceTourSteps(language: IndicatorLanguage = getIndicatorLanguage()): WorkspaceTourStep[] {
  const rail = railLabels();
  // Le bouton « Ajouter un indicateur » de l'en-tête porte un nom traduit : toutes ses écritures connues.
  const addIndicator = ["Ajouter un indicateur", "Add indicator", "Add an indicator", "Añadir indicador", "Añadir un indicador"]
    .map((label) => `.lq-chart__header [aria-label="${label}"]`)
    .join(", ");
  const selectors = [
    ".lq-chart__header",
    '.lq-chart__header [aria-label="Replay"]',
    addIndicator,
    ".lq-chart__tools-rail",
    ".lq-chart-workspace__side-rail",
    `.lq-chart-workspace__side-rail [aria-label="${rail.scriptEditor}"]`,
    `.lq-chart-workspace__side-rail [aria-label="${rail.assistant}"]`,
    `.lq-chart-workspace__side-rail [aria-label="${rail.layout}"], [aria-label="${rail.layout}"]`,
    '.lq-chart-workspace__side-rail [aria-label*="(MCP)"]',
    ".lq-chart-workspace__help-button",
  ];
  const texts = uiTable<{ title: string; body: string }[]>(
    {
      fr: FR,
      en: [
        { title: "The chart header", body: "The symbol, the timeframe and the chart type — candles, bars, close line, Heikin Ashi, Renko. Replaying history candle by candle also starts here." },
        { title: "Replay", body: "Go back to any date and replay the market candle by candle, without seeing what comes next. With several windows open, they all follow the same date." },
        { title: "Indicators", body: "Moving averages, RSI, MACD, Bollinger and many more. In their settings, the Style tab sets colors and colored zones: an RSI green above 50 and red below, for example." },
        { title: "Drawing tools", body: "Trend lines, Fibonacci, waves, texts, measurements. Hold still over a tool for a moment: a note appears beside it and says what it is for." },
        { title: "Everything else", body: "Watchlist, alerts, script editor, assistant, broker connection, split screen. One panel at a time, for the whole workspace." },
        { title: "Your own indicators", body: "The script editor: write an indicator, a strategy with its backtest or an analysis, in a documented language. The result shows on the chart right away." },
        { title: "The AI assistant", body: "Ask your questions about the chart, or ask it for an indicator: it opens the editor and writes the code. Ask it where a feature is, too: it shows you the button." },
        { title: "Several charts", body: "Up to eight windows side by side. Link them so they follow the same cursor and the same period; the last window clicked is outlined." },
        { title: "Your AI linked to your account", body: "Connect Claude, ChatGPT or another assistant (MCP): it reads your data, drives this chart and manages your price alerts, from its own conversation." },
        { title: "Come back here", body: "Once closed, this tour does not reopen by itself. This button starts it again whenever you like." },
      ],
      es: [
        { title: "El encabezado del gráfico", body: "El símbolo, la temporalidad y el tipo de representación — velas, barras, línea de cierre, Heikin Ashi, Renko. La repetición del histórico vela a vela también empieza aquí." },
        { title: "El replay", body: "Vuelva a cualquier fecha y repita el mercado vela a vela, sin ver lo que sigue. Con varias ventanas abiertas, todas siguen la misma fecha." },
        { title: "Los indicadores", body: "Medias, RSI, MACD, Bollinger y muchos más. En sus parámetros, la pestaña Estilo ajusta colores y zonas coloreadas: un RSI verde por encima de 50 y rojo por debajo, por ejemplo." },
        { title: "Las herramientas de dibujo", body: "Líneas de tendencia, Fibonacci, ondas, textos, mediciones. Quédese un instante sobre una herramienta: aparece una nota al lado que dice para qué sirve." },
        { title: "Todo lo demás", body: "Lista de seguimiento, alertas, editor de scripts, asistente, conexión a un bróker, pantalla dividida. Un panel a la vez, para todo el espacio de trabajo." },
        { title: "Sus propios indicadores", body: "El editor de scripts: escriba un indicador, una estrategia con su backtest o un análisis, en un lenguaje documentado. El resultado aparece enseguida en el gráfico." },
        { title: "El asistente IA", body: "Haga sus preguntas sobre el gráfico, o pídale un indicador: abre el editor y escribe el código. Pregúntele también dónde está una función: le muestra el botón." },
        { title: "Varios gráficos", body: "Hasta ocho ventanas lado a lado. Vincúlelas para que sigan el mismo cursor y el mismo periodo; la última ventana pulsada aparece rodeada." },
        { title: "Su IA conectada a su cuenta", body: "Conecte Claude, ChatGPT u otro asistente (MCP): lee sus datos, controla este gráfico y gestiona sus alertas de precio, desde su propia conversación." },
        { title: "Volver aquí", body: "Una vez cerrada, esta visita no se vuelve a abrir sola. Este botón la relanza cuando quiera." },
      ],
    },
    language,
  );
  return selectors.map((selector, i) => ({ selector, ...texts[i] }));
}

/** Les étapes en français, gardées pour compatibilité : préférer `workspaceTourSteps()`. */
export const WORKSPACE_TOUR_STEPS: WorkspaceTourStep[] = [

  {
    selector: ".lq-chart__header",
    title: "L'en-tête du graphique",
    body: "Le symbole, l'unité de temps et le type de représentation — bougies, barres, ligne de clôture, Heikin Ashi, Renko. Le rejeu de l'historique bougie par bougie part d'ici aussi.",
  },
  {
    selector: '.lq-chart__header [aria-label="Replay"]',
    title: "Le replay",
    body: "Revenez à n'importe quelle date et rejouez le marché bougie par bougie, sans voir la suite. Avec plusieurs fenêtres ouvertes, toutes suivent la même date.",
  },
  {
    selector: '.lq-chart__header [aria-label="Ajouter un indicateur"]',
    title: "Les indicateurs",
    body: "Moyennes, RSI, MACD, Bollinger et bien d'autres. Dans leurs paramètres, l'onglet Style règle couleurs et zones colorées : un RSI vert au-dessus de 50 et rouge en dessous, par exemple.",
  },
  {
    selector: ".lq-chart__tools-rail",
    title: "Les outils de dessin",
    body: "Lignes de tendance, Fibonacci, vagues, textes, mesures. Restez immobile sur un outil un instant : une note apparaît à côté et dit à quoi il sert.",
  },
  {
    selector: ".lq-chart-workspace__side-rail",
    title: "Tout le reste",
    body: "Liste de surveillance, alertes, éditeur de scripts, assistant, connexion à un courtier, écran divisé. Un panneau à la fois, pour tout l'espace de travail.",
  },
  {
    selector: '.lq-chart-workspace__side-rail [aria-label="Éditeur de script"]',
    title: "Vos propres indicateurs",
    body: "L'éditeur de scripts : écrivez un indicateur, une stratégie avec son backtest ou une analyse, dans un langage documenté. Le résultat s'affiche aussitôt sur le graphique.",
  },
  {
    selector: '.lq-chart-workspace__side-rail [aria-label="Assistant"]',
    title: "L'assistant IA",
    body: "Posez vos questions sur le graphique, ou demandez-lui un indicateur : il ouvre l'éditeur et écrit le code. Demandez-lui aussi où se trouve une fonction, il vous montre le bouton.",
  },
  {
    selector: '.lq-chart-workspace__side-rail [aria-label="Disposition des fenêtres"], [aria-label="Disposition des fenêtres"]',
    title: "Plusieurs graphiques",
    body: "Jusqu'à huit fenêtres côte à côte. Liez-les pour qu'elles suivent le même curseur et la même période ; la dernière fenêtre cliquée est entourée d'un liseré.",
  },
  {
    selector: '.lq-chart-workspace__side-rail [aria-label*="(MCP)"]',
    title: "Votre IA reliée à votre compte",
    body: "Connectez Claude, ChatGPT ou un autre assistant (MCP) : il lit vos données, pilote ce graphique et gère vos alertes de prix, depuis sa propre conversation.",
  },
  {
    selector: ".lq-chart-workspace__help-button",
    title: "Revenir ici",
    body: "Cette visite ne se rouvre pas toute seule une fois fermée. Ce bouton la relance quand vous voulez.",
  },
];

const FR: { title: string; body: string }[] = [
  { title: "L'en-tête du graphique", body: "Le symbole, l'unité de temps et le type de représentation — bougies, barres, ligne de clôture, Heikin Ashi, Renko. Le rejeu de l'historique bougie par bougie part d'ici aussi." },
  { title: "Le replay", body: "Revenez à n'importe quelle date et rejouez le marché bougie par bougie, sans voir la suite. Avec plusieurs fenêtres ouvertes, toutes suivent la même date." },
  { title: "Les indicateurs", body: "Moyennes, RSI, MACD, Bollinger et bien d'autres. Dans leurs paramètres, l'onglet Style règle couleurs et zones colorées : un RSI vert au-dessus de 50 et rouge en dessous, par exemple." },
  { title: "Les outils de dessin", body: "Lignes de tendance, Fibonacci, vagues, textes, mesures. Restez immobile sur un outil un instant : une note apparaît à côté et dit à quoi il sert." },
  { title: "Tout le reste", body: "Liste de surveillance, alertes, éditeur de scripts, assistant, connexion à un courtier, écran divisé. Un panneau à la fois, pour tout l'espace de travail." },
  { title: "Vos propres indicateurs", body: "L'éditeur de scripts : écrivez un indicateur, une stratégie avec son backtest ou une analyse, dans un langage documenté. Le résultat s'affiche aussitôt sur le graphique." },
  { title: "L'assistant IA", body: "Posez vos questions sur le graphique, ou demandez-lui un indicateur : il ouvre l'éditeur et écrit le code. Demandez-lui aussi où se trouve une fonction, il vous montre le bouton." },
  { title: "Plusieurs graphiques", body: "Jusqu'à huit fenêtres côte à côte. Liez-les pour qu'elles suivent le même curseur et la même période ; la dernière fenêtre cliquée est entourée d'un liseré." },
  { title: "Votre IA reliée à votre compte", body: "Connectez Claude, ChatGPT ou un autre assistant (MCP) : il lit vos données, pilote ce graphique et gère vos alertes de prix, depuis sa propre conversation." },
  { title: "Revenir ici", body: "Cette visite ne se rouvre pas toute seule une fois fermée. Ce bouton la relance quand vous voulez." },
];
