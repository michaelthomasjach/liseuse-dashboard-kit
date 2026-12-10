import { describe, expect, it } from "vitest";
import { calendarTickLabel, calendarTickValues } from "./timeTicks";

const hourly = Array.from({ length: 24 * 20 }, (_, i) => ({ date: new Date(2026, 10, 18, i), open: 1, high: 1, low: 1, close: 1 }));

describe("axe du temps calé sur le calendrier", () => {
  it("vue large : seulement des minuits (jours) et le mois", () => {
    const ticks = calendarTickValues(hourly, 0, hourly.length, 900);
    const labels = ticks.map((t) => calendarTickLabel(hourly[Math.floor(t)]!.date, "fr-FR"));
    expect(labels.every((l) => /^\d{2}$/.test(l) || /Déc/.test(l))).toBe(true);
    expect(labels).toContain("Déc");
  });
  it("zoomé : les heures s'intercalent entre les jours", () => {
    const ticks = calendarTickValues(hourly, 100, 172, 900);
    const labels = ticks.map((t) => calendarTickLabel(hourly[Math.floor(t)]!.date, "fr-FR"));
    expect(labels.some((l) => l.includes(":"))).toBe(true);
    expect(labels.some((l) => /^\d{2}$/.test(l))).toBe(true);
  });
  it("semaines régulières sur 4 h : écart constant de 7 jours, même au changement de mois", () => {
    const h4 = Array.from({ length: 6 * 70 }, (_, i) => ({ date: new Date(2026, 10, 10, i * 4), open: 1, high: 1, low: 1, close: 1 }));
    const ticks = calendarTickValues(h4, 0, h4.length, 900);
    const dates = ticks.map((t) => h4[Math.floor(t)]!.date);
    const gaps = dates.slice(2).map((d, i) => Math.round((d.getTime() - dates[i + 1]!.getTime()) / 86_400_000)); // la 1re graduation = début des données
    expect(new Set(gaps)).toEqual(new Set([7]));
    const labels = dates.map((d, i) => calendarTickLabel(d, "fr-FR", h4[Math.floor(ticks[i]!) - 1]?.date, dates[i - 1]));
    expect(labels).toContain("Déc");
    expect(labels).toContain("Jan. 2027");
  });
  it("trigrammes selon la langue", () => {
    expect(calendarTickLabel(new Date(2026, 1, 3), "fr-FR", new Date(2026, 1, 2), new Date(2026, 0, 27))).toBe("Fév");
    expect(calendarTickLabel(new Date(2026, 3, 6), "en-US", new Date(2026, 3, 5), new Date(2026, 2, 30))).toBe("Apr");
    expect(calendarTickLabel(new Date(2026, 0, 5), "fr-FR", new Date(2026, 0, 4), new Date(2025, 11, 29))).toBe("Jan. 2026");
  });
});
