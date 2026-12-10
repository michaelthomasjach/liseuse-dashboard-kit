import { describe, expect, it } from "vitest";
import { initialChartTypeTab } from "./ChartSettingsDialog";

describe("roue dentée du menu des types de graphique → paramètres système", () => {
  it("ouvre l'onglet Bougies sur le sous-onglet du type cliqué", () => {
    expect(initialChartTypeTab({ page: "bougies", section: "renko" }, "candle")).toBe("renko");
    expect(initialChartTypeTab({ page: "bougies", section: "lineBreak" }, "candle")).toBe("lineBreak");
  });
  it("garde le type affiché sans demande ou avec un type inconnu", () => {
    expect(initialChartTypeTab(undefined, "bar")).toBe("bar");
    expect(initialChartTypeTab({ page: "bougies" }, "line")).toBe("line");
    expect(initialChartTypeTab({ page: "bougies", section: "xyz" }, "line")).toBe("line");
    expect(initialChartTypeTab({ page: "echelles", section: "renko" }, "candle")).toBe("candle");
  });
});
