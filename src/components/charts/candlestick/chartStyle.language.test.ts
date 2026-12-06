import { afterEach, describe, expect, it } from "vitest";
import { chartStyleDateFormatter } from "./chartStyle";
import { setIndicatorLanguage } from "./indicatorLanguage";

afterEach(() => setIndicatorLanguage("fr"));

const base = (d: Date) => d.toISOString();
const date = new Date(2026, 8, 29, 14, 30);

describe("chartStyleDateFormatter et la langue de l'interface", () => {
  it("garde les mois et les jours français par défaut", () => {
    const fmt = chartStyleDateFormatter({ dateFormat: "dd MMM yyyy", weekdayOnLabels: true }, false, base)!;
    expect(fmt(date)).toBe("mar. 29 sept. 2026");
  });

  it("écrit les mois et les jours en anglais", () => {
    setIndicatorLanguage("en");
    const fmt = chartStyleDateFormatter({ dateFormat: "dd MMM yyyy", weekdayOnLabels: true }, false, base)!;
    expect(fmt(date)).toBe("Tue 29 Sep 2026");
  });
});
