import { describe, expect, it } from "vitest";
import { autoChartColorMode, chartColorModeOf, chartStyleMeta, resolveChartStyle, storeChartStyle } from "./chartStyle";

const at = (hour: number) => new Date(2026, 11, 27, hour, 30);

describe("mode du graphique : Comme le site, Jour, Nuit, Auto", () => {
  it("Auto : jour de 7 h à 19 h, nuit le reste du temps", () => {
    expect(autoChartColorMode(at(6))).toBe("dark");
    expect(autoChartColorMode(at(7))).toBe("light");
    expect(autoChartColorMode(at(18))).toBe("light");
    expect(autoChartColorMode(at(19))).toBe("dark");
  });

  it("Comme le site suit le site ; Jour, Nuit et Auto passent devant", () => {
    expect(chartColorModeOf(undefined, "dark", "light")).toBe("dark");
    expect(chartColorModeOf(undefined, "light", "dark")).toBe("light");
    expect(chartColorModeOf("light", "dark", "dark")).toBe("light");
    expect(chartColorModeOf("dark", "light", "light")).toBe("dark");
    expect(chartColorModeOf("auto", "light", "dark")).toBe("dark");
    expect(chartColorModeOf("auto", "dark", "light")).toBe("light");
  });

  it("Auto résout le style dans le mode de l'heure, couleurs de toile imposées seulement s'il diffère du site", () => {
    const night = resolveChartStyle({ colorMode: "auto" }, "light", "color", "dark");
    expect(night.resolvedMode).toBe("dark");
    expect(night.surfaceTokens).toBeDefined();
    const day = resolveChartStyle({ colorMode: "auto" }, "light", "color", "light");
    expect(day.resolvedMode).toBe("light");
    expect(day.surfaceTokens).toBeUndefined();
  });

  it("garde « auto » dans l'objet enregistré quand une couleur change", () => {
    const raw = { colorMode: "auto" as const };
    const shown = resolveChartStyle(raw, "light", "color", "dark");
    expect(chartStyleMeta(shown)?.raw).toBe(raw);
    const stored = storeChartStyle(raw, { ...shown, backgroundColor: "#123456" }, "light", "color", "dark");
    expect(stored.colorMode).toBe("auto");
    expect(stored.modeColors?.dark?.backgroundColor).toBe("#123456");
  });
});
