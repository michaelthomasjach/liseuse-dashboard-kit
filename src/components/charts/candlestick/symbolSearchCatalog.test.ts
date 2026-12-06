import { afterEach, describe, expect, it } from "vitest";
import { setIndicatorLanguage } from "./indicatorLanguage";
import { symbolSearchCategories, symbolSearchText } from "./symbolSearchCatalog";

describe("symbolSearchCategories", () => {
  afterEach(() => setIndicatorLanguage("fr"));

  it("libelle les catégories en français par défaut", () => {
    setIndicatorLanguage("fr");
    const labels = symbolSearchCategories().map((c) => c.label);
    expect(labels.slice(0, 3)).toEqual(["Tous", "Actions", "Contrats à terme"]);
    expect(symbolSearchText().placeholder).toBe("Rechercher un symbole…");
  });

  it("suit la langue de l'interface (anglais)", () => {
    setIndicatorLanguage("en");
    const labels = symbolSearchCategories().map((c) => c.label);
    expect(labels.slice(0, 2)).toEqual(["All", "Stocks"]);
    expect(labels.at(-1)).toBe("Favorites");
    expect(symbolSearchText().myLists).toBe("My lists");
  });

  it("garde les mêmes valeurs dans toutes les langues", () => {
    const values = (lang: "fr" | "en" | "es") => symbolSearchCategories(lang).map((c) => c.value);
    expect(values("fr")).toEqual(values("en"));
    expect(values("es")).toEqual(values("en"));
  });
});
