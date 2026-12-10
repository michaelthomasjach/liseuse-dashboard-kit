import type { Candle } from "./interfaces/Candle.interface";
import type { ChartTimeframeTone } from "./marketStateTone";
import { computeUtData, emptyUtData, TREND_CALC_DEFAULTS, utScore, type TrendCalcSettings } from "./trendCalculator";

/** Sens du score du « Calculateur tendance MTF » : part haussière − part baissière ; égalité ou score absent = neutre. */
export function trendScoreTone(up: number, dn: number): ChartTimeframeTone {
  const net = up - dn;
  if (!Number.isFinite(net) || net === 0) return "neutral";
  return net > 0 ? "up" : "down";
}

/**
 * Couleur d'une unité de temps d'après le score du « Calculateur tendance MTF » sur ses propres bougies : même calcul
 * qu'une rangée du tableau (anti-repaint compris : au-delà de 1 min, dernière bougie clôturée), sans que l'indicateur
 * soit sur le graphique. Sert à colorer le texte des unités de temps favorites.
 */
export function trendCalcTone(candles: Candle[], tfSeconds: number, settings: TrendCalcSettings = TREND_CALC_DEFAULTS): ChartTimeframeTone {
  const shift = settings.useClosedHTF && tfSeconds > 60;
  if (candles.length < (shift ? 3 : 2)) return "neutral";
  const u = candles.length > (shift ? 1 : 0) ? computeUtData(candles, settings, shift, tfSeconds * 1000) : emptyUtData();
  const sc = utScore(u, settings);
  return trendScoreTone(sc.up, sc.dn);
}
