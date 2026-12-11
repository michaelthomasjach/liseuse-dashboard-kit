import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { ChartTemplate } from "../interfaces/ChartTemplate.interface";
import { useChartTemplates } from "./useChartTemplates";

const base = { indicators: [], volumePaneOrder: 0, volumePaneState: "expanded" as const, paneHeightFractions: {} };
const seed: ChartTemplate[] = [
  { id: "a", name: "Swing", ...base },
  { id: "b", name: "Scalp", ...base },
];

function mount(onTemplatesChange: (t: ChartTemplate[]) => void) {
  let api: ReturnType<typeof useChartTemplates> | null = null;
  function Probe() {
    api = useChartTemplates({ defaultTemplates: seed, onTemplatesChange, defaultActiveTemplateId: "a", applyStartupTemplate: false, ...base, activeScripts: [], loadIndicatorLayout: () => {}, applyActiveScripts: () => {} });
    return null;
  }
  renderToStaticMarkup(<Probe />);
  return api!;
}

describe("useChartTemplates : suppression et renommage d'une disposition", () => {
  it("supprime le modèle demandé et garde les autres", () => {
    const spy = vi.fn();
    mount(spy).deleteTemplate("a");
    expect(spy).toHaveBeenLastCalledWith([seed[1]]);
  });

  it("renomme sans toucher au contenu, ignore un nom vide", () => {
    const spy = vi.fn();
    const api = mount(spy);
    api.renameTemplate("b", "  Intraday ");
    expect(spy).toHaveBeenLastCalledWith([seed[0], { ...seed[1], name: "Intraday" }]);
    spy.mockClear();
    api.renameTemplate("b", "   ");
    expect(spy).not.toHaveBeenCalled();
  });
});
