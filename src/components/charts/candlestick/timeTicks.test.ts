import { describe, expect, it } from "vitest";
import { calendarTickLabel, calendarTickValues } from "./timeTicks";

const hourly = Array.from({ length: 24 * 20 }, (_, i) => ({ date: new Date(2026, 10, 18, i), open: 1, high: 1, low: 1, close: 1 }));

describe("axe du temps calé sur le calendrier", () => {
  it("vue large : seulement des minuits (jours) et le mois", () => {
    const ticks = calendarTickValues(hourly, 0, hourly.length, 900);
    const labels = ticks.map((t) => calendarTickLabel(hourly[Math.floor(t)]!.date, "fr-FR"));
    expect(labels.every((l) => /^\d{2}$/.test(l) || /déc/.test(l))).toBe(true);
    expect(labels).toContain("déc.");
  });
  it("zoomé : les heures s'intercalent entre les jours", () => {
    const ticks = calendarTickValues(hourly, 100, 172, 900);
    const labels = ticks.map((t) => calendarTickLabel(hourly[Math.floor(t)]!.date, "fr-FR"));
    expect(labels.some((l) => l.includes(":"))).toBe(true);
    expect(labels.some((l) => /^\d{2}$/.test(l))).toBe(true);
  });
});
