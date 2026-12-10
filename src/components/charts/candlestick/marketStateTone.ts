import type { Candle } from "./interfaces/Candle.interface";
import type { Indicator } from "./interfaces/Indicator.interface";
import { computeIndicatorValues } from "./indicators";
import { computeMarketState } from "./marketState";
import { DEFAULT_MARKET_STATE_SETTINGS, type MarketStateSettings } from "./marketStateSettings";

/** Couleur d'une unité de temps d'après l'état du marché : haussier, baissier ou neutre. */
export type ChartTimeframeTone = "up" | "down" | "neutral";

/**
 * Lecture « État du marché » sur la dernière bougie d'une série (une unité de temps), avec les indicateurs visibles
 * du graphique : même calcul que le panneau. Sert à colorer le texte des unités de temps favorites.
 */
export function marketStateTone(candles: Candle[], indicators: Indicator[], settings: MarketStateSettings = DEFAULT_MARKET_STATE_SETTINGS): ChartTimeframeTone {
  if (candles.length < 2) return "neutral";
  const sources = indicators.filter((i) => !i.hidden).map((indicator) => ({ indicator, values: computeIndicatorValues(candles, indicator, undefined) }));
  const state = computeMarketState({ candles, index: candles.length - 1, indicators: sources, settings });
  return state.direction === "long" ? "up" : state.direction === "short" ? "down" : "neutral";
}
