import { afterEach, describe, expect, it } from "vitest";
import { setIndicatorLanguage } from "./indicatorLanguage";
import { uiLocale, uiTable, uiText } from "./uiText";
import { symbolSearchText } from "./symbolSearchCatalog";

afterEach(() => setIndicatorLanguage("fr"));

describe("uiText", () => {
  it("garde le français par défaut", () => {
    expect(uiText("Alertes", "Alerts", "Alertas")).toBe("Alertes");
    expect(uiLocale()).toBe("fr-FR");
  });

  it("suit la langue de l'interface", () => {
    setIndicatorLanguage("en");
    expect(uiText("Alertes", "Alerts", "Alertas")).toBe("Alerts");
    expect(uiLocale()).toBe("en-US");
    setIndicatorLanguage("es");
    expect(uiText("Alertes", "Alerts", "Alertas")).toBe("Alertas");
    expect(uiLocale()).toBe("es-ES");
  });

  it("donne l'anglais quand l'espagnol manque", () => {
    expect(uiText("Bougies", "Candles", undefined, "es")).toBe("Candles");
    expect(uiTable({ fr: { a: "Symbole" }, en: { a: "Symbol" } }, "es").a).toBe("Symbol");
  });

  it("prend la langue explicite avant la langue en cours", () => {
    setIndicatorLanguage("en");
    expect(uiText("Bougies", "Candles", "Velas", "fr")).toBe("Bougies");
    expect(uiTable({ fr: 1, en: 2, es: 3 }, "es")).toBe(3);
  });

  it("garde les textes français de la recherche de symboles", () => {
    expect(symbolSearchText("fr").title).toBe("Rechercher un symbole");
    expect(symbolSearchText("en").title).toBe("Symbol search");
  });
});
