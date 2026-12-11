import { describe, expect, it } from "vitest";
import * as d3 from "d3";
import { buildChartContextMenu, type BuildChartContextMenuArgs } from "./buildChartContextMenu";

const noop = () => {};
const base = (anchor: BuildChartContextMenuArgs["anchor"]): BuildChartContextMenuArgs => ({
  anchor,
  data: [{ date: new Date(2026, 0, 1), open: 1, high: 2, low: 0.5, close: 1.5, volume: 10 }],
  drawings: [],
  targetDrawing: null,
  commitDrawings: noop,
  setEditingDrawingId: noop,
  nextDrawingId: () => "d1",
  priceScale: d3.scaleLinear().domain([0, 2]).range([100, 0]),
  formatPrice: (v) => v.toFixed(2),
  formatDate: (d) => d.toISOString().slice(0, 10),
  openIndicatorPicker: noop,
  openIndicatorSettings: noop,
  removeIndicator: noop,
  openIndicatorAlert: noop,
  resetZoom: noop,
  fullscreenToggle: false,
  isFullscreen: false,
  toggleFullscreen: noop,
  marketStateOpen: false,
  toggleMarketState: noop,
  openSettings: noop,
  openShortcuts: noop,
  openSymbolSettings: noop,
  exitChart: { label: "Quitter le graphique", onExit: noop },
});
const anchor = { menuX: 0, menuY: 0, price: 1, index: 0, bounds: { width: 800, height: 600 } };
const headings = (args: BuildChartContextMenuArgs) =>
  buildChartContextMenu(args).flatMap((item) => (item.separator && item.heading ? [item.heading] : []));

describe("buildChartContextMenu : titres de groupe", () => {
  it("titre chaque groupe de la zone des prix, sans groupe vide", () => {
    expect(headings(base(anchor))).toEqual(["Dessiner", "Copier", "Alertes", "Ajouter", "Affichage", "Réglages"]);
  });

  it("réunit les commandes d'un indicateur sous son nom", () => {
    const items = buildChartContextMenu(base({ ...anchor, indicatorId: "sma1", indicatorLabel: "SMA(20)" }));
    const at = items.findIndex((i) => i.separator && i.heading === "Indicateur : SMA(20)");
    expect(at).toBeGreaterThan(0);
    const next = items.slice(at + 1, items.findIndex((i, k) => k > at && i.separator));
    expect(next.map((i) => !i.separator && i.label)).toEqual(["Paramètres du SMA(20)…", "Supprimer le SMA(20)"]);
  });

  it("garde « Quitter le graphique » seul en bas, après un filet sans titre", () => {
    const items = buildChartContextMenu(base(anchor));
    const last = items[items.length - 1];
    const before = items[items.length - 2];
    expect(!last.separator && last.label).toBe("Quitter le graphique");
    expect(before.separator && !before.heading).toBe(true);
  });
});
