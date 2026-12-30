import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { CURRENT_YEAR_COLORS, dailyCandles, formatDayBucket, SEASONALITY_MONTH_TICKS, SeasonalityView, seasonalityYearColor, seasonLegendMaxHeight } from "./SeasonalityView";
import { calendarDayIndex, computeSeasonality, withoutPartialFirstYear } from "./internal/seasonality";
import { contrastRatio } from "../forms/themedColor";
import { LqThemeProvider } from "../../theme";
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
  it("date du réticule en français, comme les mois de l'axe, exacte (la position est la date elle-même)", () => {
    expect(formatDayBucket(90)).toBe("1 avr.");
    expect(formatDayBucket(0)).toBe("1 janv.");
    expect(formatDayBucket(364)).toBe("31 déc.");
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
      day("2020-01-06T00:00:00Z", 100), day("2020-01-07T00:00:00Z", 101), // +1 %
      day("2021-01-06T00:00:00Z", 100), day("2021-01-07T00:00:00Z", 102), // +2 %
      day("2022-01-06T00:00:00Z", 100), day("2022-01-07T00:00:00Z", 1000), // +900 %
    ];
    // 7 janvier = jour 6 de l'année.
    const bucket = computeSeasonality(data, "day", new Set()).buckets.find((b) => b.index === 6)!;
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

/** Séances quotidiennes simulées, du 1er janvier de `from` au jour `to` inclus : 7 j/7 (crypto) ou du lundi au vendredi. */
function sessions(from: number, to: string, sevenDays: boolean, skip: (d: Date) => boolean = () => false): Candle[] {
  const out: Candle[] = [];
  let close = 100;
  for (let t = Date.UTC(from, 0, 1); t <= Date.parse(`${to}T00:00:00Z`); t += 86_400_000) {
    const d = new Date(t);
    const wd = d.getUTCDay();
    if (!sevenDays && (wd === 0 || wd === 6)) continue;
    if (skip(d)) continue;
    close *= 1 + Math.sin(t / 7e8) * 0.01;
    out.push({ date: d, open: close, high: close, low: close, close });
  }
  return out;
}

const lastIndexOf = (result: ReturnType<typeof computeSeasonality>, year: number) =>
  Math.max(...result.buckets.filter((b) => b.occurrences.some((o) => o.year === year)).map((b) => b.index));

describe("Saisonnalité : axe de janvier à décembre quel que soit le nombre de séances par an", () => {
  const DEC_31 = 364;
  const decemberTick = SEASONALITY_MONTH_TICKS[11];

  it("bitcoin, 365 séances par an : le dernier point d'une année complète est le 31 décembre, au bout de l'axe", () => {
    const btc = sessions(2021, "2025-12-31", true);
    const result = computeSeasonality(btc, "day", new Set());
    expect(result.years).toEqual([2021, 2022, 2023, 2024, 2025]);
    for (const year of result.years) {
      const last = lastIndexOf(result, year);
      expect(last).toBe(DEC_31);
      expect(formatDayBucket(last)).toBe("31 déc.");
      expect(last).toBeGreaterThan(decemberTick);
    }
    // Aucun point au-delà du 31 décembre (avant : rangs 0 à 364 sur un axe de 252 séances, jusqu'au « 11 juin »).
    expect(Math.max(...result.buckets.map((b) => b.index))).toBe(DEC_31);
    // Une séance par jour : 365 points, 366e jour de 2024 (29 février) replié sur le 28.
    expect(result.buckets.filter((b) => b.index >= 0 && b.occurrences.some((o) => o.year === 2023))).toHaveLength(365);
    expect(result.buckets.filter((b) => b.index >= 0 && b.occurrences.some((o) => o.year === 2024))).toHaveLength(365);
  });

  it("indice (5 j/7, ~252 séances) et forex (~260) : premier point en janvier, dernier au plus tard le 31 décembre", () => {
    const holidays = (d: Date) => (d.getUTCMonth() === 0 && d.getUTCDate() === 1) || (d.getUTCMonth() === 11 && d.getUTCDate() === 25);
    for (const data of [sessions(2019, "2025-12-31", false, holidays), sessions(2019, "2025-12-31", false)]) {
      const result = computeSeasonality(data, "day", new Set());
      for (const year of result.years) {
        const first = Math.min(...result.buckets.filter((b) => b.index >= 0 && b.occurrences.some((o) => o.year === year)).map((b) => b.index));
        expect(first).toBeLessThan(SEASONALITY_MONTH_TICKS[1]);
        const last = lastIndexOf(result, year);
        expect(last).toBeGreaterThan(decemberTick + 25);
        expect(last).toBeLessThanOrEqual(DEC_31);
      }
      // La séance du 1er mars est sur la graduation « Mars », toutes années confondues.
      const march1 = data.find((c) => c.date.getUTCMonth() === 2 && c.date.getUTCDate() === 1)!;
      expect(calendarDayIndex(march1.date)).toBe(SEASONALITY_MONTH_TICKS[2]);
    }
  });

  it("mois de l'axe sur le 1er de chaque mois ; années bissextiles : 29 février sur le 28, 1er mars et 31 décembre à leur place", () => {
    expect(SEASONALITY_MONTH_TICKS).toEqual([0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334]);
    expect(calendarDayIndex(new Date("2024-02-28T00:00:00Z"))).toBe(58);
    expect(calendarDayIndex(new Date("2024-02-29T00:00:00Z"))).toBe(58);
    expect(calendarDayIndex(new Date("2024-03-01T00:00:00Z"))).toBe(59);
    expect(calendarDayIndex(new Date("2024-12-31T00:00:00Z"))).toBe(DEC_31);
    expect(calendarDayIndex(new Date("2025-12-31T00:00:00Z"))).toBe(DEC_31);
  });

  it("année en cours partielle : sa courbe s'arrête à sa dernière séance (la date du jour), la moyenne continue sur les années finies", () => {
    const btc = sessions(2022, "2026-04-15", true);
    const result = computeSeasonality(btc, "day", new Set());
    expect(lastIndexOf(result, 2026)).toBe(calendarDayIndex(new Date("2026-04-15T00:00:00Z")));
    expect(formatDayBucket(lastIndexOf(result, 2026))).toBe("15 avr.");
    // Moyenne et médiane jusqu'au 31 décembre, sur les quatre années finies seulement après le 15 avril.
    const dec31 = result.buckets.find((b) => b.index === DEC_31)!;
    const finished = [2022, 2023, 2024, 2025].map((y) => dec31.occurrences.find((o) => o.year === y)!.value);
    expect(dec31.average).toBeCloseTo(finished.reduce((a, b) => a + b, 0) / 4);
  });

  it("moyenne d'un jour sur toutes les années, pas seulement celles qui cotent ce jour-là (week-end : dernière clôture connue)", () => {
    // 6 janvier 2024 : samedi (pas de séance), 6 janvier 2025 : lundi.
    const d = (iso: string, close: number): Candle => ({ date: new Date(iso), open: close, high: close, low: close, close });
    const data = [
      d("2024-01-02T00:00:00Z", 100), d("2024-01-05T00:00:00Z", 110), d("2024-01-08T00:00:00Z", 120), d("2024-12-31T00:00:00Z", 120),
      d("2025-01-02T00:00:00Z", 100), d("2025-01-06T00:00:00Z", 90), d("2025-12-31T00:00:00Z", 90),
    ];
    const result = computeSeasonality(data, "day", new Set());
    const jan6 = result.buckets.find((b) => b.index === 5)!;
    expect(jan6.occurrences.map((o) => o.year)).toEqual([2025]);
    expect(jan6.occurrences[0].value).toBeCloseTo(-10);
    // 2024 compte à sa clôture du vendredi 5 (+10 %) : (10 - 10) / 2 = 0, pas -10.
    expect(jan6.average).toBeCloseTo(0);
    // Le 1er janvier n'a aucune séance : pas de point.
    expect(result.buckets.some((b) => b.index === 0)).toBe(false);
  });
});

describe("Saisonnalité : liste des années dans une vue basse", () => {
  it("limitée à la hauteur du tracé, au-dessus de l'axe des mois et de la barre d'outils du téléphone : défilement interne jusqu'à la dernière année", () => {
    for (const [height, mobile] of [[180, false], [240, false], [700, false], [300, true], [520, true]] as const) {
      const max = seasonLegendMaxHeight(height, mobile);
      // Le bas de la liste (8 px sous le haut du tracé + sa hauteur) reste au-dessus de l'axe des mois (24 px) et de la
      // barre d'outils du téléphone : la fin de la liste, donc la dernière année, reste atteignable.
      expect(8 + max).toBeLessThanOrEqual(height - 24 - (mobile ? 44 : 0) + 1);
      expect(max).toBeGreaterThan(0);
    }
    // 30 années (≈ 26 px la ligne) ne tiennent pas dans une vue basse : la liste défile.
    expect(31 * 26).toBeGreaterThan(seasonLegendMaxHeight(240, false));
    const css = readFileSync(resolve(__dirname, "charts-shared.css"), "utf8");
    const rule = css.slice(css.indexOf(".lq-chart__indicator-legend {"), css.indexOf("}", css.indexOf(".lq-chart__indicator-legend {")));
    expect(rule).toMatch(/overflow-y: auto;/);
    expect(css).toMatch(/\.lq-chart__season-legend \{\s+overscroll-behavior: contain;/);
  });

  it("la liste rendue porte cette hauteur maximale (30 années d'historique, vue de 240 px)", () => {
    const data = sessions(1995, "2026-06-30", false);
    const html = renderToStaticMarkup(
      <LqThemeProvider>
        <SeasonalityView data={data} onBack={() => {}} height={240} />
      </LqThemeProvider>,
    );
    expect(html).toContain("lq-chart__season-legend");
    expect(html).toContain(`max-height:${seasonLegendMaxHeight(240, false)}px`);
  });
});
