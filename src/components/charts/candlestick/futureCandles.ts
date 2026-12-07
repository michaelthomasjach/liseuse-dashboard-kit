import type { Candle } from "./interfaces/Candle.interface";

/**
 * Outil « Bougies futures » : des bougies ajoutées après la dernière bougie réelle, à la main (la souris fixe le
 * nombre de bougies et le prix d'arrivée), pour voir comment les indicateurs réagiraient à ce scénario.
 *
 * Module pur (aucun état React) : génération du chemin de prix, horloge des bougies futures (séances du marché),
 * passage d'une unité de temps à l'autre (agrégation, découpe) et lecture prudente de l'état sérialisé.
 *
 * ## Modèle de stockage
 *
 * Les bougies sont gardées **dans l'unité où elles ont été dessinées**, par segments (un segment = un clic), chacun
 * avec la durée de ses bougies (`unit`, en ms) et leurs dates absolues. Rien n'est converti à l'enregistrement : la
 * conversion se fait à l'affichage, vers l'unité du graphique, par `buildProjection`. Deux unités peuvent donc
 * coexister (5 minutes puis 15 minutes) sans perte : chaque bougie garde sa propre durée.
 *
 * ## Affichage dans une autre unité
 *
 * Les périodes de l'unité affichée sont celles de l'horloge (`candleClock`) apprise sur les bougies réelles de cette
 * unité, à partir de la dernière bougie réelle : b0 (la dernière réelle), b1, b2… Une bougie stockée [t, t + unit) :
 * - contient au moins un début de période (unité stockée ≥ unité affichée) : elle est découpée en autant de
 *   sous-bougies (`splitCandle`, dont l'agrégation redonne exactement la bougie d'origine) ;
 * - n'en contient aucun (unité stockée < unité affichée) : elle rejoint la période qui la contient.
 * Les morceaux d'une même période sont agrégés (ouverture du premier, clôture du dernier, haut max, bas min, volumes
 * additionnés). La période b0 est celle de la dernière bougie réelle : ce qui y tombe y est **fusionné** (la bougie en
 * cours de l'unité supérieure prend la partie projetée — son plus haut, son plus bas, sa clôture, son volume) et elle
 * est alors dessinée comme projetée. Ce qui tombe avant b0 est dépassé par les vraies bougies et ignoré.
 */

const DAY_MS = 86_400_000;

/** Une bougie future enregistrée : [date (ms), ouverture, plus haut, plus bas, clôture, volume ou null]. */
export type FutureCandleTuple = [t: number, open: number, high: number, low: number, close: number, volume: number | null];

/** Les bougies ajoutées d'un seul geste, dans l'unité de temps du graphique à ce moment. */
export interface FutureCandlesSegment {
  /** Durée d'une bougie du segment, en ms (l'écart habituel entre deux bougies réelles quand il a été dessiné). */
  unit: number;
  /** L'unité de temps du graphique (`timeframe`) quand il a été dessiné, pour information. */
  tf?: string;
  /** Les bougies, de la plus ancienne à la plus récente. */
  c: FutureCandleTuple[];
  /** Les réglages qui l'ont produit (aléa, bornes, mèches, volume, tirage) : ses paramètres, qui le redessinent.
   *  Absent (segment ajouté avant cette option) : les réglages de l'outil. */
  s?: FutureCandlesSettings;
}

/** Bougies futures de chaque symbole (clé : `symbol` du graphique, `""` sans symbole). Sérialisable en JSON tel quel. */
export type ProjectedCandlesBySymbol = Record<string, FutureCandlesSegment[]>;

/** Réglages de l'outil. */
export interface FutureCandlesSettings {
  /** Part d'aléa dans le chemin, de 0 (pente régulière) à 100 % (écarts à la pente jusqu'à une fois et demie
   *  l'amplitude moyenne des 20 dernières bougies réelles, ou la pente si elle est plus forte, dans les bornes). */
  randomness: number;
  /** Plus forte baisse permise sur une bougie, en % (de −50 à −0,01). */
  minChangePct: number;
  /** Plus forte hausse permise sur une bougie, en % (de 0,01 à 50). */
  maxChangePct: number;
  /** Hauteur maximale des mèches, en % de l'amplitude moyenne (haut − bas) des 20 dernières bougies réelles (0 à 300). */
  wickPct: number;
  /** Écart maximal du volume autour de la moyenne des 20 derniers volumes réels, en % (0 à 100). */
  volumeVariationPct: number;
  /** Graine de l'aléa : le même tirage tant qu'elle ne change pas (« Nouveau tirage » en tire une autre). */
  seed: number;
}

export const DEFAULT_FUTURE_CANDLES_SETTINGS: FutureCandlesSettings = {
  randomness: 0,
  minChangePct: -5,
  maxChangePct: 5,
  wickPct: 50,
  volumeVariationPct: 30,
  seed: 1,
};

/** Bornes des réglages (voir `normalizeFutureCandlesSettings`). */
export const FUTURE_CANDLES_LIMITS = {
  randomness: [0, 100],
  minChangePct: [-50, -0.01],
  maxChangePct: [0.01, 50],
  wickPct: [0, 300],
  volumeVariationPct: [0, 100],
} as const;

/** Au plus autant de bougies par geste, et au total par symbole. */
export const MAX_FUTURE_CANDLES_PER_SEGMENT = 500;
export const MAX_FUTURE_CANDLES_PER_SYMBOL = 5000;

const clampNum = (v: unknown, lo: number, hi: number, fallback: number): number => {
  const n = typeof v === "number" ? v : typeof v === "string" ? Number(v) : NaN;
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : fallback;
};

/** Réglages complets et bornés : un champ absent, illisible ou hors bornes prend la valeur par défaut ou la borne. */
export function normalizeFutureCandlesSettings(input?: Partial<FutureCandlesSettings> | null): FutureCandlesSettings {
  const d = DEFAULT_FUTURE_CANDLES_SETTINGS;
  const s = input ?? {};
  const L = FUTURE_CANDLES_LIMITS;
  const seed = Math.round(clampNum(s.seed, 1, 2_147_483_646, d.seed));
  return {
    randomness: clampNum(s.randomness, L.randomness[0], L.randomness[1], d.randomness),
    minChangePct: clampNum(s.minChangePct, L.minChangePct[0], L.minChangePct[1], d.minChangePct),
    maxChangePct: clampNum(s.maxChangePct, L.maxChangePct[0], L.maxChangePct[1], d.maxChangePct),
    wickPct: clampNum(s.wickPct, L.wickPct[0], L.wickPct[1], d.wickPct),
    volumeVariationPct: clampNum(s.volumeVariationPct, L.volumeVariationPct[0], L.volumeVariationPct[1], d.volumeVariationPct),
    seed,
  };
}

/** Une autre graine que `previous` (bouton « Nouveau tirage »). */
export function nextFutureCandlesSeed(previous: number, entropy: number = Math.random()): number {
  let seed = 1 + Math.floor(entropy * 2_147_483_645);
  if (seed === previous) seed = (seed % 2_147_483_645) + 1;
  return seed;
}

// ---------------------------------------------------------------------------------------------------------------------
// Aléa déterministe

function mix32(a: number): number {
  a = Math.imul(a ^ (a >>> 16), 0x7feb352d);
  a = Math.imul(a ^ (a >>> 15), 0x846ca68b);
  return (a ^ (a >>> 16)) >>> 0;
}

/** Nombre pseudo-aléatoire dans [0, 1), fonction de la graine, du rang de la bougie et du canal (pas, mèches,
 *  volume) seulement : l'aperçu ne tremble pas quand la souris bouge, et chaque bougie garde son tirage. */
export function futureNoise01(seed: number, index: number, channel: number): number {
  return mix32((mix32((mix32(seed | 0) + (index | 0)) | 0) + Math.imul(channel + 1, 0x9e3779b1)) | 0) / 4294967296;
}

// ---------------------------------------------------------------------------------------------------------------------
// Chemin de prix

export interface FutureCandlePathInput {
  /** Clôture de la dernière bougie (réelle ou déjà projetée) : l'ouverture de la première nouvelle bougie. */
  lastClose: number;
  /** Prix visé par la clôture de la dernière nouvelle bougie. */
  target: number;
  /** Nombre de bougies à ajouter (au moins 1). */
  count: number;
  settings: FutureCandlesSettings;
  /** Rang de la première nouvelle bougie dans toute la projection (0 pour la toute première) : la clé de l'aléa, pour
   *  que deux segments successifs ne répètent pas le même motif. */
  noiseOffset?: number;
  /** Amplitude moyenne (haut − bas) / clôture des bougies réelles récentes, en fraction : l'échelle des mèches. */
  typicalRange?: number;
  /** Volume moyen des bougies réelles récentes ; absent : bougies sans volume. */
  baseVolume?: number;
}

export interface FutureCandleOhlcv {
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number;
}

export interface FutureCandlePath {
  candles: FutureCandleOhlcv[];
  /** Faux quand les bornes par bougie ne permettent pas d'atteindre la cible : le chemin s'arrête au plus loin. */
  reached: boolean;
  /** Clôture de la dernière bougie (la cible quand elle est atteinte). */
  finalClose: number;
  /** Variation totale, en %. */
  totalPct: number;
  /** Variation moyenne par bougie (composée), en %. */
  stepPct: number;
}

/**
 * Les log-rendements des bougies : la même pente pour chacune (`ln(cible / départ) / n`), plus, avec de l'aléa, un
 * bruit autour de cette pente (au plus ± `noiseScale` à 100 %, jamais plus que la demi-largeur des bornes) dont la
 * moyenne est retirée ; puis chaque pas est ramené dans les bornes et l'écart à la
 * cible redistribué sur les pas qui ne sont pas en butée, jusqu'à ce que la somme tombe exactement sur la cible (ou que
 * tous soient en butée : cible inatteignable).
 */
export function futureLogSteps(total: number, count: number, settings: FutureCandlesSettings, noiseOffset = 0, noiseScale?: number): { steps: number[]; reached: boolean } {
  const n = Math.max(1, Math.floor(count));
  const lo = Math.log(1 + settings.minChangePct / 100);
  const hi = Math.log(1 + settings.maxChangePct / 100);
  const mu = total / n;
  // Écart maximal du bruit à 100 % d'aléa : `noiseScale` (l'agitation habituelle du marché, voir
  // generateFutureCandlePath), ou la pente si elle est plus forte ; sans échelle connue, la demi-largeur des bornes.
  const scale = noiseScale !== undefined && noiseScale > 0 ? Math.max(noiseScale, Math.abs(mu)) : (hi - lo) / 2;
  const amplitude = Math.min(scale, (hi - lo) / 2) * (settings.randomness / 100);
  const noise = Array.from({ length: n }, (_, k) => (amplitude > 0 ? amplitude * (2 * futureNoise01(settings.seed, noiseOffset + k, 1) - 1) : 0));
  const meanNoise = noise.reduce((a, b) => a + b, 0) / n;
  const steps = noise.map((e) => mu + e - meanNoise);
  let reached = false;
  for (let iter = 0; iter <= n + 2; iter++) {
    let sum = 0;
    for (let k = 0; k < n; k++) {
      steps[k] = Math.min(hi, Math.max(lo, steps[k]));
      sum += steps[k];
    }
    const residual = total - sum;
    if (Math.abs(residual) <= 1e-12 * Math.max(1, Math.abs(total))) {
      reached = true;
      break;
    }
    const free: number[] = [];
    for (let k = 0; k < n; k++) if (residual > 0 ? steps[k] < hi - 1e-15 : steps[k] > lo + 1e-15) free.push(k);
    if (free.length === 0) break;
    const share = residual / free.length;
    for (const k of free) steps[k] += share;
  }
  return { steps, reached };
}

/** Les bougies d'un segment : chaque clôture suit les log-rendements de `futureLogSteps`, l'ouverture reprend la
 *  clôture précédente, les mèches et le volume sont tirés dans leurs bornes. */
export function generateFutureCandlePath(input: FutureCandlePathInput): FutureCandlePath {
  const settings = normalizeFutureCandlesSettings(input.settings);
  const count = Math.max(1, Math.min(MAX_FUTURE_CANDLES_PER_SEGMENT, Math.floor(input.count)));
  const lastClose = input.lastClose > 0 ? input.lastClose : 1;
  const target = input.target > 0 ? input.target : lastClose * 1e-6;
  const offset = input.noiseOffset ?? 0;
  const total = Math.log(target / lastClose);
  // Agitation des bougies réelles : à 100 % d'aléa, une bougie s'écarte de la pente d'au plus une fois et demie
  // l'amplitude moyenne des dernières bougies réelles — des bougies aléatoires du même ordre que les vraies, dans
  // n'importe quelle unité de temps (les bornes par bougie restent le plafond).
  const noiseScale = input.typicalRange !== undefined && input.typicalRange > 0 ? Math.log(1 + 1.5 * input.typicalRange) : undefined;
  const { steps, reached } = futureLogSteps(total, count, settings, offset, noiseScale);
  const typical = input.typicalRange !== undefined && input.typicalRange > 0 ? input.typicalRange : Math.max(0.002, Math.abs(total / count));
  // Mèches à l'échelle de la bougie : un pourcentage de son corps, avec un plancher d'un tiers de l'amplitude moyenne
  // des bougies réelles (une bougie presque plate garde une petite mèche, pas une aiguille démesurée).
  const wickFactor = settings.wickPct / 100;
  const wickFloor = typical / 3;
  const volumeSpread = settings.volumeVariationPct / 100;
  const candles: FutureCandleOhlcv[] = [];
  let open = lastClose;
  let logSum = 0;
  for (let k = 0; k < count; k++) {
    logSum += steps[k];
    // La dernière clôture tombe exactement sur la cible quand elle est atteinte (pas d'écart d'arrondi accumulé).
    const close = reached && k === count - 1 ? target : lastClose * Math.exp(logSum);
    const top = Math.max(open, close);
    const bottom = Math.min(open, close);
    const wickScale = wickFactor * Math.max(Math.abs(Math.log(close / open)), wickFloor);
    const upper = wickScale > 0 ? wickScale * (0.15 + 0.85 * futureNoise01(settings.seed, offset + k, 2)) : 0;
    const lower = wickScale > 0 ? wickScale * (0.15 + 0.85 * futureNoise01(settings.seed, offset + k, 3)) : 0;
    const candle: FutureCandleOhlcv = { open, high: top * (1 + upper), low: Math.max(bottom * (1 - lower), bottom * 0.05), close };
    if (input.baseVolume !== undefined && input.baseVolume > 0) {
      candle.volume = Math.max(0, input.baseVolume * (1 + volumeSpread * (2 * futureNoise01(settings.seed, offset + k, 4) - 1)));
    }
    candles.push(candle);
    open = close;
  }
  const finalClose = candles[candles.length - 1].close;
  return {
    candles,
    reached,
    finalClose,
    totalPct: (finalClose / lastClose - 1) * 100,
    stepPct: (Math.exp(Math.log(finalClose / lastClose) / count) - 1) * 100,
  };
}

/** Amplitude moyenne (haut − bas) / clôture et volume moyen des `window` dernières bougies réelles. */
export function recentCandleStats(data: Candle[], window = 20): { typicalRange?: number; baseVolume?: number } {
  const slice = data.slice(Math.max(0, data.length - window));
  let rangeSum = 0;
  let rangeCount = 0;
  let volumeSum = 0;
  let volumeCount = 0;
  for (const c of slice) {
    if (c.close > 0 && c.high >= c.low) {
      rangeSum += (c.high - c.low) / c.close;
      rangeCount++;
    }
    if (typeof c.volume === "number" && Number.isFinite(c.volume)) {
      volumeSum += c.volume;
      volumeCount++;
    }
  }
  return {
    typicalRange: rangeCount > 0 && rangeSum > 0 ? rangeSum / rangeCount : undefined,
    baseVolume: volumeCount > 0 ? volumeSum / volumeCount : undefined,
  };
}

// ---------------------------------------------------------------------------------------------------------------------
// Horloge des bougies futures

/** Les dates des bougies à venir dans une unité de temps : `next(t)` est le début de la bougie qui suit celle qui
 *  commence à `t`, en sautant les heures et les jours sans cotation. */
export interface CandleClock {
  /** Durée habituelle d'une bougie (ms). */
  unit: number;
  next(t: number): number;
}

/** L'écart le plus courant entre deux bougies (médiane des écarts positifs des `window` dernières). 0 sans écart. */
export function medianCandleSpacing(data: Candle[], window = 1000): number {
  const gaps: number[] = [];
  for (let i = Math.max(1, data.length - window); i < data.length; i++) {
    const gap = data[i].date.getTime() - data[i - 1].date.getTime();
    if (gap > 0) gaps.push(gap);
  }
  if (gaps.length === 0) return 0;
  gaps.sort((a, b) => a - b);
  return gaps[Math.floor(gaps.length / 2)];
}

const dayStart = (ms: number): number => Math.floor(ms / DAY_MS) * DAY_MS;
/** Profil de séance d'un jour UTC : 0 du lundi au vendredi, 1 le samedi, 2 le dimanche (comme sessionExtrapolation). */
const dayProfile = (ms: number): number => {
  const d = new Date(ms).getUTCDay();
  return d === 6 ? 1 : d === 0 ? 2 : 0;
};

/**
 * L'horloge apprise sur les bougies réelles d'une unité de temps.
 *
 * - Moins d'un jour : les heures de début de bougie observées (UTC), un profil du lundi au vendredi, un pour le samedi,
 *   un pour le dimanche ; la bougie suivante est la prochaine heure observée, le jour même ou le prochain jour coté.
 *   Une séance de 9 h 30 garde donc ses bougies à 9 h 30, 9 h 35… et la nuit comme le week-end sont sautés.
 * - Journalier : le jour suivant parmi les jours de la semaine observés (le week-end sauté pour une action).
 * - Hebdomadaire : sept jours plus tard. Mensuel et au-delà : le même jour, autant de mois plus tard.
 *
 * `null` sans au moins deux bougies d'écart positif.
 */
export function candleClock(data: Candle[], window = 3000): CandleClock | null {
  const unit = medianCandleSpacing(data);
  if (!(unit > 0)) return null;
  const recent = data.slice(Math.max(0, data.length - window));
  if (unit < DAY_MS * 0.9) {
    const profiles: number[][] = [[], [], []];
    const seen = [new Set<number>(), new Set<number>(), new Set<number>()];
    for (const c of recent) {
      const t = c.date.getTime();
      const p = dayProfile(t);
      const tod = t - dayStart(t);
      if (!seen[p].has(tod)) {
        seen[p].add(tod);
        profiles[p].push(tod);
      }
    }
    for (const p of profiles) p.sort((a, b) => a - b);
    if (profiles.every((p) => p.length === 0)) return { unit, next: (t) => t + unit };
    return {
      unit,
      next(t) {
        const candidate = t + unit;
        let day = dayStart(candidate);
        let from = candidate - day;
        for (let guard = 0; guard < 21; guard++) {
          const tods = profiles[dayProfile(day)];
          // Première heure observée à partir de `from` (une seconde de tolérance pour les horodatages arrondis).
          let lo = 0;
          let hi = tods.length;
          while (lo < hi) {
            const mid = (lo + hi) >> 1;
            if (tods[mid] < from - 1000) lo = mid + 1;
            else hi = mid;
          }
          if (lo < tods.length) return day + tods[lo];
          day += DAY_MS;
          from = 0;
        }
        return candidate;
      },
    };
  }
  if (unit < DAY_MS * 4) {
    const weekdays = new Set(recent.map((c) => c.date.getUTCDay()));
    return {
      unit,
      next(t) {
        let c = t + DAY_MS;
        for (let guard = 0; guard < 7 && weekdays.size > 0 && !weekdays.has(new Date(c).getUTCDay()); guard++) c += DAY_MS;
        return c;
      },
    };
  }
  if (unit < DAY_MS * 20) return { unit, next: (t) => t + Math.round(unit / (7 * DAY_MS)) * 7 * DAY_MS };
  const months = Math.max(1, Math.round(unit / (30.44 * DAY_MS)));
  return {
    unit,
    next(t) {
      const d = new Date(t);
      return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + months, Math.min(d.getUTCDate(), 28), d.getUTCHours(), d.getUTCMinutes(), d.getUTCSeconds(), d.getUTCMilliseconds());
    },
  };
}

/** Les dates des `count` bougies qui suivent celle qui commence à `from`. */
export function nextCandleTimes(clock: CandleClock, from: number, count: number): number[] {
  const out: number[] = [];
  let t = from;
  for (let k = 0; k < count; k++) {
    const n = clock.next(t);
    t = n > t ? n : t + clock.unit;
    out.push(t);
  }
  return out;
}

// ---------------------------------------------------------------------------------------------------------------------
// Passage d'une unité à l'autre

/**
 * Découpe une bougie en `parts` sous-bougies cohérentes : le prix suit le trajet ouverture → plus bas → plus haut →
 * clôture pour une bougie haussière (ouverture → plus haut → plus bas → clôture pour une baissière), à vitesse
 * constante, et chaque sous-bougie en prend un morceau. Leur agrégation redonne exactement l'ouverture, le plus haut,
 * le plus bas et la clôture d'origine ; le volume est partagé (un peu inégalement, sans hasard), sa somme conservée.
 */
export function splitCandle(c: FutureCandleOhlcv, parts: number): FutureCandleOhlcv[] {
  const m = Math.max(1, Math.floor(parts));
  if (m === 1) return [{ ...c }];
  const up = c.close >= c.open;
  const nodes = up ? [c.open, c.low, c.high, c.close] : [c.open, c.high, c.low, c.close];
  const at = (s: number): number => {
    const x = Math.min(3, Math.max(0, s * 3));
    const k = Math.min(2, Math.floor(x));
    return nodes[k] + (nodes[k + 1] - nodes[k]) * (x - k);
  };
  const out: FutureCandleOhlcv[] = [];
  for (let j = 0; j < m; j++) {
    const s0 = j / m;
    const s1 = (j + 1) / m;
    const open = j === 0 ? c.open : at(s0);
    const close = j === m - 1 ? c.close : at(s1);
    let high = Math.max(open, close);
    let low = Math.min(open, close);
    for (let k = 1; k <= 2; k++) {
      const s = k / 3;
      if (s > s0 && s < s1) {
        high = Math.max(high, nodes[k]);
        low = Math.min(low, nodes[k]);
      }
    }
    out.push({ open, high, low, close });
  }
  if (c.volume !== undefined) {
    // Partage du volume un peu inégal (déterministe), pour ne pas dessiner des paliers plats ; la somme est conservée.
    const weights = out.map((_, j) => 1 + 0.35 * Math.sin(j * 2.399963 + m));
    const total = weights.reduce((a, b) => a + b, 0);
    out.forEach((piece, j) => (piece.volume = (c.volume! * weights[j]) / total));
  }
  return out;
}

/** Agrège des bougies consécutives en une seule. */
export function aggregateCandles(pieces: FutureCandleOhlcv[]): FutureCandleOhlcv {
  let high = -Infinity;
  let low = Infinity;
  let volume: number | undefined;
  for (const p of pieces) {
    if (p.high > high) high = p.high;
    if (p.low < low) low = p.low;
    if (p.volume !== undefined) volume = (volume ?? 0) + p.volume;
  }
  const out: FutureCandleOhlcv = { open: pieces[0].open, high, low, close: pieces[pieces.length - 1].close };
  if (volume !== undefined) out.volume = volume;
  return out;
}

export interface Projection {
  /** Les bougies réelles, la dernière éventuellement fusionnée avec la partie projetée de sa période, puis les bougies
   *  projetées. Le tableau d'entrée quand il n'y a rien à projeter. */
  data: Candle[];
  /** Nombre de bougies réelles (les `realLength` premières de `data`). */
  realLength: number;
  /** Indice de la première bougie à dessiner comme projetée (la dernière réelle quand elle est fusionnée) ; null sans
   *  projection affichée. */
  from: number | null;
  /** La dernière bougie réelle a reçu la partie projetée de sa période (affichage dans une unité plus grande). */
  merged: boolean;
  /** Bougies projetées ajoutées après les réelles. */
  added: number;
}

/** Écart relatif au-delà duquel une projection est jugée étrangère aux bougies affichées (d'un autre symbole, ou
 *  dessinée il y a longtemps sur des cours très différents) : elle n'est alors pas affichée. */
const FOREIGN_PROJECTION_GAP = 0.35;

/**
 * Les bougies réelles suivies des bougies futures, dans l'unité de temps des bougies réelles (voir le doc du module
 * pour les règles d'agrégation et de découpe). `clock` : celle des bougies réelles (`candleClock(real)`).
 */
export function buildProjection(real: Candle[], segments: readonly FutureCandlesSegment[] | undefined, clock: CandleClock | null, maxCandles = MAX_FUTURE_CANDLES_PER_SYMBOL * 4): Projection {
  const none: Projection = { data: real, realLength: real.length, from: null, merged: false, added: 0 };
  if (!segments || segments.length === 0 || real.length === 0 || !clock) return none;
  const pieces: { t: number; unit: number; c: FutureCandleOhlcv }[] = [];
  for (const seg of segments) {
    for (const [t, open, high, low, close, volume] of seg.c) {
      const c: FutureCandleOhlcv = { open, high, low, close };
      if (volume !== null && volume !== undefined) c.volume = volume;
      pieces.push({ t, unit: seg.unit > 0 ? seg.unit : clock.unit, c });
    }
  }
  if (pieces.length === 0) return none;
  // Tri stable par date : les segments sont déjà dans l'ordre, sauf s'ils se chevauchent.
  pieces.sort((a, b) => a.t - b.t);

  const last = real[real.length - 1];
  const starts: number[] = [last.date.getTime()];
  const ensure = (upTo: number) => {
    while (starts[starts.length - 1] < upTo && starts.length <= maxCandles) {
      const prev = starts[starts.length - 1];
      const n = clock.next(prev);
      starts.push(n > prev ? n : prev + clock.unit);
    }
  };
  // Premier indice k tel que starts[k] >= t.
  const lowerBound = (t: number): number => {
    let lo = 0;
    let hi = starts.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (starts[mid] < t) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  };

  const buckets = new Map<number, FutureCandleOhlcv[]>();
  const push = (k: number, c: FutureCandleOhlcv) => {
    const list = buckets.get(k);
    if (list) list.push(c);
    else buckets.set(k, [c]);
  };
  for (const p of pieces) {
    const end = p.t + p.unit;
    if (end <= starts[0]) continue;
    // Bougie projetée de la même unité (ou plus grande) dont la vraie bougie existe déjà : la réalité prime. Fusionnée,
    // elle ajoutait à la vraie bougie ses mèches et sa clôture, qui disparaissaient à la bougie suivante.
    if (p.unit >= clock.unit * 0.99 && p.t < starts[0] + clock.unit) continue;
    ensure(end);
    if (starts.length > maxCandles) break;
    const k0 = lowerBound(p.t);
    const k1 = lowerBound(end);
    if (k1 > k0) {
      const parts = splitCandle(p.c, k1 - k0);
      for (let j = 0; j < parts.length; j++) push(k0 + j, parts[j]);
    } else if (k0 - 1 >= 0) {
      push(k0 - 1, p.c);
    }
  }
  if (buckets.size === 0) return none;

  const keys = [...buckets.keys()].sort((a, b) => a - b);
  // Une projection qui ne part pas du cours affiché n'est pas la sienne : rien n'est montré plutôt qu'un saut absurde.
  const firstOpen = buckets.get(keys[0])![0].open;
  if (!(last.close > 0) || Math.abs(firstOpen / last.close - 1) > FOREIGN_PROJECTION_GAP) return none;

  const data = real.slice();
  let merged = false;
  let added = 0;
  for (const k of keys) {
    const agg = aggregateCandles(buckets.get(k)!);
    if (k === 0) {
      merged = true;
      const volume = last.volume !== undefined || agg.volume !== undefined ? (last.volume ?? 0) + (agg.volume ?? 0) : undefined;
      const fused: Candle = { date: last.date, open: last.open, high: Math.max(last.high, agg.high), low: Math.min(last.low, agg.low), close: agg.close };
      if (volume !== undefined) fused.volume = volume;
      data[data.length - 1] = fused;
      continue;
    }
    const candle: Candle = { date: new Date(starts[k]), open: agg.open, high: agg.high, low: agg.low, close: agg.close };
    if (agg.volume !== undefined) candle.volume = agg.volume;
    data.push(candle);
    added++;
  }
  return { data, realLength: real.length, from: merged ? real.length - 1 : real.length, merged, added };
}

// ---------------------------------------------------------------------------------------------------------------------
// Place à droite pour viser

/**
 * Décalage de la vue (en px, positif : le contenu glisse vers la gauche) pour laisser de la place où viser à droite de
 * la dernière bougie : quand l'espace libre après son bord droit (`lastRightX`, en px dans le tracé) fait moins de
 * `minRoom` de la largeur du tracé, la dernière bougie est ramenée à `target` de la largeur. 0 quand la place suffit
 * (une dernière bougie hors de l'écran à gauche aussi : l'utilisateur regarde ailleurs). Le zoom ne change pas.
 */
export function futureCandlesRoomShift(lastRightX: number, width: number, minRoom = 0.35, target = 0.62): number {
  if (!(width > 0) || !Number.isFinite(lastRightX)) return 0;
  if (width - lastRightX >= width * minRoom) return 0;
  return lastRightX - width * target;
}

/**
 * Défilement automatique pendant l'aperçu : pointeur à moins de `edge` px du bord droit du tracé, la vue avance de
 * quelques px par image (de 1 au bord de la zone à `maxStep` contre le bord), comme pendant un glisser. 0 ailleurs.
 */
export function futureCandlesEdgeScroll(pointerX: number, width: number, edge = 40, maxStep = 12): number {
  if (!(width > 0) || !Number.isFinite(pointerX)) return 0;
  const distance = width - pointerX;
  if (distance >= edge) return 0;
  return Math.max(1, maxStep * (1 - Math.max(0, distance) / edge));
}

// ---------------------------------------------------------------------------------------------------------------------
// Sélection et modification d'un segment

/** L'horloge d'un segment : celle des bougies affichées quand il a été dessiné dans la même unité (heures de cotation
 *  apprises), sinon un pas régulier de sa durée de bougie. */
export function segmentClock(clock: CandleClock | null, unit: number): CandleClock {
  if (clock && Math.abs(clock.unit - unit) <= unit * 0.01) return clock;
  return { unit, next: (t) => t + unit };
}

/** Le segment dessiné dans la bougie affichée qui commence à `start` et finit à `end` (exclu) : le plus récent de ceux
 *  qui y ont des bougies. -1 sans segment. */
export function segmentIndexAt(segments: readonly FutureCandlesSegment[], start: number, end: number): number {
  for (let k = segments.length - 1; k >= 0; k--) {
    const seg = segments[k];
    if (seg.c.length === 0) continue;
    const first = seg.c[0][0];
    const last = seg.c[seg.c.length - 1][0] + (seg.unit > 0 ? seg.unit : 0);
    if (first < end && last > start) return k;
  }
  return -1;
}

/** Les bougies affichées (indices de `data`, à partir de `from`) qui portent des bougies du segment `index`. */
export function segmentDisplayRange(
  data: readonly Candle[],
  from: number,
  segments: readonly FutureCandlesSegment[],
  index: number,
  unit: number,
): { start: number; end: number } | null {
  const seg = segments[index];
  if (!seg || seg.c.length === 0) return null;
  const first = seg.c[0][0];
  const last = seg.c[seg.c.length - 1][0] + (seg.unit > 0 ? seg.unit : 0);
  let start = -1;
  let end = -1;
  for (let i = Math.max(0, from); i < data.length; i++) {
    const s = data[i].date.getTime();
    const e = i + 1 < data.length ? data[i + 1].date.getTime() : s + unit;
    if (first < e && last > s) {
      if (start < 0) start = i;
      end = i;
    } else if (start >= 0) break;
  }
  return start < 0 ? null : { start, end };
}

/** Où reprend le segment qui suit : la date de la dernière bougie, sa clôture, et si cette date a changé (les segments
 *  suivants sont alors recalés juste après). */
export interface FutureChainAnchor {
  lastT: number;
  close: number;
  moved: boolean;
}

/**
 * Raccorde les segments à partir de `start` à ce qui les précède (`anchor`) : chaque segment repart de la clôture
 * précédente (ses prix multipliés d'un même rapport, sa forme gardée) et, si la bougie d'avant a bougé dans le temps,
 * ses dates reprennent juste après elle (`segmentClock`). Un segment déjà raccordé est rendu tel quel.
 */
export function rechainFutureSegments(segments: readonly FutureCandlesSegment[], start: number, anchor: FutureChainAnchor, clock: CandleClock | null): FutureCandlesSegment[] {
  const out = segments.slice(0, start);
  let prev = anchor;
  for (let i = start; i < segments.length; i++) {
    const seg = segments[i];
    const n = seg.c.length;
    if (n === 0) continue;
    const clk = segmentClock(clock, seg.unit);
    const firstT = prev.moved ? nextCandleTimes(clk, prev.lastT, 1)[0] : seg.c[0][0];
    const moved = firstT !== seg.c[0][0];
    const ratio = prev.close > 0 && seg.c[0][1] > 0 ? prev.close / seg.c[0][1] : 1;
    const scaled = Math.abs(ratio - 1) > 1e-12;
    if (!moved && !scaled) {
      out.push(seg);
      prev = { lastT: seg.c[n - 1][0], close: seg.c[n - 1][4], moved: false };
      continue;
    }
    const times = moved ? [firstT, ...nextCandleTimes(clk, firstT, n - 1)] : seg.c.map((c) => c[0]);
    const c: FutureCandleTuple[] = seg.c.map(([, o, h, l, cl, v], k) => [times[k], roundSig(o * ratio), roundSig(h * ratio), roundSig(l * ratio), roundSig(cl * ratio), v]);
    out.push({ ...seg, c });
    prev = { lastT: times[n - 1], close: c[n - 1][4], moved };
  }
  return out;
}

/** Retire le segment `index` ; ceux qui suivent prennent sa place (même départ en date et en prix). */
export function removeFutureSegment(segments: readonly FutureCandlesSegment[], index: number, clock: CandleClock | null): FutureCandlesSegment[] {
  const removed = segments[index];
  if (!removed) return segments.slice();
  const rest = [...segments.slice(0, index), ...segments.slice(index + 1)];
  if (index >= rest.length || removed.c.length === 0) return rest;
  const firstT = removed.c[0][0];
  // Le suivant reprend exactement la première date et l'ouverture du segment retiré.
  const next = rest[index];
  const ratio = next.c[0][1] > 0 ? removed.c[0][1] / next.c[0][1] : 1;
  const clk = segmentClock(clock, next.unit);
  const times = [firstT, ...nextCandleTimes(clk, firstT, next.c.length - 1)];
  const c: FutureCandleTuple[] = next.c.map(([, o, h, l, cl, v], k) => [times[k], roundSig(o * ratio), roundSig(h * ratio), roundSig(l * ratio), roundSig(cl * ratio), v]);
  const placed = [...rest.slice(0, index), { ...next, c }, ...rest.slice(index + 1)];
  return rechainFutureSegments(placed, index + 1, { lastT: times[times.length - 1], close: c[c.length - 1][4], moved: true }, clock);
}

export interface RegenerateFutureSegmentInput {
  segments: readonly FutureCandlesSegment[];
  index: number;
  /** Nouveau nombre de bougies (par défaut : le même). */
  count?: number;
  /** Nouveau prix d'arrivée (par défaut : la clôture actuelle du segment). */
  target?: number;
  settings: FutureCandlesSettings;
  /** Horloge et statistiques des bougies réelles affichées (adaptées à l'unité du segment si elle diffère). */
  clock: CandleClock | null;
  typicalRange?: number;
  baseVolume?: number;
}

/**
 * Recalcule le segment `index` avec les réglages donnés : même départ (date et ouverture), nombre de bougies et prix
 * d'arrivée choisis, puis raccorde les segments suivants (voir `rechainFutureSegments`). Rend aussi le chemin (cible
 * atteinte ou non).
 */
export function regenerateFutureSegment(input: RegenerateFutureSegmentInput): { segments: FutureCandlesSegment[]; path: FutureCandlePath } | null {
  const { segments, index, settings, clock } = input;
  const seg = segments[index];
  if (!seg || seg.c.length === 0) return null;
  const others = futureCandleCount(segments) - seg.c.length;
  const count = Math.max(1, Math.min(MAX_FUTURE_CANDLES_PER_SEGMENT, MAX_FUTURE_CANDLES_PER_SYMBOL - others, Math.floor(input.count ?? seg.c.length)));
  const open = seg.c[0][1];
  const target = input.target !== undefined && input.target > 0 ? input.target : seg.c[seg.c.length - 1][4];
  // Statistiques des bougies affichées, ramenées à la durée des bougies du segment (amplitude en racine du temps).
  const ratio = clock && clock.unit > 0 && seg.unit > 0 ? seg.unit / clock.unit : 1;
  const path = generateFutureCandlePath({
    lastClose: open,
    target,
    count,
    settings,
    noiseOffset: futureCandleCount(segments.slice(0, index)),
    typicalRange: input.typicalRange !== undefined ? input.typicalRange * Math.sqrt(ratio) : undefined,
    baseVolume: input.baseVolume !== undefined ? input.baseVolume * ratio : undefined,
  });
  const clk = segmentClock(clock, seg.unit);
  const firstT = seg.c[0][0];
  const times = count === seg.c.length ? seg.c.map((c) => c[0]) : [firstT, ...nextCandleTimes(clk, firstT, count - 1)];
  // Le volume reste absent quand le segment n'en avait pas.
  const hadVolume = seg.c.some((c) => c[5] !== null);
  const c = path.candles.map((candle, k) => toFutureCandleTuple(times[k], hadVolume ? candle : { ...candle, volume: undefined }));
  const updated: FutureCandlesSegment = { ...seg, c, s: normalizeFutureCandlesSettings(settings) };
  const placed = [...segments.slice(0, index), updated, ...segments.slice(index + 1)];
  const lastT = times[times.length - 1];
  const moved = lastT !== seg.c[seg.c.length - 1][0];
  return { segments: rechainFutureSegments(placed, index + 1, { lastT, close: c[c.length - 1][4], moved }, clock), path };
}

// ---------------------------------------------------------------------------------------------------------------------
// Sérialisation

/** Arrondi à 10 chiffres significatifs : l'état reste compact en JSON sans changer un prix lisible. */
function roundSig(v: number): number {
  if (v === 0 || !Number.isFinite(v)) return v;
  return Number(v.toPrecision(10));
}

/** Le tuple enregistré d'une bougie (prix arrondis, volume entier ou null). */
export function toFutureCandleTuple(t: number, c: FutureCandleOhlcv): FutureCandleTuple {
  return [Math.round(t), roundSig(c.open), roundSig(c.high), roundSig(c.low), roundSig(c.close), c.volume === undefined ? null : Math.round(c.volume)];
}

const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

/** Lit des segments venus de l'extérieur (base de données, JSON) : les entrées illisibles sont écartées, chaque bougie
 *  est rendue cohérente (plus haut au-dessus de l'ouverture et de la clôture, plus bas en dessous, prix positifs). */
export function sanitizeFutureSegments(value: unknown): FutureCandlesSegment[] {
  if (!Array.isArray(value)) return [];
  const out: FutureCandlesSegment[] = [];
  let total = 0;
  for (const raw of value) {
    if (!raw || typeof raw !== "object") continue;
    const seg = raw as Partial<FutureCandlesSegment>;
    if (!isNum(seg.unit) || seg.unit <= 0 || !Array.isArray(seg.c)) continue;
    const candles: FutureCandleTuple[] = [];
    for (const tuple of seg.c) {
      if (total + candles.length >= MAX_FUTURE_CANDLES_PER_SYMBOL) break;
      if (!Array.isArray(tuple) || tuple.length < 5) continue;
      const [t, o, h, l, c, v] = tuple as unknown[];
      if (!isNum(t) || !isNum(o) || !isNum(h) || !isNum(l) || !isNum(c) || o <= 0 || c <= 0 || l <= 0) continue;
      candles.push([t, o, Math.max(h, o, c), Math.min(l, o, c), c, isNum(v) && v >= 0 ? v : null]);
    }
    if (candles.length === 0) continue;
    total += candles.length;
    const settings = seg.s && typeof seg.s === "object" && !Array.isArray(seg.s) ? normalizeFutureCandlesSettings(seg.s) : null;
    out.push({ unit: seg.unit, ...(typeof seg.tf === "string" ? { tf: seg.tf } : {}), c: candles, ...(settings ? { s: settings } : {}) });
  }
  return out;
}

/** Lit l'état de tous les symboles (voir `sanitizeFutureSegments`) ; un symbole sans bougie lisible est omis. */
export function sanitizeProjectedCandles(value: unknown): ProjectedCandlesBySymbol {
  const out: ProjectedCandlesBySymbol = {};
  if (!value || typeof value !== "object" || Array.isArray(value)) return out;
  for (const [key, segments] of Object.entries(value as Record<string, unknown>)) {
    const clean = sanitizeFutureSegments(segments);
    if (clean.length > 0) out[key] = clean;
  }
  return out;
}

/** Nombre de bougies enregistrées d'une liste de segments. */
export function futureCandleCount(segments: readonly FutureCandlesSegment[] | undefined): number {
  return (segments ?? []).reduce((sum, s) => sum + s.c.length, 0);
}
