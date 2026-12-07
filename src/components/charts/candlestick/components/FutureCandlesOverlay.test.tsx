import { afterEach, describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { FutureCandlesOverlay, futureCandlesCountLabel, type FutureCandlesOverlayProps } from "./FutureCandlesOverlay";
import { setIndicatorLanguage } from "../indicatorLanguage";
import { DRAWING_TOOL_CATEGORIES, toolMetaForType } from "../drawingCatalog";
import { drawingToolSummary } from "../drawingDescriptions";
import { buildCustomToolbarCatalog } from "../customToolbarCatalog";

afterEach(() => setIndicatorLanguage("fr"));

const noop = () => {};
const base: FutureCandlesOverlayProps = {
  active: true,
  left: 40,
  top: 10,
  width: 800,
  priceHeight: 400,
  preview: null,
  count: 0,
  formatPrice: (v) => v.toFixed(2),
  onOpenSettings: noop,
  onReroll: noop,
  onRemoveLast: noop,
  onClear: noop,
  onClose: noop,
  randomized: false,
};
const html = (props: Partial<FutureCandlesOverlayProps>) => renderToStaticMarkup(<FutureCandlesOverlay {...base} {...props} />);

describe("outil « Bougies futures » : barre et aperçu", () => {
  it("rien tant que l'outil n'est pas armé", () => {
    expect(html({ active: false })).toBe("");
  });

  it("barre : consigne avant le premier ajout, boutons de retrait et d'effacement inactifs", () => {
    const out = html({});
    expect(out).toContain("Bougies futures");
    expect(out).toContain("Pointez à droite de la dernière bougie");
    expect(out).toMatch(/aria-label="Retirer le dernier ajout"[^>]*disabled=""|disabled=""[^>]*aria-label="Retirer le dernier ajout"/);
    expect(out).not.toContain("Nouveau tirage");
  });

  it("étiquette de l'aperçu : nombre de bougies, prix visé, variation totale et par bougie", () => {
    const out = html({
      count: 5,
      randomized: true,
      preview: { count: 5, target: 90, x: 300, y: 200, reached: true, totalPct: -10, stepPct: -2.085, finalClose: 90 },
    });
    expect(out).toContain("5 bougies ajoutées");
    expect(out).toContain("+5 bougies");
    expect(out).toContain("90.00");
    expect(out).toContain("−10,00 %");
    expect(out).toContain("−2,09 %");
    expect(out).toContain("Nouveau tirage");
    expect(out).not.toContain("Cible hors des bornes");
  });

  it("cible inatteignable : l'aperçu le signale", () => {
    const out = html({ preview: { count: 3, target: 70, x: 790, y: 200, reached: false, totalPct: -14.26, stepPct: -5, finalClose: 85.74 } });
    expect(out).toContain("Cible hors des bornes");
    // Près du bord droit : l'étiquette passe à gauche du pointeur.
    expect(out).toContain("lq-chart__future-candles-tag--left");
  });

  it("dans le rail, catégorie Projections, avec son explication, en trois langues", () => {
    const forecasting = DRAWING_TOOL_CATEGORIES.find((c) => c.id === "forecasting")!;
    expect(forecasting.tools.map((t) => t.type)).toContain("futureCandles");
    expect(toolMetaForType("futureCandles").label).toBe("Bougies futures");
    expect(drawingToolSummary("futureCandles")).toMatch(/^Placez le pointeur à droite de la dernière bougie/);
    setIndicatorLanguage("en");
    expect(toolMetaForType("futureCandles").label).toBe("Future candles");
    expect(drawingToolSummary("futureCandles")).toMatch(/^Move the pointer to the right/);
    expect(futureCandlesCountLabel(1)).toBe("1 candle");
    setIndicatorLanguage("es");
    expect(toolMetaForType("futureCandles").label).toBe("Velas futuras");
  });

  it("barres personnalisées : proposé par défaut, absent avec futureCandlesTool à false", () => {
    const ctx = { canChangeTimeframe: false, favoriteIndicatorKinds: [], zoomable: true, replay: false, fullscreenToggle: false };
    expect(buildCustomToolbarCatalog(ctx).some((t) => t.id === "draw:futureCandles")).toBe(true);
    expect(buildCustomToolbarCatalog({ ...ctx, futureCandlesTool: false }).some((t) => t.id === "draw:futureCandles")).toBe(false);
  });
});
