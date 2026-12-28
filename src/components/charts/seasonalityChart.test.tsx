import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { CURRENT_YEAR_COLORS, dailyCandles, formatDayBucket, seasonalityYearColor } from "./SeasonalityView";
import { computeSeasonality, withoutPartialFirstYear } from "./internal/seasonality";
import { contrastRatio } from "../forms/themedColor";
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

describe("Saisonnalité : couleur de l'année en cours", () => {
  it("rose par défaut (#ea5c8c en nuit, #e53873 en jour), dans les deux vues ; les autres années gardent leurs pastels", () => {
    expect(CURRENT_YEAR_COLORS).toEqual({ dark: "#ea5c8c", light: "#e53873" });
    expect(seasonalityYearColor(2026, 2026, {}, 0, "dark")).toBe("#ea5c8c");
    expect(seasonalityYearColor(2026, 2026, {}, 5, "dark")).toBe("#ea5c8c");
    expect(seasonalityYearColor(2026, 2026, {}, 0, "light")).toBe("#e53873");
    expect(seasonalityYearColor(2024, 2026, {}, 0)).toBe("#a8c3e8");
    expect(seasonalityYearColor(2024, 2026, {}, 3)).toBe("#e8b4c8");
  });

  it("une couleur choisie pour l'année en cours la remplace", () => {
    expect(seasonalityYearColor(2026, 2026, { 2026: "#00ff00" }, 0, "dark")).toBe("#00ff00");
    expect(seasonalityYearColor(2026, 2026, { 2026: "#00ff00" }, 0, "light")).toBe("#00ff00");
  });

  it("lisible sur le fond : au moins 3:1 en nuit comme en jour, et distincte de la moyenne blanche en nuit", () => {
    expect(contrastRatio(CURRENT_YEAR_COLORS.dark, "#0a0a0a")).toBeGreaterThanOrEqual(3);
    expect(contrastRatio(CURRENT_YEAR_COLORS.dark, "#ffffff")).toBeGreaterThanOrEqual(3);
    expect(contrastRatio(CURRENT_YEAR_COLORS.light, "#f1eee6")).toBeGreaterThanOrEqual(3);
    expect(contrastRatio(CURRENT_YEAR_COLORS.light, "#ffffff")).toBeGreaterThanOrEqual(3);
  });

  it("la liste des années et la courbe lisent la même couleur (displayColorForYear)", () => {
    const src = readFileSync(resolve(__dirname, "SeasonalityView.tsx"), "utf8");
    expect(src).toMatch(/style=\{\{ color: `color-mix\(in srgb, \$\{displayColorForYear\(year\)\} 55%, var\(--lq-color-text\)\)` \}\}/);
    expect((src.match(/color: displayColorForYear\((year|currentYear)\),/g) ?? []).length).toBe(2);
  });
});

describe("Saisonnalité : date du réticule et étiquettes des années", () => {
  it("date du réticule en français, comme les mois de l'axe", () => {
    // Séance 62 ≈ 90e jour de l'année : 1er avril.
    expect(formatDayBucket(62)).toBe("1 avr.");
    expect(formatDayBucket(0)).toBe("1 janv.");
    expect(formatDayBucket(-1)).toBe("Réf.");
  });

  it("chaque courbe porte son année en étiquette (seriesTags)", () => {
    const src = readFileSync(resolve(__dirname, "SeasonalityView.tsx"), "utf8");
    expect(src).toMatch(/^\s+seriesTags\r?$/m);
    expect(src).toMatch(/tag: String\(year\)/);
    expect(src).toMatch(/tag: String\(currentYear\)/);
  });
});

describe("Saisonnalité : filtre d'années par préréglages", () => {
  it("les préréglages viennent du pays du symbole, transmis par CandlestickChart", () => {
    const view = readFileSync(resolve(__dirname, "SeasonalityView.tsx"), "utf8");
    expect(view).toMatch(/seasonalityPresetsFor\(country\)/);
    expect(view).toMatch(/aria-pressed=\{active\}/);
    const chart = readFileSync(resolve(__dirname, "CandlestickChart.tsx"), "utf8");
    expect(chart).toMatch(/<SeasonalityView [^>]*country=\{seasonalityCountry\}/);
  });
});

describe("Saisonnalité : historique long", () => {
  const day = (iso: string, close: number): Candle => ({ date: new Date(iso), open: close, high: close, low: close, close });

  it("une première année entamée en cours d'année (cotation ouverte en octobre) n'est pas comptée", () => {
    const data = [day("1985-10-01T00:00:00Z", 100), day("1985-12-31T00:00:00Z", 120), day("1986-01-02T00:00:00Z", 100), day("1986-01-03T00:00:00Z", 105)];
    expect(withoutPartialFirstYear(data).map((c) => c.date.getUTCFullYear())).toEqual([1986, 1986]);
    expect(computeSeasonality(data, "day", new Set()).years).toEqual([1986]);
    // Première année commencée début janvier, ou seule année : gardée.
    expect(withoutPartialFirstYear([day("1970-01-02T00:00:00Z", 1), day("1971-01-04T00:00:00Z", 1)])).toHaveLength(2);
    expect(withoutPartialFirstYear([day("2026-06-01T00:00:00Z", 1), day("2026-06-02T00:00:00Z", 1)])).toHaveLength(2);
  });

  it("médiane à côté de la moyenne : une année extrême ne la tire pas", () => {
    const data = [
      day("2020-01-02T00:00:00Z", 100), day("2020-01-03T00:00:00Z", 101), // +1 %
      day("2021-01-04T00:00:00Z", 100), day("2021-01-05T00:00:00Z", 102), // +2 %
      day("2022-01-03T00:00:00Z", 100), day("2022-01-04T00:00:00Z", 1000), // +900 %
    ];
    const bucket = computeSeasonality(data, "day", new Set()).buckets.find((b) => b.index === 1)!;
    expect(bucket.average).toBeCloseTo(301);
    expect(bucket.median).toBeCloseTo(2);
  });

  it("vue « Années indépendantes » : les 10 dernières années par défaut, les plus anciennes à la demande ; années les plus récentes en tête du filtre", () => {
    const src = readFileSync(resolve(__dirname, "SeasonalityView.tsx"), "utf8");
    expect(src).toMatch(/const RECENT_YEAR_LINES = 10;/);
    expect(src).toMatch(/\? shownYears\s+\.filter\(\(year\) => !hiddenYears\.has\(year\)\)/);
    expect(src).toMatch(/availableYears\.slice\(\)\.reverse\(\)\.map\(\(year\) =>/);
  });
});
