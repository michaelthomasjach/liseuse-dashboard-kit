import { describe, expect, it } from "vitest";
import type { Candle } from "../CandlestickChart";
import { computeSeasonality } from "./seasonality";
import { combinePresetYears, presetYears, seasonalityPresetsFor, seasonalityRegionsFor, yearlyReturns, type PresetContext } from "./seasonalityPresets";

const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const ctx = (years: number[], current = 2026, returns = new Map<number, number>()): PresetContext => ({ availableYears: years, currentYear: current, returns });
const Y = range(1996, 2026);
const ids = (country: string | null) => seasonalityPresetsFor(country).map((p) => p.id);

describe("saisonnalité : régions proposées selon le pays du symbole", () => {
  it("CAC 40 (FR) : France, Union européenne et États-Unis, plus les cycles de la BCE", () => {
    expect(seasonalityRegionsFor("FR")).toEqual(["FR", "EU", "US"]);
    expect(ids("FR")).toEqual(expect.arrayContaining(["fr-presidential", "fr-legislative", "eu-parliament", "us-midterm", "ecb-hikes", "fed-cuts"]));
  });
  it("DAX (DE), FTSE (GB), Nikkei (JP), indice américain (US), zone euro (EU), actif mondial", () => {
    expect(seasonalityRegionsFor("DE")).toEqual(["DE", "EU", "US"]);
    expect(seasonalityRegionsFor("GB")).toEqual(["GB", "US"]);
    expect(seasonalityRegionsFor("JP")).toEqual(["JP", "US"]);
    expect(seasonalityRegionsFor("US")).toEqual(["US"]);
    expect(seasonalityRegionsFor("EU")).toEqual(["EU", "DE", "FR", "US"]);
    expect(seasonalityRegionsFor("NL")).toEqual(["EU", "US"]);
    expect(seasonalityRegionsFor("WORLD")).toEqual(["US", "EU"]);
    expect(seasonalityRegionsFor(undefined)).toEqual(["US", "EU"]);
  });
  it("la BCE seulement pour la zone euro ; la Fed partout", () => {
    expect(ids("US")).not.toContain("ecb-hikes");
    expect(ids("GB")).not.toContain("ecb-cuts");
    expect(ids("US")).toContain("fed-hikes");
    expect(ids("IT")).toContain("ecb-cuts");
  });
});

describe("saisonnalité : historique long (depuis 1970)", () => {
  const long = ctx(range(1970, 2026));
  it("les préréglages couvrent les années anciennes", () => {
    expect(presetYears("us-election", long).slice(0, 3)).toEqual([1972, 1976, 1980]);
    expect(presetYears("fr-presidential", long)).toEqual([1974, 1981, 1988, 1995, 2002, 2007, 2012, 2017, 2022]);
    expect(presetYears("fr-legislative", long).slice(0, 4)).toEqual([1973, 1978, 1981, 1986]);
    expect(presetYears("de-bundestag", long).slice(0, 3)).toEqual([1972, 1976, 1980]);
    expect(presetYears("eu-parliament", long)[0]).toBe(1979);
    expect(presetYears("gb-general", long).slice(0, 3)).toEqual([1970, 1974, 1979]);
    expect(presetYears("us-recession", long).slice(0, 6)).toEqual([1970, 1973, 1974, 1975, 1980, 1981]);
    expect(presetYears("pre-covid", long)).toHaveLength(50);
  });
});

describe("saisonnalité : années de chaque préréglage", () => {
  const c = ctx(Y);
  it("cycle présidentiel américain", () => {
    expect(presetYears("us-election", c)).toEqual([1996, 2000, 2004, 2008, 2012, 2016, 2020, 2024]);
    expect(presetYears("us-post", c)).toEqual([1997, 2001, 2005, 2009, 2013, 2017, 2021, 2025]);
    expect(presetYears("us-midterm", c)).toEqual([1998, 2002, 2006, 2010, 2014, 2018, 2022, 2026]);
    expect(presetYears("us-pre", c)).toEqual([1999, 2003, 2007, 2011, 2015, 2019, 2023]);
  });
  it("France : présidentielle, l'année d'après, l'année d'avant (2026 avant 2027), législatives", () => {
    expect(presetYears("fr-presidential", c)).toEqual([2002, 2007, 2012, 2017, 2022]);
    expect(presetYears("fr-post", c)).toEqual([1996, 2003, 2008, 2013, 2018, 2023]);
    expect(presetYears("fr-pre", c)).toEqual([2001, 2006, 2011, 2016, 2021, 2026]);
    expect(presetYears("fr-legislative", c)).toEqual([1997, 2002, 2007, 2012, 2017, 2022, 2024]);
  });
  it("Allemagne, Union européenne, Royaume-Uni, Japon, Italie, Espagne", () => {
    expect(presetYears("de-bundestag", c)).toEqual([1998, 2002, 2005, 2009, 2013, 2017, 2021, 2025]);
    expect(presetYears("eu-parliament", c)).toEqual([1999, 2004, 2009, 2014, 2019, 2024]);
    expect(presetYears("gb-general", c)).toEqual([1997, 2001, 2005, 2010, 2015, 2017, 2019, 2024]);
    expect(presetYears("jp-general", c)).toEqual([1996, 2000, 2003, 2005, 2009, 2012, 2014, 2017, 2021, 2024]);
    expect(presetYears("it-general", c)).toEqual([1996, 2001, 2006, 2008, 2013, 2018, 2022]);
    expect(presetYears("es-general", c)).toEqual([1996, 2000, 2004, 2008, 2011, 2015, 2016, 2019, 2023]);
  });
  it("périodes : pré-COVID, COVID, post-COVID, crise de 2008, récessions US, 5 dernières années", () => {
    expect(presetYears("pre-covid", c)).toEqual(range(1996, 2019));
    expect(presetYears("covid", c)).toEqual([2020, 2021]);
    expect(presetYears("post-covid", c)).toEqual([2022, 2023, 2024, 2025, 2026]);
    expect(presetYears("gfc", c)).toEqual([2007, 2008, 2009]);
    expect(presetYears("us-recession", c)).toEqual([2001, 2008, 2009, 2020]);
    expect(presetYears("us-recession", ctx(range(1985, 1995)))).toEqual([1990, 1991]);
    expect(presetYears("recent-5", c)).toEqual([2022, 2023, 2024, 2025, 2026]);
    expect(presetYears("recent-10", c)).toEqual(range(2017, 2026));
    expect(presetYears("recent-20", c)).toEqual(range(2007, 2026));
    // Pas plus d'années que N dans l'historique : le préréglage n'a pas lieu d'être.
    expect(presetYears("recent-10", ctx(range(2020, 2026)))).toEqual([]);
  });
  it("cycles de taux : Fed et BCE (variation nette sur l'année)", () => {
    expect(presetYears("fed-hikes", ctx(range(2014, 2026)))).toEqual([2015, 2016, 2017, 2018, 2022, 2023]);
    expect(presetYears("fed-cuts", ctx(range(2014, 2026)))).toEqual([2019, 2020, 2024, 2025]);
    expect(presetYears("ecb-hikes", ctx(range(2014, 2026)))).toEqual([2022, 2023]);
    expect(presetYears("ecb-cuts", ctx(range(2014, 2026)))).toEqual([2014, 2015, 2016, 2019, 2024, 2025]);
  });
  it("seulement les années de l'historique", () => {
    expect(presetYears("fr-presidential", ctx(range(2015, 2020)))).toEqual([2017]);
    expect(presetYears("covid", ctx(range(2023, 2026)))).toEqual([]);
  });
});

describe("saisonnalité : préréglages calculés sur les cours", () => {
  const candle = (iso: string, close: number): Candle => ({ date: new Date(iso), open: close, high: close, low: close, close });
  const data = [
    candle("2022-01-03T00:00:00Z", 100),
    candle("2022-12-30T00:00:00Z", 90), // 2022 : -10 % (depuis sa première clôture)
    candle("2023-12-29T00:00:00Z", 99), // 2023 : +10 %
    candle("2024-12-31T00:00:00Z", 95), // 2024 : négative
    candle("2025-12-31T00:00:00Z", 100), // 2025 : positive
    candle("2026-06-30T00:00:00Z", 50), // 2026 en cours : exclue
  ];
  const returns = yearlyReturns(data);
  const c = ctx([2022, 2023, 2024, 2025, 2026], 2026, returns);
  it("performance de chaque année", () => {
    expect(returns.get(2022)).toBeCloseTo(-0.1);
    expect(returns.get(2023)).toBeCloseTo(0.1);
  });
  it("années positives, négatives, après une année négative — sans l'année en cours", () => {
    expect(presetYears("positive", c)).toEqual([2023, 2025]);
    expect(presetYears("negative", c)).toEqual([2022, 2024]);
    expect(presetYears("after-negative", c)).toEqual([2023, 2025]);
  });
});

describe("saisonnalité : combinaison des préréglages et moyenne", () => {
  const c = ctx(Y);
  it("union, intersection, aucun préréglage = toutes les années", () => {
    expect(combinePresetYears(["covid", "gfc"], c, "union")).toEqual([2007, 2008, 2009, 2020, 2021]);
    expect(combinePresetYears(["us-midterm", "post-covid"], c, "intersection")).toEqual([2022, 2026]);
    expect(combinePresetYears([], c, "union")).toEqual(Y);
  });
  it("la moyenne ne porte que sur les années cochées", () => {
    // Deux années : 2020 monte de 10 %, 2021 baisse de 10 % ; ne garder que 2020 donne une moyenne de +10 %.
    const day = (iso: string, close: number): Candle => ({ date: new Date(iso), open: close, high: close, low: close, close });
    const data = [day("2020-01-02T00:00:00Z", 100), day("2020-01-03T00:00:00Z", 110), day("2021-01-04T00:00:00Z", 100), day("2021-01-05T00:00:00Z", 90)];
    const kept = new Set(combinePresetYears(["covid"], ctx([2020, 2021]), "union").filter((y) => y === 2020));
    const excluded = new Set([2020, 2021].filter((y) => !kept.has(y)));
    const result = computeSeasonality(data, "day", excluded);
    expect(result.years).toEqual([2020]);
    const last = result.buckets[result.buckets.length - 1];
    expect(last.average).toBeCloseTo(10);
  });
});
