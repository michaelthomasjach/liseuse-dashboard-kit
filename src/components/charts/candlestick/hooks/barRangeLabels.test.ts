import { describe, expect, it } from "vitest";
import { BAR_RANGE_LABELS, BAR_RANGE_VALUES, barRangeOptions } from "./useBarRangeSelection";
import { INDICATOR_LANGUAGES } from "../indicatorLanguage";

describe("liste « Zone visible »", () => {
  it("propose 2 jours, entre 1 et 5 jours", () => {
    expect(BAR_RANGE_VALUES.slice(0, 3)).toEqual(["1D", "2D", "5D"]);
  });

  it("libelle les plages en français", () => {
    const labels = barRangeOptions(undefined, "fr").map((o) => o.label);
    expect(labels).toEqual(["1J", "2J", "5J", "1 mois", "3 mois", "6 mois", "Depuis janv.", "1 an", "5 ans", "Tout"]);
  });

  it("garde les abréviations en anglais", () => {
    expect(barRangeOptions(undefined, "en").map((o) => o.label)).toEqual(["1D", "2D", "5D", "1M", "3M", "6M", "YTD", "1Y", "5Y", "All"]);
  });

  it("chaque langue a un libellé pour chaque plage", () => {
    for (const lang of INDICATOR_LANGUAGES) for (const v of BAR_RANGE_VALUES) expect(BAR_RANGE_LABELS[lang][v]).toBeTruthy();
  });

  it("les libellés de l'application passent devant ceux du kit", () => {
    expect(barRangeOptions({ "2D": "2 Tage", All: "Alles" }, "en").find((o) => o.value === "2D")?.label).toBe("2 Tage");
  });
});
