import { afterEach, describe, expect, it } from "vitest";
import { setIndicatorLanguage } from "../candlestick/indicatorLanguage";
import { findGridLayout, gridLayoutLabel, CHART_WORKSPACE_GRID_LAYOUTS } from "./gridLayouts";
import { WORKSPACE_TOUR_STEPS, workspaceTourSteps } from "./workspaceTourSteps";

afterEach(() => setIndicatorLanguage("fr"));

describe("textes de l'espace de travail", () => {
  it("garde les noms de dispositions en français par défaut", () => {
    expect(gridLayoutLabel(findGridLayout("3-big-left")!)).toBe("3 fenêtres : 1 à gauche, 2 empilées à droite");
    expect(gridLayoutLabel(findGridLayout("1")!)).toBe("1 fenêtre");
  });

  it("traduit chaque disposition en anglais", () => {
    setIndicatorLanguage("en");
    expect(gridLayoutLabel(findGridLayout("3-big-left")!)).toBe("3 windows: 1 on the left, 2 stacked on the right");
    for (const layout of CHART_WORKSPACE_GRID_LAYOUTS) expect(gridLayoutLabel(layout)).not.toMatch(/[àâéèêç]|fenêtre/);
  });

  it("donne la visite guidée dans la langue de l'interface", () => {
    const texts = (steps: { title: string; body: string }[]) => steps.map(({ title, body }) => ({ title, body }));
    expect(texts(workspaceTourSteps("fr"))).toEqual(texts(WORKSPACE_TOUR_STEPS));
    const en = workspaceTourSteps("en");
    expect(en).toHaveLength(WORKSPACE_TOUR_STEPS.length);
    expect(en[0].title).toBe("The chart header");
    setIndicatorLanguage("en");
    expect(workspaceTourSteps().find((s) => s.title === "Your own indicators")?.selector).toContain('[aria-label="Script editor"]');
  });
});
