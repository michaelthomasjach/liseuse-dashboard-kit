import type { Candle } from "./interfaces/Candle.interface";
import { computeSupertrendValues } from "./indicators";

/*
 * « Stratégie Supertrend » : un trade à chaque retournement du Supertrend.
 *
 * - Entrée : achat quand le Supertrend passe haussier (▲B), vente quand il passe baissier (▼S), à la clôture de la
 *   bougie du signal.
 * - Stop : la valeur de la ligne Supertrend sur la bougie d'entrée, fixe pendant tout le trade.
 * - Distance D = |entrée − stop| ; objectifs TPk = entrée ± multiplicateur k × D dans le sens du trade (1, 1,5 et 2 par
 *   défaut).
 * - Après TP1 ou TP2, le trade continue vers les objectifs suivants, stop inchangé. Il se termine au premier des trois :
 *   stop touché, dernier objectif (TP3) touché, ou signal inverse (sortie à la clôture de cette bougie, où le trade
 *   inverse commence).
 * - Sur une même bougie qui touche le stop et un objectif, le stop est compté en premier (hypothèse prudente : l'ordre
 *   des prix dans la bougie n'est pas connu).
 * - Résultat en R (multiples du risque D) pour la position entière : −1 au stop, +multiplicateur TP3 au TP3, sinon
 *   l'écart signé entre la sortie et l'entrée divisé par D.
 */

export const SUPERTREND_STRATEGY_DEFAULTS = {
  atrPeriod: 10,
  multiplier: 3,
  tp1: 1,
  tp2: 1.5,
  tp3: 2,
} as const;

export type SupertrendStrategyExitReason = "stop" | "tp3" | "reverse";

export interface SupertrendStrategyTrade {
  side: "long" | "short";
  entryIndex: number;
  entryPrice: number;
  stop: number;
  /** |entrée − stop|, le risque D. */
  distance: number;
  /** TP1, TP2, TP3. */
  targets: [number, number, number];
  /** Bougie où chaque objectif a été touché, null s'il ne l'a pas été. */
  targetHitIndex: [number | null, number | null, number | null];
  /** Bougie où le stop a été touché, null sinon. */
  stopHitIndex: number | null;
  /** Bougie de sortie, null pour le trade en cours. */
  exitIndex: number | null;
  exitReason: SupertrendStrategyExitReason | null;
  exitPrice: number | null;
  /** Résultat en R, null pour le trade en cours. */
  resultR: number | null;
}

export interface SupertrendStrategyStats {
  /** Tous les trades, en cours compris. */
  trades: number;
  /** Trades terminés (base des pourcentages). */
  closed: number;
  tp1Rate: number | null;
  tp2Rate: number | null;
  tp3Rate: number | null;
  stopRate: number | null;
  avgR: number | null;
}

/** Une bougie de la stratégie : la ligne Supertrend (même forme qu'`IndicatorSupertrendPoint`, pour que l'axe, la
 *  sélection et la ligne la lisent comme un Supertrend), le trade ouvert sur cette bougie, et les statistiques
 *  d'ensemble (le même objet partagé par toutes les bougies). */
export interface IndicatorSupertrendStrategyPoint {
  value: number;
  trend: "up" | "down";
  trade: SupertrendStrategyTrade | null;
  stats: SupertrendStrategyStats;
  strategy: true;
}

export interface SupertrendStrategyOptions {
  atrPeriod: number;
  multiplier: number;
  targets: [number, number, number];
}

/** Les trades de la stratégie sur `data` et leurs statistiques. */
export function computeSupertrendStrategy(
  data: Candle[],
  options: SupertrendStrategyOptions
): { line: ReturnType<typeof computeSupertrendValues>; trades: SupertrendStrategyTrade[]; tradeAt: (SupertrendStrategyTrade | null)[]; stats: SupertrendStrategyStats } {
  const line = computeSupertrendValues(data, options.atrPeriod, options.multiplier);
  const trades: SupertrendStrategyTrade[] = [];
  const tradeAt: (SupertrendStrategyTrade | null)[] = new Array(data.length).fill(null);
  const mults = [...options.targets].sort((a, b) => a - b) as [number, number, number];
  let open: SupertrendStrategyTrade | null = null;
  let prevTrend: "up" | "down" | null = null;

  const close = (t: SupertrendStrategyTrade, i: number, reason: SupertrendStrategyExitReason, price: number) => {
    t.exitIndex = i;
    t.exitReason = reason;
    t.exitPrice = price;
    t.resultR = reason === "stop" ? -1 : reason === "tp3" ? mults[2] : ((price - t.entryPrice) * (t.side === "long" ? 1 : -1)) / t.distance;
  };

  for (let i = 0; i < data.length; i++) {
    const st = line[i];
    const bar = data[i];
    // 1. Le trade ouvert avant cette bougie : stop, puis objectifs, sur les extrêmes de la bougie.
    if (open && open.entryIndex < i) {
      tradeAt[i] = open;
      const long = open.side === "long";
      const stopHit = long ? bar.low <= open.stop : bar.high >= open.stop;
      if (stopHit) {
        open.stopHitIndex = i;
        close(open, i, "stop", open.stop);
        open = null;
      } else {
        for (let k = 0; k < 3; k++) {
          if (open.targetHitIndex[k] !== null) continue;
          const hit = long ? bar.high >= open.targets[k] : bar.low <= open.targets[k];
          if (hit) open.targetHitIndex[k] = i;
        }
        if (open.targetHitIndex[2] !== null) {
          close(open, i, "tp3", open.targets[2]);
          open = null;
        }
      }
    }
    if (!st) continue;
    // 2. Retournement : sortie du trade encore ouvert à la clôture, entrée du trade inverse.
    if (prevTrend !== null && st.trend !== prevTrend) {
      if (open) {
        close(open, i, "reverse", bar.close);
        open = null;
      }
      const distance = Math.abs(bar.close - st.value);
      if (distance > 0) {
        const long = st.trend === "up";
        const sign = long ? 1 : -1;
        open = {
          side: long ? "long" : "short",
          entryIndex: i,
          entryPrice: bar.close,
          stop: st.value,
          distance,
          targets: [bar.close + sign * mults[0] * distance, bar.close + sign * mults[1] * distance, bar.close + sign * mults[2] * distance],
          targetHitIndex: [null, null, null],
          stopHitIndex: null,
          exitIndex: null,
          exitReason: null,
          exitPrice: null,
          resultR: null,
        };
        trades.push(open);
        tradeAt[i] = open;
      }
    }
    prevTrend = st.trend;
  }

  const done = trades.filter((t) => t.exitIndex !== null);
  const rate = (n: number) => (done.length > 0 ? n / done.length : null);
  const stats: SupertrendStrategyStats = {
    trades: trades.length,
    closed: done.length,
    tp1Rate: rate(done.filter((t) => t.targetHitIndex[0] !== null).length),
    tp2Rate: rate(done.filter((t) => t.targetHitIndex[1] !== null).length),
    tp3Rate: rate(done.filter((t) => t.targetHitIndex[2] !== null).length),
    stopRate: rate(done.filter((t) => t.exitReason === "stop").length),
    avgR: done.length > 0 ? done.reduce((s, t) => s + (t.resultR ?? 0), 0) / done.length : null,
  };
  return { line, trades, tradeAt, stats };
}

/** Bougies remplies entre la clôture et la ligne Supertrend pour un trade : de l'entrée jusqu'à la sortie (stop ou
 *  TP3 : bougie de sortie comprise ; signal inverse : jusqu'à la bougie d'avant, la ligne ayant déjà basculé du côté
 *  du trade suivant), ou jusqu'à `lastIndex` pour le trade en cours. null si rien à remplir. */
export function supertrendTradeFillRange(trade: SupertrendStrategyTrade, lastIndex: number): [number, number] | null {
  const end = trade.exitIndex === null ? lastIndex : trade.exitReason === "reverse" ? trade.exitIndex - 1 : trade.exitIndex;
  return end > trade.entryIndex ? [trade.entryIndex, end] : null;
}

/** Les valeurs par bougie de l'indicateur « supertrendStrategy ». */
export function computeSupertrendStrategyValues(data: Candle[], options: SupertrendStrategyOptions): (IndicatorSupertrendStrategyPoint | null)[] {
  const { line, tradeAt, stats } = computeSupertrendStrategy(data, options);
  return line.map((p, i) => (p ? { value: p.value, trend: p.trend, trade: tradeAt[i], stats, strategy: true as const } : null));
}

/** Résumé des statistiques, pour la légende : « 12 trades · TP1 58 % · TP2 42 % · TP3 25 % · SL 42 % · +0,31 R ». */
export function supertrendStrategySummary(stats: SupertrendStrategyStats, fr = true): string {
  const pct = (r: number | null) => (r === null ? "–" : `${Math.round(r * 100)}${fr ? " %" : "%"}`);
  const r = stats.avgR === null ? "–" : `${stats.avgR >= 0 ? "+" : ""}${stats.avgR.toFixed(2)} R`;
  const n = `${stats.trades} trade${stats.trades > 1 ? "s" : ""}`;
  return `${n} · TP1 ${pct(stats.tp1Rate)} · TP2 ${pct(stats.tp2Rate)} · TP3 ${pct(stats.tp3Rate)} · SL ${pct(stats.stopRate)} · ${fr ? "moy." : "avg"} ${fr ? r.replace(".", ",") : r}`;
}
