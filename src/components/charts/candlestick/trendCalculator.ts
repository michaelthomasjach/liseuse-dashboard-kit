import type { Candle } from "./interfaces/Candle.interface";

/*
 * « Calculateur tendance MTF » : port du script Pine « Calculateur tendance MTF - V15.68 ».
 *
 * Pour chaque unité de temps (1 min → 1 semaine), le calcul part de SES PROPRES bougies (prop `timeframeCandles` du
 * graphique), et non de celles du graphique : le tableau est le même quelle que soit l'échelle affichée. Chaque unité
 * est parcourue bougie par bougie, comme Pine (variables `var`, historiques des tendances terminées), et on garde
 * l'état de la dernière bougie (ou de l'avant-dernière, clôturée, avec l'option anti-repaint pour les unités plus
 * larges que le graphique).
 *
 * Valeur manquante = NaN (le `na` de Pine). Rien ici ne dépend de React : le rendu est dans
 * components/TrendCalculatorPane.tsx.
 */

export type TrendCalcTimeframe = "1m" | "2m" | "3m" | "5m" | "10m" | "15m" | "30m" | "45m" | "1h" | "2h" | "3h" | "4h" | "1d" | "1w";

/** Rangées du tableau, dans l'ordre du script (sans les UT en secondes, que l'application n'a pas). Le 2 h et le 3 h
 *  n'en font pas partie : le consensus « toutes UT » et la contre-tendance restent ceux du script. */
export const TREND_CALC_TIMEFRAMES: TrendCalcTimeframe[] = ["1m", "2m", "3m", "5m", "10m", "15m", "30m", "45m", "1h", "4h", "1d", "1w"];
/** Toutes les unités de temps connues, dans l'ordre (rangées du tableau plus 2 h et 3 h) : sources de « Confluence des
 *  niveaux », bougies d'autres unités (`timeframeCandles`), calage de la durée d'une bougie. */
export const CANDLE_TIMEFRAMES: TrendCalcTimeframe[] = ["1m", "2m", "3m", "5m", "10m", "15m", "30m", "45m", "1h", "2h", "3h", "4h", "1d", "1w"];
/** UT courtes du consensus « 1mn/30mn » (UT 1, 1b, 1c, 2, 3, 4, 5 du script). */
export const TREND_CALC_SHORT: TrendCalcTimeframe[] = ["1m", "2m", "3m", "5m", "10m", "15m", "30m"];

export const TREND_CALC_TF_SECONDS: Record<TrendCalcTimeframe, number> = {
  "1m": 60, "2m": 120, "3m": 180, "5m": 300, "10m": 600, "15m": 900, "30m": 1800, "45m": 2700,
  "1h": 3600, "2h": 7200, "3h": 10800, "4h": 14400, "1d": 86400, "1w": 604800,
};

export type RsiMaType = "SMA" | "EMA" | "SMMA (RMA)" | "WMA" | "VWMA";
export type TrendFilter = "Non" | "MM1 / MM2 (court terme)" | "MM3 / MM4 (moyen terme)" | "MM4 / MM5 (long terme)" | "Les 3 alignees";

export interface TrendCalcSettings {
  // Affichage rapide
  txtSize: "Tres petit" | "Petit" | "Normal" | "Grand";
  trFilt: TrendFilter;
  // Calcul RSI
  rsiLen: number;
  smaLen: number;
  smaLen2: number;
  maType: RsiMaType;
  src: "close" | "open" | "high" | "low" | "hl2" | "hlc3" | "ohlc4";
  lvl: number;
  useClosedHTF: boolean;
  // Pente
  riseLen: number;
  mirrorSell: boolean;
  // MACD
  showMacd: boolean;
  fastLen: number;
  slowLen: number;
  sigLenM: number;
  riseLenM: number;
  // Moyennes mobiles
  showMa: boolean;
  maT1: "SMA" | "EMA"; maL1: number;
  maT2: "SMA" | "EMA"; maL2: number;
  maT3: "SMA" | "EMA"; maL3: number;
  maT4: "SMA" | "EMA"; maL4: number;
  maT5: "SMA" | "EMA"; maL5: number;
  // Supertrend
  showSt: boolean;
  stFactor: number;
  stAtrLen: number;
  stAvgLen: number;
  stProbLen: number;
  // 3 Line Break
  showLb: boolean;
  lbAvgLen: number;
  lbView: "Simple" | "Detaille";
  /** Présentation du tableau : carte de chaleur avec verdicts (« visual ») ou tableau chiffré (« detail »). */
  view: "visual" | "detail";
  lbProbLen: number;
  // ATR
  showAmp: boolean;
  atrLen: number;
  showAtrMa: boolean;
  atrMaLen: number;
  riseLenA: number;
  showClose: boolean;
  // Score
  showScore: boolean;
  wPenteRsi: number;
  wSigRsi: number;
  wPenteMac: number;
  wSigMac: number;
  wSt: number;
  wLb: number;
  dynWeight: boolean;
  dynK: number;
  dynRsi: boolean;
  kRsiDist: number;
  kRsiGap: number;
  rsiIncoh: number;
  dynMacd: boolean;
  kMacDist: number;
  kMacGap: number;
  macIncoh: number;
  dynLbAvg: boolean;
  kLbAvg: number;
  dynLbPts: boolean;
  kLbPts: number;
  // Contre-tendance
  showCt: boolean;
  ctMin: number;
  wCtH: number;
  wCtM: number;
  wCtR: number;
  // Tableau
  compact: boolean;
  showGrp: boolean;
  // Clignotement
  showBlink: boolean;
  blinkMin: number;
  blinkMax: number;
}

export const TREND_CALC_DEFAULTS: TrendCalcSettings = {
  txtSize: "Petit",
  trFilt: "Non",
  rsiLen: 14,
  smaLen: 14,
  smaLen2: 4,
  maType: "SMA",
  src: "close",
  lvl: 50,
  useClosedHTF: true,
  riseLen: 1,
  mirrorSell: true,
  showMacd: true,
  fastLen: 12,
  slowLen: 26,
  sigLenM: 9,
  riseLenM: 1,
  showMa: true,
  maT1: "EMA", maL1: 13,
  maT2: "SMA", maL2: 20,
  maT3: "EMA", maL3: 50,
  maT4: "SMA", maL4: 100,
  maT5: "SMA", maL5: 200,
  showSt: true,
  stFactor: 3,
  stAtrLen: 10,
  stAvgLen: 20,
  stProbLen: 1000,
  showLb: true,
  lbAvgLen: 20,
  lbView: "Simple",
  view: "visual",
  lbProbLen: 1000,
  showAmp: true,
  atrLen: 14,
  showAtrMa: true,
  atrMaLen: 14,
  riseLenA: 1,
  showClose: true,
  showScore: true,
  wPenteRsi: 1,
  wSigRsi: 2,
  wPenteMac: 1,
  wSigMac: 2,
  wSt: 2,
  wLb: 2,
  dynWeight: true,
  dynK: 1,
  dynRsi: true,
  kRsiDist: 10,
  kRsiGap: 5,
  rsiIncoh: 0.5,
  dynMacd: true,
  kMacDist: 0.5,
  kMacGap: 0.2,
  macIncoh: 0.5,
  dynLbAvg: true,
  kLbAvg: 1,
  dynLbPts: true,
  kLbPts: 1,
  showCt: true,
  ctMin: 10,
  wCtH: 0.6,
  wCtM: 0.25,
  wCtR: 0.15,
  compact: true,
  showGrp: true,
  showBlink: true,
  blinkMin: 0.5,
  blinkMax: 10,
};

export function resolveTrendCalcSettings(partial: Partial<TrendCalcSettings> | undefined): TrendCalcSettings {
  return { ...TREND_CALC_DEFAULTS, ...(partial ?? {}) };
}

// ------------------------------------------------------------------------------------------------------------------
// Séries (équivalents des fonctions ta.* de Pine ; NaN = na)
// ------------------------------------------------------------------------------------------------------------------

const isNa = (v: number) => Number.isNaN(v);

export function sma(src: number[], len: number): number[] {
  const out = new Array<number>(src.length).fill(NaN);
  let sum = 0;
  let nas = 0;
  for (let i = 0; i < src.length; i++) {
    const v = src[i];
    if (isNa(v)) nas++;
    else sum += v;
    if (i >= len) {
      const o = src[i - len];
      if (isNa(o)) nas--;
      else sum -= o;
    }
    if (i >= len - 1 && nas === 0) out[i] = sum / len;
  }
  return out;
}

/** ta.ema / ta.rma : amorcées par la moyenne simple des `len` premières valeurs, comme Pine. */
function expSmooth(src: number[], len: number, alpha: number): number[] {
  const seed = sma(src, len);
  const out = new Array<number>(src.length).fill(NaN);
  let prev = NaN;
  for (let i = 0; i < src.length; i++) {
    prev = isNa(prev) ? seed[i] : alpha * src[i] + (1 - alpha) * prev;
    out[i] = prev;
  }
  return out;
}
export const ema = (src: number[], len: number) => expSmooth(src, len, 2 / (len + 1));
export const rma = (src: number[], len: number) => expSmooth(src, len, 1 / len);

export function wma(src: number[], len: number): number[] {
  const out = new Array<number>(src.length).fill(NaN);
  const norm = (len * (len + 1)) / 2;
  for (let i = len - 1; i < src.length; i++) {
    let s = 0;
    let ok = true;
    for (let k = 0; k < len; k++) {
      const v = src[i - k];
      if (isNa(v)) { ok = false; break; }
      s += v * (len - k);
    }
    if (ok) out[i] = s / norm;
  }
  return out;
}

export function vwma(src: number[], vol: number[], len: number): number[] {
  const num = sma(src.map((v, i) => v * vol[i]), len);
  const den = sma(vol, len);
  return num.map((v, i) => v / den[i]);
}

/** ta.rising(src, len) : la valeur actuelle est supérieure à chacune des `len` précédentes. */
export function rising(src: number[], i: number, len: number): boolean {
  if (i < len || isNa(src[i])) return false;
  for (let k = 1; k <= len; k++) if (isNa(src[i - k]) || !(src[i] > src[i - k])) return false;
  return true;
}
export function falling(src: number[], i: number, len: number): boolean {
  if (i < len || isNa(src[i])) return false;
  for (let k = 1; k <= len; k++) if (isNa(src[i - k]) || !(src[i] < src[i - k])) return false;
  return true;
}

export function rsi(src: number[], len: number): number[] {
  const up = src.map((v, i) => (i === 0 ? NaN : Math.max(v - src[i - 1], 0)));
  const dn = src.map((v, i) => (i === 0 ? NaN : Math.max(src[i - 1] - v, 0)));
  const u = rma(up, len);
  const d = rma(dn, len);
  return u.map((uv, i) => {
    const dv = d[i];
    if (isNa(uv) || isNa(dv)) return NaN;
    return dv === 0 ? 100 : uv === 0 ? 0 : 100 - 100 / (1 + uv / dv);
  });
}

export function atr(c: Candle[], len: number): number[] {
  const tr = c.map((k, i) => (i === 0 ? k.high - k.low : Math.max(k.high - k.low, Math.abs(k.high - c[i - 1].close), Math.abs(k.low - c[i - 1].close))));
  return rma(tr, len);
}

/** ta.supertrend(factor, atrLen) : [ligne, direction] avec direction −1 haussière, +1 baissière (convention Pine). */
export function supertrend(c: Candle[], factor: number, atrLen: number): { line: number[]; dir: number[] } {
  const a = atr(c, atrLen);
  const n = c.length;
  const line = new Array<number>(n).fill(NaN);
  const dir = new Array<number>(n).fill(NaN);
  let pUpper = NaN;
  let pLower = NaN;
  let pSt = NaN;
  for (let i = 0; i < n; i++) {
    const src = (c[i].high + c[i].low) / 2;
    let upper = src + factor * a[i];
    let lower = src - factor * a[i];
    const prevLower = isNa(pLower) ? 0 : pLower;
    const prevUpper = isNa(pUpper) ? 0 : pUpper;
    const prevClose = i > 0 ? c[i - 1].close : NaN;
    lower = lower > prevLower || prevClose < prevLower ? lower : prevLower;
    upper = upper < prevUpper || prevClose > prevUpper ? upper : prevUpper;
    let d: number;
    if (i === 0 || isNa(a[i - 1])) d = 1;
    else if (pSt === prevUpper) d = c[i].close > upper ? -1 : 1;
    else d = c[i].close < lower ? 1 : -1;
    const st = d === -1 ? lower : upper;
    line[i] = st;
    dir[i] = d;
    pUpper = upper;
    pLower = lower;
    pSt = st;
  }
  return { line, dir };
}

// ------------------------------------------------------------------------------------------------------------------
// Historiques des tendances terminées (3LB, Supertrend)
// ------------------------------------------------------------------------------------------------------------------

interface TrHist { a: number[]; d: number[]; p: number[]; wl: number[]; wb: number[] }
const trNew = (): TrHist[] => Array.from({ length: 6 }, () => ({ a: [], d: [], p: [], wl: [], wb: [] }));
const trIdx = (dir: number, reg: number) => (dir === 1 ? 0 : 3) + (reg === 1 ? 1 : reg === -1 ? 2 : 0);
const regDom = (u: number, d: number, n: number) => (u > d && u > n - u - d ? 1 : d > u && d > n - u - d ? -1 : 0);

function trAdd(h: TrHist, a: number, d: number, p: number, cap: number, bar: number) {
  h.a.push(a); h.d.push(d); h.p.push(p);
  if (h.a.length > cap) { h.a.shift(); h.d.shift(); h.p.shift(); }
  h.wl.push(a); h.wb.push(bar);
}

const avg = (xs: number[]) => (xs.length ? xs.reduce((s, v) => s + v, 0) / xs.length : NaN);
export function median(xs: number[]): number {
  if (!xs.length) return NaN;
  const s = [...xs].sort((x, y) => x - y);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

interface TrStats { aAvg: number; aMed: number; dAvg: number; dMed: number; pAvg: number; pMed: number; prob: number; probMed: number }
function trStats(h: TrHist, now: number, win: number, bar: number): TrStats {
  while (h.wb.length > 0 && bar - h.wb[0] > win) { h.wb.shift(); h.wl.shift(); }
  const has = h.a.length > 0;
  const aMed = has ? median(h.a) : NaN;
  const nTot = h.wl.length;
  let nHit = 0;
  let nHitMed = 0;
  for (const v of h.wl) {
    if (v >= now) nHit++;
    if (!isNa(aMed) && v >= aMed) nHitMed++;
  }
  return {
    aAvg: has ? avg(h.a) : NaN, aMed,
    dAvg: has ? avg(h.d) : NaN, dMed: has ? median(h.d) : NaN,
    pAvg: has ? avg(h.p) : NaN, pMed: has ? median(h.p) : NaN,
    prob: nTot > 0 && !isNa(now) ? (nHit / nTot) * 100 : NaN,
    probMed: nTot > 0 && !isNa(aMed) ? (nHitMed / nTot) * 100 : NaN,
  };
}

// ------------------------------------------------------------------------------------------------------------------
// Valeurs d'une unité de temps (UtData du script)
// ------------------------------------------------------------------------------------------------------------------

/** Historique des 2 états précédents distincts (f_hist) : [avant-dernier, dernier], NaN tant qu'il n'y en a pas. */
class StateHist {
  cur = NaN; prev1 = NaN; prev2 = NaN;
  push(st: number) {
    if (isNa(this.cur)) this.cur = st;
    else if (st !== this.cur) { this.prev2 = this.prev1; this.prev1 = this.cur; this.cur = st; }
    return [this.prev2, this.prev1] as const;
  }
}

export interface UtData {
  st: number; d: number; r: number; s: number; sf: number;
  stm: number; dm: number; m: number; ms: number;
  a: number; e: number; er: number;
  sA: number; sB: number; mA: number; mB: number; pA: number; pB: number; qA: number; qB: number;
  sl: number; sd: number; sn: number; sav: number; smd: number; sp: number; spt: number; spav: number; spmd: number;
  ld: number; lc: number; lr: number; la: number; lm: number; lp: number; lq: number;
  bn: number; bav: number; bmd: number; pt: number; pav: number; pmd: number;
  cl: number; am: number; dam: number; uA: number; uB: number;
  mv1: number; mv2: number; mv3: number; mv4: number; mv5: number;
  /** Heure de clôture (ms) de la bougie EN COURS de l'UT (décompte). */
  tc: number;
  /** Faux : pas de données pour cette UT (objet vide du script). */
  ok: boolean;
}

export function emptyUtData(): UtData {
  const nan = NaN;
  return {
    st: nan, d: nan, r: nan, s: nan, sf: nan, stm: nan, dm: nan, m: nan, ms: nan, a: nan, e: nan, er: nan,
    sA: nan, sB: nan, mA: nan, mB: nan, pA: nan, pB: nan, qA: nan, qB: nan,
    sl: nan, sd: nan, sn: nan, sav: nan, smd: nan, sp: nan, spt: nan, spav: nan, spmd: nan,
    ld: nan, lc: nan, lr: nan, la: nan, lm: nan, lp: nan, lq: nan, bn: nan, bav: nan, bmd: nan, pt: nan, pav: nan, pmd: nan,
    cl: nan, am: nan, dam: nan, uA: nan, uB: nan, mv1: nan, mv2: nan, mv3: nan, mv4: nan, mv5: nan, tc: nan, ok: false,
  };
}

function sourceOf(c: Candle, src: TrendCalcSettings["src"]): number {
  switch (src) {
    case "open": return c.open;
    case "high": return c.high;
    case "low": return c.low;
    case "hl2": return (c.high + c.low) / 2;
    case "hlc3": return (c.high + c.low + c.close) / 3;
    case "ohlc4": return (c.open + c.high + c.low + c.close) / 4;
    default: return c.close;
  }
}

function rsiSmooth(r: number[], vol: number[], len: number, type: RsiMaType): number[] {
  switch (type) {
    case "EMA": return ema(r, len);
    case "SMMA (RMA)": return rma(r, len);
    case "WMA": return wma(r, len);
    case "VWMA": return vwma(r, vol, len);
    default: return sma(r, len);
  }
}

/** Tendance d'une moyenne mobile (f_maSt) : 1 si mm > ref et prix > mm, −1 si mm < ref et prix < mm, 0 sinon. */
export function maState(mm: number, ref: number, price: number): number {
  if (isNa(mm) || isNa(ref) || isNa(price)) return 0;
  return mm > ref && price > mm ? 1 : mm < ref && price < mm ? -1 : 0;
}

/**
 * Toutes les valeurs d'une UT, bougie par bougie (f_all). `shift` : l'objet de l'avant-dernière bougie (dernière
 * clôturée) au lieu de la dernière ; `tc` reste celui de la bougie en cours. `tfMs` : durée d'une bougie de l'UT.
 */
/** Three Line Break sur les clôtures (f_lb), avec `lines` lignes de retournement (3 par défaut). La première bougie
 *  pose la première brique (ouverture → clôture) ; ensuite une clôture au-delà de la dernière brique la prolonge dans
 *  le même sens, et une clôture au-delà de l'extrême des `lines` dernières briques la retourne. `next` calcule la
 *  brique de la bougie sans l'appliquer (l'appelant peut lire l'état d'avant), `apply` l'applique. */
export class LineBreak {
  /** Sens de la dernière brique : 1 haussière, -1 baissière, 0 avant la première bougie. */
  dir = 0;
  /** Briques de suite dans le sens `dir`. */
  cnt = 0;
  /** Hauts et bas des dernières briques, la plus récente en tête. */
  highs: number[] = [];
  lows: number[] = [];
  /** Briques haussières posées depuis le début, hors la brique de départ de la première bougie. */
  upBricks = 0;
  constructor(readonly lines = 3) {}
  /** Niveau de clôture qui retournerait la tendance : plus bas (ou plus haut) des `lines` dernières briques. */
  reversalLevel(): number {
    if (this.highs.length === 0) return NaN;
    return this.dir === 1 ? Math.min(...this.lows) : Math.max(...this.highs);
  }
  next(open: number, close: number): { first: boolean; dir: number; high: number; low: number } {
    if (this.highs.length === 0) return { first: true, dir: close >= open ? 1 : -1, high: Math.max(open, close), low: Math.min(open, close) };
    const h1 = this.highs[0], l1 = this.lows[0];
    if (this.dir === 1) {
      if (close > h1) return { first: false, dir: 1, high: close, low: h1 };
      if (close < Math.min(...this.lows)) return { first: false, dir: -1, high: l1, low: close };
    } else {
      if (close < l1) return { first: false, dir: -1, high: l1, low: close };
      if (close > Math.max(...this.highs)) return { first: false, dir: 1, high: close, low: h1 };
    }
    return { first: false, dir: 0, high: NaN, low: NaN };
  }
  apply(step: { first: boolean; dir: number; high: number; low: number }): void {
    if (step.dir === 0) return;
    this.highs.unshift(step.high);
    this.lows.unshift(step.low);
    if (this.highs.length > Math.max(1, this.lines)) { this.highs.pop(); this.lows.pop(); }
    this.cnt = step.first || step.dir !== this.dir ? 1 : this.cnt + 1;
    this.dir = step.dir;
    if (step.dir === 1 && !step.first) this.upBricks++;
  }
}

export function computeUtData(c: Candle[], cfg: TrendCalcSettings, shift: boolean, tfMs: number): UtData {
  const n = c.length;
  if (n === 0) return emptyUtData();
  const close = c.map((k) => k.close);
  const src = c.map((k) => sourceOf(k, cfg.src));
  const vol = c.map((k) => k.volume ?? NaN);

  const rsi0 = rsi(src, cfg.rsiLen);
  const sma0 = rsiSmooth(rsi0, vol, cfg.smaLen, cfg.maType);
  const smaF0 = rsiSmooth(rsi0, vol, cfg.smaLen2, cfg.maType);
  const fast = ema(src, cfg.fastLen);
  const slow = ema(src, cfg.slowLen);
  const macd0 = fast.map((v, i) => v - slow[i]);
  const sigM0 = ema(macd0, cfg.sigLenM);
  const mm = (t: "SMA" | "EMA", l: number) => (t === "EMA" ? ema(close, l) : sma(close, l));
  const mv1 = mm(cfg.maT1, cfg.maL1), mv2 = mm(cfg.maT2, cfg.maL2), mv3 = mm(cfg.maT3, cfg.maL3), mv4 = mm(cfg.maT4, cfg.maL4), mv5 = mm(cfg.maT5, cfg.maL5);
  const st = supertrend(c, cfg.stFactor, cfg.stAtrLen);
  const atr0 = atr(c, cfg.atrLen);
  const atrMa0 = sma(atr0, cfg.atrMaLen);

  const hS = new StateHist(), hM = new StateHist(), hP = new StateHist(), hQ = new StateHist(), hU = new StateHist();
  // f_stats
  let nB = 0, rB = 0, nS = 0, rS = 0, nN = 0, rN = 0;
  let prevState = NaN;
  // f_stTrend
  let stStart = NaN, stBase = NaN, stExt = NaN, stPrev = 0, stFull = false, sRgU = 0, sRgD = 0;
  const stHs = trNew();
  // f_lb
  const lb = new LineBreak(3);
  let lbStart = NaN, lbBase = NaN, lRgU = 0, lRgD = 0;
  const lbHs = trNew();

  const want = shift ? n - 2 : n - 1;
  let out: UtData | null = null;

  for (let i = 0; i < n; i++) {
    const k = c[i];
    // RSI
    const rise0 = rising(sma0, i, cfg.riseLen);
    const fall0 = falling(sma0, i, cfg.riseLen);
    const dir0 = rise0 ? 1 : fall0 ? -1 : 0;
    const bull0 = !isNa(sma0[i]) && rsi0[i] > cfg.lvl && sma0[i] > cfg.lvl && rsi0[i] > sma0[i] && rise0;
    const bear0 = !isNa(sma0[i]) && rsi0[i] < cfg.lvl && sma0[i] < cfg.lvl && rsi0[i] < sma0[i] && (!cfg.mirrorSell || fall0);
    const state0 = bull0 ? 1 : bear0 ? -1 : 0;
    // MACD
    const riseM = rising(sigM0, i, cfg.riseLenM);
    const fallM = falling(sigM0, i, cfg.riseLenM);
    const dirM0 = riseM ? 1 : fallM ? -1 : 0;
    const bullM = !isNa(sigM0[i]) && macd0[i] > 0 && sigM0[i] > 0 && macd0[i] > sigM0[i] && riseM;
    const bearM = !isNa(sigM0[i]) && macd0[i] < 0 && sigM0[i] < 0 && macd0[i] < sigM0[i] && (!cfg.mirrorSell || fallM);
    const stateM0 = bullM ? 1 : bearM ? -1 : 0;
    // ATR SMA
    const dirA0 = rising(atrMa0, i, cfg.riseLenA) ? 1 : falling(atrMa0, i, cfg.riseLenA) ? -1 : 0;
    // Moyennes mobiles et filtre des statistiques
    const maSt1 = maState(mv1[i], mv2[i], k.close);
    const maSt3 = maState(mv3[i], mv4[i], k.close);
    const maSt4 = maState(mv4[i], mv5[i], k.close);
    const trReg =
      cfg.trFilt === "MM1 / MM2 (court terme)" ? maSt1 :
      cfg.trFilt === "MM3 / MM4 (moyen terme)" ? maSt3 :
      cfg.trFilt === "MM4 / MM5 (long terme)" ? maSt4 :
      cfg.trFilt === "Les 3 alignees" && maSt1 === maSt3 && maSt3 === maSt4 ? maSt1 : 0;

    // f_stats : clôture estimée
    const ret = i === 0 || close[i - 1] === 0 ? 0 : (k.close - close[i - 1]) / close[i - 1];
    if (!isNa(prevState)) {
      if (prevState === 1) { nB++; rB += ret; } else if (prevState === -1) { nS++; rS += ret; } else { nN++; rN += ret; }
    }
    const cnt = state0 === 1 ? nB : state0 === -1 ? nS : nN;
    const sum = state0 === 1 ? rB : state0 === -1 ? rS : rN;
    const mret = cnt > 0 ? sum / cnt : NaN;
    prevState = state0;

    // Historiques d'états
    const [sA, sB] = hS.push(state0);
    const [mA, mB] = hM.push(stateM0);
    const [pA, pB] = hP.push(dir0);
    const [qA, qB] = hQ.push(dirM0);
    const [uA, uB] = hU.push(dirA0);

    // 3 Line Break (f_lb)
    const lbStep = lb.next(k.open, k.close);
    if (lbStep.first) {
      lbStart = i;
      lbBase = k.open;
    } else if (lbStep.dir !== 0 && lbStep.dir !== lb.dir) {
      const dLen = i - lbStart;
      trAdd(lbHs[trIdx(lb.dir, regDom(lRgU, lRgD, dLen))], lb.cnt, dLen, lb.dir === 1 ? lb.highs[0] - lbBase : lb.lows[0] - lbBase, cfg.lbAvgLen, i);
      lbStart = i;
      lbBase = lbStep.dir === 1 ? lbStep.low : lbStep.high;
      lRgU = 0; lRgD = 0;
    }
    lb.apply(lbStep);
    lRgU += trReg === 1 ? 1 : 0;
    lRgD += trReg === -1 ? 1 : 0;

    // Supertrend (f_stTrend)
    const stLine = st.line[i];
    const stDir0 = isNa(st.dir[i]) ? 0 : st.dir[i] < 0 ? 1 : -1;
    const dirNow = isNa(stLine) ? 0 : stDir0;
    if (dirNow !== 0 && dirNow !== stPrev) {
      if (stPrev !== 0 && stFull) {
        const dLen = i - stStart;
        trAdd(stHs[trIdx(stPrev, regDom(sRgU, sRgD, dLen))], dLen, dLen, stExt - stBase, cfg.stAvgLen, i);
      }
      stFull = stPrev !== 0;
      stStart = i; stBase = k.close; stExt = k.close; sRgU = 0; sRgD = 0;
    } else if (dirNow !== 0) {
      stExt = dirNow === 1 ? Math.max(stExt, k.close) : Math.min(stExt, k.close);
    }
    stPrev = dirNow;
    sRgU += trReg === 1 ? 1 : 0;
    sRgD += trReg === -1 ? 1 : 0;

    if (i < want) continue;
    if (i > want) break;

    const rev = lb.reversalLevel();
    const lbS = trStats(lbHs[trIdx(lb.dir, trReg)], lb.cnt, cfg.lbProbLen, i);
    const nNow = dirNow === 0 || isNa(stStart) ? NaN : i - stStart + 1;
    const stS = trStats(stHs[trIdx(dirNow, trReg)], nNow, cfg.stProbLen, i);
    const okSt = dirNow !== 0;
    out = {
      st: state0, d: dir0, r: rsi0[i], s: sma0[i], sf: smaF0[i],
      stm: stateM0, dm: dirM0, m: macd0[i], ms: sigM0[i],
      a: atr0[i], e: isNa(mret) ? NaN : k.close * (1 + mret), er: isNa(mret) ? NaN : mret * 100,
      sA, sB, mA, mB, pA, pB, qA, qB,
      sl: stLine, sd: stDir0, sn: nNow,
      sav: okSt ? stS.aAvg : NaN, smd: okSt ? stS.aMed : NaN, sp: okSt ? stS.prob : NaN,
      spt: dirNow === 0 || isNa(stBase) ? NaN : k.close - stBase,
      spav: okSt ? stS.pAvg : NaN, spmd: okSt ? stS.pMed : NaN,
      ld: lb.dir, lc: lb.cnt, lr: rev, la: lbS.aAvg, lm: lbS.aMed, lp: lbS.prob, lq: lbS.probMed,
      bn: isNa(lbStart) ? NaN : i - lbStart + 1, bav: lbS.dAvg, bmd: lbS.dMed,
      pt: isNa(lbBase) ? NaN : k.close - lbBase, pav: lbS.pAvg, pmd: lbS.pMed,
      cl: k.close, am: atrMa0[i], dam: dirA0, uA, uB,
      mv1: mv1[i], mv2: mv2[i], mv3: mv3[i], mv4: mv4[i], mv5: mv5[i],
      tc: NaN, ok: true,
    };
  }
  const res = out ?? emptyUtData();
  res.tc = c[n - 1].date.getTime() + tfMs;
  return res;
}

// ------------------------------------------------------------------------------------------------------------------
// Score, contre-tendance, consensus
// ------------------------------------------------------------------------------------------------------------------

function multDist(cfg: TrendCalcSettings, price: number, lvlRev: number, a: number): number {
  return !cfg.dynWeight || isNa(price) || isNa(lvlRev) || isNa(a) || a <= 0 ? 1 : 1 - Math.exp(-(Math.abs(price - lvlRev) / a) / cfg.dynK);
}
function multRsi(cfg: TrendCalcSettings, r: number, liss: number, pente: number): number {
  if (!cfg.dynRsi || isNa(r) || isNa(liss)) return 1;
  const mDist = 1 - Math.exp(-Math.abs(r - cfg.lvl) / cfg.kRsiDist);
  const mEcart = 1 - Math.exp(-Math.abs(r - liss) / cfg.kRsiGap);
  const incoh = (pente === -1 && r > cfg.lvl) || (pente === 1 && r < cfg.lvl);
  return ((mDist + mEcart) / 2) * (incoh ? cfg.rsiIncoh : 1);
}
function multMac(cfg: TrendCalcSettings, m: number, sig: number, pente: number, a: number): number {
  if (!cfg.dynMacd || isNa(m) || isNa(sig) || isNa(a) || a <= 0) return 1;
  const mDist = 1 - Math.exp(-(Math.abs(m) / a) / cfg.kMacDist);
  const mEcart = 1 - Math.exp(-(Math.abs(m - sig) / a) / cfg.kMacGap);
  const incoh = (pente === -1 && m > 0) || (pente === 1 && m < 0);
  return ((mDist + mEcart) / 2) * (incoh ? cfg.macIncoh : 1);
}
function multLb(cfg: TrendCalcSettings, cnt: number, avgN: number, pts: number, pAvg: number, dir: number): number {
  const mC = cfg.dynLbAvg && !isNa(cnt) && !isNa(avgN) && avgN > 0 ? Math.exp(-(Math.max(cnt - 1, 0) / avgN) / cfg.kLbAvg) : NaN;
  const pDir = isNa(pts) || isNa(dir) ? NaN : pts * dir;
  const aDir = isNa(pAvg) || isNa(dir) ? NaN : pAvg * dir;
  const mP = cfg.dynLbPts && !isNa(pDir) && !isNa(aDir) && aDir > 0 ? Math.exp(-(Math.max(pDir, 0) / aDir) / cfg.kLbPts) : NaN;
  return isNa(mC) && isNa(mP) ? 1 : isNa(mC) ? mP : isNa(mP) ? mC : (mC + mP) / 2;
}

/** Score d'une UT (f_sc) : parts haussière et baissière en %, la part neutre est le reste. */
export function utScore(u: UtData, cfg: TrendCalcSettings): { up: number; dn: number } {
  const wPM = cfg.showMacd ? cfg.wPenteMac : 0;
  const wSM = cfg.showMacd ? cfg.wSigMac : 0;
  const wS = cfg.showSt ? cfg.wSt : 0;
  const wL = cfg.showLb ? cfg.wLb : 0;
  const tot = cfg.wPenteRsi + cfg.wSigRsi + wPM + wSM + wS + wL;
  if (!(tot > 0)) return { up: NaN, dn: NaN };
  const mSt = multDist(cfg, u.cl, u.sl, u.a);
  const mLb = multDist(cfg, u.cl, u.lr, u.a) * multLb(cfg, u.lc, u.la, u.pt, u.pav, u.ld);
  const mR = multRsi(cfg, u.r, u.s, u.d);
  const mM = multMac(cfg, u.m, u.ms, u.dm, u.a);
  let up = 0;
  let dn = 0;
  const part = (v: number, w: number) => {
    if (v === 1) up += w;
    else if (v === -1) dn += w;
  };
  part(u.d, cfg.wPenteRsi * mR);
  part(u.st, cfg.wSigRsi * mR);
  part(u.dm, wPM * mM);
  part(u.stm, wSM * mM);
  part(u.sd, wS * mSt);
  part(u.ld, wL * mLb);
  return { up: (up / tot) * 100, dn: (dn / tot) * 100 };
}

/** Contre-tendance (f_ctCalc) : sens du trade contre-tendance (1 / −1, 0 = pas de tendance) et indice en %. */
export function counterTrend(idx: number, secs: number[], nets: number[], u: UtData, cfg: TrendCalcSettings): { dir: number; pct: number } {
  const net = nets[idx];
  const d = isNa(net) ? 0 : net >= cfg.ctMin ? 1 : net <= -cfg.ctMin ? -1 : 0;
  if (d === 0) return { dir: 0, pct: NaN };
  let sumH = 0;
  let nH = 0;
  for (let j = 0; j < nets.length; j++) {
    if (j !== idx && !isNa(nets[j]) && secs[j] > secs[idx]) { sumH += (-d * nets[j]) / 100; nH++; }
  }
  const hN = nH > 0 ? (sumH / nH + 1) / 2 : NaN;
  const mat = u.ld === d && !isNa(u.lp) ? 1 - u.lp / 100 : 0.5;
  const rev = u.ld === d && !isNa(u.lr) && !isNa(u.cl) && !isNa(u.a) && u.a > 0 ? Math.exp(-(Math.abs(u.cl - u.lr) / u.a) / cfg.dynK) : 0.5;
  const wT = (isNa(hN) ? 0 : cfg.wCtH) + cfg.wCtM + cfg.wCtR;
  return { dir: -d, pct: wT > 0 ? (((isNa(hN) ? 0 : cfg.wCtH * hN) + cfg.wCtM * mat + cfg.wCtR * rev) / wT) * 100 : NaN };
}

export interface TrendCalcRow {
  tf: TrendCalcTimeframe;
  u: UtData;
  up: number;
  dn: number;
  ctDir: number;
  ctPct: number;
  /** Variation du score net (▲ − ▼) sur les SCORE_TREND_LOOKBACK dernières bougies clôturées de l'UT (NaN : historique trop court). */
  delta: number;
}
export interface TrendCalcConsensus {
  /** Consensus des signaux RSI et MACD (1 / −1 / 0). */
  st: number;
  stm: number;
  up: number;
  dn: number;
  /** Moyenne des variations `delta` des UT concernées (celles qui en ont une). */
  delta: number;
}
export interface TrendCalcResult {
  rows: TrendCalcRow[];
  short: TrendCalcConsensus;
  all: TrendCalcConsensus;
}

/**
 * Prix en direct : la dernière clôture de l'UT la plus fine disponible (1 min d'abord), avec son heure.
 */
function livePrice(candles: Partial<Record<TrendCalcTimeframe, Candle[]>>): { px: number; t: number } | null {
  for (const tf of TREND_CALC_TIMEFRAMES) {
    const l = candles[tf];
    if (l && l.length) {
      const k = l[l.length - 1];
      return { px: k.close, t: k.date.getTime() + Math.min(TREND_CALC_TF_SECONDS[tf] * 1000, 60_000) - 1 };
    }
  }
  return null;
}

/** La bougie en cours d'une UT, mise au prix en direct quand celui-ci tombe dans sa période (clôture, plus haut, plus bas). */
export function withLivePrice(list: Candle[], tfMs: number, live: { px: number; t: number } | null): Candle[] {
  if (!live || !list.length) return list;
  const last = list[list.length - 1];
  const start = last.date.getTime();
  if (live.t < start || live.t >= start + tfMs || live.px === last.close) return list;
  return [...list.slice(0, -1), { ...last, close: live.px, high: Math.max(last.high, live.px), low: Math.min(last.low, live.px) }];
}

// ------------------------------------------------------------------------------------------------------------------
// Sens du score (chevrons des jauges « Verdict »)
// ------------------------------------------------------------------------------------------------------------------

/** Nombre de bougies clôturées de l'UT entre le score passé et le score actuel. */
export const SCORE_TREND_LOOKBACK = 3;
/** Seuils de |variation| du score net (points, échelle −100…+100) pour 1, 2 et 3 chevrons ; en dessous du premier : stable. */
export const SCORE_TREND_STEPS = [3, 10, 20] as const;

/**
 * Sens et force du mouvement du score : `dir` 1 (le score monte, vers le haussier), −1 (il baisse), 0 (stable ou
 * inconnu) ; `level` 0 à 3 chevrons selon |delta| (SCORE_TREND_STEPS).
 */
export function scoreTrend(delta: number): { dir: 1 | -1 | 0; level: 0 | 1 | 2 | 3 } {
  if (isNa(delta)) return { dir: 0, level: 0 };
  const a = Math.abs(delta);
  const level = a >= SCORE_TREND_STEPS[2] ? 3 : a >= SCORE_TREND_STEPS[1] ? 2 : a >= SCORE_TREND_STEPS[0] ? 1 : 0;
  return { dir: level === 0 ? 0 : delta > 0 ? 1 : -1, level };
}

/**
 * Score net de l'UT SCORE_TREND_LOOKBACK bougies plus tôt : même calcul sur la liste privée de ses dernières bougies
 * (anti-repaint compris). Ces bougies sont clôturées : le résultat est mémorisé jusqu'à la bougie suivante.
 */
const pastCache = new WeakMap<TrendCalcSettings, Map<string, number>>();
function pastNet(tf: TrendCalcTimeframe, list: Candle[], cfg: TrendCalcSettings, shift: boolean, tfMs: number): number {
  const n = list.length - SCORE_TREND_LOOKBACK;
  if (n <= (shift ? 1 : 0)) return NaN;
  const last = list[n - 1];
  const key = `${tf}|${n}|${list[0].date.getTime()}|${last.date.getTime()}|${last.close}`;
  let m = pastCache.get(cfg);
  if (!m) pastCache.set(cfg, (m = new Map()));
  const hit = m.get(key);
  if (hit !== undefined) return hit;
  const u = computeUtData(list.slice(0, n), cfg, shift, tfMs);
  const sc = u.ok ? utScore(u, cfg) : { up: NaN, dn: NaN };
  if (m.size > 200) m.clear();
  m.set(key, sc.up - sc.dn);
  return sc.up - sc.dn;
}

/**
 * Le tableau complet, à partir des seules bougies de chaque UT : il ne dépend PAS de l'échelle du graphique.
 * Anti-repaint : comme le script sur un graphique en 1 minute (son usage prévu), toute UT plus large que 1 min prend
 * sa dernière bougie clôturée. La bougie en cours de chaque UT reçoit le prix en direct (dernière clôture 1 min).
 */
export function computeTrendCalculator(
  candles: Partial<Record<TrendCalcTimeframe, Candle[]>>,
  cfg: TrendCalcSettings
): TrendCalcResult {
  const live = livePrice(candles);
  const rows: TrendCalcRow[] = TREND_CALC_TIMEFRAMES.map((tf) => {
    const secs = TREND_CALC_TF_SECONDS[tf];
    const shift = cfg.useClosedHTF && secs > TREND_CALC_TF_SECONDS["1m"];
    const raw = candles[tf];
    const list = raw ? withLivePrice(raw, secs * 1000, live) : raw;
    const u = list && list.length > (shift ? 1 : 0) ? computeUtData(list, cfg, shift, secs * 1000) : emptyUtData();
    const sc = utScore(u, cfg);
    const past = list && u.ok ? pastNet(tf, list, cfg, shift, secs * 1000) : NaN;
    return { tf, u, up: sc.up, dn: sc.dn, ctDir: 0, ctPct: NaN, delta: sc.up - sc.dn - past };
  });
  const secs = rows.map((r) => TREND_CALC_TF_SECONDS[r.tf]);
  const nets = rows.map((r) => r.up - r.dn);
  rows.forEach((r, i) => {
    const ct = counterTrend(i, secs, nets, r.u, cfg);
    r.ctDir = ct.dir;
    r.ctPct = ct.pct;
  });
  const consensus = (set: TrendCalcRow[]): TrendCalcConsensus => ({
    st: set.every((r) => r.u.st === 1) ? 1 : set.every((r) => r.u.st === -1) ? -1 : 0,
    stm: set.every((r) => r.u.stm === 1) ? 1 : set.every((r) => r.u.stm === -1) ? -1 : 0,
    up: avg(set.map((r) => r.up)),
    dn: avg(set.map((r) => r.dn)),
    delta: avg(set.map((r) => r.delta).filter((d) => !isNa(d))),
  });
  return { rows, short: consensus(rows.filter((r) => TREND_CALC_SHORT.includes(r.tf))), all: consensus(rows) };
}

// ------------------------------------------------------------------------------------------------------------------
// Textes des cases (mêmes formats que le script)
// ------------------------------------------------------------------------------------------------------------------

/** str.tostring(v, "#.##") : au plus `d` décimales, zéros de fin retirés. */
export function fmtHash(v: number, d: number): string {
  if (isNa(v)) return "--";
  const s = v.toFixed(d);
  return d > 0 ? s.replace(/\.?0+$/, "") || "0" : s;
}
/** Précision « du tick » faute de tick : 2 à 5 décimales selon la taille. */
export function fmtTick(v: number): string {
  if (isNa(v)) return "--";
  const a = Math.abs(v);
  return v.toFixed(a >= 100 ? 2 : a >= 1 ? 4 : 5).replace(/(\.\d*?)0+$/, "$1").replace(/\.$/, "");
}
export function fmtSmart(v: number): string {
  const a = Math.abs(v);
  return a >= 100 ? fmtHash(v, 0) : a >= 10 ? fmtHash(v, 1) : a >= 1 ? fmtHash(v, 2) : fmtTick(v);
}
export const fmtNum = (v: number, compact: boolean) => (isNa(v) ? "--" : fmtHash(v, compact ? 1 : 2));
export const fmtNumM = (v: number, compact: boolean) => (isNa(v) ? "--" : compact ? fmtSmart(v) : fmtHash(v, 4));
export function fmtPrice(v: number, compact: boolean): string {
  if (isNa(v)) return "--";
  if (!compact) return fmtTick(v);
  const a = Math.abs(v);
  return a >= 1000 ? fmtHash(v, 1) : a >= 10 ? fmtHash(v, 2) : fmtTick(v);
}
export const sigTxt = (st: number) => (st === 1 ? "▲" : st === -1 ? "▼" : "►");
export const dirTxt = (d: number) => (d === 1 ? "↗" : d === -1 ? "↘" : "→");
export const sigSeq = (a: number, b: number, cur: number) => (isNa(a) ? "" : sigTxt(a)) + (isNa(b) ? "" : sigTxt(b)) + sigTxt(cur);
export const dirSeq = (a: number, b: number, cur: number) => (isNa(a) ? "" : dirTxt(a)) + (isNa(b) ? "" : dirTxt(b)) + dirTxt(cur);
const sgn = (v: number, simple: boolean) => (v > 0 ? "+" : "") + (simple ? fmtSmart(v) : fmtTick(v));
function pair(a: string, b: string, compact: boolean): string {
  if (a === "" && b === "") return "";
  return `(${a || "--"}${compact ? "/" : " / "}${b || "--"})`;
}
/** 3LB, 1re case : flèche + lignes + ⚠ si N ≥ médiane. */
export function lbMain(d: number, c: number, med: number, compact: boolean): string {
  if (d !== 1 && d !== -1) return "--";
  const arrow = d === 1 ? (compact ? "▲" : "▲ ") : compact ? "▼" : "▼ ";
  return arrow + String(c) + (!isNa(med) && c >= med ? " ⚠" : "");
}
export function lbPct(d: number, prob: number, simple: boolean): string {
  if (!(d === 1 || d === -1) || isNa(prob)) return "";
  const p = `${Math.round(prob)}%`;
  return simple ? p : `[${p}]`;
}
export function lbStats(d: number, a: number, med: number, probMed: number, simple: boolean, compact: boolean): string {
  if (!(d === 1 || d === -1)) return "";
  if (simple) return pair(isNa(a) ? "" : fmtHash(a, 1), isNa(med) ? "" : fmtHash(med, 1), compact);
  const avgTxt = isNa(a) ? "" : `(AVG ${fmtHash(a, 1)})`;
  const medPct = isNa(probMed) ? "" : ` [${Math.round(probMed)}%]`;
  const medTxt = isNa(med) ? "" : ` (MED ${fmtHash(med, 1)}${medPct})`;
  return (avgTxt + medTxt).trim();
}
export const stAct = (n: number, a: number) => (isNa(n) ? "--" : String(n) + (!isNa(a) && n > a ? " ⚠" : ""));
export const durAct = (n: number) => (isNa(n) ? "--" : String(n));
export function durStats(n: number, a: number, med: number, simple: boolean, compact: boolean): string {
  if (isNa(n)) return "";
  if (simple) {
    const d = compact ? 0 : 1;
    return pair(isNa(a) ? "" : fmtHash(a, d), isNa(med) ? "" : fmtHash(med, d), compact);
  }
  return ((isNa(a) ? "" : `(AVG ${fmtHash(a, 1)})`) + (isNa(med) ? "" : ` (MED ${fmtHash(med, 1)})`)).trim();
}
export const ptsAct = (v: number, simple: boolean) => (isNa(v) ? "--" : sgn(v, simple));
export function ptsStats(v: number, a: number, med: number, simple: boolean, compact: boolean): string {
  if (isNa(v)) return "";
  if (simple) return pair(isNa(a) ? "" : sgn(a, true), isNa(med) ? "" : sgn(med, true), compact);
  return ((isNa(a) ? "" : `(AVG ${sgn(a, false)})`) + (isNa(med) ? "" : ` (MED ${sgn(med, false)})`)).trim();
}
export const durBold = (n: number, a: number, med: number) => !isNa(n) && ((!isNa(a) && n > a) || (!isNa(med) && n > med));
export const ptsBold = (pt: number, pav: number, pmd: number, ld: number) =>
  (ld === 1 || ld === -1) && !isNa(pt) && ((!isNa(pav) && pt * ld > pav * ld) || (!isNa(pmd) && pt * ld > pmd * ld));
export function scoreTxt(up: number, dn: number, compact: boolean): string {
  if (isNa(up) || isNa(dn)) return "--";
  const u = Math.round(up);
  const d = Math.round(dn);
  const ne = 100 - u - d;
  return compact ? `▲${u} ►${ne} ▼${d}` : `▲${u}% ►${ne}% ▼${d}%`;
}
export const ctTxt = (d: number, p: number) => (d === 0 || isNa(p) ? "--" : `${d === 1 ? "▲ " : "▼ "}${Math.round(p)}%`);
/** État des lissages du RSI (f_lissSt) et de la case RSI (f_rsiSt). */
export const lissState = (s: number, sf: number, lvl: number) => (isNa(s) || isNa(sf) ? 0 : sf > s && s > lvl ? 1 : sf < s && s < lvl ? -1 : 0);
export const rsiState = (r: number, s: number, liss: number) => (isNa(r) || isNa(s) ? 0 : liss === 1 && r > s ? 1 : liss === -1 && r < s ? -1 : 0);

const TF_SHORT: Record<TrendCalcTimeframe, string> = { "1m": "1m", "2m": "2m", "3m": "3m", "5m": "5m", "10m": "10m", "15m": "15m", "30m": "30m", "45m": "45m", "1h": "1h", "2h": "2h", "3h": "3h", "4h": "4h", "1d": "1J", "1w": "1W" };
const TF_LONG: Record<TrendCalcTimeframe, string> = { "1m": "1 min", "2m": "2 min", "3m": "3 min", "5m": "5 min", "10m": "10 min", "15m": "15 min", "30m": "30 min", "45m": "45 min", "1h": "1 h", "2h": "2 h", "3h": "3 h", "4h": "4 h", "1d": "1 jour", "1w": "1 sem." };
export const tfLabel = (tf: TrendCalcTimeframe, compact: boolean) => (compact ? TF_SHORT[tf] : TF_LONG[tf]);

/** Décompte avant la prochaine bougie (f_cdTxt) : « (45s) », « (12m) », « (3h) », « (2j) » ; vide si passé. */
export function countdownTxt(tc: number, now: number): string {
  if (isNa(tc)) return "";
  const rem = tc - now;
  if (rem <= 0) return "";
  const t = rem < 60000 ? `${Math.floor(rem / 1000)}s` : rem < 3600000 ? `${Math.floor(rem / 60000)}m` : rem < 86400000 ? `${Math.floor(rem / 3600000)}h` : `${Math.floor(rem / 86400000)}j`;
  return ` (${t})`;
}

/** Fond du score (f_scoreBg) : intensité 15 % à 90 % selon l'écart haussier − baissier ; null = gris (égalité). */
export function scoreIntensity(up: number, dn: number): { dir: number; alpha: number } {
  const net = up - dn;
  if (isNa(net) || net === 0) return { dir: 0, alpha: 0.45 };
  return { dir: net > 0 ? 1 : -1, alpha: (15 + Math.min(Math.abs(net), 100) * 0.75) / 100 };
}

/** Clignotement (f_blinkBg) : intensité 25 % → 100 % entre les seuils, 0 = pas de couleur. */
export function blinkIntensity(delta: number, cfg: TrendCalcSettings): { dir: number; alpha: number } {
  const hi = Math.max(cfg.blinkMax, cfg.blinkMin + 0.01);
  if (!cfg.showBlink || isNa(delta) || delta === 0 || Math.abs(delta) < cfg.blinkMin) return { dir: 0, alpha: 0 };
  const t = (Math.min(Math.abs(delta), hi) - cfg.blinkMin) / (hi - cfg.blinkMin);
  return { dir: delta > 0 ? 1 : -1, alpha: 0.25 + 0.75 * Math.max(0, Math.min(1, t)) };
}

// ------------------------------------------------------------------------------------------------------------------
// Outils d'unités de temps partagés (« Confluence des niveaux », …)
// ------------------------------------------------------------------------------------------------------------------

/** Durée d'une bougie du graphique en ms : écart médian des 300 dernières, calé sur l'UT connue la plus proche. */
export function inferBarMs(candles: Candle[]): number {
  const gaps: number[] = [];
  for (let i = Math.max(1, candles.length - 300); i < candles.length; i++) {
    const g = candles[i].date.getTime() - candles[i - 1].date.getTime();
    if (g > 0) gaps.push(g);
  }
  if (!gaps.length) return 86_400_000;
  gaps.sort((a, b) => a - b);
  const med = gaps[Math.floor(gaps.length / 2)];
  // Calé sur l'UT connue la plus proche (un écart médian d'un journalier vaut 1 jour, week-ends à part).
  let best = med;
  let bestErr = Infinity;
  for (const tf of CANDLE_TIMEFRAMES) {
    const ms = TREND_CALC_TF_SECONDS[tf] * 1000;
    const err = Math.abs(Math.log(ms / med));
    if (err < bestErr) {
      bestErr = err;
      best = ms;
    }
  }
  return bestErr < 0.2 ? best : med;
}

const TF_TXT: Record<TrendCalcTimeframe, string> = {
  "1m": "1m", "2m": "2m", "3m": "3m", "5m": "5m", "10m": "10m", "15m": "15m", "30m": "30m", "45m": "45m", "1h": "1H", "2h": "2H", "3h": "3H", "4h": "4H", "1d": "1J", "1w": "1S",
};
const TF_TXT_EN: Partial<Record<TrendCalcTimeframe, string>> = { "1d": "1D", "1w": "1W" };
/** Libellé court d'une unité de temps : « 1H », « 1J » (fr) / « 1D » (en, es). */
export const timeframeShortLabel = (tf: TrendCalcTimeframe, language: "fr" | "en" | "es" = "fr") =>
  (language === "fr" ? undefined : TF_TXT_EN[tf]) ?? TF_TXT[tf];
