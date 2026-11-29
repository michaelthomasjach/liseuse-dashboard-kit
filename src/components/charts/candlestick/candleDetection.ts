import type { Candle } from "./interfaces/Candle.interface";
import type { CandleMatchType, IndicatorCandleMatch } from "./interfaces/IndicatorCandleMatch.interface";
import type { Indicator } from "./interfaces/Indicator.interface";
import type { IndicatorLanguage } from "./indicatorLanguage";
import { recognitionDateLimitIndex } from "./recognitionWindow";

/** « Détection de bougies » (`kind: "candleDetection"`, « Candle Detection ») : marque les figures classiques de
 *  chandeliers japonais, chacune activable dans les réglages (`Indicator.cdlPatterns`).
 *
 *  Deux portées (`Indicator.cdlScope`) : par défaut la seule dernière bougie (ou celle de `recognitionDateLimit`), ce que
 *  faisait l'ancienne « Reconnaissance de bougies » (`candleRecognition`, fusionnée ici et convertie à la lecture, voir
 *  `upgradeLegacyIndicator`) ; ou tout l'historique. Une bougie peut porter plusieurs figures (un doji libellule peut
 *  fermer un harami) : la valeur stockée à l'index de la bougie qui complète la figure est la première détection, les
 *  autres dans `more`.
 *
 *  Les figures dont le sens dépend de ce qui précède (marteau / pendu, marteau inversé / étoile filante : la même
 *  forme) lisent la tendance des `trendLookback` bougies précédentes (`precedingTrend`). Les seuils sont réglables :
 *  corps du doji en % de l'amplitude, rapport mèche / corps du marteau, corps d'une « grande » bougie en % de son
 *  amplitude. */

export type CandleDetectionPattern = CandleMatchType;

export interface CandleDetectionPatternInfo {
  id: CandleDetectionPattern;
  direction: "bullish" | "bearish" | "neutral";
  /** Nombre de bougies de la figure (1, 2 ou 3). */
  candles: 1 | 2 | 3;
  /** Affichée sans réglage de l'utilisateur. */
  defaultOn: boolean;
  /** Nom complet (survol, réglages) et abréviation (tag sur le graphique), par langue. */
  names: Record<IndicatorLanguage, string>;
  tags: Record<IndicatorLanguage, string>;
}

const p = (
  id: CandleDetectionPattern,
  direction: CandleDetectionPatternInfo["direction"],
  candles: 1 | 2 | 3,
  names: [string, string, string],
  tags: [string, string, string],
  defaultOn = true
): CandleDetectionPatternInfo => ({
  id,
  direction,
  candles,
  defaultOn,
  names: { fr: names[0], en: names[1], es: names[2] },
  tags: { fr: tags[0], en: tags[1], es: tags[2] },
});

/** Toutes les figures, dans l'ordre des réglages (deux colonnes : haussière à gauche, baissière à droite). Le doji
 *  simple est masqué par défaut : un corps de moins de 10 % de l'amplitude revient plusieurs fois par mois sur une
 *  action en journalier, sans direction à lui seul ; affiché, il couvrirait le graphique de tags gris qui noient les
 *  vraies figures. Ses variantes orientées (libellule, pierre tombale), plus rares et lisibles, restent affichées. */
export const CANDLE_DETECTION_PATTERNS: CandleDetectionPatternInfo[] = [
  p("dragonflyDoji", "bullish", 1, ["Doji libellule", "Dragonfly doji", "Doji libélula"], ["DL", "DD", "DL"]),
  p("gravestoneDoji", "bearish", 1, ["Doji pierre tombale", "Gravestone doji", "Doji lápida"], ["DPT", "GD", "DLá"]),
  p("hammer", "bullish", 1, ["Marteau", "Hammer", "Martillo"], ["M", "H", "M"]),
  p("hangingMan", "bearish", 1, ["Pendu", "Hanging man", "Hombre colgado"], ["P", "HM", "HC"]),
  p("invertedHammer", "bullish", 1, ["Marteau inversé", "Inverted hammer", "Martillo invertido"], ["MI", "IH", "MI"]),
  p("shootingStar", "bearish", 1, ["Étoile filante", "Shooting star", "Estrella fugaz"], ["EF", "SS", "EF"]),
  p("bullishEngulfing", "bullish", 2, ["Avalement haussier", "Bullish engulfing", "Envolvente alcista"], ["Av", "E", "Env"]),
  p("bearishEngulfing", "bearish", 2, ["Avalement baissier", "Bearish engulfing", "Envolvente bajista"], ["Av", "E", "Env"]),
  p("bullishHarami", "bullish", 2, ["Harami haussier", "Bullish harami", "Harami alcista"], ["Ha", "Ha", "Ha"]),
  p("bearishHarami", "bearish", 2, ["Harami baissier", "Bearish harami", "Harami bajista"], ["Ha", "Ha", "Ha"]),
  p("piercingLine", "bullish", 2, ["Pénétrante", "Piercing line", "Línea penetrante"], ["Pé", "PL", "LP"]),
  p("darkCloudCover", "bearish", 2, ["Couverture en nuage noir", "Dark cloud cover", "Cubierta de nube oscura"], ["NN", "DC", "NO"]),
  p("morningStar", "bullish", 3, ["Étoile du matin", "Morning star", "Estrella de la mañana"], ["EM", "MS", "EM"]),
  p("eveningStar", "bearish", 3, ["Étoile du soir", "Evening star", "Estrella vespertina"], ["ES", "ES", "EV"]),
  p("bullishAbandonedBaby", "bullish", 3, ["Bébé abandonné haussier", "Bullish abandoned baby", "Bebé abandonado alcista"], ["BA", "AB", "BA"]),
  p("bearishAbandonedBaby", "bearish", 3, ["Bébé abandonné baissier", "Bearish abandoned baby", "Bebé abandonado bajista"], ["BA", "AB", "BA"]),
  p("threeWhiteSoldiers", "bullish", 3, ["Trois soldats blancs", "Three white soldiers", "Tres soldados blancos"], ["3SB", "3WS", "3SB"]),
  p("threeBlackCrows", "bearish", 3, ["Trois corbeaux noirs", "Three black crows", "Tres cuervos negros"], ["3CN", "3BC", "3CN"]),
  p("threeInsideUp", "bullish", 3, ["Trois à l'intérieur haussier", "Three inside up", "Tres dentro alcista"], ["3IH", "3IU", "3DA"]),
  p("threeInsideDown", "bearish", 3, ["Trois à l'intérieur baissier", "Three inside down", "Tres dentro bajista"], ["3IB", "3ID", "3DB"]),
  p("doji", "neutral", 1, ["Doji", "Doji", "Doji"], ["Doji", "Doji", "Doji"], false),
];

const INFO = new Map(CANDLE_DETECTION_PATTERNS.map((x) => [x.id, x]));

export function candleDetectionPatternInfo(id: CandleMatchType): CandleDetectionPatternInfo | undefined {
  return INFO.get(id as CandleDetectionPattern);
}

export const CANDLE_DETECTION_DEFAULTS = {
  /** Corps du doji, au plus, en % de l'amplitude (plus haut − plus bas). */
  dojiBodyPercent: 10,
  /** Marteau, pendu, marteau inversé, étoile filante : la longue mèche fait au moins N fois le corps. */
  wickRatio: 2,
  /** Une « grande » bougie (première bougie d'un avalement inversé, d'un harami, d'une étoile, d'une pénétrante ;
   *  chaque soldat ou corbeau) a un corps d'au moins N % de son amplitude. */
  longBodyPercent: 50,
  /** Bougies lues avant la figure pour juger la tendance (marteau / pendu, marteau inversé / étoile filante). */
  trendLookback: 5,
} as const;

/** Bougies examinées : la dernière (ou la date limite) seulement, ou tout l'historique. */
export type CandleDetectionScope = "last" | "all";

export interface CandleDetectionSettings {
  /** « last » par défaut : seule la dernière bougie, ou celle de `dateLimit`, est examinée. */
  scope: CandleDetectionScope;
  /** Portée « last » : la bougie examinée est la dernière à cette date ou avant (`recognitionDateLimitIndex`). */
  dateLimit?: Date;
  dojiBodyPercent: number;
  wickRatio: number;
  longBodyPercent: number;
  trendLookback: number;
  /** Figures affichées. */
  enabled: ReadonlySet<CandleDetectionPattern>;
}

/** Figure affichée : le réglage de l'utilisateur, sinon le défaut de la figure. */
export function candleDetectionPatternEnabled(indicator: Pick<Indicator, "cdlPatterns">, id: CandleDetectionPattern): boolean {
  return indicator.cdlPatterns?.[id] ?? INFO.get(id)?.defaultOn ?? true;
}

export function candleDetectionSettingsOf(indicator: Indicator): CandleDetectionSettings {
  const d = CANDLE_DETECTION_DEFAULTS;
  return {
    scope: indicator.cdlScope === "all" ? "all" : "last",
    dateLimit: indicator.recognitionDateLimit,
    dojiBodyPercent: indicator.cdlDojiBodyPercent ?? d.dojiBodyPercent,
    wickRatio: indicator.cdlWickRatio ?? d.wickRatio,
    longBodyPercent: indicator.cdlLongBodyPercent ?? d.longBodyPercent,
    trendLookback: Math.max(2, Math.round(indicator.cdlTrendLookback ?? d.trendLookback)),
    enabled: new Set(CANDLE_DETECTION_PATTERNS.filter((x) => candleDetectionPatternEnabled(indicator, x.id)).map((x) => x.id)),
  };
}

// --- Mesures d'une bougie -------------------------------------------------------------------------------------------

const body = (c: Candle) => Math.abs(c.close - c.open);
const range = (c: Candle) => c.high - c.low;
const top = (c: Candle) => Math.max(c.open, c.close);
const bottom = (c: Candle) => Math.min(c.open, c.close);
const upperWick = (c: Candle) => c.high - top(c);
const lowerWick = (c: Candle) => bottom(c) - c.low;
const bull = (c: Candle) => c.close > c.open;
const bear = (c: Candle) => c.close < c.open;
const mid = (c: Candle) => (c.open + c.close) / 2;
/** Part du corps dans l'amplitude, de 0 à 1 (0 pour une bougie sans amplitude). */
const bodyShare = (c: Candle) => (range(c) > 0 ? body(c) / range(c) : 0);

/** Tendance des `lookback` bougies avant `index` : dernière clôture face à la première, avec une marge de 0,1 % pour
 *  ne pas lire une tendance dans un marché plat. Suffisant pour départager marteau et pendu, qui ne demandent que le
 *  sens. */
export function precedingTrend(data: Candle[], index: number, lookback: number): "up" | "down" | "flat" {
  const from = index - lookback;
  if (from < 0 || index < 1) return "flat";
  const first = data[from].close;
  const delta = data[index - 1].close - first;
  const margin = Math.abs(first) * 0.001;
  if (delta > margin) return "up";
  if (delta < -margin) return "down";
  return "flat";
}

// --- Figures ---------------------------------------------------------------------------------------------------------

type Found = { type: CandleDetectionPattern; span: number };

function singleCandle(data: Candle[], i: number, s: CandleDetectionSettings, out: Found[]) {
  const c = data[i];
  const r = range(c);
  if (r <= 0) return;
  const b = body(c);
  const uw = upperWick(c);
  const lw = lowerWick(c);
  const share = b / r;
  const doji = share * 100 <= s.dojiBodyPercent;
  if (doji) {
    // Libellule : tout en bas une longue mèche, rien au-dessus ; pierre tombale : l'inverse.
    if (uw <= r * 0.1 && lw >= r * 0.6) out.push({ type: "dragonflyDoji", span: 1 });
    else if (lw <= r * 0.1 && uw >= r * 0.6) out.push({ type: "gravestoneDoji", span: 1 });
    else out.push({ type: "doji", span: 1 });
    return;
  }
  // Petit corps à un bout, longue mèche de l'autre, presque rien du côté du corps.
  if (share > 0.35) return;
  const small = Math.max(b * 0.5, r * 0.1);
  const longLower = lw >= b * s.wickRatio && uw <= small;
  const longUpper = uw >= b * s.wickRatio && lw <= small;
  if (!longLower && !longUpper) return;
  const trend = precedingTrend(data, i, s.trendLookback);
  if (longLower && trend === "down") out.push({ type: "hammer", span: 1 });
  else if (longLower && trend === "up") out.push({ type: "hangingMan", span: 1 });
  else if (longUpper && trend === "down") out.push({ type: "invertedHammer", span: 1 });
  else if (longUpper && trend === "up") out.push({ type: "shootingStar", span: 1 });
}

function twoCandles(data: Candle[], i: number, s: CandleDetectionSettings, out: Found[]) {
  if (i < 1) return;
  const a = data[i - 1];
  const c = data[i];
  const longA = bodyShare(a) * 100 >= s.longBodyPercent && body(a) > 0;
  // Avalement : le corps de la 2e bougie, de couleur opposée, couvre entièrement celui de la 1re.
  if (bear(a) && bull(c) && c.open <= a.close && c.close >= a.open && body(c) > body(a)) out.push({ type: "bullishEngulfing", span: 2 });
  else if (bull(a) && bear(c) && c.open >= a.close && c.close <= a.open && body(c) > body(a)) out.push({ type: "bearishEngulfing", span: 2 });
  // Harami : une grande bougie, puis une petite de couleur opposée dont le corps tient dans le sien.
  else if (longA && top(c) < top(a) && bottom(c) > bottom(a) && body(c) <= body(a) * 0.5) {
    if (bear(a) && bull(c)) out.push({ type: "bullishHarami", span: 2 });
    else if (bull(a) && bear(c)) out.push({ type: "bearishHarami", span: 2 });
  }
  // Pénétrante : après une grande baissière, ouverture sous sa clôture et clôture au-delà du milieu de son corps,
  // sans le couvrir (ce serait un avalement). Nuage noir : le miroir.
  else if (longA && bear(a) && bull(c) && c.open < a.close && c.close > mid(a) && c.close < a.open) out.push({ type: "piercingLine", span: 2 });
  else if (longA && bull(a) && bear(c) && c.open > a.close && c.close < mid(a) && c.close > a.open) out.push({ type: "darkCloudCover", span: 2 });
}

function threeCandles(data: Candle[], i: number, s: CandleDetectionSettings, out: Found[]) {
  if (i < 2) return;
  const a = data[i - 2];
  const b = data[i - 1];
  const c = data[i];
  const long = (x: Candle) => body(x) > 0 && bodyShare(x) * 100 >= s.longBodyPercent;

  // Bébé abandonné : un doji isolé par deux écarts (les mèches ne se touchent pas), entre une grande bougie et une
  // bougie de sens contraire. Cas particulier, plus fort, de l'étoile : il la remplace.
  const dojiB = range(b) > 0 && bodyShare(b) * 100 <= s.dojiBodyPercent;
  if (long(a) && dojiB) {
    if (bear(a) && bull(c) && b.high < a.low && b.high < c.low) {
      out.push({ type: "bullishAbandonedBaby", span: 3 });
      return;
    }
    if (bull(a) && bear(c) && b.low > a.high && b.low > c.high) {
      out.push({ type: "bearishAbandonedBaby", span: 3 });
      return;
    }
  }
  // Étoile du matin : grande baissière, petite bougie dont le corps reste sous sa clôture, puis une haussière qui
  // clôture au-delà du milieu du corps de la première. Étoile du soir : le miroir.
  const smallB = body(b) <= body(a) * 0.3;
  let star = false;
  if (long(a) && smallB) {
    if (bear(a) && bull(c) && top(b) <= a.close && c.close > mid(a)) out.push({ type: "morningStar", span: 3 });
    else if (bull(a) && bear(c) && bottom(b) >= a.close && c.close < mid(a)) out.push({ type: "eveningStar", span: 3 });
    star = out.length > 0;
  }
  // Trois à l'intérieur : le corps de la 2e bougie tient dans celui de la 1re (harami), puis la 3e clôture au-delà de
  // l'ouverture de la 1re, dans l'autre sens. Une étoile, plus construite, l'emporte sur les mêmes bougies.
  if (!star && body(a) > 0 && top(b) <= top(a) && bottom(b) >= bottom(a)) {
    if (bear(a) && bull(c) && c.close > a.open) out.push({ type: "threeInsideUp", span: 3 });
    else if (bull(a) && bear(c) && c.close < a.open) out.push({ type: "threeInsideDown", span: 3 });
  }
  // Trois soldats blancs : trois grandes haussières, chacune ouvre dans le corps de la précédente et clôture plus haut,
  // près de son plus haut. Trois corbeaux noirs : le miroir.
  const trio = [a, b, c];
  if (trio.every((x) => bull(x) && long(x) && upperWick(x) <= range(x) * 0.3)) {
    if (b.open > a.open && b.open <= a.close && c.open > b.open && c.open <= b.close && b.close > a.close && c.close > b.close) {
      out.push({ type: "threeWhiteSoldiers", span: 3 });
    }
  } else if (trio.every((x) => bear(x) && long(x) && lowerWick(x) <= range(x) * 0.3)) {
    if (b.open < a.open && b.open >= a.close && c.open < b.open && c.open >= b.close && b.close < a.close && c.close < b.close) {
      out.push({ type: "threeBlackCrows", span: 3 });
    }
  }
}

/** Toutes les figures qui se terminent sur la bougie `i`, figures masquées comprises, des plus longues aux plus
 *  courtes (une figure de trois bougies est un signal plus construit qu'une forme isolée). */
export function detectCandlesAt(data: Candle[], i: number, settings: CandleDetectionSettings): Found[] {
  const out: Found[] = [];
  threeCandles(data, i, settings, out);
  twoCandles(data, i, settings, out);
  singleCandle(data, i, settings, out);
  return out;
}

/** Valeurs de « Détection de bougies » : portée « last », la seule bougie de la date limite (la dernière par défaut) ;
 *  portée « all », toutes. À chaque bougie examinée qui complète au moins une figure affichée, la première
 *  (`type`, `index`, `spanIndex`, `direction`), les suivantes dans `more` ; `null` ailleurs. `label` est le nom
 *  français (axe des dates) ; le graphique affiche le nom dans la langue de l'interface (`candleDetectionName`). */
export function computeCandleDetectionValues(data: Candle[], settings: CandleDetectionSettings): (IndicatorCandleMatch | null)[] {
  const result: (IndicatorCandleMatch | null)[] = new Array(data.length).fill(null);
  if (settings.enabled.size === 0 || data.length === 0) return result;
  const last = settings.scope === "last" ? recognitionDateLimitIndex(data, settings.dateLimit) : -1;
  for (let i = last >= 0 ? last : 0; i < (last >= 0 ? last + 1 : data.length); i++) {
    const found = detectCandlesAt(data, i, settings).filter((f) => settings.enabled.has(f.type));
    if (found.length === 0) continue;
    const matches: IndicatorCandleMatch[] = found.map((f) => {
      const info = INFO.get(f.type)!;
      return { type: f.type, label: info.names.fr, index: i, spanIndex: i - (f.span - 1), direction: info.direction };
    });
    result[i] = matches.length > 1 ? { ...matches[0], more: matches.slice(1) } : matches[0];
  }
  return result;
}

/** Toutes les détections portées par une valeur (la première et celles de `more`). */
export function candleMatchesOf(value: IndicatorCandleMatch): IndicatorCandleMatch[] {
  return value.more ? [value, ...value.more] : [value];
}

export function candleDetectionName(type: CandleMatchType, language: IndicatorLanguage): string {
  return INFO.get(type as CandleDetectionPattern)?.names[language] ?? type;
}

export function candleDetectionTag(type: CandleMatchType, language: IndicatorLanguage): string {
  return INFO.get(type as CandleDetectionPattern)?.tags[language] ?? type;
}

/** Indicateur enregistré avant la fusion : « Reconnaissance de bougies » (`candleRecognition`) devient une « Détection
 *  de bougies » limitée à la dernière bougie (ou à sa date limite, gardée). Même id, même style ; renvoie l'indicateur
 *  tel quel pour tout autre type. */
export function upgradeLegacyIndicator<T extends Pick<Indicator, "kind" | "cdlScope">>(indicator: T): T {
  if (indicator.kind !== "candleRecognition") return indicator;
  return { ...indicator, kind: "candleDetection", cdlScope: "last" };
}

/** `upgradeLegacyIndicator` sur toute une liste ; la même référence quand rien n'est converti. */
export function upgradeLegacyIndicators<T extends Pick<Indicator, "kind" | "cdlScope">>(list: T[]): T[] {
  return list.some((ind) => ind.kind === "candleRecognition") ? list.map(upgradeLegacyIndicator) : list;
}
