import type { IndicatorKind } from "./interfaces/IndicatorKind.interface";

/** Langues des noms d'indicateurs : français (langue de référence du catalogue), anglais, espagnol. */
export type IndicatorLanguage = "fr" | "en" | "es";

export const INDICATOR_LANGUAGES: IndicatorLanguage[] = ["fr", "en", "es"];

/** Langue d'une locale BCP 47 (« en-GB » → « en ») ; toute autre langue, ou aucune, donne le français. */
export function indicatorLanguageOf(locale: string | undefined): IndicatorLanguage {
  const lang = (locale ?? "").slice(0, 2).toLowerCase();
  return lang === "en" || lang === "es" ? lang : "fr";
}

/** Langue en cours des noms d'indicateurs. Une valeur de module plutôt qu'un contexte React : les noms sont lus
 *  aussi hors des composants (outils de l'assistant, règles de couleur, rendu du canevas), par `indicatorLabel` et
 *  `indicatorCatalogEntry`. Posée par le graphique à chaque rendu depuis `CandlestickChartProps.indicatorLanguage`
 *  (ou sa `locale`) ; une page n'a qu'une langue d'interface, plusieurs graphiques la partagent. */
let current: IndicatorLanguage = "fr";

export function setIndicatorLanguage(language: IndicatorLanguage): void {
  current = language;
}

export function getIndicatorLanguage(): IndicatorLanguage {
  return current;
}

type Names = { label: string; shortLabel?: string };

/** Noms traduits, par type d'indicateur. Les noms techniques (MACD, RSI, ATR, VWAP, CHOP, ADX, TPO, Ichimoku,
 *  Supertrend, Parabolic SAR, Zig Zag, Chandelier Exit…) ne sont pas traduits : absents d'une langue, le nom du
 *  catalogue reste. `shortLabel` absent : celui du catalogue. */
const NAMES: Partial<Record<IndicatorKind, Partial<Record<IndicatorLanguage, Names>>>> = {
  sma: { en: { label: "Simple Moving Average (SMA)" }, es: { label: "Media móvil simple (SMA)" } },
  ema: { en: { label: "Exponential Moving Average (EMA)" }, es: { label: "Media móvil exponencial (EMA)" } },
  wma: { en: { label: "Weighted Moving Average (WMA)" }, es: { label: "Media móvil ponderada (WMA)" } },
  maRibbon: { en: { label: "Rainbow ribbon (6 MAs)", shortLabel: "MA ribbon" }, es: { label: "Cinta arcoíris (6 MM)", shortLabel: "Cinta MM" } },
  bollinger: { en: { label: "Bollinger Bands" }, es: { label: "Bandas de Bollinger" } },
  donchian: { en: { label: "Donchian Channels (DC)" }, es: { label: "Canales de Donchian (DC)" } },
  rsiZones: {
    en: { label: "RSI: oversold and overbought zones" },
    es: { label: "RSI: zonas de sobreventa y sobrecompra", shortLabel: "RSI zonas" },
  },
  expectedVolatility: {
    en: { label: "Expected Daily Volatility (ATR)", shortLabel: "Daily vol. ATR" },
    es: { label: "Volatilidad diaria esperada (ATR)", shortLabel: "Vol. diaria ATR" },
  },
  longSignal: {
    en: { label: "Long Signal RSI/MACD/3LB", shortLabel: "Long Signal" },
    es: { label: "Señal Long RSI/MACD/3LB", shortLabel: "Señal Long" },
  },
  trendCalculator: {
    en: { label: "MTF Trend Calculator", shortLabel: "MTF trend" },
    es: { label: "Calculadora de tendencia MTF", shortLabel: "Tendencia MTF" },
  },
  confluence: {
    en: { label: "Level confluence", shortLabel: "Level confluence" },
    es: { label: "Confluencia de niveles", shortLabel: "Confluencia de niveles" },
  },
  mtfInertia: {
    en: { label: "Multi-timeframe inertia", shortLabel: "MTF inertia" },
    es: { label: "Inercia multi-UT", shortLabel: "Inercia MTF" },
  },
  rangeDetection: {
    en: { label: "Range Detection (early)", shortLabel: "Early range" },
    es: { label: "Detección de rango (temprana)", shortLabel: "Rango temprano" },
  },
  srBounce: {
    en: { label: "Bounce Probability (support and resistance)", shortLabel: "S/R bounce" },
    es: { label: "Probabilidad de rebote (soportes y resistencias)", shortLabel: "Rebote S/R" },
  },
  gaps: { fr: { label: "Détection des gaps" }, es: { label: "Detección de gaps" } },
  patternRecognition: {
    fr: { label: "Reconnaissance de figures", shortLabel: "Figures" },
    es: { label: "Reconocimiento de patrones", shortLabel: "Patrones" },
  },
  candleRecognition: {
    fr: { label: "Reconnaissance de bougies" },
    en: { label: "Candle Recognition", shortLabel: "Candles" },
    es: { label: "Reconocimiento de velas", shortLabel: "Velas" },
  },
  candleDetection: {
    fr: { label: "Détection de bougies", shortLabel: "Détection de bougies" },
    en: { label: "Candle Detection", shortLabel: "Candle Detection" },
    es: { label: "Detección de velas", shortLabel: "Detección de velas" },
  },
  pivotPoints: { en: { label: "Pivot Points" }, es: { label: "Puntos pivote", shortLabel: "Pivotes" } },
  supportResistance: { en: { label: "Support/Resistance (auto)" }, es: { label: "Soporte/Resistencia (auto)" } },
  correlation: { en: { label: "Correlation Coefficient" }, es: { label: "Coeficiente de correlación" } },
  freeCashFlow: { es: { label: "Flujo de caja libre (FCF)" } },
  netIncome: { fr: { label: "Résultat net", shortLabel: "Résultat net" }, es: { label: "Beneficio neto", shortLabel: "Beneficio neto" } },
  totalRevenue: { fr: { label: "Chiffre d'affaires", shortLabel: "CA" }, es: { label: "Ingresos totales", shortLabel: "Ingresos" } },
  netMargin: { fr: { label: "Marge nette", shortLabel: "Marge nette" }, es: { label: "Margen neto", shortLabel: "Margen neto" } },
  grossMargin: { fr: { label: "Marge brute", shortLabel: "Marge brute" }, es: { label: "Margen bruto", shortLabel: "Margen bruto" } },
  peRatio: { en: { label: "Price/Earnings (P/E)" }, es: { label: "Precio/Beneficio (PER)", shortLabel: "PER" } },
  eps: { fr: { label: "Bénéfice par action (BPA)", shortLabel: "BPA" }, es: { label: "Beneficio por acción (BPA)", shortLabel: "BPA" } },
  debtToEquity: { fr: { label: "Dette / capitaux propres" }, es: { label: "Deuda / patrimonio" } },
};

/** Nom traduit d'un type d'indicateur dans `language` (langue en cours par défaut), sinon `fallback` (le nom du
 *  catalogue). */
export function translatedIndicatorNames(kind: IndicatorKind, fallback: Names & { shortLabel: string }, language: IndicatorLanguage = current): { label: string; shortLabel: string } {
  const t = NAMES[kind]?.[language];
  return { label: t?.label ?? fallback.label, shortLabel: t?.shortLabel ?? fallback.shortLabel };
}

/** « Volume » dans la langue en cours (le panneau du volume n'est pas un indicateur du catalogue). */
export function volumeLabel(language: IndicatorLanguage = current): string {
  return language === "es" ? "Volumen" : "Volume";
}
