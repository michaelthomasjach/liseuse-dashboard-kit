import type { Candle } from "./interfaces/Candle.interface";
import type { ChartRangeAsk, ChartRangeAskKind, ChartRangeAskLength, ChartRangeAskRequest } from "./interfaces/ChartRangeAsk.interface";
import { uiText } from "./uiText";

/** Les trois questions toutes faites de l'infobulle, dans l'ordre affiché ; `label` dans la langue de l'interface. */
export const RANGE_ASK_OPTIONS: { kind: Exclude<ChartRangeAskKind, "custom">; label: string }[] = [
  { kind: "explain", get label() { return uiText("Expliquer ce mouvement de prix", "Explain this price move", "Explicar este movimiento de precio"); } },
  { kind: "events", get label() { return uiText("Trouver les évènements derrière ce mouvement", "Find the events behind this move", "Encontrar los eventos detrás de este movimiento"); } },
  { kind: "technicals", get label() { return uiText("Analyser la technique de cette zone", "Analyze the technicals of this range", "Analizar la técnica de esta zona"); } },
];

/** Repère en tête de la demande : un serveur qui le reconnaît y joint le dossier de la période (actualités, publications
 *  économiques, résultats). Forme : `[ANALYSE_DE_ZONE type=events du=2026-11-23T09:10:00.000Z au=… symbole=… ut=… longueur=normale]` (symbole et unité de temps facultatifs ; longueur : courte, normale ou longue). */
export const RANGE_ASK_TAG = "ANALYSE_DE_ZONE";

const COMMON =
  "Fais un vrai travail d'analyste : croise les sources (chiffres et heures de la zone, niveaux de prix, dossier de la période [n], actualités, calendrier, autres marchés) et livre un résumé global, pas un inventaire. Chaque affirmation s'appuie sur une preuve chiffrée : un prix, une variation, une heure, un écart au consensus. Utilise tes outils de lecture pour compléter (decrire_le_graphique, lire_une_zone, actualités, cours d'autres marchés). Si une cause n'est pas établie, dis-le en une phrase et donne l'hypothèse la plus probable. Va à l'essentiel : pas d'introduction, pas de redite des chiffres de la demande, pas de conclusion vague.";

/** Les longueurs proposées dans l'infobulle, dans l'ordre affiché. */
export const RANGE_ASK_LENGTHS: { value: ChartRangeAskLength; label: string; title: string }[] = [
  {
    value: "courte",
    get label() { return uiText("Courte", "Short", "Corta"); },
    get title() { return uiText("Environ 120 mots : l'essentiel en quelques lignes", "About 120 words: the essentials in a few lines", "Unas 120 palabras: lo esencial en pocas líneas"); },
  },
  {
    value: "normale",
    get label() { return uiText("Normale", "Normal", "Normal"); },
    get title() { return uiText("Environ 300 mots : synthèse et causes principales", "About 300 words: summary and main causes", "Unas 300 palabras: síntesis y causas principales"); },
  },
  {
    value: "longue",
    get label() { return uiText("Longue", "Long", "Larga"); },
    get title() { return uiText("Analyse détaillée, section par section", "Detailed analysis, section by section", "Análisis detallado, sección por sección"); },
  },
];

/** La longueur par défaut : « Normale ». */
export const DEFAULT_RANGE_ASK_LENGTH: ChartRangeAskLength = "normale";

/** Consigne de longueur jointe à la demande (le serveur ajuste aussi la limite de jetons d'après le repère `longueur=`). */
export const RANGE_LENGTH_RULES: Record<ChartRangeAskLength, string> = {
  courte:
    "Longueur : COURTE, environ 120 mots au total. Pas de titres : une phrase de synthèse (ce qui a fait bouger le prix et de combien), puis 2 ou 3 puces de causes, chacune avec son poids et sa preuve chiffrée.",
  normale:
    "Longueur : NORMALE, environ 300 mots au total. 3 causes au plus, chacune en 1 ou 2 phrases ; une phrase par section suffit quand il n'y a rien de plus à dire.",
  longue:
    "Longueur : LONGUE, analyse détaillée (jusqu'à 900 mots environ). Développe chaque cause et chaque phase du mouvement, en restant une synthèse croisée : jamais de liste d'articles un par un.",
};

/** Lit une longueur, ou rend la longueur par défaut pour une valeur inconnue (réglage ancien, saisie libre). */
export function rangeAskLength(value: unknown): ChartRangeAskLength {
  return value === "courte" || value === "normale" || value === "longue" ? value : DEFAULT_RANGE_ASK_LENGTH;
}

/** Analyse d'une période : jamais de script. Un modèle à qui l'on demande « les évènements derrière ce mouvement »
 *  écrivait un script (lecture du manuel, éditeur ouvert, code en erreur) au lieu de chercher les actualités. */
export const RANGE_NO_SCRIPT =
  "N'écris aucun script, n'ouvre pas l'éditeur de script et ne lis pas la documentation du scripting : cette analyse se fait avec les outils de lecture (actualités, calendrier économique, résultats d'entreprises, cours et bougies d'autres symboles, comparaison de performances), sauf si la question demande explicitement un script ou un indicateur.";

/** La démarche d'une analyse de période : croiser les évènements autour des mouvements marquants (actualités, heure de
 *  départ, publications, autres marchés), puis une synthèse courte — quelques causes classées par poids, chacune avec
 *  sa preuve chiffrée — plutôt qu'une chronologie article par article que personne ne lisait. */
export const RANGE_METHOD = [
  "Démarche (croise les sources avant d'écrire) :",
  "1. Pars des mouvements marquants listés plus bas (plus fortes bougies, ruptures) : explique d'abord les 2 ou 3 plus forts.",
  "2. Situe l'heure de départ de chacun par rapport aux séances (Asie, Europe, États-Unis), aux publications macroéconomiques (valeur publiée contre consensus) et aux résultats d'entreprises du même moment.",
  "3. Actualités : retiens celles des minutes ou des heures qui précèdent chaque mouvement, et seulement celles qui l'expliquent.",
  "4. Autres marchés au même moment (symboles liés à la classe d'actif : indices, dollar, taux, or, cryptos, concurrents) : un mouvement partagé par tous les actifs risqués n'a pas la même cause qu'un mouvement isolé.",
  "Réponse attendue — une synthèse, pas un inventaire :",
  "- « ## 1. En bref — synthèse » : 2 ou 3 phrases, ce qui a fait bouger le prix, de combien (points et %), et la cause dominante ;",
  "- « ## 2. Causes — classées par poids » : 3 causes au plus, de la plus lourde à la plus légère ; pour chacune son poids (principale, secondaire, mineure, ou part estimée du mouvement), sa preuve chiffrée (heure, variation, écart au consensus, mouvement d'un autre marché) et ses sources regroupées en fin de phrase ([n]) ;",
  "- « ## 3. Confiance — et zones d'ombre » : le degré de confiance (élevé, moyen, faible) selon le nombre d'indices concordants, et ce qui reste inexpliqué, en une ou deux phrases.",
  "Pas de chronologie mouvement par mouvement ni de liste d'articles : une actualité n'apparaît que comme preuve d'une cause (média et heure, entre parenthèses).",
].join("\n");

const TASKS: Record<Exclude<ChartRangeAskKind, "custom">, string> = {
  explain: [
    "Tâche : EXPLIQUER CE MOUVEMENT DE PRIX.",
    "Causes possibles à croiser : publications économiques (écart au consensus), banques centrales et taux, inflation, géopolitique (guerre, sanctions, élections, droits de douane), résultats d'entreprises, flux techniques (échéances d'options, rebalancements, ouverture de Wall Street à 15 h 30 heure de Paris, prises de bénéfices).",
    "Ajoute, après les causes, les niveaux qui ont compté (supports et résistances touchés, cassés ou défendus) et le niveau à surveiller pour la suite, en une phrase chacun.",
  ].join("\n"),
  events: [
    "Tâche : TROUVER LES ÉVÈNEMENTS DERRIÈRE CE MOUVEMENT.",
    "Cherche les évènements de la période (et de la veille) qui ont pu le provoquer — actualités, publications économiques, banques centrales, inflation et emploi, géopolitique, résultats des grandes sociétés, échéances d'options, mouvements simultanés des autres marchés — puis ne garde que ceux qui expliquent un mouvement marquant, regroupés par cause.",
    "Pour chaque cause : l'évènement, sa surprise par rapport aux attentes, et la réaction visible sur le graphique (variation en points et en %, heure).",
  ].join("\n"),
  technicals: [
    "Tâche : ANALYSER LA TECHNIQUE DE CETTE ZONE.",
    "Sections attendues :",
    "1. Tendance et structure : plus hauts et plus bas successifs, cassures, rythme, comparaison avec la tendance d'avant la zone.",
    "2. Supports et résistances chiffrés (ceux de la structure technique ci-dessous, prix ronds, plus haut et plus bas de la zone) : lesquels ont tenu, lesquels ont cédé.",
    "3. Volumes et volatilité : où le volume a confirmé ou contredit le prix ; amplitude des bougies.",
    "4. Indicateurs affichés sur le graphique (lis-les avec decrire_le_graphique) et figures chartistes éventuelles.",
    "5. Échéances d'options proches (journée des quatre sorcières, échéance mensuelle, VIX) et leur effet possible (aimantation vers des prix ronds, volatilité).",
    "6. Scénarios haussier et baissier, chacun avec son déclencheur et son niveau d'invalidation.",
    "Chaque section en 1 à 3 puces chiffrées ; une section sans rien de notable tient en une phrase ou disparaît.",
  ].join("\n"),
};

/** Bornes d'une zone : dates triées (la première sélectionnée peut être la plus récente). */
export function orderedRange(a: Date, b: Date): ChartRangeAsk {
  return a.getTime() <= b.getTime() ? { from: a, to: b } : { from: b, to: a };
}

/** Durée d'une bougie : l'écart le plus fréquent entre les dernières bougies (un week-end ou une nuit ne la fausse pas). */
function barStepMs(data: Candle[]): number {
  const gaps: number[] = [];
  for (let i = Math.max(1, data.length - 30); i < data.length; i++) gaps.push(data[i].date.getTime() - data[i - 1].date.getTime());
  if (!gaps.length) return 0;
  gaps.sort((a, b) => a - b);
  return gaps[Math.floor(gaps.length / 2)];
}

/**
 * Index de la dernière bougie close, ou -1 sans bougie close. La dernière bougie est encore en formation si le graphique
 * le dit (`lastCandleOpen`) ou si son heure de clôture (ouverture + durée d'une bougie) n'est pas encore passée.
 */
export function lastClosedCandleIndex(data: Candle[], lastCandleOpen = false, now: number = Date.now()): number {
  const last = data.length - 1;
  if (last < 0) return -1;
  const step = barStepMs(data);
  const forming = lastCandleOpen || (step > 0 && data[last].date.getTime() + step > now);
  return forming ? last - 1 : last;
}

/**
 * Une zone ramenée aux bougies existantes : jamais avant la première bougie chargée, jamais après la dernière bougie
 * close (ni dans le futur à droite du graphique, ni sur la bougie en formation). Null si rien n'en reste.
 */
export function clampRangeToCandles(range: ChartRangeAsk, data: Candle[], lastCandleOpen = false, now: number = Date.now()): ChartRangeAsk | null {
  const lastIndex = lastClosedCandleIndex(data, lastCandleOpen, now);
  if (lastIndex < 0) return null;
  const min = data[0].date.getTime();
  const max = data[lastIndex].date.getTime();
  const { from, to } = orderedRange(range.from, range.to);
  if (from.getTime() > max || to.getTime() < min) {
    // Zone entière hors des bougies (dans le futur, par exemple) : la bougie la plus proche.
    const edge = from.getTime() > max ? data[lastIndex].date : data[0].date;
    return { from: edge, to: edge };
  }
  return {
    from: from.getTime() < min ? data[0].date : from,
    to: to.getTime() > max ? data[lastIndex].date : to,
  };
}

/** Les bougies de la zone, bornes comprises. */
export function candlesInRange(data: Candle[], range: ChartRangeAsk): Candle[] {
  const from = range.from.getTime();
  const to = range.to.getTime();
  return data.filter((c) => {
    const t = c.date.getTime();
    return t >= from && t <= to;
  });
}

/** Les chiffres d'une zone : ouverture, clôture, variation, plus haut et plus bas (avec leur date), volume. Null sans
 *  bougie. */
export function rangeStats(candles: Candle[]) {
  if (candles.length === 0) return null;
  const first = candles[0];
  const last = candles[candles.length - 1];
  let high = first;
  let low = first;
  let volume = 0;
  let hasVolume = false;
  for (const c of candles) {
    if (c.high > high.high) high = c;
    if (c.low < low.low) low = c;
    if (typeof c.volume === "number") {
      volume += c.volume;
      hasVolume = true;
    }
  }
  const change = last.close - first.open;
  return {
    count: candles.length,
    open: first.open,
    close: last.close,
    change,
    changePct: first.open !== 0 ? (change / first.open) * 100 : null,
    high: high.high,
    highAt: high.date,
    low: low.low,
    lowAt: low.date,
    amplitudePct: low.low !== 0 ? ((high.high - low.low) / low.low) * 100 : null,
    volume: hasVolume ? volume : null,
  };
}

const num = (v: number) => (Math.abs(v) >= 1000 ? v.toFixed(2) : Number(v.toPrecision(6)).toString());
const pct = (v: number) => `${v >= 0 ? "+" : ""}${v.toFixed(2)} %`;
const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

/** Plus hauts et plus bas locaux (pivots de `k` bougies de chaque côté), regroupés en niveaux à `tol` près : les prix
 *  touchés plusieurs fois forment les supports et les résistances. */
function pivotLevels(candles: Candle[], k: number, tol: number) {
  const highs: number[] = [];
  const lows: number[] = [];
  for (let i = k; i < candles.length - k; i++) {
    const win = candles.slice(i - k, i + k + 1);
    if (win.every((c) => c.high <= candles[i].high)) highs.push(candles[i].high);
    if (win.every((c) => c.low >= candles[i].low)) lows.push(candles[i].low);
  }
  const cluster = (xs: number[]) => {
    const out: { price: number; touches: number }[] = [];
    for (const x of [...xs].sort((a, b) => a - b)) {
      const hit = out.find((o) => Math.abs(o.price - x) <= tol);
      if (hit) {
        hit.price = (hit.price * hit.touches + x) / (hit.touches + 1);
        hit.touches += 1;
      } else out.push({ price: x, touches: 1 });
    }
    return out.sort((a, b) => b.touches - a.touches || b.price - a.price).slice(0, 4);
  };
  return { resistances: cluster(highs), supports: cluster(lows) };
}

/** Troisième vendredi d'un mois (UTC). */
function thirdFriday(year: number, month: number): Date {
  const d = new Date(Date.UTC(year, month, 1));
  const offset = (5 - d.getUTCDay() + 7) % 7;
  return new Date(Date.UTC(year, month, 1 + offset + 14));
}

/** Échéances d'options autour de la zone (5 jours avant à 10 jours après) : mensuelles (3e vendredi), journées des
 *  quatre sorcières (3e vendredi de mars, juin, septembre, décembre) et VIX (mercredi 30 jours avant le 3e vendredi du
 *  mois suivant). */
export function optionExpiries(range: ChartRangeAsk): string[] {
  const lo = range.from.getTime() - 5 * 86_400_000;
  const hi = range.to.getTime() + 10 * 86_400_000;
  const out: { t: number; text: string }[] = [];
  const start = new Date(lo);
  for (let i = -1; i <= 2; i++) {
    const y = start.getUTCFullYear();
    const m = start.getUTCMonth() + i;
    const tf = thirdFriday(y + Math.floor(m / 12), ((m % 12) + 12) % 12);
    const quad = [2, 5, 8, 11].includes(tf.getUTCMonth());
    out.push({ t: tf.getTime(), text: `${tf.toISOString().slice(0, 10)} : ${quad ? "journée des quatre sorcières (options et contrats à terme trimestriels sur indices et actions)" : "échéance mensuelle des options (3e vendredi)"}` });
    const next = thirdFriday(y + Math.floor((m + 1) / 12), (((m + 1) % 12) + 12) % 12);
    const vix = new Date(next.getTime() - 30 * 86_400_000);
    out.push({ t: vix.getTime(), text: `${vix.toISOString().slice(0, 10)} : échéance des options sur le VIX` });
  }
  return out
    .filter((o) => o.t >= lo && o.t <= hi)
    .sort((a, b) => a.t - b.t)
    .filter((o, i, all) => i === 0 || o.text !== all[i - 1].text)
    .map((o) => {
      const inside = o.t >= range.from.getTime() - 86_400_000 && o.t <= range.to.getTime();
      return `${o.text}${inside ? " — dans la zone" : o.t < range.from.getTime() ? " — juste avant la zone" : " — juste après la zone"}`;
    });
}

/** La structure technique d'une zone, en lignes de texte : tendance d'avant, supports et résistances, plus fortes
 *  bougies, écarts d'ouverture, volatilité et volume comparés à avant la zone, échéances d'options. */
export function rangeStructure(data: Candle[], range: ChartRangeAsk, formatDate: (d: Date) => string): string[] {
  const candles = candlesInRange(data, range);
  if (candles.length === 0) return [];
  const start = data.indexOf(candles[0]);
  const before = data.slice(Math.max(0, start - candles.length), start);
  const lines: string[] = [];
  if (before.length > 1) {
    const ch = before[before.length - 1].close - before[0].open;
    lines.push(`Avant la zone (${before.length} bougies) : ${pct((ch / before[0].open) * 100)} (${formatDate(before[0].date)} → ${formatDate(before[before.length - 1].date)}).`);
  }
  const ranges = candles.map((c) => c.high - c.low);
  const meanRange = avg(ranges);
  const tol = Math.max(meanRange * 0.6, Math.abs(candles[0].open) * 0.0005);
  const k = candles.length >= 40 ? 3 : 2;
  const { supports, resistances } = pivotLevels([...before.slice(-k), ...candles], k, tol);
  if (supports.length) lines.push(`Supports (plus bas locaux regroupés) : ${supports.map((s) => `${num(s.price)} (${s.touches} contact${s.touches > 1 ? "s" : ""})`).join(", ")}.`);
  if (resistances.length) lines.push(`Résistances (plus hauts locaux regroupés) : ${resistances.map((s) => `${num(s.price)} (${s.touches} contact${s.touches > 1 ? "s" : ""})`).join(", ")}.`);
  const moves = candles.map((c) => ({ c, d: c.close - c.open })).sort((a, b) => Math.abs(b.d) - Math.abs(a.d)).slice(0, 4);
  lines.push(`Plus fortes bougies : ${moves.map((m) => `${formatDate(m.c.date)} ${m.d >= 0 ? "+" : ""}${num(m.d)} (${pct((m.d / m.c.open) * 100)})`).join(" ; ")}.`);
  const gaps: string[] = [];
  for (let i = 1; i < candles.length; i++) {
    const g = candles[i].open - candles[i - 1].close;
    if (Math.abs(g) > meanRange * 1.5) gaps.push(`${formatDate(candles[i].date)} ${g >= 0 ? "+" : ""}${num(g)}`);
  }
  if (gaps.length) lines.push(`Écarts d'ouverture marqués : ${gaps.slice(0, 5).join(" ; ")}.`);
  const beforeRange = avg(before.map((c) => c.high - c.low));
  lines.push(`Amplitude moyenne d'une bougie : ${num(meanRange)}${beforeRange ? ` (avant la zone : ${num(beforeRange)}, soit ×${(meanRange / beforeRange).toFixed(2)})` : ""}.`);
  const vols = candles.map((c) => c.volume).filter((v): v is number => typeof v === "number");
  if (vols.length) {
    const vMean = avg(vols);
    const vBefore = avg(before.map((c) => c.volume).filter((v): v is number => typeof v === "number"));
    const peak = candles.reduce((a, b) => ((b.volume ?? 0) > (a.volume ?? 0) ? b : a));
    lines.push(`Volume moyen par bougie : ${Math.round(vMean)}${vBefore ? ` (avant la zone : ${Math.round(vBefore)}, soit ×${(vMean / vBefore).toFixed(2)})` : ""} ; pic ${Math.round(peak.volume ?? 0)} le ${formatDate(peak.date)}.`);
  }
  const exp = optionExpiries(range);
  if (exp.length) lines.push("Échéances d'options proches :", ...exp.map((e) => `- ${e}`));
  return lines;
}

/** Un mouvement marquant d'une zone : la bougie, sa variation, et pourquoi elle est retenue. */
export interface RangeNotableMove {
  candle: Candle;
  /** Variation de la bougie (clôture − ouverture) et en % de l'ouverture. */
  change: number;
  changePct: number;
  /** Clôture au-delà du plus haut (ou sous le plus bas) des `RUPTURE_LOOKBACK` bougies précédentes. */
  breakout: "haussière" | "baissière" | null;
}

/** Nombre de bougies précédentes dont le plus haut ou le plus bas est cassé par une rupture. */
const RUPTURE_LOOKBACK = 20;
/** Au plus tant de mouvements marquants dans la demande. */
const MAX_NOTABLE_MOVES = 6;

/**
 * Les mouvements marquants d'une zone, à expliquer un par un : les plus fortes bougies (en valeur absolue) et les
 * ruptures (clôture au-delà du plus haut ou du plus bas des 20 bougies précédentes), triés chronologiquement. Les
 * bougies d'avant la zone servent de référence aux ruptures du début.
 */
export function notableMoves(data: Candle[], candles: Candle[], max = MAX_NOTABLE_MOVES): RangeNotableMove[] {
  if (!candles.length) return [];
  const indexOf = new Map(data.map((c, i) => [c, i]));
  const all = candles.map((c): RangeNotableMove => {
    const i = indexOf.get(c) ?? -1;
    const prev = i > 0 ? data.slice(Math.max(0, i - RUPTURE_LOOKBACK), i) : [];
    const hi = prev.length ? Math.max(...prev.map((p) => p.high)) : Infinity;
    const lo = prev.length ? Math.min(...prev.map((p) => p.low)) : -Infinity;
    const change = c.close - c.open;
    return {
      candle: c,
      change,
      changePct: c.open !== 0 ? (change / c.open) * 100 : 0,
      breakout: prev.length >= 5 && c.close > hi ? "haussière" : prev.length >= 5 && c.close < lo ? "baissière" : null,
    };
  });
  const bySize = [...all].sort((a, b) => Math.abs(b.changePct) - Math.abs(a.changePct));
  const picked = new Set(bySize.slice(0, Math.max(1, max - 2)));
  // Les ruptures les plus fortes complètent la liste (une cassure de niveau marque souvent le départ d'un mouvement).
  for (const m of bySize) {
    if (picked.size >= max) break;
    if (m.breakout) picked.add(m);
  }
  for (const m of bySize) {
    if (picked.size >= max) break;
    picked.add(m);
  }
  return [...picked].sort((a, b) => a.candle.date.getTime() - b.candle.date.getTime());
}

/** Les mouvements marquants en lignes de texte (date ISO de la bougie, pour que l'IA cherche à la bonne heure). */
function notableMoveLines(data: Candle[], candles: Candle[], formatDate: (d: Date) => string): string[] {
  const moves = notableMoves(data, candles);
  if (!moves.length) return [];
  return [
    "Mouvements marquants à expliquer (bougie : début ISO UTC ; variation) :",
    ...moves.map(
      (m) =>
        `- ${m.candle.date.toISOString()} (${formatDate(m.candle.date)}) : ${m.change >= 0 ? "+" : ""}${num(m.change)} (${pct(m.changePct)}), ouverture ${num(m.candle.open)} → clôture ${num(m.candle.close)}${m.breakout ? ` — rupture ${m.breakout} (au-delà des ${RUPTURE_LOOKBACK} bougies précédentes)` : ""}`,
    ),
  ];
}

/** Une question libre qui porte sur les causes d'un mouvement : la démarche de corrélation s'applique. */
const CAUSE_WORDS = /(pourquoi|cause|raison|[ée]v[èe]nement|actualit|news|expliqu|mouvement|chute|hausse|baisse|rebond|krach|corr[ée]l)/i;
/** Une question libre qui demande un script : la consigne « pas de script » ne s'applique pas. */
const SCRIPT_REQUEST = /(script|indicateur|strat[ée]gie|backtest|code|pine)/i;

/** Au-delà, les bougies sont échantillonnées pour que la demande reste courte (la première et la dernière restent). */
const MAX_PROMPT_CANDLES = 50;

function sample(candles: Candle[], max = MAX_PROMPT_CANDLES): Candle[] {
  if (candles.length <= max) return candles;
  const step = (candles.length - 1) / (max - 1);
  return Array.from({ length: max }, (_, i) => candles[Math.round(i * step)]);
}

/**
 * Longueur maximale de la demande d'une zone. Le serveur de macro-rates refusait toute la requête au-delà de 20 000
 * caractères par message (« Invalid request parameters ») : avec 6 indicateurs affichés ou plus, leurs valeurs
 * suffisaient à dépasser. Au-delà, les indicateurs sont échantillonnés moins finement, puis coupés (signalé).
 */
export const MAX_RANGE_PROMPT_CHARS = 18_000;
/** Échantillonnages des indicateurs essayés tour à tour pour tenir dans `MAX_RANGE_PROMPT_CHARS`. */
const INDICATOR_POINTS = [MAX_PROMPT_CANDLES, 25, 12, 6];

/** Une valeur d'indicateur en texte : un nombre, ou les champs numériques d'un objet (« macd=1.2 signal=0.8 »). */
function valueText(v: unknown): string {
  if (typeof v === "number") return Number.isFinite(v) ? num(v) : "";
  if (v && typeof v === "object") {
    return Object.entries(v as Record<string, unknown>)
      .filter(([, x]) => typeof x === "number" && Number.isFinite(x))
      .map(([k, x]) => `${k}=${num(x as number)}`)
      .join(" ");
  }
  return "";
}

/** Au plus tant d'indicateurs dans la demande (les premiers affichés). */
const MAX_PROMPT_INDICATORS = 12;

/**
 * Les indicateurs affichés sur la zone : pour chacun, sa valeur aux mêmes bougies échantillonnées que les cours, puis
 * sa valeur au début et à la fin de la zone, pour que l'IA lise RSI, MACD, moyennes… sans les recalculer.
 */
export function indicatorLines(data: Candle[], candles: Candle[], indicators: { label: string; values: unknown[] }[], points = MAX_PROMPT_CANDLES): string[] {
  if (!indicators.length || !candles.length) return [];
  const indexOf = new Map(data.map((c, i) => [c, i]));
  const picked = sample(candles, points);
  const lines: string[] = [points < MAX_PROMPT_CANDLES && candles.length > points ? `Indicateurs affichés sur le graphique, sur ${picked.length} bougies réparties dans la zone — date;valeur :` : "Indicateurs affichés sur le graphique, aux mêmes bougies — date;valeur :"];
  for (const ind of indicators.slice(0, MAX_PROMPT_INDICATORS)) {
    const rows = picked
      .map((c) => {
        const i = indexOf.get(c);
        const text = i === undefined ? "" : valueText(ind.values[i]);
        return text ? `${c.date.toISOString()};${text}` : null;
      })
      .filter((r): r is string => r !== null);
    if (!rows.length) continue;
    lines.push(`${ind.label} :`, ...rows);
  }
  return lines.length > 1 ? lines : [];
}

/** La demande complète envoyée pour une zone : d'abord la tâche (propre à chaque option) et ses consignes, puis le
 *  contexte (symbole, unité de temps, dates), les chiffres, la structure technique et un échantillon des bougies. */
export function buildRangeAskRequest(args: {
  kind: ChartRangeAskKind;
  question?: string;
  range: ChartRangeAsk;
  data: Candle[];
  symbol?: string;
  timeframe?: string;
  formatDate: (d: Date) => string;
  /** Indicateurs affichés et leurs valeurs, alignées sur `data` (une par bougie). */
  indicators?: { label: string; values: unknown[] }[];
  /** La dernière bougie est encore en formation (voir `clampRangeToCandles`). */
  lastCandleOpen?: boolean;
  /** Longueur de réponse demandée (défaut : « normale »). */
  length?: ChartRangeAskLength;
  now?: number;
}): ChartRangeAskRequest {
  const { kind, data, symbol, timeframe, formatDate } = args;
  const length = rangeAskLength(args.length);
  // Bornée aux bougies closes : ni futur, ni bougie en formation, ni avant la première bougie chargée.
  const range = clampRangeToCandles(args.range, data, args.lastCandleOpen, args.now) ?? args.range;
  const candles = candlesInRange(data, range);
  const label = kind === "custom" ? (args.question ?? "").trim() : RANGE_ASK_OPTIONS.find((o) => o.kind === kind)!.label;
  const stats = rangeStats(candles);
  const lines: string[] = [
    `[${RANGE_ASK_TAG} type=${kind} du=${range.from.toISOString()} au=${range.to.toISOString()}${symbol ? ` symbole=${symbol.replace(/\s+/g, "_")}` : ""}${timeframe ? ` ut=${timeframe.replace(/\s+/g, "_")}` : ""} longueur=${length}]`,
  ];
  lines.push(kind === "custom" ? `Tâche : RÉPONDRE À CETTE QUESTION SUR LA ZONE — « ${label} »` : TASKS[kind], COMMON);
  // Analyse des causes (expliquer, évènements, question libre sur un mouvement) : la démarche de corrélation. Jamais de
  // script, sauf question libre qui en demande un.
  if (kind === "explain" || kind === "events" || (kind === "custom" && CAUSE_WORDS.test(label))) lines.push(RANGE_METHOD);
  if (kind !== "custom" || !SCRIPT_REQUEST.test(label)) lines.push(RANGE_NO_SCRIPT);
  lines.push(RANGE_LENGTH_RULES[length]);
  lines.push("");
  lines.push(
    `Zone sélectionnée sur le graphique${symbol ? ` de ${symbol}` : ""}${timeframe ? ` (unité de temps ${timeframe})` : ""} : du ${formatDate(range.from)} au ${formatDate(range.to)}, ${candles.length} bougie${candles.length > 1 ? "s" : ""}.`
  );
  if (stats) {
    lines.push(
      `Chiffres : ouverture ${num(stats.open)}, clôture ${num(stats.close)}, variation ${stats.change >= 0 ? "+" : ""}${num(stats.change)}${stats.changePct === null ? "" : ` (${pct(stats.changePct)})`} ; plus haut ${num(stats.high)} (${formatDate(stats.highAt)}), plus bas ${num(stats.low)} (${formatDate(stats.lowAt)}), amplitude ${stats.amplitudePct === null ? "?" : pct(stats.amplitudePct)}${stats.volume !== null ? ` ; volume total ${Math.round(stats.volume)}` : ""}.`,
      ...notableMoveLines(data, candles, formatDate),
      "Structure technique calculée :",
      ...rangeStructure(data, range, formatDate),
    );
    const rows = sample(candles).map((c) => `${c.date.toISOString()};${num(c.open)};${num(c.high)};${num(c.low)};${num(c.close)}${typeof c.volume === "number" ? `;${Math.round(c.volume)}` : ""}`);
    lines.push(`Bougies${rows.length < candles.length ? ` (${rows.length} sur ${candles.length}, échantillonnées)` : ""} — date;ouverture;haut;bas;clôture;volume :`, ...rows);
    const base = lines.join("\n").length;
    let ind: string[] = [];
    for (const points of INDICATOR_POINTS) {
      ind = indicatorLines(data, candles, args.indicators ?? [], points);
      if (base + ind.join("\n").length + 1 <= MAX_RANGE_PROMPT_CHARS) break;
    }
    // Toujours trop long (beaucoup d'indicateurs) : les derniers sont laissés de côté, et la demande le dit.
    let used = base;
    const kept: string[] = [];
    for (const line of ind) {
      if (used + line.length + 1 > MAX_RANGE_PROMPT_CHARS - 120) {
        kept.push("(Valeurs des indicateurs suivants omises pour garder la demande courte : lis-les avec decrire_le_graphique si besoin.)");
        break;
      }
      kept.push(line);
      used += line.length + 1;
    }
    lines.push(...kept);
  }
  const summary = `${label}\n(zone du ${formatDate(range.from)} au ${formatDate(range.to)}, ${candles.length} bougie${candles.length > 1 ? "s" : ""}${length === DEFAULT_RANGE_ASK_LENGTH ? "" : `, réponse ${length}`})`;
  return { kind, question: label, from: range.from, to: range.to, candles, symbol, timeframe, prompt: lines.join("\n"), summary, length };
}
