import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { GroupedBarChart, type GroupedBarGroup, type GroupedBarSeries } from "./GroupedBarChart";

const series: GroupedBarSeries[] = [
  { id: "cpi", label: "Inflation", unit: "%" },
  { id: "pmi", label: "PMI manufacturier" },
];
const groups: GroupedBarGroup[] = [
  { id: "2026-11", label: "nov.", values: { cpi: 2.9, pmi: 49.1 } },
  { id: "2026-12", label: "déc.", values: { cpi: 2.7, pmi: 50.3 } },
];

describe("GroupedBarChart : légende", () => {
  it("légende sous le graphique par défaut", () => {
    const html = renderToStaticMarkup(<GroupedBarChart groups={groups} series={series} />);
    expect(html).toContain("lq-gbar__legend");
    expect(html).toContain("PMI manufacturier");
  });
  it("showLegend={false} : pas de légende, l'application a sa propre liste (survol et série figée branchés de l'extérieur)", () => {
    const html = renderToStaticMarkup(<GroupedBarChart groups={groups} series={series} showLegend={false} previewSeriesId="pmi" highlightedSeriesId="cpi" onActiveSeriesChange={() => {}} />);
    expect(html).not.toContain("lq-gbar__legend");
    expect(html).not.toContain("PMI manufacturier");
  });
});
