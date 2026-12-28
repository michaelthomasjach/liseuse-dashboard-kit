import type { ChartDisplayMode } from "../interfaces/ChartDisplayMode.interface";
import type { IndicatorLanguage } from "../indicatorLanguage";
import { getIndicatorLanguage } from "../indicatorLanguage";
import { uiTable } from "../uiText";

/** Les types de graphique qui transforment les cours (et méritent une explication sous leurs réglages). */
export type ExplainedChartType = "heikinAshi" | "renko" | "lineBreak" | "tpo";
export const EXPLAINED_CHART_TYPES: ExplainedChartType[] = ["heikinAshi", "renko", "lineBreak", "tpo"];

export function isExplainedChartType(mode: ChartDisplayMode): mode is ExplainedChartType {
  return (EXPLAINED_CHART_TYPES as string[]).includes(mode);
}

/** Réglages lus par les explications : les valeurs affichées suivent celles de l'onglet. */
export interface ChartTypeExplanationSettings {
  renkoAtrPeriod?: number;
  lineBreakLines?: number;
  tpoBlockMinutes?: number;
  tpoPeriod?: "session" | "week" | "month";
  tpoValueAreaPercent?: number;
}

export interface ChartTypeExplanation {
  /** Titres des deux parties. */
  purposeTitle: string;
  calcTitle: string;
  /** « À quoi ça sert » : un court paragraphe. */
  purpose: string;
  /** « Comment c'est calculé » : une étape par phrase ou deux, dans l'ordre du calcul du kit (`chartModes.ts`). */
  steps: string[];
  /** Description de l'illustration (lecteurs d'écran). */
  figureLabel: string;
  /** Légende sous l'illustration. */
  caption: string;
}

/** Valeurs par défaut, les mêmes que celles du calcul et de l'onglet. */
export const EXPLANATION_DEFAULTS = { renkoAtrPeriod: 14, lineBreakLines: 3, tpoBlockMinutes: 30, tpoValueAreaPercent: 70 } as const;

/**
 * Texte d'explication d'un type de graphique (Heikin Ashi, Renko, Line Break, TPO) : à quoi il sert et comment le kit le
 * calcule, réglages en cours compris (période de l'ATR, nombre de lignes, durée d'une lettre, zone de valeur). Des
 * phrases simples, sans balise de mise en forme. Les formules décrivent le code de `chartModes.ts` tel qu'il est.
 */
export function chartTypeExplanation(mode: ExplainedChartType, s: ChartTypeExplanationSettings = {}, language: IndicatorLanguage = getIndicatorLanguage()): ChartTypeExplanation {
  const p = Math.max(1, Math.round(s.renkoAtrPeriod ?? EXPLANATION_DEFAULTS.renkoAtrPeriod));
  const n = Math.max(2, Math.round(s.lineBreakLines ?? EXPLANATION_DEFAULTS.lineBreakLines));
  const m = Math.max(1, Math.min(60, Math.round(s.tpoBlockMinutes ?? EXPLANATION_DEFAULTS.tpoBlockMinutes)));
  const va = Math.max(10, Math.min(100, Math.round(s.tpoValueAreaPercent ?? EXPLANATION_DEFAULTS.tpoValueAreaPercent)));
  const perDay = Math.max(1, Math.round(1440 / m));
  const period = s.tpoPeriod ?? "session";
  const titles = uiTable(
    {
      fr: { purposeTitle: "À quoi ça sert", calcTitle: "Comment c'est calculé" },
      en: { purposeTitle: "What it is for", calcTitle: "How it is calculated" },
      es: { purposeTitle: "Para qué sirve", calcTitle: "Cómo se calcula" },
    },
    language
  );
  const t = uiTable<Record<ExplainedChartType, Omit<ChartTypeExplanation, "purposeTitle" | "calcTitle">>>(
    {
      fr: {
        heikinAshi: {
          purpose:
            "Heikin Ashi lisse les bougies pour faire ressortir la tendance. Une suite de bougies haussières sans mèche basse signale une hausse solide ; des corps qui rétrécissent, avec des mèches des deux côtés, annoncent un essoufflement. Attention : ce sont des moyennes, pas des cours réellement échangés. La clôture affichée n'est pas la vraie clôture, et les retournements apparaissent avec une ou deux bougies de retard.",
          steps: [
            "Clôture HA = (ouverture + plus haut + plus bas + clôture) ÷ 4 de la bougie réelle.",
            "Ouverture HA = (ouverture HA + clôture HA de la bougie précédente) ÷ 2. Pour la première bougie chargée : (ouverture + clôture) ÷ 2.",
            "Plus haut HA = le plus grand de plus haut, ouverture HA et clôture HA. Plus bas HA = le plus petit de plus bas, ouverture HA et clôture HA.",
            "Une bougie HA par bougie réelle, à la même date. Elle est haussière quand la clôture HA est au moins égale à l'ouverture HA.",
          ],
          figureLabel: "À gauche, des bougies réelles qui alternent hausse et baisse ; à droite, les mêmes bougies en Heikin Ashi, presque toutes haussières, puis baissières au repli final.",
          caption: "Les mêmes 12 bougies : à gauche telles quelles, à droite en Heikin Ashi.",
        },
        renko: {
          purpose:
            "Renko ne retient que les mouvements d'une taille donnée : une brique s'ajoute chaque fois que la clôture a parcouru une brique entière, et les petites oscillations disparaissent. Il sert à lire une tendance nette, à repérer supports et résistances et à placer des stops. Revers : tout dépend de la taille des briques, et une brique n'apparaît qu'une fois le mouvement accompli.",
          steps: [
            `Taille d'une brique = l'ATR sur ${p} bougies, lu sur la dernière bougie chargée. L'ATR est la moyenne lissée du vrai écart de chaque bougie : le plus grand de plus haut moins plus bas, et des écarts entre la clôture précédente et le plus haut ou le plus bas. Une seule taille vaut pour tout l'historique ; elle change quand de nouvelles bougies arrivent.`,
            "Seule la clôture compte, pas les plus hauts ni les plus bas. Le point de départ est la clôture de la première bougie chargée.",
            "Chaque brique part de la fin de la précédente : son haut si elle monte, son bas si elle baisse. Dès qu'une clôture dépasse ce niveau d'une brique vers le haut, une brique haussière se forme ; d'une brique vers le bas, une brique baissière. Un grand écart donne plusieurs briques sur la même bougie.",
            "Renversement : un seul pas d'une brique dans l'autre sens suffit, compté depuis la fin de la dernière brique. La brique de renversement couvre donc les mêmes prix que la précédente.",
            "L'axe du temps est gardé : chaque brique s'étend sur les bougies qui l'ont formée, sa largeur varie donc avec le temps qu'a pris le mouvement.",
          ],
          figureLabel: "Une courbe de clôtures et les briques Renko qui la suivent : trois briques haussières, une brique baissière dès que la clôture recule d'une brique depuis le dernier haut, puis trois autres briques baissières.",
          caption: `Courbe : les clôtures. Pointillés : un niveau par taille de brique (l'ATR ${p}). Les replis plus petits qu'une brique ne donnent rien.`,
        },
        lineBreak: {
          purpose: `Le Line Break ne trace une ligne que quand la clôture fait un nouveau plus haut ou un nouveau plus bas ; les clôtures entre les deux sont ignorées. Il ne change de couleur que si la clôture dépasse l'extrême des ${n} dernières lignes : ce renversement, débarrassé du bruit, signale un vrai changement de tendance. Revers : après un mouvement brutal, le signal arrive tard.`,
          steps: [
            "Seules les clôtures comptent. La première ligne relie la première clôture chargée à la deuxième.",
            "En tendance haussière, une clôture au-dessus du haut de la dernière ligne ajoute une ligne haussière, de ce haut jusqu'à la clôture. En tendance baissière, même chose sous le bas de la dernière ligne.",
            `Renversement : il faut dépasser les ${n} dernières lignes, c'est-à-dire clôturer sous le plus bas de ces ${n} lignes en tendance haussière, au-dessus de leur plus haut en tendance baissière. La ligne de renversement part de la fin de la dernière ligne et va jusqu'à la clôture.`,
            "Une clôture qui ne fait ni l'un ni l'autre n'ajoute aucune ligne. Chaque ligne s'étend sur les bougies écoulées depuis la précédente.",
          ],
          figureLabel: `Des lignes Line Break : ${n + 1} lignes haussières, une clôture ignorée, puis une ligne baissière quand la clôture passe sous le plus bas des ${n} dernières lignes.`,
          caption: `Pointillés : le plus bas des ${n} dernières lignes, à franchir pour renverser. Points : les clôtures ; le point creux n'a produit aucune ligne.`,
        },
        tpo: {
          purpose: `Le TPO (Market Profile) montre combien de temps le prix est resté à chaque niveau : chaque lettre est une tranche de ${m} minutes. Le niveau le plus fréquenté (POC) et la zone de valeur, où le prix a passé ${va} % du temps, servent de repères de juste prix, de supports et de résistances. Une lettre seule sur sa ligne (single print) marque un passage rapide, souvent revisité ; les premières lettres de la séance forment l'initial balance. Le graphique ne trace pas ces deux repères à part : ils se lisent sur le profil.`,
          steps: [
            `Un profil ${period === "week" ? "par semaine, du lundi au dimanche" : period === "month" ? "par mois" : "par séance, c'est-à-dire par jour calendaire"}. Chaque lettre couvre ${m} minutes : A pour la première tranche, B pour la suivante, puis a à z après Z.`,
            `Bougies de ${m} minutes ou moins : celles qui tombent dans la même tranche, comptée depuis la première d'entre elles, donnent une seule lettre, posée sur chaque ligne de prix entre leur plus bas et leur plus haut.`,
            `Bougies plus longues : chacune est découpée en autant de lettres que sa durée contient de tranches (${perDay} pour une bougie d'un jour), le long d'un chemin supposé : ouverture, plus bas, plus haut, clôture si elle monte ; ouverture, plus haut, plus bas, clôture si elle baisse. C'est une approximation, faute de données intrajournalières.`,
            "Hauteur d'une ligne : un pas de prix rond (1, 2, 2,5 ou 5 fois une puissance de 10) choisi pour qu'une case fasse environ 13 pixels ; il change avec le zoom vertical.",
            `POC : la ligne qui porte le plus de lettres (la plus basse en cas d'égalité). Zone de valeur : en partant du POC, on ajoute une ligne à la fois, du côté qui a le plus de lettres (le haut en cas d'égalité), jusqu'à réunir ${va} % de toutes les lettres. VAH et VAL en sont le haut et le bas.`,
          ],
          figureLabel: `Un profil TPO de neuf lettres, de A à I : le POC au milieu, la zone de valeur de ${va} % autour, et des lettres isolées en haut et en bas.`,
          caption: `Chaque lettre : une tranche de ${m} min. Le POC, la zone de valeur et le reste prennent les couleurs réglées plus haut.`,
        },
      },
      en: {
        heikinAshi: {
          purpose:
            "Heikin Ashi smooths the candles to bring out the trend. A run of up candles with no lower wick signals a strong rise; shrinking bodies with wicks on both sides warn that it is running out of steam. Beware: these are averages, not prices that actually traded. The close shown is not the real close, and reversals show up one or two candles late.",
          steps: [
            "HA close = (open + high + low + close) ÷ 4 of the real candle.",
            "HA open = (HA open + HA close of the previous candle) ÷ 2. For the first loaded candle: (open + close) ÷ 2.",
            "HA high = the largest of high, HA open and HA close. HA low = the smallest of low, HA open and HA close.",
            "One HA candle per real candle, at the same date. It is an up candle when the HA close is at least the HA open.",
          ],
          figureLabel: "On the left, real candles alternating up and down; on the right, the same candles in Heikin Ashi, almost all up, then down on the final pullback.",
          caption: "The same 12 candles: as they are on the left, in Heikin Ashi on the right.",
        },
        renko: {
          purpose:
            "Renko only keeps moves of a given size: a brick is added each time the close has travelled a full brick, and small swings disappear. Use it to read a clean trend, spot support and resistance and place stops. Downside: everything depends on the brick size, and a brick only appears once the move is complete.",
          steps: [
            `Brick size = the ATR over ${p} candles, read on the last loaded candle. The ATR is the smoothed average of each candle's true range: the largest of high minus low and the gaps between the previous close and the high or the low. One size applies to the whole history; it changes as new candles arrive.`,
            "Only the close counts, not the highs or lows. The starting point is the close of the first loaded candle.",
            "Each brick starts where the previous one ended: its top if it rose, its bottom if it fell. As soon as a close goes one brick above that level, an up brick forms; one brick below, a down brick. A large gap gives several bricks on the same candle.",
            "Reversal: a single one-brick step the other way is enough, counted from the end of the last brick. The reversal brick therefore covers the same prices as the previous one.",
            "The time axis is kept: each brick spans the candles that formed it, so its width varies with how long the move took.",
          ],
          figureLabel: "A line of closes and the Renko bricks that follow it: three up bricks, one down brick as soon as the close falls one brick from the last top, then three more down bricks.",
          caption: `Line: the closes. Dotted: one level per brick size (the ATR ${p}). Pullbacks smaller than a brick give nothing.`,
        },
        lineBreak: {
          purpose: `Line Break only draws a line when the close makes a new high or a new low; closes in between are ignored. It only changes color when the close goes past the extreme of the last ${n} lines: that reversal, free of noise, signals a real change of trend. Downside: after a sharp move, the signal comes late.`,
          steps: [
            "Only closes count. The first line joins the first loaded close to the second one.",
            "In an uptrend, a close above the top of the last line adds an up line, from that top to the close. In a downtrend, the same below the bottom of the last line.",
            `Reversal: the close must break the last ${n} lines, that is close below the lowest of those ${n} lines in an uptrend, above their highest in a downtrend. The reversal line starts at the end of the last line and goes to the close.`,
            "A close that does neither adds no line. Each line spans the candles since the previous one.",
          ],
          figureLabel: `Line Break lines: ${n + 1} up lines, an ignored close, then a down line when the close falls below the lowest of the last ${n} lines.`,
          caption: `Dotted: the lowest of the last ${n} lines, to break for a reversal. Dots: the closes; the hollow dot produced no line.`,
        },
        tpo: {
          purpose: `TPO (Market Profile) shows how long price stayed at each level: each letter is a ${m}-minute slice of time. The most visited level (POC) and the value area, where price spent ${va} % of the time, serve as fair-price references, support and resistance. A letter alone on its row (single print) marks a fast move, often revisited; the first letters of the session form the initial balance. The chart does not draw these two separately: read them on the profile.`,
          steps: [
            `One profile ${period === "week" ? "per week, Monday to Sunday" : period === "month" ? "per month" : "per session, that is per calendar day"}. Each letter covers ${m} minutes: A for the first slice, B for the next, then a to z after Z.`,
            `Candles of ${m} minutes or less: those falling in the same slice, counted from the first of them, give a single letter, placed on every price row between their low and their high.`,
            `Longer candles: each one is split into as many letters as its duration holds slices (${perDay} for a one-day candle), along an assumed path: open, low, high, close if it rose; open, high, low, close if it fell. It is an approximation, for lack of intraday data.`,
            "Row height: a round price step (1, 2, 2.5 or 5 times a power of 10) chosen so a cell is about 13 pixels tall; it changes with the vertical zoom.",
            `POC: the row with the most letters (the lowest on a tie). Value area: starting from the POC, one row at a time is added on the side with more letters (the top on a tie) until it holds ${va} % of all letters. VAH and VAL are its top and bottom.`,
          ],
          figureLabel: `A TPO profile of nine letters, A to I: the POC in the middle, the ${va} % value area around it, and lone letters at the top and bottom.`,
          caption: `Each letter: a ${m}-min slice. The POC, the value area and the rest take the colors set above.`,
        },
      },
      es: {
        heikinAshi: {
          purpose:
            "Heikin Ashi suaviza las velas para resaltar la tendencia. Una serie de velas alcistas sin mecha inferior indica una subida sólida; cuerpos que se encogen, con mechas a ambos lados, anuncian que pierde fuerza. Atención: son promedios, no precios realmente negociados. El cierre mostrado no es el cierre real, y los giros aparecen con una o dos velas de retraso.",
          steps: [
            "Cierre HA = (apertura + máximo + mínimo + cierre) ÷ 4 de la vela real.",
            "Apertura HA = (apertura HA + cierre HA de la vela anterior) ÷ 2. Para la primera vela cargada: (apertura + cierre) ÷ 2.",
            "Máximo HA = el mayor de máximo, apertura HA y cierre HA. Mínimo HA = el menor de mínimo, apertura HA y cierre HA.",
            "Una vela HA por vela real, en la misma fecha. Es alcista cuando el cierre HA es al menos igual a la apertura HA.",
          ],
          figureLabel: "A la izquierda, velas reales que alternan subida y bajada; a la derecha, las mismas velas en Heikin Ashi, casi todas alcistas, y bajistas en el retroceso final.",
          caption: "Las mismas 12 velas: a la izquierda tal cual, a la derecha en Heikin Ashi.",
        },
        renko: {
          purpose:
            "Renko solo retiene los movimientos de un tamaño dado: se añade un ladrillo cada vez que el cierre ha recorrido un ladrillo entero, y las pequeñas oscilaciones desaparecen. Sirve para leer una tendencia clara, localizar soportes y resistencias y colocar stops. Inconveniente: todo depende del tamaño de los ladrillos, y un ladrillo solo aparece cuando el movimiento ha terminado.",
          steps: [
            `Tamaño de un ladrillo = el ATR de ${p} velas, leído en la última vela cargada. El ATR es la media suavizada del rango verdadero de cada vela: el mayor entre máximo menos mínimo y las distancias entre el cierre anterior y el máximo o el mínimo. Un solo tamaño vale para todo el historial; cambia cuando llegan velas nuevas.`,
            "Solo cuenta el cierre, no los máximos ni los mínimos. El punto de partida es el cierre de la primera vela cargada.",
            "Cada ladrillo empieza donde terminó el anterior: su parte alta si subió, su parte baja si bajó. En cuanto un cierre supera ese nivel en un ladrillo hacia arriba, se forma un ladrillo alcista; un ladrillo hacia abajo, uno bajista. Un salto grande da varios ladrillos en la misma vela.",
            "Cambio de dirección: basta un solo paso de un ladrillo en sentido contrario, contado desde el final del último ladrillo. El ladrillo de cambio cubre por tanto los mismos precios que el anterior.",
            "Se conserva el eje del tiempo: cada ladrillo abarca las velas que lo formaron, así que su ancho varía con el tiempo que tardó el movimiento.",
          ],
          figureLabel: "Una curva de cierres y los ladrillos Renko que la siguen: tres ladrillos alcistas, un ladrillo bajista en cuanto el cierre retrocede un ladrillo desde el último máximo, y luego otros tres bajistas.",
          caption: `Curva: los cierres. Punteado: un nivel por tamaño de ladrillo (el ATR ${p}). Los retrocesos menores que un ladrillo no dan nada.`,
        },
        lineBreak: {
          purpose: `El Line Break solo traza una línea cuando el cierre marca un nuevo máximo o un nuevo mínimo; los cierres intermedios se ignoran. Solo cambia de color si el cierre supera el extremo de las ${n} últimas líneas: ese cambio, libre de ruido, señala un verdadero cambio de tendencia. Inconveniente: tras un movimiento brusco, la señal llega tarde.`,
          steps: [
            "Solo cuentan los cierres. La primera línea une el primer cierre cargado con el segundo.",
            "En tendencia alcista, un cierre por encima de la parte alta de la última línea añade una línea alcista, desde esa parte alta hasta el cierre. En tendencia bajista, lo mismo por debajo de la parte baja de la última línea.",
            `Cambio de dirección: hay que superar las ${n} últimas líneas, es decir cerrar por debajo del mínimo de esas ${n} líneas en tendencia alcista, por encima de su máximo en tendencia bajista. La línea de cambio parte del final de la última línea y llega hasta el cierre.`,
            "Un cierre que no hace ni lo uno ni lo otro no añade ninguna línea. Cada línea abarca las velas transcurridas desde la anterior.",
          ],
          figureLabel: `Líneas Line Break: ${n + 1} líneas alcistas, un cierre ignorado y luego una línea bajista cuando el cierre cae por debajo del mínimo de las ${n} últimas líneas.`,
          caption: `Punteado: el mínimo de las ${n} últimas líneas, que hay que romper para cambiar de dirección. Puntos: los cierres; el punto hueco no produjo ninguna línea.`,
        },
        tpo: {
          purpose: `El TPO (Market Profile) muestra cuánto tiempo estuvo el precio en cada nivel: cada letra es un tramo de ${m} minutos. El nivel más visitado (POC) y la zona de valor, donde el precio pasó el ${va} % del tiempo, sirven de referencias de precio justo, soportes y resistencias. Una letra sola en su fila (single print) marca un paso rápido, a menudo revisitado; las primeras letras de la sesión forman el initial balance. El gráfico no dibuja estas dos referencias aparte: se leen en el perfil.`,
          steps: [
            `Un perfil ${period === "week" ? "por semana, de lunes a domingo" : period === "month" ? "por mes" : "por sesión, es decir por día natural"}. Cada letra cubre ${m} minutos: A para el primer tramo, B para el siguiente, y de a a z después de Z.`,
            `Velas de ${m} minutos o menos: las que caen en el mismo tramo, contado desde la primera de ellas, dan una sola letra, colocada en cada fila de precio entre su mínimo y su máximo.`,
            `Velas más largas: cada una se divide en tantas letras como tramos contiene su duración (${perDay} para una vela de un día), a lo largo de un recorrido supuesto: apertura, mínimo, máximo, cierre si sube; apertura, máximo, mínimo, cierre si baja. Es una aproximación, a falta de datos intradía.`,
            "Altura de una fila: un paso de precio redondo (1, 2, 2,5 o 5 veces una potencia de 10) elegido para que una celda mida unos 13 píxeles; cambia con el zoom vertical.",
            `POC: la fila con más letras (la más baja en caso de empate). Zona de valor: partiendo del POC, se añade una fila cada vez, del lado con más letras (el de arriba en caso de empate), hasta reunir el ${va} % de todas las letras. VAH y VAL son su parte alta y su parte baja.`,
          ],
          figureLabel: `Un perfil TPO de nueve letras, de A a I: el POC en el centro, la zona de valor del ${va} % alrededor y letras aisladas arriba y abajo.`,
          caption: `Cada letra: un tramo de ${m} min. El POC, la zona de valor y el resto toman los colores ajustados arriba.`,
        },
      },
    },
    language
  );
  return { ...titles, ...t[mode] };
}
