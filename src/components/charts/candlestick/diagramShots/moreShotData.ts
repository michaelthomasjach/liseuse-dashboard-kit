import type { Candle } from "../interfaces/Candle.interface";
import type { CandlestickChartProps } from "../interfaces/CandlestickChartProps.interface";
import { PROP_SHOT_DATA } from "../propShots/propShotData";

/** Les séries propres à quelques captures d'indicateurs : « Vol. jour ATR » (niveaux du jour sur un graphique horaire),
 *  « Calculateur tendance MTF » (une rangée par UT, chacune calculée sur ses propres bougies, prop `timeframeCandles`),
 *  « Détection de range » (tendances séparées par des ranges calmes) et « Détection de bougies » (assez peu de bougies
 *  pour que chaque figure porte son étiquette plutôt qu'un simple point).
 *
 *  Même règle que les autres captures : graine fixe, date de fin fixe (le vendredi 28 juin 2024 de `PROP_SHOT_DATA`),
 *  pour des images versionnées qui ne bougent pas d'un passage à l'autre. */

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const r2 = (v: number) => Math.round(v * 100) / 100;

/** Une marche à graine fixe sur des dates données : dérive `drift(t)` (t de 0 à 1) plus un bruit de `noise`. */
function walk(seed: number, dates: Date[], start: number, drift: (t: number) => number, noise: number): Candle[] {
  const rand = mulberry32(seed);
  const out: Candle[] = [];
  let close = start;
  const n = dates.length;
  for (let i = 0; i < n; i++) {
    const open = close;
    close = open * (1 + drift(n > 1 ? i / (n - 1) : 1) + (rand() - 0.5) * 2 * noise);
    const span = Math.max(open, close) * noise * 0.9;
    out.push({
      date: dates[i],
      open: r2(open),
      high: r2(Math.max(open, close) + rand() * span),
      low: r2(Math.min(open, close) - rand() * span),
      close: r2(close),
      volume: Math.round(40_000 + rand() * 120_000),
    });
  }
  return out;
}

/** Les jours ouvrés qui finissent le 28 juin 2024, plus anciens d'abord. */
function weekdays(count: number): Date[] {
  const days: Date[] = [];
  const d = new Date(2024, 5, 28);
  while (days.length < count) {
    const wd = d.getDay();
    if (wd !== 0 && wd !== 6) days.unshift(new Date(d));
    d.setDate(d.getDate() - 1);
  }
  return days;
}

/** Séance de 9 h à 17 h (heure locale), une bougie par heure : huit bougies par jour. */
const SESSION_HOURS = [9, 10, 11, 12, 13, 14, 15, 16];

/** Quarante séances horaires : une montée, un repli, puis la reprise. Le graphique n'en montre que les dernières ;
 *  les plus anciennes forment les jours dont l'ATR 9 et sa SMA 14 ont besoin. */
const INTRADAY_ALL: Candle[] = (() => {
  const dates = weekdays(40).flatMap((day) => SESSION_HOURS.map((h) => new Date(day.getFullYear(), day.getMonth(), day.getDate(), h)));
  return walk(83, dates, 100, (t) => 0.0009 * Math.sin(t * 9), 0.0045);
})();

/** Jours formés à partir des bougies horaires (ouverture de la première, clôture de la dernière). */
function toDaily(hourly: Candle[]): Candle[] {
  const byDay = new Map<string, Candle[]>();
  for (const c of hourly) {
    const k = c.date.toDateString();
    byDay.set(k, [...(byDay.get(k) ?? []), c]);
  }
  return [...byDay.values()].map((cs) => ({
    date: new Date(cs[0].date.getFullYear(), cs[0].date.getMonth(), cs[0].date.getDate()),
    open: cs[0].open,
    high: Math.max(...cs.map((c) => c.high)),
    low: Math.min(...cs.map((c) => c.low)),
    close: cs[cs.length - 1].close,
    volume: cs.reduce((s, c) => s + (c.volume ?? 0), 0),
  }));
}

/** Les sept dernières séances horaires : assez pour voir les niveaux changer d'un jour à l'autre. */
const VOL_DAYS = 7;
export const SHOT_EXPECTED_VOLATILITY_PROPS: Partial<CandlestickChartProps> = {
  data: INTRADAY_ALL.slice(-VOL_DAYS * SESSION_HOURS.length),
  dailyCandles: toDaily(INTRADAY_ALL),
  timeframeCandles: { "1h": INTRADAY_ALL, "1d": toDaily(INTRADAY_ALL) },
};
export const SHOT_EXPECTED_VOLATILITY_SESSIONS = VOL_DAYS;

/** Durée de chaque UT du calculateur, en minutes. */
const TF_MINUTES = {
  "1m": 1, "2m": 2, "3m": 3, "5m": 5, "10m": 10, "15m": 15, "30m": 30, "45m": 45,
  "1h": 60, "4h": 240, "1d": 1440, "1w": 10080,
} as const;
type Tf = keyof typeof TF_MINUTES;

/** Pente propre à chaque UT, pour un tableau qui se lit : les UT longues montent, les plus courtes corrigent, quelques
 *  UT intermédiaires hésitent — la contre-tendance et le consensus ont alors quelque chose à dire. */
const TF_DRIFT: Record<Tf, (t: number) => number> = {
  "1m": (t) => (t < 0.75 ? 0.0004 : -0.0012),
  "2m": (t) => (t < 0.7 ? 0.0005 : -0.0011),
  "3m": (t) => (t < 0.8 ? 0.0004 : -0.0010),
  "5m": (t) => 0.0006 * Math.sin(t * 7),
  "10m": (t) => 0.0007 * Math.sin(t * 5 + 1),
  "15m": (t) => (t < 0.85 ? 0.0008 : -0.0006),
  "30m": () => 0.0007,
  "45m": (t) => 0.0006 * Math.cos(t * 4),
  "1h": () => 0.0009,
  "4h": () => 0.0012,
  "1d": () => 0.0016,
  "1w": () => 0.004,
};

/** 400 bougies par UT, dont la dernière finit le 28 juin 2024 à 17 h. */
export const SHOT_TREND_CALC_CANDLES: Partial<Record<Tf, Candle[]>> = Object.fromEntries(
  (Object.keys(TF_MINUTES) as Tf[]).map((tf, k) => {
    const step = TF_MINUTES[tf] * 60_000;
    const end = new Date(2024, 5, 28, 17).getTime();
    const dates = Array.from({ length: 400 }, (_, i) => new Date(end - (399 - i) * step));
    const noise = 0.0015 * Math.sqrt(TF_MINUTES[tf] / 5);
    return [tf, walk(101 + k * 7, dates, 100, TF_DRIFT[tf], Math.min(noise, 0.02))];
  }),
);

/** Une hausse, un range serré au volume qui s'éteint, une baisse, puis un second range : ce que la détection guette
 *  (CHOP élevé, volatilité contractée, volume en repli) y est franc, et chaque zone se referme sur une cassure. */
export const SHOT_RANGE_DETECTION_DATA: Candle[] = (() => {
  const rand = mulberry32(97);
  const n = PROP_SHOT_DATA.length;
  const phase = (t: number) => (t < 0.28 ? "up" : t < 0.55 ? "range" : t < 0.75 ? "down" : "range");
  const out: Candle[] = [];
  let close = 80;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const p = phase(t);
    const open = close;
    const drift = p === "up" ? 0.009 : p === "down" ? -0.008 : 0;
    const noise = p === "range" ? 0.006 : 0.012;
    // Dans un range, un rappel vers le milieu de la zone garde le prix entre ses bornes.
    const anchor = p === "range" ? (t < 0.6 ? 112 : 96) : open;
    close = open * (1 + drift + (rand() - 0.5) * 2 * noise) + (anchor - open) * 0.15;
    const span = Math.max(open, close) * noise * 0.8;
    out.push({
      date: PROP_SHOT_DATA[i].date,
      open: r2(open),
      high: r2(Math.max(open, close) + rand() * span),
      low: r2(Math.min(open, close) - rand() * span),
      close: r2(close),
      volume: Math.round((p === "range" ? 50_000 : 160_000) + rand() * 60_000),
    });
  }
  return out;
})();

/** Les 64 dernières bougies de la série commune : à cette largeur chaque figure porte son étiquette. */
export const SHOT_CANDLE_DETECTION_DATA: Candle[] = PROP_SHOT_DATA.slice(-64);
