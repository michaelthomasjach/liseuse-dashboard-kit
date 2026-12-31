import type { Candle } from "./interfaces/Candle.interface";
import { CANDLE_TIMEFRAMES, inferBarMs, timeframeShortLabel, TREND_CALC_TF_SECONDS, type TrendCalcTimeframe } from "./trendCalculator";
import {
  computeATRValues,
  computeBollingerValues,
  computeEMAValues,
  computeSMAValues,
  computeSupportResistanceValues,
  pivotLevelsFor,
  pivotPeriodKey,
} from "./indicators";
import { computeTPOSessionProfiles } from "./chartModes";
import type { IndicatorLanguage } from "./indicatorLanguage";
import { formatNumber } from "../../../theme/numberFormat";

/*
 * « Confluence des niveaux » : les prix où plusieurs niveaux importants tombent au même endroit (moyenne mobile d'une unité de
 * temps, retracement de Fibonacci, point pivot, bande de Bollinger, plus haut de la veille, chiffre rond, VWAP, profil
 * de la séance précédente, ancien sommet ou creux…), c'est-à-dire les prix qui ont le plus de chances d'attirer les
 * cours ou de les faire rebondir.
 *
 * Méthode :
 *   1. chaque SOURCE active (liste réglable par l'utilisateur, plusieurs exemplaires possibles d'un même type) donne
 *      ses niveaux ACTUELS, calculés sur la dernière bougie disponible de son unité de temps ;
 *   2. tolérance = k × ATR(n) du graphique (défaut 0,25 × ATR 14), ou un pourcentage du dernier cours ;
 *   3. regroupement : niveaux triés par prix ; une zone commence au plus bas niveau restant et prend tous les niveaux
 *      situés à moins d'une tolérance AU-DESSUS de ce premier niveau (largeur d'une zone ≤ tolérance) ;
 *   4. score d'une zone = Σ, sur les SOURCES distinctes de la zone, de poids de la source × poids de son unité de temps
 *      (si la pondération par unité est active ; 1 sinon). Deux niveaux d'une même source (Fibo 50 % et 61,8 % du même
 *      swing) ne comptent qu'une fois, au plus fort des deux ;
 *   5. une zone est gardée si elle réunit au moins « sources minimum » sources et atteint le « score minimum » ; on ne
 *      garde ensuite que les N plus proches au-dessus du cours (résistances) et les N plus proches en dessous
 *      (supports), plus celle qui contient le cours s'il y en a une.
 * Rien ici ne dépend de React ni du canevas.
 */

export type ConfluenceTimeframe = "chart" | TrendCalcTimeframe;
export type ConfluencePeriod = "day" | "week" | "month";
export type ConfluenceSourceType = "ma" | "bollinger" | "fibo" | "pivots" | "prevHL" | "round" | "vwap" | "profile" | "swings";

/** Une source de niveaux. Un seul objet plat pour tous les types (persisté tel quel avec l'indicateur) : seuls les
 *  champs de son type comptent. */
export interface ConfluenceSource {
  /** Identifiant stable dans la liste (pour l'édition et le regroupement des niveaux d'une même source). */
  id: string;
  type: ConfluenceSourceType;
  enabled: boolean;
  /** Poids de la source dans le score (défaut 1 ; chiffres ronds 0,5). */
  weight: number;
  /** « ma » : moyenne simple ou exponentielle. */
  maType?: "sma" | "ema";
  /** « ma », « bollinger » : période. */
  period?: number;
  /** « bollinger » : nombre d'écarts-types. */
  stdDev?: number;
  /** « ma », « bollinger », « fibo », « swings » : unité de temps des bougies (« chart » : celle du graphique). */
  tf?: ConfluenceTimeframe;
  /** « fibo », « swings » : nombre de bougies (de l'unité choisie) examinées. */
  lookback?: number;
  /** « fibo » : ajouter les extensions 127,2 % et 161,8 %. */
  extensions?: boolean;
  /** « pivots », « prevHL », « vwap », « profile » : période de référence. */
  period2?: ConfluencePeriod;
  /** « pivots » : formule. */
  pivotType?: "classic" | "fibonacci" | "camarilla" | "woodie";
  /** « prevHL » : ajouter la clôture de la période précédente. */
  withClose?: boolean;
  /** « round » : pas des chiffres ronds (0 : automatique d'après le cours). */
  step?: number;
  /** « swings » : nombre de niveaux gardés (les plus touchés). */
  maxLevels?: number;
}

export interface ConfluenceSettings {
  sources: ConfluenceSource[];
  toleranceMode: "atr" | "percent";
  /** k de « k × ATR ». */
  toleranceAtr: number;
  atrPeriod: number;
  /** Tolérance en % du dernier cours. */
  tolerancePct: number;
  /** Nombre minimum de sources distinctes dans une zone. */
  minSources: number;
  /** Score minimum d'une zone. */
  minScore: number;
  /** Les unités longues pèsent plus (voir `confluenceTfWeight`). */
  tfWeighting: boolean;
  /** Zones gardées au-dessus (résistances) et en dessous (supports) du cours. */
  maxAbove: number;
  maxBelow: number;
  /** Tracer aussi chaque niveau des sources, en trait fin. */
  showLevels: boolean;
  /** Étiquette « Confluence ×4 · 8 215–8 222 » à droite de chaque zone. */
  showLabels: boolean;
  /** Opacité de la zone la plus forte (en %). */
  opacity: number;
  supportColor?: string;
  resistanceColor?: string;
}

let idCounter = 0;
/** Un identifiant de source neuf (unique dans la session ; la liste persistée garde les siens). */
export function newConfluenceSourceId(): string {
  idCounter += 1;
  return `s${Date.now().toString(36)}${idCounter.toString(36)}`;
}

/** Une source neuve d'un type, avec ses réglages par défaut. */
export function defaultConfluenceSource(type: ConfluenceSourceType, id = newConfluenceSourceId()): ConfluenceSource {
  const base = { id, type, enabled: true, weight: 1 };
  switch (type) {
    case "ma":
      return { ...base, maType: "sma", period: 50, tf: "chart" };
    case "bollinger":
      return { ...base, period: 20, stdDev: 2, tf: "chart" };
    case "fibo":
      return { ...base, lookback: 100, tf: "chart", extensions: false };
    case "pivots":
      return { ...base, period2: "day", pivotType: "classic" };
    case "prevHL":
      return { ...base, period2: "day", withClose: true };
    case "round":
      return { ...base, weight: 0.5, step: 0 };
    case "vwap":
      return { ...base, period2: "day" };
    case "profile":
      return { ...base, period2: "day" };
    case "swings":
      return { ...base, lookback: 150, tf: "chart", maxLevels: 6 };
  }
}

export const CONFLUENCE_DEFAULT_SOURCES: ConfluenceSource[] = [
  { ...defaultConfluenceSource("ma", "ma50h"), period: 50, tf: "1h" },
  { ...defaultConfluenceSource("ma", "ma200d"), period: 200, tf: "1d" },
  { ...defaultConfluenceSource("ma", "ema21"), maType: "ema", period: 21, tf: "chart" },
  defaultConfluenceSource("fibo", "fibo"),
  defaultConfluenceSource("pivots", "pivd"),
  { ...defaultConfluenceSource("pivots", "pivw"), period2: "week" },
  defaultConfluenceSource("bollinger", "bb"),
  defaultConfluenceSource("prevHL", "pdhl"),
  { ...defaultConfluenceSource("prevHL", "pwhl"), period2: "week", withClose: false },
  defaultConfluenceSource("round", "round"),
  defaultConfluenceSource("vwap", "vwap"),
  defaultConfluenceSource("profile", "tpo"),
  defaultConfluenceSource("swings", "swings"),
];

export const CONFLUENCE_DEFAULTS: ConfluenceSettings = {
  sources: CONFLUENCE_DEFAULT_SOURCES,
  toleranceMode: "atr",
  toleranceAtr: 0.25,
  atrPeriod: 14,
  tolerancePct: 0.15,
  minSources: 2,
  minScore: 2,
  tfWeighting: true,
  maxAbove: 3,
  maxBelow: 3,
  showLevels: false,
  showLabels: true,
  opacity: 30,
};

const num = (v: unknown, def: number, min: number, max: number) => {
  const n = typeof v === "number" && Number.isFinite(v) ? v : def;
  return Math.min(max, Math.max(min, n));
};

export function resolveConfluenceSettings(partial: Partial<ConfluenceSettings> | undefined): ConfluenceSettings {
  const s = { ...CONFLUENCE_DEFAULTS, ...(partial ?? {}) };
  const sources = (Array.isArray(s.sources) ? s.sources : CONFLUENCE_DEFAULT_SOURCES)
    .filter((x) => x && typeof x === "object" && typeof x.type === "string")
    .map((x) => ({ ...defaultConfluenceSource(x.type, x.id || newConfluenceSourceId()), ...x }));
  return {
    ...s,
    sources,
    toleranceMode: s.toleranceMode === "percent" ? "percent" : "atr",
    toleranceAtr: num(s.toleranceAtr, CONFLUENCE_DEFAULTS.toleranceAtr, 0.01, 5),
    atrPeriod: Math.round(num(s.atrPeriod, CONFLUENCE_DEFAULTS.atrPeriod, 2, 200)),
    tolerancePct: num(s.tolerancePct, CONFLUENCE_DEFAULTS.tolerancePct, 0.001, 10),
    minSources: Math.round(num(s.minSources, CONFLUENCE_DEFAULTS.minSources, 1, 20)),
    minScore: num(s.minScore, CONFLUENCE_DEFAULTS.minScore, 0, 100),
    maxAbove: Math.round(num(s.maxAbove, CONFLUENCE_DEFAULTS.maxAbove, 0, 20)),
    maxBelow: Math.round(num(s.maxBelow, CONFLUENCE_DEFAULTS.maxBelow, 0, 20)),
    opacity: num(s.opacity, CONFLUENCE_DEFAULTS.opacity, 5, 100),
  };
}

// ------------------------------------------------------------------------------------------------------------------
// Poids par unité de temps
// ------------------------------------------------------------------------------------------------------------------

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;
const PERIOD_MS: Record<ConfluencePeriod, number> = { day: DAY, week: 7 * DAY, month: 30 * DAY };

/** Poids d'une unité de temps (durée d'une bougie, en ms) : moins de 1 h 0,75 ; 1 h 1 ; 4 h 1,25 ; 1 jour 1,5 ;
 *  1 semaine 2 ; 1 mois 2,5. Entre deux, la valeur de la plus courte. */
export function confluenceTfWeight(ms: number): number {
  if (ms >= 28 * DAY) return 2.5;
  if (ms >= 7 * DAY) return 2;
  if (ms >= DAY) return 1.5;
  if (ms >= 4 * HOUR) return 1.25;
  if (ms >= HOUR) return 1;
  return 0.75;
}

// ------------------------------------------------------------------------------------------------------------------
// Niveaux et zones
// ------------------------------------------------------------------------------------------------------------------

/** Un niveau d'une source. */
export interface ConfluenceLevel {
  sourceId: string;
  type: ConfluenceSourceType;
  /** Nom lisible, avec l'unité de temps : « SMA 50 (1H) », « Pivot R1 (jour) », « Fibo 61,8 % ». */
  label: string;
  price: number;
  /** Poids effectif : poids de la source × poids de l'unité (si la pondération par unité est active). */
  weight: number;
}

export interface ConfluenceZone {
  lo: number;
  hi: number;
  mid: number;
  score: number;
  /** Nombre de sources distinctes. */
  count: number;
  /** Au-dessus du cours (résistance), en dessous (support), ou le cours est dans la zone. */
  side: "support" | "resistance" | "at";
  levels: ConfluenceLevel[];
}

/** Une source active qui n'a rien donné, et pourquoi (bougies non chargées, historique trop court, pas de volume…). */
export interface ConfluenceMissing {
  sourceId: string;
  label: string;
  reason: string;
}

export interface IndicatorConfluencePoint {
  confluence: true;
  /** Dernier cours (clôture de la dernière bougie). */
  close: number;
  atr: number | null;
  tolerance: number;
  /** Zones gardées, de la plus haute à la plus basse. */
  zones: ConfluenceZone[];
  /** Tous les niveaux des sources actives. */
  levels: ConfluenceLevel[];
  missing: ConfluenceMissing[];
}

export function isConfluencePoint(v: unknown): v is IndicatorConfluencePoint {
  return typeof v === "object" && v !== null && !Array.isArray(v) && (v as { confluence?: unknown }).confluence === true;
}

/**
 * Regroupe des niveaux en zones (voir l'en-tête du fichier, étapes 3 et 4) et calcule le score de chacune. Toutes les
 * zones, sans filtre, triées par prix croissant.
 */
export function clusterConfluenceLevels(levels: ConfluenceLevel[], tolerance: number, close: number): ConfluenceZone[] {
  const sorted = levels.filter((l) => Number.isFinite(l.price)).sort((a, b) => a.price - b.price);
  const zones: ConfluenceZone[] = [];
  let k = 0;
  while (k < sorted.length) {
    const start = sorted[k].price;
    const members: ConfluenceLevel[] = [];
    while (k < sorted.length && sorted[k].price - start <= tolerance + 1e-12) members.push(sorted[k++]);
    const bySource = new Map<string, number>();
    for (const m of members) bySource.set(m.sourceId, Math.max(bySource.get(m.sourceId) ?? 0, m.weight));
    let score = 0;
    for (const w of bySource.values()) score += w;
    const lo = members[0].price;
    const hi = members[members.length - 1].price;
    const side: ConfluenceZone["side"] = lo > close ? "resistance" : hi < close ? "support" : "at";
    zones.push({ lo, hi, mid: (lo + hi) / 2, score: Math.round(score * 1000) / 1000, count: bySource.size, side, levels: members });
  }
  return zones;
}

/** Filtre (sources et score minimum) puis garde les zones les plus proches de chaque côté. Triées de la plus haute à
 *  la plus basse. */
export function selectConfluenceZones(zones: ConfluenceZone[], cfg: Pick<ConfluenceSettings, "minSources" | "minScore" | "maxAbove" | "maxBelow">): ConfluenceZone[] {
  const ok = zones.filter((z) => z.count >= cfg.minSources && z.score >= cfg.minScore - 1e-9);
  const above = ok.filter((z) => z.side === "resistance").sort((a, b) => a.lo - b.lo).slice(0, cfg.maxAbove);
  const below = ok.filter((z) => z.side === "support").sort((a, b) => b.hi - a.hi).slice(0, cfg.maxBelow);
  const at = ok.filter((z) => z.side === "at");
  return [...above, ...at, ...below].sort((a, b) => b.mid - a.mid);
}

// ------------------------------------------------------------------------------------------------------------------
// Textes
// ------------------------------------------------------------------------------------------------------------------

const PERIOD_TXT: Record<ConfluencePeriod, { fr: string; en: string; frPrev: string; enPrev: string }> = {
  day: { fr: "jour", en: "day", frPrev: "veille", enPrev: "prev. day" },
  week: { fr: "semaine", en: "week", frPrev: "sem. préc.", enPrev: "prev. week" },
  month: { fr: "mois", en: "month", frPrev: "mois préc.", enPrev: "prev. month" },
};

export const confluencePeriodLabel = (p: ConfluencePeriod, lang: IndicatorLanguage = "fr") => (lang === "fr" ? PERIOD_TXT[p].fr : PERIOD_TXT[p].en);

const pctTxt = (r: number, _lang: IndicatorLanguage) => {
  const s = (Math.round(r * 1000) / 10).toString();
  return `${s}%`;
};

/** Le libellé de l'unité d'une source : « 1H », « 1J » ou « UT graph. » (celle du graphique). */
export function confluenceTfLabel(tf: ConfluenceTimeframe | undefined, lang: IndicatorLanguage = "fr"): string {
  if (!tf || tf === "chart") return lang === "fr" ? "graph." : "chart";
  return timeframeShortLabel(tf, lang);
}

/** Nom court d'une source, pour la liste des réglages et les messages : « SMA 50 (1H) », « Pivots classiques (jour) ». */
export function confluenceSourceName(s: ConfluenceSource, lang: IndicatorLanguage = "fr"): string {
  const fr = lang === "fr";
  const tf = confluenceTfLabel(s.tf, lang);
  const per = confluencePeriodLabel(s.period2 ?? "day", lang);
  switch (s.type) {
    case "ma":
      return `${(s.maType ?? "sma").toUpperCase()} ${s.period ?? 50} (${tf})`;
    case "bollinger":
      return `Bollinger ${s.period ?? 20}/${s.stdDev ?? 2} (${tf})`;
    case "fibo":
      return fr ? `Fibonacci, dernier swing sur ${s.lookback ?? 100} bougies (${tf})` : `Fibonacci, last swing over ${s.lookback ?? 100} candles (${tf})`;
    case "pivots": {
      const t = s.pivotType ?? "classic";
      const name = fr
        ? { classic: "classiques", fibonacci: "Fibonacci", camarilla: "Camarilla", woodie: "Woodie" }[t]
        : { classic: "classic", fibonacci: "Fibonacci", camarilla: "Camarilla", woodie: "Woodie" }[t];
      return fr ? `Pivots ${name} (${per})` : `${name[0].toUpperCase()}${name.slice(1)} pivots (${per})`;
    }
    case "prevHL":
      return fr ? `Plus haut / bas${s.withClose ? " / clôture" : ""} (${PERIOD_TXT[s.period2 ?? "day"].frPrev})` : `High / low${s.withClose ? " / close" : ""} (${PERIOD_TXT[s.period2 ?? "day"].enPrev})`;
    case "round":
      return fr ? `Chiffres ronds (pas ${s.step ? s.step : "auto"})` : `Round numbers (step ${s.step ? s.step : "auto"})`;
    case "vwap":
      return fr ? `VWAP ancré (${per} en cours)` : `Anchored VWAP (current ${per})`;
    case "profile":
      return fr ? `Profil TPO : POC / VAH / VAL (${PERIOD_TXT[s.period2 ?? "day"].frPrev})` : `TPO profile: POC / VAH / VAL (${PERIOD_TXT[s.period2 ?? "day"].enPrev})`;
    case "swings":
      return fr ? `Sommets et creux, ${s.lookback ?? 150} bougies (${tf})` : `Swing highs and lows, ${s.lookback ?? 150} candles (${tf})`;
  }
}

export const CONFLUENCE_SOURCE_TYPES: ConfluenceSourceType[] = ["ma", "fibo", "pivots", "bollinger", "prevHL", "round", "vwap", "profile", "swings"];

export function confluenceTypeName(t: ConfluenceSourceType, lang: IndicatorLanguage = "fr"): string {
  const fr = lang === "fr";
  switch (t) {
    case "ma":
      return fr ? "Moyenne mobile (SMA / EMA)" : "Moving average (SMA / EMA)";
    case "bollinger":
      return fr ? "Bandes de Bollinger" : "Bollinger bands";
    case "fibo":
      return fr ? "Retracements de Fibonacci" : "Fibonacci retracements";
    case "pivots":
      return fr ? "Points pivots" : "Pivot points";
    case "prevHL":
      return fr ? "Plus haut / bas de la période précédente" : "Previous period high / low";
    case "round":
      return fr ? "Chiffres ronds" : "Round numbers";
    case "vwap":
      return fr ? "VWAP ancré sur la période" : "Period-anchored VWAP";
    case "profile":
      return fr ? "Profil TPO (POC, VAH, VAL)" : "TPO profile (POC, VAH, VAL)";
    case "swings":
      return fr ? "Sommets et creux (S/R auto)" : "Swing highs / lows (auto S/R)";
  }
}

/** Nombre de décimales lisibles pour un écart de prix donné (au moins 0, au plus 6). */
export function decimalsFor(step: number): number {
  if (!(step > 0)) return 2;
  return Math.max(0, Math.min(6, Math.ceil(-Math.log10(step))));
}

export function formatConfluencePrice(v: number, decimals: number, lang: IndicatorLanguage = "fr"): string {
  const locale = lang === "fr" ? "fr-FR" : lang === "es" ? "es-ES" : "en-US";
  return formatNumber(v, locale, { minimumFractionDigits: decimals, maximumFractionDigits: decimals }).replace(/\u202f/g, "\u00a0");
}

// ------------------------------------------------------------------------------------------------------------------
// Calcul des niveaux de chaque source
// ------------------------------------------------------------------------------------------------------------------

export interface ConfluenceInputs {
  /** Bougies du graphique. */
  data: Candle[];
  timeframeCandles?: Partial<Record<TrendCalcTimeframe, Candle[]>>;
  dailyCandles?: Candle[];
}

interface Ctx extends ConfluenceInputs {
  chartMs: number;
  /** Fin de la dernière bougie du graphique (les bougies des autres unités au-delà sont ignorées : relecture). */
  cutoff: number;
  lang: IndicatorLanguage;
}

/** Les bougies d'une unité de temps, coupées à la fin du graphique, ou null si elles ne sont pas chargées. */
function candlesOf(ctx: Ctx, tf: ConfluenceTimeframe | undefined): { list: Candle[]; ms: number } | null {
  if (!tf || tf === "chart") return { list: ctx.data, ms: ctx.chartMs };
  const ms = TREND_CALC_TF_SECONDS[tf] * 1000;
  const own = ctx.timeframeCandles?.[tf];
  let list: Candle[] | null = own && own.length > 1 ? own : ms === ctx.chartMs ? ctx.data : tf === "1d" && ctx.dailyCandles && ctx.dailyCandles.length > 1 ? ctx.dailyCandles : null;
  if (!list) return null;
  if (list !== ctx.data) {
    let end = list.length;
    while (end > 0 && list[end - 1].date.getTime() >= ctx.cutoff) end--;
    if (end < list.length) list = list.slice(0, end);
  }
  return { list, ms };
}

/** Bougies assez fines pour découper une période (jour, semaine, mois) : celles du graphique si elles le sont,
 *  sinon 1 h, 15 min ou 1 jour chargées. `strict` : plusieurs bougies par période (VWAP, profil). */
function candlesForPeriod(ctx: Ctx, period: ConfluencePeriod, strict: boolean): { list: Candle[]; ms: number } | null {
  const pms = PERIOD_MS[period];
  if (strict ? ctx.chartMs < pms : ctx.chartMs <= pms) return { list: ctx.data, ms: ctx.chartMs };
  const order: TrendCalcTimeframe[] = ["1h", "15m", "4h", "1d"];
  for (const tf of order) {
    const ms = TREND_CALC_TF_SECONDS[tf] * 1000;
    if (strict ? ms >= pms : ms > pms) continue;
    const c = candlesOf(ctx, tf);
    if (c && c.list.length > 1) return c;
  }
  return null;
}

const lastNum = (arr: (number | null)[]): number | null => {
  for (let i = arr.length - 1; i >= 0; i--) {
    const v = arr[i];
    if (v !== null && Number.isFinite(v)) return v;
  }
  return null;
};

const pivotKeyOf = (p: ConfluencePeriod) => (p === "day" ? "daily" : p === "week" ? "weekly" : "monthly");

/** Les groupes (période → plus haut, plus bas, clôture, bougies) dans l'ordre. */
function periodGroups(list: Candle[], period: ConfluencePeriod) {
  const groups: { key: string; first: number; last: number; high: number; low: number; close: number }[] = [];
  for (let i = 0; i < list.length; i++) {
    const c = list[i];
    const key = pivotPeriodKey(c.date, pivotKeyOf(period));
    const g = groups[groups.length - 1];
    if (!g || g.key !== key) groups.push({ key, first: i, last: i, high: c.high, low: c.low, close: c.close });
    else {
      g.last = i;
      g.high = Math.max(g.high, c.high);
      g.low = Math.min(g.low, c.low);
      g.close = c.close;
    }
  }
  return groups;
}

type SourceResult = { levels: { label: string; price: number; tfMs: number }[] } | { missing: string };

function sourceLevels(s: ConfluenceSource, ctx: Ctx, aroundPrice: number, spread: number): SourceResult {
  const fr = ctx.lang === "fr";
  const notLoaded = fr ? "bougies de cette unité pas encore chargées" : "candles of this timeframe not loaded yet";
  const tooShort = fr ? "historique trop court" : "history too short";
  const tfTxt = confluenceTfLabel(s.tf, ctx.lang);
  switch (s.type) {
    case "ma": {
      const c = candlesOf(ctx, s.tf);
      if (!c) return { missing: notLoaded };
      const period = Math.max(1, Math.round(s.period ?? 50));
      const v = lastNum((s.maType === "ema" ? computeEMAValues : computeSMAValues)(c.list, period));
      if (v === null) return { missing: tooShort };
      return { levels: [{ label: `${(s.maType ?? "sma").toUpperCase()} ${period} (${tfTxt})`, price: v, tfMs: c.ms }] };
    }
    case "bollinger": {
      const c = candlesOf(ctx, s.tf);
      if (!c) return { missing: notLoaded };
      const period = Math.max(2, Math.round(s.period ?? 20));
      const sd = s.stdDev ?? 2;
      const vals = computeBollingerValues(c.list, period, sd);
      const b = vals.length ? vals[vals.length - 1] : null;
      if (!b) return { missing: tooShort };
      const name = `BB ${period}/${sd}`;
      return {
        levels: [
          { label: `${name} ${fr ? "haute" : "upper"} (${tfTxt})`, price: b.upper, tfMs: c.ms },
          { label: `${name} ${fr ? "médiane" : "middle"} (${tfTxt})`, price: b.middle, tfMs: c.ms },
          { label: `${name} ${fr ? "basse" : "lower"} (${tfTxt})`, price: b.lower, tfMs: c.ms },
        ],
      };
    }
    case "fibo": {
      const c = candlesOf(ctx, s.tf);
      if (!c) return { missing: notLoaded };
      const n = Math.max(5, Math.round(s.lookback ?? 100));
      if (c.list.length < 5) return { missing: tooShort };
      const sw = fiboSwing(c.list, n);
      if (!sw) return { missing: tooShort };
      return { levels: fiboLevels(sw, !!s.extensions).map((l) => ({ label: `Fibo ${l.ext ? (fr ? "ext. " : "ext. ") : ""}${pctTxt(l.ratio, ctx.lang)} (${tfTxt})`, price: l.price, tfMs: c.ms })) };
    }
    case "pivots": {
      const period = s.period2 ?? "day";
      const base = candlesForPeriod(ctx, period, false);
      if (!base) return { missing: notLoaded };
      const groups = periodGroups(base.list, period);
      if (groups.length < 2) return { missing: tooShort };
      const prev = groups[groups.length - 2];
      const lv = pivotLevelsFor(s.pivotType ?? "classic", prev.high, prev.low, prev.close);
      const per = confluencePeriodLabel(period, ctx.lang);
      const kindTxt = s.pivotType && s.pivotType !== "classic" ? ` ${s.pivotType === "camarilla" ? "Cam." : s.pivotType === "fibonacci" ? "Fib." : "Wood."}` : "";
      const tfMs = PERIOD_MS[period];
      return {
        levels: (
          [
            ["P", lv.pp],
            ["R1", lv.r1],
            ["R2", lv.r2],
            ["R3", lv.r3],
            ["S1", lv.s1],
            ["S2", lv.s2],
            ["S3", lv.s3],
          ] as [string, number][]
        ).map(([k, price]) => ({ label: `Pivot${kindTxt} ${k} (${per})`, price, tfMs })),
      };
    }
    case "prevHL": {
      const period = s.period2 ?? "day";
      const base = candlesForPeriod(ctx, period, false);
      if (!base) return { missing: notLoaded };
      const groups = periodGroups(base.list, period);
      if (groups.length < 2) return { missing: tooShort };
      const prev = groups[groups.length - 2];
      const t = PERIOD_TXT[period];
      const p = fr ? t.frPrev : t.enPrev;
      const tfMs = PERIOD_MS[period];
      const out = [
        { label: fr ? `Plus haut ${p}` : `High ${p}`, price: prev.high, tfMs },
        { label: fr ? `Plus bas ${p}` : `Low ${p}`, price: prev.low, tfMs },
      ];
      if (s.withClose) out.push({ label: fr ? `Clôture ${p}` : `Close ${p}`, price: prev.close, tfMs });
      return { levels: out };
    }
    case "vwap": {
      const period = s.period2 ?? "day";
      const base = candlesForPeriod(ctx, period, true);
      if (!base) return { missing: notLoaded };
      const groups = periodGroups(base.list, period);
      const g = groups[groups.length - 1];
      if (!g) return { missing: tooShort };
      let pv = 0;
      let vol = 0;
      for (let i = g.first; i <= g.last; i++) {
        const c = base.list[i];
        const v = c.volume ?? 0;
        pv += ((c.high + c.low + c.close) / 3) * v;
        vol += v;
      }
      if (!(vol > 0)) return { missing: fr ? "pas de volume sur ce symbole" : "no volume on this symbol" };
      return { levels: [{ label: fr ? `VWAP ${confluencePeriodLabel(period, ctx.lang)}` : `VWAP ${confluencePeriodLabel(period, ctx.lang)}`, price: pv / vol, tfMs: PERIOD_MS[period] }] };
    }
    case "profile": {
      const period = s.period2 ?? "day";
      const base = candlesForPeriod(ctx, period, true);
      if (!base) return { missing: notLoaded };
      const groups = periodGroups(base.list, period);
      if (groups.length < 2) return { missing: tooShort };
      const prev = groups[groups.length - 2];
      const slice = base.list.slice(prev.first, prev.last + 1);
      const profiles = computeTPOSessionProfiles(slice, 24, 30, "letters", 0.7, { period: period === "day" ? "session" : period });
      const pr = profiles[profiles.length - 1];
      if (!pr || !pr.rows.length) return { missing: tooShort };
      const row = (r: number) => pr.rows[Math.max(0, Math.min(pr.rows.length - 1, r))];
      const poc = row(pr.pocRow);
      const p = fr ? PERIOD_TXT[period].frPrev : PERIOD_TXT[period].enPrev;
      const tfMs = PERIOD_MS[period];
      return {
        levels: [
          { label: `POC (${p})`, price: (poc.priceLow + poc.priceHigh) / 2, tfMs },
          { label: `VAH (${p})`, price: row(pr.vahRow).priceHigh, tfMs },
          { label: `VAL (${p})`, price: row(pr.valRow).priceLow, tfMs },
        ],
      };
    }
    case "swings": {
      const c = candlesOf(ctx, s.tf);
      if (!c) return { missing: notLoaded };
      const vals = computeSupportResistanceValues(c.list, Math.max(10, Math.round(s.lookback ?? 150)), Math.max(1, Math.round(s.maxLevels ?? 6)));
      let lv = null;
      for (let i = vals.length - 1; i >= 0 && !lv; i--) lv = vals[i];
      if (!lv || !lv.length) return { missing: fr ? "aucun niveau touché deux fois" : "no level touched twice" };
      return {
        levels: lv.map((l) => ({ label: fr ? `Swing ×${l.touchCount} (${tfTxt})` : `Swing ×${l.touchCount} (${tfTxt})`, price: l.price, tfMs: c.ms })),
      };
    }
    case "round": {
      const step = s.step && s.step > 0 ? s.step : autoRoundStep(aroundPrice);
      if (!(step > 0) || !(spread > 0)) return { levels: [] };
      const lo = Math.ceil((aroundPrice - spread) / step);
      const hi = Math.floor((aroundPrice + spread) / step);
      const out: { label: string; price: number; tfMs: number }[] = [];
      const dec = decimalsFor(step);
      // Au plus 60 niveaux, les plus proches du cours.
      const center = Math.round(aroundPrice / step);
      for (let k = Math.max(lo, center - 30); k <= Math.min(hi, center + 30); k++) {
        const price = Math.round(k * step * 1e8) / 1e8;
        out.push({ label: `${fr ? "Chiffre rond" : "Round number"} ${formatConfluencePrice(price, dec, ctx.lang)}`, price, tfMs: 0 });
      }
      return { levels: out };
    }
  }
}

/** Pas automatique des chiffres ronds : 5 × 10^(ordre de grandeur − 2). 8 215 → 50 ; 21 000 → 500 ; 1,08 → 0,05. */
export function autoRoundStep(price: number): number {
  if (!(price > 0)) return 0;
  return 5 * Math.pow(10, Math.floor(Math.log10(price)) - 2);
}

/** Le dernier swing significatif des `n` dernières bougies : plus haut et plus bas de la fenêtre, et leur ordre. */
export function fiboSwing(list: Candle[], n: number): { high: number; low: number; up: boolean } | null {
  const start = Math.max(0, list.length - n);
  let hi = -Infinity;
  let lo = Infinity;
  let hiI = -1;
  let loI = -1;
  for (let i = start; i < list.length; i++) {
    if (list[i].high > hi) {
      hi = list[i].high;
      hiI = i;
    }
    if (list[i].low < lo) {
      lo = list[i].low;
      loI = i;
    }
  }
  if (hiI < 0 || loI < 0 || !(hi > lo)) return null;
  // Le creux avant le sommet : swing haussier (on mesure les replis depuis le sommet), sinon baissier.
  return { high: hi, low: lo, up: loI < hiI };
}

export const FIBO_RETRACEMENTS = [0.236, 0.382, 0.5, 0.618, 0.786];
export const FIBO_EXTENSIONS = [1.272, 1.618];

/** Les niveaux de Fibonacci d'un swing. Swing haussier : retracement r = sommet − r × amplitude, extension e = creux +
 *  e × amplitude (au-dessus du sommet). Baissier : l'inverse. */
export function fiboLevels(sw: { high: number; low: number; up: boolean }, extensions: boolean): { ratio: number; price: number; ext: boolean }[] {
  const range = sw.high - sw.low;
  const out = FIBO_RETRACEMENTS.map((r) => ({ ratio: r, price: sw.up ? sw.high - r * range : sw.low + r * range, ext: false }));
  if (extensions) for (const e of FIBO_EXTENSIONS) out.push({ ratio: e, price: sw.up ? sw.low + e * range : sw.high - e * range, ext: true });
  return out;
}

/**
 * Calcule tout sur la dernière bougie : niveaux de chaque source active, tolérance, zones gardées. `lang` : langue
 * des libellés.
 */
export function computeConfluence(inputs: ConfluenceInputs, cfg: ConfluenceSettings, lang: IndicatorLanguage = "fr"): IndicatorConfluencePoint | null {
  const { data } = inputs;
  if (!data.length) return null;
  const chartMs = inferBarMs(data);
  const close = data[data.length - 1].close;
  const ctx: Ctx = { ...inputs, chartMs, cutoff: data[data.length - 1].date.getTime() + chartMs, lang };
  const atr = lastNum(computeATRValues(data, cfg.atrPeriod));
  const tolerance = cfg.toleranceMode === "percent" || atr === null ? (close * cfg.tolerancePct) / 100 : cfg.toleranceAtr * atr;

  const levels: ConfluenceLevel[] = [];
  const missing: ConfluenceMissing[] = [];
  const active = cfg.sources.filter((s) => s.enabled);
  const weightOf = (s: ConfluenceSource, tfMs: number) => Math.max(0, s.weight ?? 1) * (cfg.tfWeighting && tfMs > 0 ? confluenceTfWeight(tfMs) : 1);
  for (const s of active.filter((x) => x.type !== "round")) {
    const r = sourceLevels(s, ctx, close, 0);
    if ("missing" in r) missing.push({ sourceId: s.id, label: confluenceSourceName(s, lang), reason: r.missing });
    else for (const l of r.levels) if (Number.isFinite(l.price)) levels.push({ sourceId: s.id, type: s.type, label: l.label, price: l.price, weight: weightOf(s, l.tfMs) });
  }
  // Chiffres ronds : seulement sur l'étendue des autres niveaux (sinon il y en aurait partout).
  const spread = levels.reduce((m, l) => Math.max(m, Math.abs(l.price - close)), atr ? atr * 3 : close * 0.01);
  for (const s of active.filter((x) => x.type === "round")) {
    const r = sourceLevels(s, ctx, close, spread);
    if ("levels" in r) for (const l of r.levels) levels.push({ sourceId: s.id, type: s.type, label: l.label, price: l.price, weight: weightOf(s, 0) });
  }

  const zones = selectConfluenceZones(clusterConfluenceLevels(levels, tolerance, close), cfg);
  return { confluence: true, close, atr, tolerance, zones, levels: levels.sort((a, b) => b.price - a.price), missing };
}

/** Valeurs par bougie : le même résultat (celui de la dernière bougie) sur toutes, pour qu'il reste dessiné quelle que
 *  soit la partie du graphique affichée. */
export function computeConfluenceValues(
  data: Candle[],
  cfg: ConfluenceSettings,
  timeframeCandles: Partial<Record<TrendCalcTimeframe, Candle[]>> | undefined,
  dailyCandles: Candle[] | undefined,
  lang: IndicatorLanguage = "fr"
): (IndicatorConfluencePoint | null)[] {
  const p = computeConfluence({ data, timeframeCandles, dailyCandles }, cfg, lang);
  return data.map(() => p);
}

/** Unités de temps à charger pour les sources actives (pour `onTimeframeCandlesNeeded`). */
export function confluenceNeededTimeframes(cfg: ConfluenceSettings): TrendCalcTimeframe[] {
  const out = new Set<TrendCalcTimeframe>();
  for (const s of cfg.sources) {
    if (!s.enabled) continue;
    if ((s.type === "ma" || s.type === "bollinger" || s.type === "fibo" || s.type === "swings") && s.tf && s.tf !== "chart" && CANDLE_TIMEFRAMES.includes(s.tf)) out.add(s.tf);
    // VWAP et profil d'une période sur un graphique trop large (1 jour, 1 semaine) : bougies d'une heure.
    if (s.type === "vwap" || s.type === "profile") out.add("1h");
  }
  return [...out];
}

/** Texte de l'étiquette d'une zone : « Confluence ×4 · 8 215–8 222 ». */
export function confluenceZoneLabel(z: ConfluenceZone, tolerance: number, lang: IndicatorLanguage = "fr"): string {
  const dec = decimalsFor(tolerance);
  const lo = formatConfluencePrice(z.lo, dec, lang);
  const hi = formatConfluencePrice(z.hi, dec, lang);
  return `Confluence ×${z.count} · ${lo === hi ? lo : `${lo}–${hi}`}`;
}
