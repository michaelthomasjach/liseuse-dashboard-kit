import { ATR } from "technicalindicators";
import { CandleModeIcon, BarModeIcon, LineCloseModeIcon, HeikinAshiModeIcon, RenkoModeIcon, LineBreakModeIcon, TpoModeIcon, VolumeBarModeIcon, ColumnModeIcon, HighLowModeIcon, LineMarkersModeIcon, StepLineModeIcon } from "../../icons";
import type { Candle } from "./interfaces/Candle.interface";
import type { ChartDisplayMode } from "./interfaces/ChartDisplayMode.interface";
import { uiText } from "./uiText";

/** Heikin Ashi keeps a 1:1 index/date correspondence with `data` (unlike Renko/Line Break
 *  below) — each output candle just replaces the OHLC values the regular candle-drawing loop
 *  reads at the same index, so it needs no changes to the index-based scale/zoom/crosshair
 *  machinery that everything else in this file assumes `data` provides. */
export function computeHeikinAshiCandles(data: Candle[]): Candle[] {
  const out: Candle[] = [];
  let prevOpen = 0;
  let prevClose = 0;
  data.forEach((d, i) => {
    const haClose = (d.open + d.high + d.low + d.close) / 4;
    const haOpen = i === 0 ? (d.open + d.close) / 2 : (prevOpen + prevClose) / 2;
    const haHigh = Math.max(d.high, haOpen, haClose);
    const haLow = Math.min(d.low, haOpen, haClose);
    out.push({ ...d, open: haOpen, high: haHigh, low: haLow, close: haClose });
    prevOpen = haOpen;
    prevClose = haClose;
  });
  return out;
}

/** A Renko/Line Break "brick": unlike a candle, it doesn't own a single index — it forms over a
 *  run of source candles, from the one right after the previous brick closed (`startIndex`) to
 *  the one whose close confirmed it (`endIndex`). Rendered as a rectangle spanning exactly that
 *  index range on the existing index-based X scale, so bricks stay perfectly in sync with
 *  zoom/pan/volume/indicators/drawings instead of needing a separate scale of their own — the
 *  tradeoff is that brick width varies with how many source candles it took to form, rather than
 *  the uniform width Renko/Line Break charts have on a dedicated (non-time) axis. */
export interface PriceBrick {
  open: number;
  close: number;
  direction: 1 | -1;
  startIndex: number;
  endIndex: number;
}

/** Brick size = ATR(period) over the whole dataset — the standard, volatility-adaptive way to
 *  size Renko bricks (vs. a fixed price or a % of price, neither of which adapts to how much the
 *  instrument actually moves). Falls back to the plain average true range over however much data
 *  exists when there's not enough of it for the ATR library to warm up (period + 1 candles),
 *  rather than leaving Renko with zero bricks on a short dataset. */
export function computeRenkoBrickSize(data: Candle[], period: number): number {
  if (data.length < 2) return 0;
  const values = ATR.calculate({ period, high: data.map((d) => d.high), low: data.map((d) => d.low), close: data.map((d) => d.close) });
  const last = values.length > 0 ? values[values.length - 1] : undefined;
  if (last && last > 0) return last;
  const trueRanges = data.map((d, i) => {
    const prevClose = i > 0 ? data[i - 1].close : d.close;
    return Math.max(d.high - d.low, Math.abs(d.high - prevClose), Math.abs(d.low - prevClose));
  });
  const avg = trueRanges.reduce((a, b) => a + b, 0) / trueRanges.length;
  return avg > 0 ? avg : 1;
}

/** Réglages Renko de l'utilisateur (onglet Renko des paramètres système, `ChartStyleSettings.renko*`). */
export interface RenkoSettings {
  /** Taille des briques : l'ATR (défaut) ou une taille fixe en prix. */
  boxMode?: "atr" | "fixed";
  /** Période de l'ATR (défaut 14). */
  atrPeriod?: number;
  /** Taille fixe d'une brique, en prix (mode « fixed ») ; absente ou nulle : l'ATR. */
  boxSize?: number;
  /** Prix suivis : la clôture (défaut) ou le plus haut et le plus bas de chaque bougie. */
  source?: "close" | "hl";
}

/** Au plus ce nombre de briques sur l'amplitude de l'historique : une taille fixe minuscule (0,0001 sur une action à
 *  200) ne fige pas le graphique, elle est relevée à amplitude ÷ 5000. */
export const RENKO_MAX_BRICKS_PER_RANGE = 5000;

/** Taille des briques selon les réglages : la taille fixe quand elle est choisie et valide, sinon l'ATR. */
export function resolveRenkoBrickSize(data: Candle[], s: RenkoSettings = {}): number {
  if (data.length === 0) return 0;
  const fixed = s.boxMode === "fixed" && typeof s.boxSize === "number" && Number.isFinite(s.boxSize) && s.boxSize > 0 ? s.boxSize : 0;
  if (fixed > 0) {
    let lo = Infinity;
    let hi = -Infinity;
    for (const d of data) {
      if (d.low < lo) lo = d.low;
      if (d.high > hi) hi = d.high;
    }
    const floor = hi > lo ? (hi - lo) / RENKO_MAX_BRICKS_PER_RANGE : 0;
    return Math.max(fixed, floor);
  }
  return computeRenkoBrickSize(data, Math.max(1, Math.round(s.atrPeriod ?? 14)));
}

/** Renko classique, renversement à deux briques (la règle standard) :
 *  - la première brique se forme dès que le prix s'écarte d'une brique de la clôture de la première bougie ;
 *  - ensuite, une brique dans le même sens dès que le prix dépasse d'une brique le bout de la dernière brique (son
 *    haut si elle monte, son bas si elle baisse) ;
 *  - un renversement exige un mouvement de deux briques depuis ce bout : le prix doit dépasser d'une brique l'autre
 *    côté de la dernière brique (son bas si elle monte). La brique de renversement part de cet autre côté, elle ne
 *    recouvre donc jamais la précédente.
 *  Les niveaux sont des multiples entiers de la taille comptés depuis le point de départ (pas d'erreur d'arrondi
 *  cumulée). Source « hl » : la bougie est lue sur son plus haut et son plus bas, dans l'ordre le plus probable (plus
 *  bas puis plus haut si elle monte, l'inverse si elle baisse) ; « close » : sa clôture seule. Une grande bougie donne
 *  plusieurs briques, chacune finie sur cette bougie.
 *
 *  `startIndex` : la bougie qui suit la fin de la brique précédente ; `endIndex` : celle qui l'a confirmée. */
export function computeRenkoBricks(data: Candle[], brickSize: number, source: "close" | "hl" = "close"): PriceBrick[] {
  if (!(brickSize > 0) || data.length === 0) return [];
  const bricks: PriceBrick[] = [];
  const base = data[0].close;
  const level = (k: number) => base + k * brickSize;
  // Bas et haut de la dernière brique, en nombre de briques depuis `base` (0 et 0 avant la première).
  let lowK = 0;
  let highK = 0;
  let startIndex = 0;
  const feed = (price: number, i: number) => {
    for (;;) {
      if (price >= level(highK + 1)) {
        bricks.push({ open: level(highK), close: level(highK + 1), direction: 1, startIndex, endIndex: i });
        lowK = highK;
        highK += 1;
      } else if (price <= level(lowK - 1)) {
        bricks.push({ open: level(lowK), close: level(lowK - 1), direction: -1, startIndex, endIndex: i });
        highK = lowK;
        lowK -= 1;
      } else return;
      startIndex = i;
    }
  };
  for (let i = 1; i < data.length; i++) {
    const d = data[i];
    if (source === "hl") {
      if (d.close >= d.open) {
        feed(d.low, i);
        feed(d.high, i);
      } else {
        feed(d.high, i);
        feed(d.low, i);
      }
    } else feed(d.close, i);
  }
  return bricks;
}

/** Line Break à N lignes (« Three Line Break » pour N = 3), règle standard, sur les clôtures :
 *  - la première ligne relie la première clôture à la première clôture différente ;
 *  - une clôture au-delà du bout de la dernière ligne (son haut si elle monte, son bas si elle baisse) ajoute une ligne
 *    dans le même sens, de ce bout jusqu'à la clôture ;
 *  - renversement seulement quand la clôture dépasse l'extrême des N dernières lignes (toutes, quel que soit leur
 *    sens ; toutes celles qui existent s'il y en a moins de N) : sous leur plus bas en hausse, au-dessus de leur plus
 *    haut en baisse. La ligne de renversement part de l'autre bout de la dernière ligne (son bas si elle montait) et
 *    va jusqu'à la clôture : elle ne recouvre pas la précédente ;
 *  - une clôture qui ne fait ni l'un ni l'autre n'ajoute rien.
 *
 *  Corrigé : la ligne de renversement partait du bout de la dernière ligne (son haut), recouvrant toute la ligne
 *  précédente ; une première clôture égale à la clôture de départ donnait une ligne de hauteur nulle. */
export function computeLineBreakBricks(data: Candle[], lineCount: number): PriceBrick[] {
  if (data.length < 2) return [];
  const closes = data.map((d) => d.close);
  const lines: PriceBrick[] = [];
  let startIndex = 0;
  for (let i = 1; i < closes.length; i++) {
    const price = closes[i];
    if (lines.length === 0) {
      if (price === closes[0]) continue;
      const direction: 1 | -1 = price > closes[0] ? 1 : -1;
      lines.push({ open: closes[0], close: price, direction, startIndex: 0, endIndex: i });
      startIndex = i;
      continue;
    }
    const last = lines[lines.length - 1];
    const extendsRun = last.direction === 1 ? price > last.close : price < last.close;
    if (extendsRun) {
      lines.push({ open: last.close, close: price, direction: last.direction, startIndex, endIndex: i });
      startIndex = i;
      continue;
    }
    const window = lines.slice(-lineCount);
    const extreme =
      last.direction === 1
        ? Math.min(...window.map((l) => Math.min(l.open, l.close)))
        : Math.max(...window.map((l) => Math.max(l.open, l.close)));
    const reverses = last.direction === 1 ? price < extreme : price > extreme;
    if (reverses) {
      lines.push({ open: last.open, close: price, direction: last.direction === 1 ? -1 : 1, startIndex, endIndex: i });
      startIndex = i;
    }
  }
  return lines;
}

export interface TpoRow {
  priceLow: number;
  priceHigh: number;
}

/** One time block within a session — real TPO letters/numbers, each shown at every price `Row`
 *  (by index into the session's own `rows`) any candle inside this block's own time window
 *  touched. `label` wraps letters back to "A" after "Z" (there's no data-driven upper bound on
 *  how many blocks a long session at a fine `blockMinutes` can produce) — good enough for typical
 *  session/block combinations without needing a second letter tier, and numbers never need to. */
export interface TpoBlock {
  label: string;
  rows: number[];
}

export interface TpoSessionProfile {
  /** Both relative to the `candles` array `computeTPOSessionProfiles` was given, same index space
   *  its own caller's `visibleRange` slice already uses — not absolute indices into the chart's
   *  full `data`. */
  startIndex: number;
  endIndex: number;
  rows: TpoRow[];
  blocks: TpoBlock[];
  pocRow: number;
  vahRow: number;
  valRow: number;
  /** Initial Balance (profil d'une séance) : lignes la plus basse et la plus haute touchées pendant la première heure. */
  ibLowRow?: number;
  ibHighRow?: number;
  /** Lignes touchées par une seule lettre (« single prints »), de bas en haut ; vide pour un profil d'une lettre. */
  singlePrintRows: number[];
}

/** Durée d'un profil TPO. */
export type TpoPeriod = "session" | "week" | "month";

/** Clé de regroupement d'une bougie : même clé, même profil. Semaine : du lundi au dimanche. */
export function tpoPeriodKey(d: Date, period: TpoPeriod): string {
  if (period === "month") return `${d.getFullYear()}-${d.getMonth()}`;
  if (period === "week") {
    const monday = new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7));
    return `w${monday.getFullYear()}-${monday.getMonth()}-${monday.getDate()}`;
  }
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

function tpoBlockLabel(index: number, style: "letters" | "numbers" | "letters52"): string {
  if (style === "numbers") return String(index + 1);
  if (style === "letters52") {
    const all = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
    return all[index % all.length];
  }
  const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  return letters[index % letters.length];
}

// How much time one candle represents, estimated once across the whole slice as the *median*
// gap between consecutive candles (robust to weekend/holiday gaps a plain average would skew).
// Deciding merge-vs-synthesize per candle by comparing it to its own next neighbor *within the
// session* (an earlier version of this) breaks at exactly the case synthesis exists for: a
// session that degenerates to a single candle (the norm once candles are daily-or-coarser, since
// sessions are calendar days) has no next-in-session candle to compare against, and silently
// falls back to "no gap data" — which reads as "finer than a block" and merges instead of
// synthesizes. A single dataset-wide estimate has no such boundary to trip over.
export function nominalCandleMs(candles: Candle[]): number {
  if (candles.length < 2) return 24 * 60 * 60_000;
  const diffs: number[] = [];
  for (let i = 1; i < candles.length; i++) {
    const diff = candles[i].date.getTime() - candles[i - 1].date.getTime();
    if (diff > 0) diffs.push(diff);
  }
  if (diffs.length === 0) return 24 * 60 * 60_000;
  diffs.sort((a, b) => a - b);
  return diffs[Math.floor(diffs.length / 2)];
}

// One candle's own O/H/L/C, turned into `count` synthetic sub-blocks tracing a plausible
// intrabar path — real TPO needs real intrabar data to know which of a session's own time blocks
// actually touched which price, not available here (see computeTPOSessionProfiles' own doc), so
// this instead assumes a bullish candle moved Open -> Low -> High -> Close (dipped, then rallied)
// and a bearish one Open -> High -> Low -> Close (the mirror image) — the same "4-price" shape
// several other OHLC-only reconstruction techniques already assume, split into `count` equal-time
// steps along that path. Each block touches every row between its own start/end price on the
// path, so a block near a turning point (the low or high) naturally spans more rows than one in a
// flat stretch — texture a uniform per-row split wouldn't have.
function tpoSyntheticBlocks(candle: Candle, count: number, rowOf: (price: number) => number): Set<number>[] {
  if (count <= 1) {
    const rows = new Set<number>();
    for (let r = rowOf(candle.low); r <= rowOf(candle.high); r++) rows.add(r);
    return [rows];
  }
  const bullish = candle.close >= candle.open;
  const path = bullish ? [candle.open, candle.low, candle.high, candle.close] : [candle.open, candle.high, candle.low, candle.close];
  const priceAt = (t: number) => {
    const segT = Math.min(0.999999, Math.max(0, t)) * 3;
    const seg = Math.min(2, Math.floor(segT));
    return path[seg] + (path[seg + 1] - path[seg]) * (segT - seg);
  };
  const blocks: Set<number>[] = [];
  for (let i = 0; i < count; i++) {
    const pStart = priceAt(i / count);
    const pEnd = priceAt((i + 1) / count);
    const rows = new Set<number>();
    for (let r = rowOf(Math.min(pStart, pEnd)); r <= rowOf(Math.max(pStart, pEnd)); r++) rows.add(r);
    blocks.push(rows);
  }
  return blocks;
}

/** Séance de cotation d'un symbole pour le TPO : heures locales de la place dans son fuseau (même forme que la
 *  `MarketSession` de la barre d'état). `open` ≥ `close` : séance de nuit, qui commence la veille (devises 17:00 →
 *  17:00 New York, contrats à terme 18:00 → 17:00). `alwaysOpen` : 24 h, de minuit à minuit dans le fuseau. */
export interface TpoTradingSession {
  timeZone: string;
  open: string;
  close: string;
  alwaysOpen?: boolean;
}

/** Durée de l'Initial Balance : la première heure de la séance (2 lettres de 30 min). */
export const TPO_INITIAL_BALANCE_MINUTES = 60;

const tpoFormatters = new Map<string, Intl.DateTimeFormat>();
const tpoOffsets = new Map<string, number>();
/** Décalage du fuseau sur UTC à l'instant `t`, en minutes ; mis en cache par heure (les changements d'heure tombent sur
 *  une heure ronde en UTC). */
export function tpoZoneOffsetMinutes(t: number, timeZone: string): number {
  const hour = Math.floor(t / 3_600_000);
  const key = `${timeZone}|${hour}`;
  const cached = tpoOffsets.get(key);
  if (cached !== undefined) return cached;
  let f = tpoFormatters.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat("en-US", { timeZone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
    tpoFormatters.set(timeZone, f);
  }
  const at = hour * 3_600_000;
  const parts = f.formatToParts(new Date(at));
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  const off = Math.round((Date.UTC(get("year"), get("month") - 1, get("day"), get("hour") % 24, get("minute")) - at) / 60_000);
  if (tpoOffsets.size > 50_000) tpoOffsets.clear();
  tpoOffsets.set(key, off);
  return off;
}

function hhmmMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return Math.max(0, Math.min(1440, (h || 0) * 60 + (m || 0)));
}

/** Ouverture et durée de la séance, en minutes (24 h en continu ; une séance de nuit passe minuit). */
export function tpoSessionSpan(session: TpoTradingSession): { openMin: number; lengthMin: number; overnight: boolean } {
  if (session.alwaysOpen) return { openMin: 0, lengthMin: 1440, overnight: false };
  const openMin = hhmmMinutes(session.open);
  const closeMin = hhmmMinutes(session.close);
  const overnight = closeMin <= openMin;
  return { openMin, lengthMin: overnight ? 1440 - openMin + closeMin : closeMin - openMin, overnight };
}

/**
 * Place d'une bougie dans les séances du symbole : le jour de bourse auquel elle appartient (en jours depuis le
 * 1er janvier 1970, date locale de la place ; pour une séance de nuit, le lendemain de son ouverture), la minute de la
 * séance à laquelle elle commence, et si elle recouvre la séance régulière. Une bougie de 9:00 à 10:00 recouvre une
 * séance ouverte à 9:30 : elle compte, à partir de la première lettre.
 */
export function tpoSessionSlot(t: number, candleMinutes: number, session: TpoTradingSession): { day: number; minuteInSession: number; inSession: boolean } {
  const local = t + tpoZoneOffsetMinutes(t, session.timeZone) * 60_000;
  const localDay = Math.floor(local / 86_400_000);
  const minute = Math.floor((local - localDay * 86_400_000) / 60_000);
  const { openMin, lengthMin, overnight } = tpoSessionSpan(session);
  const len = Math.max(1, candleMinutes);
  if (overnight) {
    const day = minute >= openMin ? localDay + 1 : localDay;
    const minuteInSession = minute >= openMin ? minute - openMin : minute + 1440 - openMin;
    return { day, minuteInSession, inSession: minuteInSession < lengthMin || minuteInSession + len > 1440 };
  }
  const minuteInSession = minute - openMin;
  return { day: localDay, minuteInSession: Math.max(0, minuteInSession), inSession: minuteInSession < lengthMin && minuteInSession + len > 0 };
}

/** Clé de profil d'un jour de bourse (jours depuis 1970, date locale de la place) : jour, semaine (lundi) ou mois. */
function tpoDayKey(day: number, period: TpoPeriod): string {
  const d = new Date(day * 86_400_000);
  if (period === "month") return `${d.getUTCFullYear()}-${d.getUTCMonth()}`;
  if (period === "week") return `w${day - ((d.getUTCDay() + 6) % 7)}`;
  return `d${day}`;
}

/** Clé du profil TPO d'une bougie (même clé, même profil), ou null hors séance. Sans séance, ou pour des bougies d'un
 *  jour et plus : jour calendaire, semaine ou mois du navigateur (`tpoPeriodKey`). */
export function tpoProfileKey(date: Date, candleMinutes: number, period: TpoPeriod, session?: TpoTradingSession | null): string | null {
  if (!session || candleMinutes >= 20 * 60) return tpoPeriodKey(date, period);
  const s = tpoSessionSlot(date.getTime(), candleMinutes, session);
  return s.inSession ? tpoDayKey(s.day, period) : null;
}

/** "Time Price Opportunities" (Market Profile) : chaque profil couvre une séance de cotation du symbole (ou une
 *  semaine, un mois), découpée en tranches de `blockMinutes` comptées depuis l'ouverture de la séance ; chaque tranche
 *  porte sa lettre (A pour la première, B pour la suivante…) sur toutes les lignes de prix touchées pendant ce temps.
 *
 *  Séance (`options.session`) : heures de cotation de la place dans son fuseau — séance régulière d'une action,
 *  24 h pour une cryptomonnaie, 17:00 → 17:00 New York pour une devise. Une bougie hors séance n'entre dans aucun
 *  profil. Sans séance : un profil par jour calendaire (heure du navigateur), la première lettre à la première bougie.
 *
 *  Bougies plus fines qu'une tranche : regroupées dans la tranche où elles commencent. Bougies plus longues (dont les
 *  bougies d'un jour) : chacune est découpée en autant de lettres que sa durée de cotation contient de tranches (la
 *  séance entière pour une bougie d'un jour), le long d'un chemin supposé (voir `tpoSyntheticBlocks`) — une
 *  approximation, faute de données intrajournalières.
 *
 *  Lignes : `rowCount` sur l'étendue du profil, ou une hauteur fixe `options.rowSize` commune à tous. POC : la ligne
 *  la plus touchée (la plus basse à égalité) ; zone de valeur : depuis le POC, une ligne à la fois du côté le plus
 *  touché (le haut à égalité), jusqu'à `valueAreaFraction` des touches. Initial Balance (profils d'une séance) : les
 *  lignes touchées pendant la première heure. Single prints : les lignes touchées par une seule lettre (profil d'au
 *  moins deux lettres). */
export function computeTPOSessionProfiles(
  candles: Candle[],
  rowCount: number,
  blockMinutes: number,
  labelStyle: "letters" | "numbers" | "letters52",
  valueAreaFraction: number,
  /** Durée d'un profil (séance, semaine, mois), hauteur de ligne fixe en prix (la même pour tous les profils, alignés
   *  sur une grille commune), et séance de cotation du symbole. Absent : un profil par jour calendaire, `rowCount`
   *  lignes chacun. */
  options?: { period?: TpoPeriod; rowSize?: number; session?: TpoTradingSession | null; initialBalanceMinutes?: number }
): TpoSessionProfile[] {
  if (candles.length === 0) return [];
  const period = options?.period ?? "session";
  const session = options?.session ?? null;
  const fixedRow = options?.rowSize && options.rowSize > 0 ? options.rowSize : 0;
  const blockMin = Math.max(1, blockMinutes);
  const blockMs = blockMin * 60_000;
  const candleMs = nominalCandleMs(candles);
  const candleMin = candleMs / 60_000;
  const coarse = candleMs >= 20 * 3_600_000;
  const sessionLength = session ? tpoSessionSpan(session).lengthMin : 1440;
  const ibBlocks = Math.max(1, Math.round((options?.initialBalanceMinutes ?? TPO_INITIAL_BALANCE_MINUTES) / blockMin));

  // Chaque bougie : sa clé de profil, son jour de bourse et sa première tranche ; null hors séance.
  type Slot = { key: string; day: number; block: number };
  const firstOfDay = new Map<string, number>();
  const slots: (Slot | null)[] = candles.map((c) => {
    const t = c.date.getTime();
    if (coarse || !session) {
      if (coarse) return { key: tpoPeriodKey(c.date, period), day: 0, block: 0 };
      // Jour calendaire du navigateur, numéroté pour trier les tranches d'une semaine ou d'un mois.
      const day = Math.round(Date.UTC(c.date.getFullYear(), c.date.getMonth(), c.date.getDate()) / 86_400_000);
      const dayKey = String(day);
      if (!firstOfDay.has(dayKey)) firstOfDay.set(dayKey, t);
      return { key: tpoPeriodKey(c.date, period), day, block: Math.floor((t - firstOfDay.get(dayKey)!) / blockMs) };
    }
    const s = tpoSessionSlot(t, candleMin, session);
    if (!s.inSession) return null;
    return { key: tpoDayKey(s.day, period), day: s.day, block: Math.floor(s.minuteInSession / blockMin) };
  });

  // Bougies d'un jour ou plus : lettres de la séance entière (5 jours de bourse sur 7 pour une séance régulière).
  const coarseCount = () => {
    const days = candleMs < 1.5 * 86_400_000 ? 1 : (candleMs / 86_400_000) * (session && !session.alwaysOpen ? 5 / 7 : 1);
    return Math.max(1, Math.min(2000, Math.round((days * sessionLength) / blockMin)));
  };
  const subBlocks = coarse ? coarseCount() : candleMs > blockMs ? Math.max(1, Math.round(candleMs / blockMs)) : 1;

  const profiles: TpoSessionProfile[] = [];
  let i = 0;
  while (i < candles.length) {
    if (!slots[i]) {
      i++;
      continue;
    }
    const key = slots[i]!.key;
    const members: number[] = [];
    let j = i;
    while (j < candles.length && (!slots[j] || slots[j]!.key === key)) {
      if (slots[j]) members.push(j);
      j++;
    }
    i = j;
    const startIndex = members[0];
    const endIndex = members[members.length - 1];

    let lo = Infinity;
    let hi = -Infinity;
    for (const k of members) {
      lo = Math.min(lo, candles[k].low);
      hi = Math.max(hi, candles[k].high);
    }
    let rows = Math.max(1, rowCount);
    if (fixedRow > 0 && hi >= lo) {
      lo = Math.floor(lo / fixedRow) * fixedRow;
      hi = Math.max(lo + fixedRow, Math.ceil(hi / fixedRow) * fixedRow);
      rows = Math.max(1, Math.round((hi - lo) / fixedRow));
    }
    if (!(hi > lo)) continue;
    const rowSize = (hi - lo) / rows;
    const rowOf = (price: number) => Math.min(rows - 1, Math.max(0, Math.floor((price - lo) / rowSize)));

    // Tranches de ce profil, par jour de bourse puis par numéro de tranche depuis l'ouverture.
    const byBlock = new Map<string, { day: number; index: number; rows: Set<number> }>();
    const add = (day: number, index: number, set: Set<number>) => {
      const id = `${day}:${index}`;
      let b = byBlock.get(id);
      if (!b) byBlock.set(id, (b = { day, index, rows: new Set() }));
      for (const r of set) b.rows.add(r);
    };
    let coarseDay = 0;
    for (const k of members) {
      const c = candles[k];
      const slot = slots[k]!;
      // Une bougie d'un jour ou plus est sa propre séance : ses lettres repartent de A.
      const day = coarse ? coarseDay++ : slot.day;
      if (subBlocks <= 1) {
        const set = new Set<number>();
        for (let r = rowOf(c.low); r <= rowOf(c.high); r++) set.add(r);
        add(day, slot.block, set);
      } else tpoSyntheticBlocks(c, subBlocks, rowOf).forEach((set, s) => add(day, slot.block + s, set));
    }
    const ordered = [...byBlock.values()].sort((a, b) => a.day - b.day || a.index - b.index);
    const blocks: TpoBlock[] = ordered.map((b) => ({ label: tpoBlockLabel(b.index, labelStyle), rows: Array.from(b.rows).sort((x, y) => x - y) }));

    const touchCounts: number[] = new Array(rows).fill(0);
    for (const block of blocks) for (const r of block.rows) touchCounts[r]++;
    const total = touchCounts.reduce((a, b) => a + b, 0);
    if (total === 0) continue;
    let pocRow = 0;
    for (let r = 1; r < rows; r++) if (touchCounts[r] > touchCounts[pocRow]) pocRow = r;
    let areaLow = pocRow;
    let areaHigh = pocRow;
    let areaSum = touchCounts[pocRow];
    while (areaSum / total < valueAreaFraction && (areaLow > 0 || areaHigh < rows - 1)) {
      const below = areaLow > 0 ? touchCounts[areaLow - 1] : -1;
      const above = areaHigh < rows - 1 ? touchCounts[areaHigh + 1] : -1;
      if (above >= below) areaSum += touchCounts[++areaHigh];
      else areaSum += touchCounts[--areaLow];
    }
    const profile: TpoSessionProfile = {
      startIndex,
      endIndex,
      rows: Array.from({ length: rows }, (_, r) => ({ priceLow: lo + r * rowSize, priceHigh: lo + (r + 1) * rowSize })),
      blocks,
      pocRow,
      vahRow: areaHigh,
      valRow: areaLow,
      singlePrintRows: blocks.length >= 2 ? touchCounts.flatMap((n, r) => (n === 1 ? [r] : [])) : [],
    };
    if (period === "session") {
      const ib = ordered.filter((b) => b.index < ibBlocks).flatMap((b) => [...b.rows]);
      if (ib.length > 0) {
        profile.ibLowRow = Math.min(...ib);
        profile.ibHighRow = Math.max(...ib);
      }
    }
    profiles.push(profile);
  }
  return profiles;
}

export interface ChartDisplayModeDef {
  mode: ChartDisplayMode;
  label: string;
  icon: typeof CandleModeIcon;
}

/** Modes d'affichage, libellés dans la langue de l'interface au moment de la lecture (`label` est un accesseur). */
export const CHART_DISPLAY_MODES: ChartDisplayModeDef[] = [
  { mode: "candle", get label() { return uiText("Bougies", "Candles", "Velas"); }, icon: CandleModeIcon },
  // Right after candles, because it is the same four numbers drawn differently — and before the
  // modes that change what a bar *is* (Heikin Ashi averages them, Renko and Line Break drop time
  // altogether).
  { mode: "bar", get label() { return uiText("Barres", "Bars", "Barras"); }, icon: BarModeIcon },
  { mode: "line", get label() { return uiText("Ligne de clôture", "Line (close)", "Línea de cierre"); }, icon: LineCloseModeIcon },
  { mode: "lineMarkers", get label() { return uiText("Ligne avec marqueurs", "Line with markers", "Línea con marcadores"); }, icon: LineMarkersModeIcon },
  { mode: "stepLine", get label() { return uiText("Ligne en escalier", "Step line", "Línea escalonada"); }, icon: StepLineModeIcon },
  { mode: "column", get label() { return uiText("Colonnes", "Columns", "Columnas"); }, icon: ColumnModeIcon },
  { mode: "highLow", get label() { return uiText("Haut-bas", "High-low", "Máximo-mínimo"); }, icon: HighLowModeIcon },
  { mode: "volumeBar", get label() { return uiText("Barres de volume", "Volume candles", "Velas de volumen"); }, icon: VolumeBarModeIcon },
  { mode: "heikinAshi", label: "Heikin Ashi", icon: HeikinAshiModeIcon },
  { mode: "renko", label: "Renko", icon: RenkoModeIcon },
  { mode: "lineBreak", label: "Line Break", icon: LineBreakModeIcon },
  // Market Profile : la série de prix dessinée en profils de lettres, un par séance (voir drawTpoChart).
  { mode: "tpo", label: "TPO (Time Price Opportunity)", icon: TpoModeIcon },
];
