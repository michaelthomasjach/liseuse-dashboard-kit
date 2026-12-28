import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { dailyCandles } from "./SeasonalityView";
import { computeSeasonality } from "./internal/seasonality";
import type { Candle } from "./CandlestickChart";

const at = (iso: string, open: number, high: number, low: number, close: number, volume?: number): Candle => ({
  date: new Date(iso),
  open,
  high,
  low,
  close,
  ...(volume !== undefined ? { volume } : {}),
});

describe("Saisonnalité : bougies regroupées par jour", () => {
  it("une bougie par jour : ouverture de la première, extrêmes du jour, clôture de la dernière, volumes additionnés", () => {
    const out = dailyCandles([
      at("2024-01-02T09:00:00Z", 10, 12, 9, 11, 5),
      at("2024-01-02T10:00:00Z", 11, 15, 10, 14, 7),
      at("2024-01-03T09:00:00Z", 14, 14, 8, 9, 1),
    ]);
    expect(out).toHaveLength(2);
    expect(out[0]).toMatchObject({ open: 10, high: 15, low: 9, close: 14, volume: 12 });
    expect(out[1]).toMatchObject({ open: 14, close: 9 });
  });

  it("sans effet sur des bougies journalières", () => {
    const days = [at("2024-01-02T00:00:00Z", 1, 1, 1, 1), at("2024-01-03T00:00:00Z", 2, 2, 2, 2)];
    expect(dailyCandles(days)).toEqual(days);
  });

  it("des bougies horaires donnent autant de séances que de jours", () => {
    const hours: Candle[] = [];
    for (let d = 2; d <= 6; d++) for (let h = 9; h < 17; h++) hours.push(at(`2024-01-0${d}T${String(h).padStart(2, "0")}:00:00Z`, 100, 101, 99, 100 + d));
    const result = computeSeasonality(dailyCandles(hours), "day", new Set());
    // Le repère « Réf. » (-1) et cinq séances.
    expect(result.buckets.filter((b) => b.index >= 0)).toHaveLength(5);
  });
});

describe("Saisonnalité : bouton de l'en-tête", () => {
  it("juste à droite du bouton « Mode d'affichage », avant la disposition et les indicateurs", () => {
    const src = readFileSync(resolve(__dirname, "candlestick/components/ChartHeader.tsx"), "utf8");
    const displayMode = src.indexOf('aria-label={uiText("Mode d\'affichage"');
    const popoverEnd = src.indexOf("</Popover>", displayMode);
    const season = src.indexOf('aria-label={uiText("Saisonnalité"');
    const layoutSlot = src.indexOf('className="lq-chart__layout-slot"');
    expect(displayMode).toBeGreaterThan(-1);
    expect(season).toBeGreaterThan(popoverEnd);
    expect(season).toBeLessThan(layoutSlot);
    // Rien entre la fin du menu du type de graphique et le bouton Saisonnalité.
    expect(src.slice(popoverEnd, src.indexOf("{seasonality && (", popoverEnd))).not.toMatch(/<button/);
  });

  it("la vue charge son propre historique (loadSeasonalityData) quand le site le fournit", () => {
    const src = readFileSync(resolve(__dirname, "CandlestickChart.tsx"), "utf8");
    expect(src).toMatch(/loadSeasonalityDataRef\.current/);
    expect(src).toMatch(/<SeasonalityView data=\{seasonalityLoading \? NO_SEASONALITY_CANDLES : \(seasonalityHistory\.candles \?\? data\)\} loading=\{seasonalityLoading\}/);
  });
});
