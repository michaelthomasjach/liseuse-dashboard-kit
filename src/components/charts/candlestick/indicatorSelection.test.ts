import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import * as d3 from "d3";
import type { Indicator } from "./interfaces/Indicator.interface";
import type { IndicatorValue } from "./interfaces/IndicatorValue.interface";
import type { RenderCandlestickChartParams } from "./interfaces/RenderCandlestickChartParams.interface";
import type { ChartCanvasStyle } from "./interfaces/ChartCanvasStyle.interface";
import { canIsolate, pendingRestoreIds, planIsolation, withHidden, type IndicatorIsolation } from "./indicatorIsolation";
import { buildChartContextMenu, type BuildChartContextMenuArgs } from "./buildChartContextMenu";
import { legendClickSelects } from "./components/ChartLegend";
import { selectionLinePoints } from "./selectionLines";
import { drawSelectedIndicatorMarkers } from "./render/drawSelectedIndicatorMarkers";
import { distanceToIndicator } from "./indicatorHitTest";

const ind = (id: string, hidden = false, kind: Indicator["kind"] = "sma"): Indicator => ({ id, kind, period: 20, ...(hidden ? { hidden: true } : {}) });
const colors = { colorUp: "#0a0", colorDown: "#a00", colorMuted: "#888" };

describe("clic dans la légende des indicateurs", () => {
  const fake = (matches: boolean) => ({ closest: () => (matches ? ({} as Element) : null) }) as unknown as Pick<Element, "closest">;
  it("un clic sur le nom sélectionne, un clic sur un bouton de la ligne garde son action", () => {
    expect(legendClickSelects(fake(false))).toBe(true);
    expect(legendClickSelects(fake(true))).toBe(false);
  });

  it("le graphique branche la légende sur la sélection d'indicateur (celle d'un clic sur la courbe)", () => {
    const src = readFileSync(resolve(__dirname, "../CandlestickChart.tsx"), "utf8");
    expect(src).toContain("selectedIndicatorId={selectedIndicatorId}");
    expect(src).toContain("onSelectIndicator={selectIndicatorFromList}");
    expect(src).toMatch(/const selectIndicatorFromList = \(id: string\) => \{\s*setDrawingSelection\(\[\]\);\s*setSelectedIndicatorId\(id\);/);
    const legend = readFileSync(resolve(__dirname, "components/ChartLegend.tsx"), "utf8");
    expect(legend).toContain('selectedIndicatorId === indicator.id && "lq-chart__indicator-legend-item--selected"');
  });
});

describe("Isoler l'indicateur, puis réafficher", () => {
  // A, B, D visibles ; C déjà masqué par l'utilisateur.
  const start = [ind("A"), ind("B"), ind("C", true), ind("D", false, "rsi")];
  const apply = (list: Indicator[], hide: string[], show: string[]) => withHidden(list, new Set(hide), new Set(show));

  it("isoler masque tous les autres visibles, réafficher ne rend que ceux-là (C reste masqué)", () => {
    const plan = planIsolation(start, "A", null);
    expect(plan.hideIds).toEqual(["B", "D"]);
    const isolated = apply(start, plan.hideIds, plan.showIds);
    expect(isolated.filter((i) => !i.hidden).map((i) => i.id)).toEqual(["A"]);
    const restore = pendingRestoreIds(isolated, plan.isolation);
    expect(restore).toEqual(["B", "D"]);
    const after = apply(isolated, [], restore);
    expect(after.filter((i) => !i.hidden).map((i) => i.id)).toEqual(["A", "B", "D"]);
    expect(after.find((i) => i.id === "C")?.hidden).toBe(true);
  });

  it("cas limites : isolé supprimé, ajout pendant l'isolement, réaffichage à la main", () => {
    const plan = planIsolation(start, "A", null);
    let list = apply(start, plan.hideIds, plan.showIds);
    // L'isolé est supprimé : les autres restent à rendre.
    list = list.filter((i) => i.id !== "A");
    // Un indicateur ajouté pendant l'isolement : visible, rien à rendre pour lui.
    list = [...list, ind("E")];
    // B réaffiché à la main.
    list = list.map((i) => (i.id === "B" ? { ...i, hidden: false } : i));
    expect(pendingRestoreIds(list, plan.isolation)).toEqual(["D"]);
    // Tout est revenu à la main : plus rien à proposer.
    list = list.map((i) => (i.id === "D" ? { ...i, hidden: false } : i));
    expect(pendingRestoreIds(list, plan.isolation)).toEqual([]);
  });

  it("un isolé masqué est rallumé ; un second isolement garde la liste du premier", () => {
    const hiddenTarget = [ind("A", true), ind("B")];
    const plan = planIsolation(hiddenTarget, "A", null);
    expect(plan.showIds).toEqual(["A"]);
    const first: IndicatorIsolation = { isolatedId: "X", restoreIds: ["Z"] };
    expect(planIsolation(start, "A", first).isolation.restoreIds).toEqual(["Z", "B", "D"]);
    expect(canIsolate([ind("A"), ind("B", true)], "A")).toBe(false);
    expect(canIsolate(start, null)).toBe(false);
  });

  it("le menu du clic droit propose « Isoler l'indicateur » puis « Réafficher les indicateurs »", () => {
    const noop = () => {};
    const args: BuildChartContextMenuArgs = {
      anchor: { menuX: 0, menuY: 0, price: 1, index: 0, bounds: { width: 800, height: 600 } },
      data: [{ date: new Date(2026, 0, 1), open: 1, high: 2, low: 0.5, close: 1.5, volume: 10 }],
      drawings: [],
      targetDrawing: null,
      commitDrawings: noop,
      setEditingDrawingId: noop,
      nextDrawingId: () => "d1",
      priceScale: d3.scaleLinear().domain([0, 2]).range([100, 0]),
      formatPrice: (v) => v.toFixed(2),
      formatDate: (d) => d.toISOString(),
      openIndicatorPicker: noop,
      resetZoom: noop,
      fullscreenToggle: false,
      isFullscreen: false,
      toggleFullscreen: noop,
      marketStateOpen: false,
      toggleMarketState: noop,
      openSettings: noop,
    };
    let isolated = 0;
    let restored = 0;
    const labels = (a: BuildChartContextMenuArgs) => buildChartContextMenu(a).flatMap((i) => (i.separator ? [] : [i.label]));
    expect(labels(args)).not.toContain("Isoler l'indicateur");
    const withIsolate = buildChartContextMenu({ ...args, isolateIndicator: { label: "BB(20,2)", onIsolate: () => isolated++ } });
    const item = withIsolate.find((i) => !i.separator && i.label === "Isoler l'indicateur");
    expect(item && !item.separator && item.hint).toBe("BB(20,2)");
    if (item && !item.separator) item.onSelect();
    expect(isolated).toBe(1);
    const withRestore = buildChartContextMenu({ ...args, restoreIndicators: { count: 2, onRestore: () => restored++ } });
    const back = withRestore.find((i) => !i.separator && i.label === "Réafficher les indicateurs");
    if (back && !back.separator) back.onSelect();
    expect(restored).toBe(1);
  });
});

describe("points de sélection sur toutes les lignes de l'indicateur", () => {
  const bb: IndicatorValue = { upper: 12, middle: 10, lower: 8 } as IndicatorValue;
  const ichi: IndicatorValue = { conversion: 10, base: 11, spanA: 12, spanB: 9, chikou: 10.5 };

  it("Bollinger : 3 lignes ; Ichimoku : 5 ; MACD : ligne et signal", () => {
    expect(selectionLinePoints(ind("bb", false, "bollinger"), bb, "#00f", colors).map((p) => p.key)).toEqual(["upper", "middle", "lower"]);
    expect(selectionLinePoints(ind("ic", false, "ichimoku"), ichi, "#00f", colors)).toHaveLength(5);
    expect(selectionLinePoints(ind("m", false, "macd"), { macd: 1, signal: 0.5, histogram: 0.5 } as IndicatorValue, "#00f", colors).map((p) => p.key)).toEqual(["macd", "signal"]);
  });

  const drawFor = (indicator: Indicator, value: IndicatorValue) => {
    const arcs: { y: number; color: string }[] = [];
    let stroke = "";
    let lastY = 0;
    const ctx = {
      save() {}, restore() {}, beginPath() {}, rect() {}, clip() {}, fill() {},
      set strokeStyle(c: string) { stroke = c; },
      set fillStyle(_c: string) {},
      set lineWidth(_w: number) {},
      arc(_x: number, y: number) { lastY = y; },
      stroke() { arcs.push({ y: lastY, color: stroke }); },
    } as unknown as CanvasRenderingContext2D;
    const params = {
      selectedIndicatorId: indicator.id,
      visibleIndicators: [{ indicator, points: [{ i: 0, value }] }],
      indicators: [indicator],
      zoomedXScale: d3.scaleLinear().domain([0, 100]).range([0, 1000]),
      zoomedPriceScale: d3.scaleLinear().domain([0, 20]).range([200, 0]),
      priceHeight: 200,
      ownPaneIndicators: [],
      indicatorPaneTops: [],
      indicatorPaneHeights: [],
      zoomedOwnPaneScales: {},
      dims: { boundedWidth: 1000 },
    } as unknown as RenderCandlestickChartParams;
    drawSelectedIndicatorMarkers(ctx, params, { colorBg: "#fff", ...colors } as unknown as ChartCanvasStyle);
    return arcs;
  };

  it("Bollinger sélectionné : des points sur ses 3 lignes", () => {
    expect(new Set(drawFor(ind("bb", false, "bollinger"), bb).map((a) => a.y)).size).toBe(3);
  });

  it("Ichimoku sélectionné : des points sur ses 5 lignes, chacun de la couleur de sa ligne", () => {
    const arcs = drawFor(ind("ic", false, "ichimoku"), ichi);
    expect(arcs).toHaveLength(5);
    expect(new Set(arcs.map((a) => a.color)).size).toBe(5);
  });

  it("un clic sur la bande haute de Bollinger touche l'indicateur", () => {
    const x = d3.scaleLinear().domain([0, 100]).range([0, 1000]);
    const y = d3.scaleLinear().domain([0, 20]).range([200, 0]);
    const values: IndicatorValue[] = Array.from({ length: 10 }, () => bb);
    const ctx = { dims: { boundedWidth: 100 }, zoomedXScale: x, paneScaleAndOffset: () => ({ scale: y, offset: 0 }), lastIndex: 9, data: [] };
    expect(distanceToIndicator(ind("bb", false, "bollinger"), values, x(3.5), y(12), ctx)).toBeLessThan(1);
    expect(distanceToIndicator(ind("bb", false, "bollinger"), values, x(3.5), y(8), ctx)).toBeLessThan(1);
  });
});

describe("légende des indicateurs : le fond d'une ligne ne touche pas le bord", () => {
  const css = readFileSync(resolve(__dirname, "../charts-shared.css"), "utf8");
  it("colonne avec marge intérieure compensée, lignes arrondies et espacées", () => {
    const block = css.match(/^\.lq-chart__indicator-legend \{[^}]*\}/m)?.[0] ?? "";
    expect(block).toMatch(/padding: 4px;/);
    expect(block).toMatch(/margin: -4px 0 -4px -4px;/);
    expect(block).toMatch(/gap: 2px;/);
    const item = css.match(/^\.lq-chart__indicator-legend-item \{[^}]*\}/m)?.[0] ?? "";
    expect(item).toMatch(/border-radius: var\(--lq-radius-md\)/);
  });
  it("au repos, les boutons invisibles ne prennent pas de place (fond limité à la pastille et au nom)", () => {
    expect(css).toMatch(/\.lq-chart__indicator-legend-action:not\(\.lq-chart__indicator-legend-action--alert-active\) \{\s*width: 0;/);
  });
});

describe("légende des indicateurs : survol sans contour", () => {
  it("survol et ligne pointée sur le graphique : fond teinté (9 %), pas de bordure colorée", () => {
    const css = readFileSync(resolve(__dirname, "../charts-shared.css"), "utf8");
    const hovered = css.match(/^\.lq-chart__indicator-legend-item--hovered,[^}]*\}/m)?.[0] ?? "";
    expect(hovered).toMatch(/color-mix\(in srgb, currentColor 9%, var\(--lq-color-panel\)\)/);
    expect(hovered).not.toMatch(/border-color/);
    expect(css).not.toMatch(/indicator-legend-item--hovered \{\s*border-color/);
  });
});
