import { afterEach, describe, expect, it } from "vitest";
import { setIndicatorLanguage } from "./indicatorLanguage";
import { CHART_DISPLAY_MODES } from "./chartModes";
import { CHART_CAPTURE_ACTIONS } from "./captureChart";
import { CHART_SHORTCUTS, chartShortcutGroupLabel, shortcutTokenLabel } from "./chartShortcuts";
import { priceScaleMenuLabel, resetZoomMenuLabel } from "./buildChartContextMenu";
import { RANGE_ASK_LENGTHS, RANGE_ASK_OPTIONS } from "./rangeAsk";
import { shortTimeframeLabel } from "./components/ChartHeader";

afterEach(() => setIndicatorLanguage("fr"));

describe("textes du graphique selon la langue de l'interface", () => {
  it("garde le français par défaut", () => {
    expect(CHART_DISPLAY_MODES[0].label).toBe("Bougies");
    expect(CHART_CAPTURE_ACTIONS[0].label).toBe("Télécharger l'image");
    expect(resetZoomMenuLabel()).toBe("Réinitialiser le zoom");
    expect(priceScaleMenuLabel()).toBe("Échelle des prix");
    expect(shortcutTokenLabel("Shift", false)).toBe("Maj");
    expect(CHART_SHORTCUTS.find((s) => s.id === "reset-zoom")?.description).toBe("Réinitialiser le zoom.");
    expect(chartShortcutGroupLabel("Dessins")).toBe("Dessins");
    expect(RANGE_ASK_LENGTHS[0].label).toBe("Courte");
    expect(shortTimeframeLabel("1 jour")).toBe("1J");
  });

  it("passe en anglais", () => {
    setIndicatorLanguage("en");
    expect(CHART_DISPLAY_MODES[0].label).toBe("Candles");
    expect(CHART_CAPTURE_ACTIONS[0].label).toBe("Download image");
    expect(resetZoomMenuLabel()).toBe("Reset zoom");
    expect(shortcutTokenLabel("Shift", false)).toBe("Shift");
    expect(CHART_SHORTCUTS.find((s) => s.id === "axis-wheel")?.context).toBe("on an axis");
    expect(chartShortcutGroupLabel("Dessins")).toBe("Drawings");
    expect(RANGE_ASK_OPTIONS[0].label).toBe("Explain this price move");
    expect(shortTimeframeLabel("1 day")).toBe("1D");
    expect(shortTimeframeLabel("1 week")).toBe("1W");
  });

  it("passe en espagnol", () => {
    setIndicatorLanguage("es");
    expect(CHART_DISPLAY_MODES[0].label).toBe("Velas");
    expect(chartShortcutGroupLabel("Dessins")).toBe("Dibujos");
    expect(shortTimeframeLabel("1 mes")).toBe("1M");
  });
});
