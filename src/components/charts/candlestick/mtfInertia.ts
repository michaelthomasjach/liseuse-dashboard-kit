import type { Candle } from "./interfaces/Candle.interface";
import { atr, CANDLE_TIMEFRAMES, inferBarMs, TREND_CALC_TF_SECONDS, type TrendCalcTimeframe } from "./trendCalculator";

/*
 * « Inertie multi-UT » : la force du mouvement en cours sur plusieurs unités de temps à la fois (5 min, 15 min, 1 h,
 * 4 h, 1 jour par défaut), et leur synchronisation.
 *
 * Données : comme le « Calculateur tendance MTF », chaque unité de temps (UT) est calculée sur SES PROPRES bougies
 * (prop `timeframeCandles` du graphique, que l'application charge à la demande), quelle que soit l'échelle affichée.
 * Le résultat de chaque UT est ensuite reporté sur les bougies du graphique.
 *
 * Méthode, par UT (sur ses bougies) :
 *   1. pente = pente de la régression linéaire des N dernières clôtures (prix par bougie) ; ou, au choix, ROC par
 *      bougie = (clôture − clôture N−1 bougies avant) / (N − 1) ;
 *   2. normalisation : pente / ATR(N) de cette UT (défaut), ou / écart-type des variations de clôture sur N bougies,
 *      ou / 1 % du prix ; on obtient un nombre sans unité (« fraction d'ATR par bougie ») ;
 *   3. inertie = 100 × tanh(pente normalisée / sensibilité), bornée de −100 à +100 ; à la sensibilité, l'inertie vaut
 *      76 ; à la moitié, 46 ;
 *   4. accélération = inertie − inertie K bougies plus tôt (même UT).
 * Report sur une bougie du graphique : la dernière bougie de l'UT CLÔTURÉE à la fin de cette bougie du graphique
 * (anti-repaint, défaut), ou la dernière commencée.
 * Synthèse, sur chaque bougie du graphique, avec les UT disponibles et leurs poids :
 *   - score = moyenne pondérée des inerties ;  accélération globale = moyenne pondérée des accélérations ;
 *   - synchronisation = part (en % du poids) des UT de même signe que le score ET d'inertie ≥ seuil de force ;
 *   - petites UT = la moitié la plus courte, grandes UT = la moitié la plus longue (celle du milieu, en nombre impair,
 *     n'est dans aucune) : moyennes pondérées de chaque groupe ;
 *   - phase, dans cet ordre :
 *       1. Retournement possible : petites et grandes UT de signes opposés, chacune au moins au seuil de force ;
 *       2. Stagnation : |score| < seuil de stagnation ;
 *       3. Retournement possible : accélération opposée au score d'au moins le seuil d'accélération ;
 *       4. Continuation : synchronisation ≥ seuil et accélération du même signe que le score (ou quasi nulle : opposée
 *          de moins de 10 % du seuil d'accélération opposée) ;
 *       5. Essoufflement : le reste (même sens, mais inertie qui décroît ou UT qui ne suivent plus).
 * Rien ici ne dépend de React ni du canevas.
 */

/** UT de l'inertie : toutes les unités de bougies connues, 2H et 3H comprises. */
export type MtfInertiaTimeframe = TrendCalcTimeframe;
export const MTF_INERTIA_TIMEFRAMES: MtfInertiaTimeframe[] = CANDLE_TIMEFRAMES;
export const MTF_TF_SECONDS: Record<MtfInertiaTimeframe, number> = TREND_CALC_TF_SECONDS;
/** UT reconstruites depuis les bougies 1H quand l'application ne fournit pas les leurs. */
const FROM_1H: Partial<Record<MtfInertiaTimeframe, true>> = { "2h": true, "3h": true };

/** UT de bougies à charger pour ces réglages (2H et 3H directement ; à défaut, le calcul les refait depuis 1H). */
export function mtfInertiaLoadTimeframes(cfg: MtfInertiaSettings): TrendCalcTimeframe[] {
  return [...new Set(cfg.timeframes)];
}

/** Bougies regroupées par tranches de `ms` alignées sur l'époque UTC (même découpage que les bougies 4H). */
export function aggregateCandles(list: Candle[], ms: number): Candle[] {
  const out: Candle[] = [];
  let cur: Candle | null = null;
  let key = NaN;
  for (const c of list) {
    const k = Math.floor(c.date.getTime() / ms) * ms;
    if (cur && k === key) {
      cur.high = Math.max(cur.high, c.high);
      cur.low = Math.min(cur.low, c.low);
      cur.close = c.close;
      cur.volume = (cur.volume ?? 0) + (c.volume ?? 0);
    } else {
      if (cur) out.push(cur);
      key = k;
      cur = { date: new Date(k), open: c.open, high: c.high, low: c.low, close: c.close, volume: c.volume ?? 0 };
    }
  }
  if (cur) out.push(cur);
  return out;
}
export type MtfInertiaPhase = "continuation" | "exhaustion" | "stagnation" | "reversal";
/** Pourquoi « Retournement possible » : petites UT contre grandes, ou accélération opposée. */
export type MtfInertiaReason = "opposition" | "accel" | null;

export interface MtfInertiaSettings {
  /** UT calculées, de la plus courte à la plus longue. */
  timeframes: MtfInertiaTimeframe[];
  /** Poids de chaque UT dans le score et la synchronisation (absent : `MTF_INERTIA_DEFAULT_WEIGHTS`, sinon 1). */
  weights: Partial<Record<MtfInertiaTimeframe, number>>;
  /** N : nombre de bougies de chaque UT pour la pente (et l'ATR). */
  length: number;
  /** Mesure du mouvement : pente de régression des clôtures, ou ROC par bougie. */
  method: "regression" | "roc";
  /** Dénominateur : ATR(N) de l'UT, écart-type des variations sur N bougies, ou 1 % du prix. */
  normalization: "atr" | "stdev" | "percent";
  /** Sensibilité : pente normalisée (par bougie) qui donne une inertie de 76 (100 × tanh 1). */
  sensitivity: number;
  /** K : bougies de l'UT entre les deux inerties de l'accélération. */
  accelLength: number;
  /** Seuil de force : |inertie| minimale d'une UT pour compter dans la synchronisation et l'opposition. */
  strength: number;
  /** Seuil de stagnation : |score| en dessous duquel le mouvement est jugé faible. */
  stagnation: number;
  /** Seuil de synchronisation (%) pour « Continuation » et pour teinter le bandeau. */
  sync: number;
  /** Accélération opposée au score (en points) au-delà de laquelle un retournement est possible. */
  reversalAccel: number;
  /** Anti-repaint : sur chaque bougie du graphique, seule la dernière bougie CLÔTURÉE de chaque UT compte. */
  closedOnly: boolean;
  /** Tracé de chaque UT : ligne ou histogramme. */
  utStyle: "line" | "histogram";
  /** Imbriqué : chaque UT oscille autour de la courbe de l'UT supérieure ; absolu : toutes autour de 0. */
  display: "nested" | "absolute";
  /** Épaisseur automatique selon l'UT (la plus longue la plus épaisse) ; sinon `utLineWidth` pour toutes. */
  autoWidth: boolean;
  utLineWidth: number;
  /** Imbriqué : part de l'écart (inertie de l'UT − inertie de l'UT supérieure) reportée autour de la courbe supérieure,
   *  au premier niveau sous la référence (× 0,7 à chaque niveau plus bas). */
  nestAmplitude: number;
  showUts: boolean;
  /** Badges « 5m », « 1H », « 1J »… posés le long de chaque courbe du panneau ; et sur la courbe du score. */
  showBadges: boolean;
  showScoreBadge: boolean;
  showScore: boolean;
  showSyncBand: boolean;
  /** Ancien réglage (étiquette de phase dans le panneau), retiré : la phase est dans la légende. Gardé pour lire les
   *  réglages enregistrés. */
  showPhaseLabel: boolean;
  /** Calque sur les prix : droite de chaque UT sur sa fenêtre de N bougies, bande ± 1 ATR (dénominateur), étiquettes
   *  aux changements de phase, fond teinté quand toutes les UT sont synchronisées. */
  showPriceSlopes: boolean;
  showPriceAtrBand: boolean;
  showPhaseMarkers: boolean;
  showPriceSyncTint: boolean;
  /** Couleur de chaque UT (absente : palette par défaut, `mtfInertiaTfColor`). */
  colors: Partial<Record<MtfInertiaTimeframe, string>>;
  /** Couleur de la courbe du score (absente : couleur du texte du thème). */
  scoreColor?: string;
  /** Couleurs haussière / baissière du bandeau et de l'étiquette (absentes : celles du thème). */
  upColor?: string;
  downColor?: string;
}

export const MTF_INERTIA_DEFAULT_WEIGHTS: Partial<Record<MtfInertiaTimeframe, number>> = {
  "1m": 0.5, "2m": 0.5, "3m": 0.75, "5m": 1, "10m": 1, "15m": 1, "30m": 1.25, "45m": 1.25, "1h": 1.5, "2h": 1.6, "3h": 1.75, "4h": 2, "1d": 2, "1w": 2,
};

export const MTF_INERTIA_DEFAULTS: MtfInertiaSettings = {
  timeframes: ["5m", "15m", "1h", "4h", "1d"],
  weights: {},
  length: 14,
  method: "regression",
  normalization: "atr",
  sensitivity: 0.3,
  accelLength: 3,
  strength: 25,
  stagnation: 15,
  sync: 60,
  reversalAccel: 20,
  closedOnly: true,
  utStyle: "line",
  display: "nested",
  autoWidth: true,
  utLineWidth: 1.3,
  nestAmplitude: 0.3,
  showUts: true,
  showBadges: true,
  showScoreBadge: true,
  showScore: true,
  showSyncBand: true,
  showPhaseLabel: true,
  showPriceSlopes: true,
  showPriceAtrBand: true,
  showPhaseMarkers: true,
  showPriceSyncTint: true,
  colors: {},
};

/** Couleur par défaut de chaque UT : 1J neutre (couleur du texte : noir le jour, presque blanc la nuit), 4H rouge,
 *  1H vert, 30m violet ; les autres, des teintes distinctes de celles-ci. */
export const MTF_INERTIA_NEUTRAL = "neutral";
const TF_COLORS: Record<MtfInertiaTimeframe, string> = {
  "1w": "#c9a227",
  "1d": MTF_INERTIA_NEUTRAL,
  "4h": "#e5484d",
  "3h": "#a0522d",
  "2h": "#00a3bf",
  "1h": "#30a46c",
  "45m": "#d6409f",
  "30m": "#8e4ec6",
  "15m": "#3e8ed0",
  "10m": "#12a594",
  "5m": "#f76b15",
  "3m": "#a18072",
  "2m": "#7c8a9a",
  "1m": "#b8a03a",
};

export function resolveMtfInertiaSettings(partial: Partial<MtfInertiaSettings> | undefined): MtfInertiaSettings {
  const s = { ...MTF_INERTIA_DEFAULTS, ...(partial ?? {}) };
  const tfs = [...new Set((s.timeframes ?? []).filter((tf) => tf in MTF_TF_SECONDS))].sort(
    (a, b) => MTF_TF_SECONDS[a] - MTF_TF_SECONDS[b]
  );
  return {
    ...s,
    timeframes: tfs.length ? tfs : [...MTF_INERTIA_DEFAULTS.timeframes],
    weights: { ...(s.weights ?? {}) },
    colors: { ...(s.colors ?? {}) },
    length: Math.max(3, Math.round(s.length) || MTF_INERTIA_DEFAULTS.length),
    accelLength: Math.max(1, Math.round(s.accelLength) || MTF_INERTIA_DEFAULTS.accelLength),
    sensitivity: s.sensitivity > 0 ? s.sensitivity : MTF_INERTIA_DEFAULTS.sensitivity,
    display: s.display === "absolute" ? "absolute" : "nested",
    autoWidth: s.autoWidth !== false,
    utLineWidth: s.utLineWidth > 0 ? Math.min(8, s.utLineWidth) : MTF_INERTIA_DEFAULTS.utLineWidth,
    nestAmplitude: s.nestAmplitude > 0 ? Math.min(2, s.nestAmplitude) : MTF_INERTIA_DEFAULTS.nestAmplitude,
  };
}

export function mtfInertiaWeight(cfg: MtfInertiaSettings, tf: MtfInertiaTimeframe): number {
  const w = cfg.weights[tf] ?? MTF_INERTIA_DEFAULT_WEIGHTS[tf] ?? 1;
  return Number.isFinite(w) && w > 0 ? w : 0;
}

export function mtfInertiaTfColor(cfg: MtfInertiaSettings, tf: MtfInertiaTimeframe, neutral = "var(--lq-color-text, #787b86)"): string {
  const own = cfg.colors[tf];
  if (own) return own;
  const c = TF_COLORS[tf] ?? "#787b86";
  return c === MTF_INERTIA_NEUTRAL ? neutral : c;
}

// ------------------------------------------------------------------------------------------------------------------
// Calcul par UT
// ------------------------------------------------------------------------------------------------------------------

/** Pente de la régression linéaire (moindres carrés) des clôtures `closes[end−n+1 … end]`, en prix par bougie. */
export function regressionSlope(closes: number[], end: number, n: number): number {
  if (end - n + 1 < 0) return NaN;
  // x = 0 … n−1 : Σx = n(n−1)/2, Σx² = (n−1)n(2n−1)/6.
  const sx = (n * (n - 1)) / 2;
  const sxx = ((n - 1) * n * (2 * n - 1)) / 6;
  let sy = 0;
  let sxy = 0;
  for (let k = 0; k < n; k++) {
    const y = closes[end - n + 1 + k];
    if (!Number.isFinite(y)) return NaN;
    sy += y;
    sxy += k * y;
  }
  const den = n * sxx - sx * sx;
  return den === 0 ? NaN : (n * sxy - sx * sy) / den;
}

/** Écart-type (population) des variations de clôture sur les `n` dernières bougies jusqu'à `end`. */
function changeStdev(closes: number[], end: number, n: number): number {
  if (end - n < 0) return NaN;
  let s = 0;
  let s2 = 0;
  for (let k = end - n + 1; k <= end; k++) {
    const d = closes[k] - closes[k - 1];
    s += d;
    s2 += d * d;
  }
  const m = s / n;
  return Math.sqrt(Math.max(0, s2 / n - m * m));
}

/** Inertie (−100 … +100) d'une pente normalisée : 100 × tanh(r / sensibilité). */
export function inertiaFromNormalized(r: number, sensitivity: number): number {
  if (!Number.isFinite(r)) return NaN;
  return 100 * Math.tanh(r / sensitivity);
}

export interface MtfInertiaUtSeries {
  /** Pente (ou ROC) par bougie, en prix. */
  slope: number[];
  /** Pente normalisée (sans unité). */
  normalized: number[];
  /** Inertie −100 … +100. */
  inertia: number[];
  /** Accélération : inertie − inertie K bougies plus tôt. */
  accel: number[];
  /** Dénominateur de la normalisation (ATR, écart-type ou 1 % du prix), en prix. */
  den: number[];
  /** Milieu de la droite sur la fenêtre (moyenne des clôtures ; ROC : moyenne de la première et de la dernière). */
  center: number[];
}

/** Inertie et accélération d'une UT, bougie par bougie, sur SES bougies. NaN tant que l'historique est trop court. */
export function computeUtInertia(candles: Candle[], cfg: MtfInertiaSettings): MtfInertiaUtSeries {
  const n = cfg.length;
  const closes = candles.map((c) => c.close);
  const atrs = cfg.normalization === "atr" ? atr(candles, n) : null;
  const slope: number[] = [];
  const normalized: number[] = [];
  const inertia: number[] = [];
  const accel: number[] = [];
  const dens: number[] = [];
  const center: number[] = [];
  for (let i = 0; i < candles.length; i++) {
    const s = cfg.method === "roc" ? (i - n + 1 >= 0 ? (closes[i] - closes[i - n + 1]) / (n - 1) : NaN) : regressionSlope(closes, i, n);
    const den =
      cfg.normalization === "atr" ? atrs![i] : cfg.normalization === "stdev" ? changeStdev(closes, i, n) : Math.abs(closes[i]) * 0.01;
    const r = Number.isFinite(s) && Number.isFinite(den) && den > 0 ? s / den : Number.isFinite(s) && s === 0 ? 0 : NaN;
    const v = inertiaFromNormalized(r, cfg.sensitivity);
    slope.push(s);
    dens.push(den);
    let c = NaN;
    if (i - n + 1 >= 0) {
      if (cfg.method === "roc") c = (closes[i] + closes[i - n + 1]) / 2;
      else {
        let sum = 0;
        for (let k = i - n + 1; k <= i; k++) sum += closes[k];
        c = sum / n;
      }
    }
    center.push(c);
    normalized.push(r);
    inertia.push(v);
    const prev = i - cfg.accelLength >= 0 ? inertia[i - cfg.accelLength] : NaN;
    accel.push(Number.isFinite(v) && Number.isFinite(prev) ? v - prev : NaN);
  }
  return { slope, normalized, inertia, accel, den: dens, center };
}

/**
 * Pour chaque bougie du graphique, l'indice de la bougie de l'UT retenue (−1 : aucune). `chartMs` est la durée d'une
 * bougie du graphique, `tfMs` celle de l'UT. Anti-repaint : la dernière bougie de l'UT finie à la fin de la bougie du
 * graphique ; sinon la dernière commencée avant cette fin.
 */
export function alignToChart(chart: Candle[], chartMs: number, tf: Candle[], tfMs: number, closedOnly: boolean): number[] {
  const out = new Array<number>(chart.length).fill(-1);
  let k = -1;
  for (let i = 0; i < chart.length; i++) {
    const cutoff = chart[i].date.getTime() + chartMs;
    while (k + 1 < tf.length) {
      const start = tf[k + 1].date.getTime();
      if (closedOnly ? start + tfMs <= cutoff : start < cutoff) k++;
      else break;
    }
    out[i] = k;
  }
  return out;
}

/** Durée d'une bougie du graphique (partagée avec le Calculateur tendance MTF et la Confluence des niveaux). */
export { inferBarMs };

// ------------------------------------------------------------------------------------------------------------------
// Synthèse
// ------------------------------------------------------------------------------------------------------------------

export interface MtfInertiaUtValue {
  tf: MtfInertiaTimeframe;
  /** Inertie de l'UT (null : pas de données ou historique trop court). */
  value: number | null;
  accel: number | null;
  weight: number;
  /** UT plus fine que le graphique : sa valeur saute d'une bougie à l'autre (état en fin de bougie), tracée plus pâle. */
  finer?: boolean;
  /** Le détail du calcul sur la bougie de l'UT retenue (bulles pas à pas, droites sur les prix). */
  d?: MtfInertiaUtDetail;
  /** Position tracée dans le panneau (imbriqué : autour de la courbe de l'UT supérieure ; absolu : = value). */
  plot?: number | null;
  /** Courbe autour de laquelle l'UT oscille (0 en absolu et pour l'UT de référence). */
  plotBase?: number | null;
  /** UT supérieure autour de laquelle elle est tracée (null : référence ou absolu). */
  parent?: MtfInertiaTimeframe | null;
  /** Inertie lissée pour le tracé : UT plus longues que le graphique interpolées entre leurs clôtures (courbe continue),
   *  UT plus fines lissées (moyenne exponentielle de 3 bougies). Le score et la légende gardent `value`. */
  smooth?: number | null;
  /** Imbriqué : inertie lissée de l'UT supérieure et facteur appliqué à l'écart. */
  parentValue?: number | null;
  nestScale?: number;
}

export interface MtfInertiaUtDetail {
  /** Début de la bougie de l'UT retenue (ms) et durée d'une bougie de l'UT (ms). */
  t: number;
  tfMs: number;
  /** Début de la première bougie de la fenêtre de N bougies (ms). */
  t0: number;
  /** Première et dernière clôture de la fenêtre. */
  c0: number;
  c1: number;
  /** Pente (prix par bougie), dénominateur (prix), pente normalisée. */
  slope: number;
  den: number;
  r: number;
  /** Droite sur la fenêtre : valeur au centre de la première et de la dernière bougie. */
  y0: number;
  y1: number;
  /** Inertie K bougies plus tôt (accélération), null si absente. */
  prev: number | null;
}

export interface IndicatorMtfInertiaPoint {
  mtfInertia: true;
  /** Score global (moyenne pondérée des inerties), −100 … +100. */
  score: number;
  /** Accélération globale (moyenne pondérée des accélérations), null si aucune. */
  accel: number | null;
  /** Synchronisation, 0 … 100 % du poids des UT disponibles. */
  sync: number;
  phase: MtfInertiaPhase;
  reason: MtfInertiaReason;
  /** Sens de la phase : +1 haussier, −1 baissier, 0 sans sens. Continuation et Essoufflement : signe du score.
   *  Retournement possible : sens attendu du retournement (celui des petites UT en cas d'opposition, celui de
   *  l'accélération sinon). Stagnation : biais, signe du score s'il atteint la moitié du seuil de stagnation, sinon 0. */
  dir: -1 | 0 | 1;
  /** Moyennes pondérées des petites et des grandes UT (null : moins de 2 UT disponibles). */
  small: number | null;
  large: number | null;
  /** Une entrée par UT réglée, dans l'ordre (des plus courtes aux plus longues). */
  uts: MtfInertiaUtValue[];
}

export function isMtfInertiaPoint(v: unknown): v is IndicatorMtfInertiaPoint {
  return typeof v === "object" && v !== null && !Array.isArray(v) && "mtfInertia" in v;
}

const wavg = (pairs: { v: number; w: number }[]): number | null => {
  let s = 0;
  let w = 0;
  for (const p of pairs) {
    s += p.v * p.w;
    w += p.w;
  }
  return w > 0 ? s / w : null;
};
/** Tolérance de la continuation : une accélération opposée de moins de 10 % du seuil d'accélération opposée compte
 *  comme nulle (bruit d'une inertie déjà saturée près de ±100). */
export const ACCEL_TOLERANCE = 0.1;
const sign = (v: number) => (v > 1e-9 ? 1 : v < -1e-9 ? -1 : 0);

/** La synthèse d'une bougie à partir des valeurs de chaque UT (exportée pour les tests). */
export function synthesizeMtfInertia(uts: MtfInertiaUtValue[], cfg: MtfInertiaSettings): IndicatorMtfInertiaPoint | null {
  const avail = uts.filter((u) => u.value !== null && u.weight > 0) as (MtfInertiaUtValue & { value: number })[];
  if (!avail.length) return null;
  const score = wavg(avail.map((u) => ({ v: u.value, w: u.weight })))!;
  const accel = wavg(avail.filter((u) => u.accel !== null).map((u) => ({ v: u.accel as number, w: u.weight })));
  const dir = sign(score);
  const totalW = avail.reduce((s, u) => s + u.weight, 0);
  const syncW = dir === 0 ? 0 : avail.filter((u) => sign(u.value) === dir && Math.abs(u.value) >= cfg.strength).reduce((s, u) => s + u.weight, 0);
  const sync = totalW > 0 ? (syncW / totalW) * 100 : 0;
  // Petites UT = moitié la plus courte, grandes = moitié la plus longue (les UT sont triées par durée).
  const half = Math.floor(avail.length / 2);
  const small = half >= 1 ? wavg(avail.slice(0, half).map((u) => ({ v: u.value, w: u.weight }))) : null;
  const large = half >= 1 ? wavg(avail.slice(avail.length - half).map((u) => ({ v: u.value, w: u.weight }))) : null;
  const opposition =
    small !== null && large !== null && sign(small) !== 0 && sign(large) !== 0 && sign(small) !== sign(large) &&
    Math.abs(small) >= cfg.strength && Math.abs(large) >= cfg.strength;
  let phase: MtfInertiaPhase;
  let reason: MtfInertiaReason = null;
  const along = accel === null ? 0 : accel * dir;
  if (opposition) {
    phase = "reversal";
    reason = "opposition";
  } else if (Math.abs(score) < cfg.stagnation) {
    phase = "stagnation";
  } else if (along <= -cfg.reversalAccel) {
    phase = "reversal";
    reason = "accel";
  } else if (sync >= cfg.sync && along >= -cfg.reversalAccel * ACCEL_TOLERANCE) {
    phase = "continuation";
  } else {
    phase = "exhaustion";
  }
  const phaseDir =
    phase === "reversal"
      ? reason === "opposition"
        ? sign(small ?? 0)
        : sign(accel ?? 0)
      : phase === "stagnation"
        ? Math.abs(score) >= cfg.stagnation / 2
          ? dir
          : 0
        : dir;
  return { mtfInertia: true, score, accel, sync, phase, reason, dir: phaseDir as -1 | 0 | 1, small, large, uts };
}

/**
 * Les valeurs de l'indicateur sur les bougies du graphique. `timeframeCandles` : bougies de chaque UT ; l'UT du
 * graphique lui-même, absente, est prise sur ses bougies (et le 1 jour sur `dailyCandles`).
 */
export function computeMtfInertiaValues(
  data: Candle[],
  cfg: MtfInertiaSettings,
  timeframeCandles: Partial<Record<MtfInertiaTimeframe, Candle[]>> | undefined,
  dailyCandles?: Candle[]
): (IndicatorMtfInertiaPoint | null)[] {
  if (!data.length) return [];
  const chartMs = inferBarMs(data);
  const perTf = cfg.timeframes.map((tf) => {
    const tfMs = MTF_TF_SECONDS[tf] * 1000;
    let own = timeframeCandles?.[tf];
    if ((!own || own.length < 2) && FROM_1H[tf]) {
      // 2H / 3H : depuis les bougies 1H (celles de l'application, ou le graphique s'il est en 1H).
      const h1 = timeframeCandles?.["1h"] && timeframeCandles["1h"].length > 1 ? timeframeCandles["1h"] : chartMs === 3_600_000 ? data : undefined;
      if (h1) own = aggregateCandles(h1, tfMs);
    }
    const list = own && own.length > 1 ? own : tfMs === chartMs ? data : tf === "1d" && dailyCandles && dailyCandles.length > 1 ? dailyCandles : null;
    const finer = tfMs < chartMs;
    if (!list) return { tf, series: null, map: null, finer, list: null, tfMs };
    const series = computeUtInertia(list, cfg);
    const map = list === data ? data.map((_, i) => i) : alignToChart(data, chartMs, list, tfMs, cfg.closedOnly);
    return { tf, series, map, finer, list, tfMs };
  });
  // Tracé continu : chaque UT plus longue que le graphique est un point à la clôture de chacune de ses bougies (la
  // dernière, en cours, à sa valeur du moment), joints par une courbe monotone sur l'axe du temps du graphique ; une UT
  // plus fine que le graphique (valeur en dents de scie) est lissée sur 3 bougies.
  const ends = data.map((c) => c.date.getTime() + chartMs);
  const smooth = perTf.map(({ series, map, finer, list, tfMs }) => {
    if (!series || !list || !map) return null;
    if (finer) {
      const raw = map.map((k) => (k >= 0 ? series.inertia[k] : NaN));
      return emaSmooth(raw, 3);
    }
    if (list === data) return data.map((_, i) => series.inertia[i]);
    // Sur l'axe des bougies du graphique (indice fractionnaire de chaque clôture), pas sur le temps : les week-ends et
    // les nuits sans bougies ne cassent pas la courbe.
    const xs: number[] = [];
    const ys: number[] = [];
    let j0 = 0;
    list.forEach((c, j) => {
      const v = series.inertia[j];
      if (!Number.isFinite(v)) return;
      const x = c.date.getTime() + tfMs;
      while (j0 + 1 < ends.length && ends[j0 + 1] <= x) j0++;
      const fx =
        x < ends[0] ? (x - ends[0]) / chartMs
        : j0 + 1 < ends.length ? j0 + Math.min(1, (x - ends[j0]) / Math.max(1, ends[j0 + 1] - ends[j0]))
        : j0 + (x - ends[j0]) / chartMs;
      if (xs.length && fx <= xs[xs.length - 1] + 1e-9) ys[ys.length - 1] = v;
      else {
        xs.push(fx);
        ys.push(v);
      }
    });
    const out = monotoneInterpolate(xs, ys, ends.map((_, i) => i));
    // Rien avant la première valeur réellement disponible sur le graphique.
    return out.map((v, i) => (map[i] >= 0 && Number.isFinite(series.inertia[map[i]]) ? v : NaN));
  });
  return data.map((_, i) => {
    const uts: MtfInertiaUtValue[] = perTf.map(({ tf, series, map, finer, list, tfMs }, t) => {
      const k = map ? map[i] : -1;
      const v = series && k >= 0 ? series.inertia[k] : NaN;
      const a = series && k >= 0 ? series.accel[k] : NaN;
      let d: MtfInertiaUtDetail | undefined;
      if (series && list && k >= 0 && Number.isFinite(v)) {
        const n = cfg.length;
        const slope = series.slope[k];
        const prev = k - cfg.accelLength >= 0 ? series.inertia[k - cfg.accelLength] : NaN;
        d = {
          t: list[k].date.getTime(),
          tfMs,
          t0: list[k - n + 1].date.getTime(),
          c0: list[k - n + 1].close,
          c1: list[k].close,
          slope,
          den: series.den[k],
          r: series.normalized[k],
          y0: series.center[k] - (slope * (n - 1)) / 2,
          y1: series.center[k] + (slope * (n - 1)) / 2,
          prev: Number.isFinite(prev) ? prev : null,
        };
      }
      const sm = smooth[t]?.[i];
      return {
        tf,
        value: Number.isFinite(v) ? v : null,
        accel: Number.isFinite(a) ? a : null,
        weight: mtfInertiaWeight(cfg, tf),
        smooth: sm !== undefined && Number.isFinite(sm) ? sm : null,
        ...(finer ? { finer } : {}),
        ...(d ? { d } : {}),
      };
    });
    const point = synthesizeMtfInertia(uts, cfg);
    if (point) applyMtfInertiaPlot(point.uts, cfg.display, cfg.nestAmplitude);
    return point;
  });
}

// ------------------------------------------------------------------------------------------------------------------
// Tracé : épaisseur par UT, affichage imbriqué
// ------------------------------------------------------------------------------------------------------------------

/** Épaisseurs automatiques des courbes des UT : la plus courte la plus fine, la plus longue la plus épaisse. */
export const MTF_INERTIA_WIDTH_MIN = 1;
export const MTF_INERTIA_WIDTH_MAX = 3.5;

/**
 * Épaisseur de chaque UT, triées par durée : réparties à intervalles égaux de `min` (la plus courte) à `max` (la plus
 * longue) ; une seule UT prend le milieu, deux prennent `min` et `max`. Recalculé à chaque ajout ou retrait d'UT.
 */
export function mtfInertiaLineWidths(
  timeframes: MtfInertiaTimeframe[],
  min = MTF_INERTIA_WIDTH_MIN,
  max = MTF_INERTIA_WIDTH_MAX
): Partial<Record<MtfInertiaTimeframe, number>> {
  const tfs = [...new Set(timeframes)].sort((a, b) => MTF_TF_SECONDS[a] - MTF_TF_SECONDS[b]);
  const out: Partial<Record<MtfInertiaTimeframe, number>> = {};
  tfs.forEach((tf, k) => {
    out[tf] = tfs.length === 1 ? (min + max) / 2 : min + ((max - min) * k) / (tfs.length - 1);
  });
  return out;
}

/** Épaisseur de la courbe (et de la droite sur les prix) d'une UT : automatique selon l'UT, ou la valeur manuelle. */
export function mtfInertiaLineWidth(cfg: MtfInertiaSettings, tf: MtfInertiaTimeframe): number {
  if (!cfg.autoWidth) return cfg.utLineWidth;
  return mtfInertiaLineWidths(cfg.timeframes)[tf] ?? cfg.utLineWidth;
}

/** Facteur de l'écart d'une UT imbriquée selon son rang sous l'UT de référence (1 : juste en dessous) :
 *  amplitude, puis × 0,7 à chaque niveau (0,3, 0,21, 0,147… par défaut). */
export function mtfNestScale(depth: number, amplitude = MTF_INERTIA_DEFAULTS.nestAmplitude): number {
  return depth <= 0 ? 1 : amplitude * Math.pow(0.7, depth - 1);
}

/** Moyenne exponentielle sur `span` valeurs ; NaN tant qu'aucune valeur, et repart après un trou. */
export function emaSmooth(values: number[], span: number): number[] {
  const k = 2 / (span + 1);
  let prev = NaN;
  return values.map((v) => {
    if (!Number.isFinite(v)) {
      prev = NaN;
      return NaN;
    }
    prev = Number.isFinite(prev) ? prev + k * (v - prev) : v;
    return prev;
  });
}

/**
 * Interpolation cubique monotone (Fritsch–Carlson) des points (xs, ys), xs croissants, évaluée en `at` (croissants) :
 * passe par chaque point, sans dépasser les valeurs voisines (pas de rebond artificiel). Avant le premier point : NaN ;
 * après le dernier : la dernière valeur.
 */
export function monotoneInterpolate(xs: number[], ys: number[], at: number[]): number[] {
  const n = xs.length;
  if (!n) return at.map(() => NaN);
  if (n === 1) return at.map((x) => (x >= xs[0] ? ys[0] : NaN));
  const dx: number[] = [];
  const m: number[] = [];
  for (let k = 0; k < n - 1; k++) {
    dx.push(xs[k + 1] - xs[k]);
    m.push(dx[k] > 0 ? (ys[k + 1] - ys[k]) / dx[k] : 0);
  }
  const t: number[] = new Array(n);
  t[0] = m[0];
  t[n - 1] = m[n - 2];
  for (let k = 1; k < n - 1; k++) t[k] = m[k - 1] * m[k] <= 0 ? 0 : (m[k - 1] + m[k]) / 2;
  for (let k = 0; k < n - 1; k++) {
    if (m[k] === 0) {
      t[k] = 0;
      t[k + 1] = 0;
      continue;
    }
    const a = t[k] / m[k];
    const b = t[k + 1] / m[k];
    const h = a * a + b * b;
    if (h > 9) {
      const tau = 3 / Math.sqrt(h);
      t[k] = tau * a * m[k];
      t[k + 1] = tau * b * m[k];
    }
  }
  const out: number[] = [];
  let k = 0;
  for (const x of at) {
    if (x < xs[0]) {
      out.push(NaN);
      continue;
    }
    if (x >= xs[n - 1]) {
      out.push(ys[n - 1]);
      continue;
    }
    while (k < n - 2 && x >= xs[k + 1]) k++;
    while (k > 0 && x < xs[k]) k--;
    const h = dx[k];
    const u = h > 0 ? (x - xs[k]) / h : 0;
    const u2 = u * u;
    const u3 = u2 * u;
    out.push((2 * u3 - 3 * u2 + 1) * ys[k] + (u3 - 2 * u2 + u) * h * t[k] + (-2 * u3 + 3 * u2) * ys[k + 1] + (u3 - u2) * h * t[k + 1]);
  }
  return out;
}

/**
 * Position tracée de chaque UT (`plot`) et la courbe autour de laquelle elle oscille (`plotBase`), sans toucher à
 * l'inertie brute (`value`, celle du score, de la synchronisation, de la phase, de la légende).
 *  - absolu : plot = inertie, autour de 0 (comme avant, sans lissage) ;
 *  - imbriqué : la plus longue UT disponible est tracée telle quelle (inertie lissée, −100 … +100) ; chaque UT plus
 *    courte oscille autour de la courbe de l'UT disponible juste au-dessus, selon son ÉCART à elle :
 *    plot(k) = plot(k+1) + s × (inertie(k) − inertie(k+1)), s = mtfNestScale(rang, amplitude). Elle croise la courbe
 *    supérieure quand son inertie croise celle de l'UT supérieure. Une UT sans valeur est sautée.
 * `uts` est trié de la plus courte à la plus longue (comme `cfg.timeframes`).
 */
export function applyMtfInertiaPlot(uts: MtfInertiaUtValue[], display: MtfInertiaSettings["display"], amplitude = MTF_INERTIA_DEFAULTS.nestAmplitude): void {
  let anchor: { plot: number; value: number; tf: MtfInertiaTimeframe } | null = null;
  let depth = 0;
  for (let k = uts.length - 1; k >= 0; k--) {
    const u = uts[k];
    const c = display === "absolute" ? u.value : (u.smooth ?? u.value);
    u.parentValue = null;
    u.nestScale = undefined;
    if (c === null || c === undefined) {
      u.plot = null;
      u.plotBase = null;
      u.parent = null;
      continue;
    }
    if (display === "absolute" || anchor === null) {
      u.plot = c;
      u.plotBase = 0;
      u.parent = null;
    } else {
      depth++;
      const sc = mtfNestScale(depth, amplitude);
      u.plot = anchor.plot + sc * (c - anchor.value);
      u.plotBase = anchor.plot;
      u.parent = anchor.tf;
      u.parentValue = anchor.value;
      u.nestScale = sc;
    }
    if (display !== "absolute") anchor = { plot: u.plot, value: c, tf: u.tf };
  }
}

// ------------------------------------------------------------------------------------------------------------------
// Textes
// ------------------------------------------------------------------------------------------------------------------

const TF_TXT: Record<MtfInertiaTimeframe, string> = {
  "1m": "1m", "2m": "2m", "3m": "3m", "5m": "5m", "10m": "10m", "15m": "15m", "30m": "30m", "45m": "45m", "1h": "1H", "2h": "2H", "3h": "3H", "4h": "4H", "1d": "1J", "1w": "1S",
};
const TF_TXT_EN: Partial<Record<MtfInertiaTimeframe, string>> = { "1d": "1D", "1w": "1W" };
export const mtfTfLabel = (tf: MtfInertiaTimeframe, language: "fr" | "en" | "es" = "fr") =>
  (language === "fr" ? undefined : TF_TXT_EN[tf]) ?? TF_TXT[tf];

type L3 = { fr: string; en: string; es: string };
/** Libellés par phase et par sens : [sans sens, haussier, baissier]. */
const PHASES: Record<MtfInertiaPhase, [L3, L3, L3]> = {
  continuation: [
    { fr: "Continuation", en: "Continuation", es: "Continuación" },
    { fr: "Continuation haussière ▲", en: "Bullish continuation ▲", es: "Continuación alcista ▲" },
    { fr: "Continuation baissière ▼", en: "Bearish continuation ▼", es: "Continuación bajista ▼" },
  ],
  exhaustion: [
    { fr: "Essoufflement", en: "Exhaustion", es: "Agotamiento" },
    { fr: "Essoufflement haussier ▲", en: "Bullish exhaustion ▲", es: "Agotamiento alcista ▲" },
    { fr: "Essoufflement baissier ▼", en: "Bearish exhaustion ▼", es: "Agotamiento bajista ▼" },
  ],
  stagnation: [
    { fr: "Stagnation", en: "Stagnation", es: "Estancamiento" },
    { fr: "Stagnation (biais haussier)", en: "Stagnation (bullish bias)", es: "Estancamiento (sesgo alcista)" },
    { fr: "Stagnation (biais baissier)", en: "Stagnation (bearish bias)", es: "Estancamiento (sesgo bajista)" },
  ],
  reversal: [
    { fr: "Retournement possible", en: "Possible reversal", es: "Posible giro" },
    { fr: "Retournement possible à la hausse ▲", en: "Possible reversal up ▲", es: "Posible giro al alza ▲" },
    { fr: "Retournement possible à la baisse ▼", en: "Possible reversal down ▼", es: "Posible giro a la baja ▼" },
  ],
};
/** Teinte d'une phase, la même dans le panneau, la légende et sur les prix : vert si haussière, rouge si baissière
 *  (pour un retournement, le sens attendu du retournement), neutre pour la stagnation et sans sens. */
export function mtfPhaseTone(phase: MtfInertiaPhase, dir: number): "up" | "down" | "flat" {
  if (phase === "stagnation" || dir === 0) return "flat";
  return dir > 0 ? "up" : "down";
}

/** Libellé d'une phase ; avec `dir`, le libellé orienté (« Continuation haussière ▲ », « Retournement possible à la baisse ▼ »…). */
export const mtfPhaseLabel = (p: MtfInertiaPhase, language: "fr" | "en" | "es" = "fr", dir = 0) =>
  PHASES[p][dir > 0 ? 1 : dir < 0 ? 2 : 0][language];
/** Libellé orienté de la phase d'un point. */
export const mtfPointPhaseLabel = (p: Pick<IndicatorMtfInertiaPoint, "phase" | "dir">, language: "fr" | "en" | "es" = "fr") =>
  mtfPhaseLabel(p.phase, language, p.dir);
/** Clé d'un changement de phase : la phase et son sens (le biais d'une stagnation ne compte pas). */
export const mtfPhaseKey = (p: Pick<IndicatorMtfInertiaPoint, "phase" | "dir">) => (p.phase === "stagnation" ? "stagnation" : `${p.phase}${p.dir}`);

/** Valeur signée arrondie : « +42 », « −7 », « — » si absente. */
export function fmtSigned(v: number | null | undefined): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return "—";
  const r = Math.round(v);
  return r > 0 ? `+${r}` : r < 0 ? `−${Math.abs(r)}` : "0";
}
