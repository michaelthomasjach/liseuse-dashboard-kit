import { describe, expect, it } from "vitest";
import * as d3 from "d3";
import {
  drawableAxisAtY,
  drawingAxis,
  drawingsWithoutPanes,
  frameValueAt,
  framePixelAt,
  paneFrameDrawings,
  priceFrameDrawings,
  resolvePaneFrame,
  snapToPaneValues,
  tagNewDrawings,
  toolDrawsOnPanes,
  usesPaneFrame,
  type PaneFrameLayout,
} from "./paneDrawings";
import { distanceToDrawing, type HitTestContext } from "./drawingHitTest";
import { drawingTouchesRect } from "./drawingRectSelection";
import { priceDrawingParams } from "./render/drawPaneDrawings";
import type { TrendLineDrawing } from "./interfaces/TrendLineDrawing.interface";
import type { Indicator } from "./interfaces/Indicator.interface";
import type { RenderCandlestickChartParams } from "./interfaces/RenderCandlestickChartParams.interface";

const day = (n: number) => new Date(Date.UTC(2024, 0, 1 + n));
const line = (extra: Partial<TrendLineDrawing> = {}): TrendLineDrawing => ({ id: "d1", x1: day(0), y1: 30, x2: day(10), y2: 70, ...extra });

// Prix : 0 → 300 px ; volume masqué ; RSI (0-100) sous les prix, de 300 à 420 ; MACD de 420 à 540 ; un tableau MTF ensuite.
const rsi = { id: "rsi-14-abc123", kind: "rsi" } as Indicator;
const macd = { id: "macd-x9y8z7", kind: "macd" } as Indicator;
const table = { id: "trendcalculator-qq11", kind: "trendCalculator" } as Indicator;
function layout(over: Partial<PaneFrameLayout> = {}): PaneFrameLayout {
  return {
    priceHeight: 300,
    zoomedPriceScale: d3.scaleLinear().domain([90, 110]).range([300, 0]),
    volumeVisible: false,
    volumeTop: 0,
    volumeHeight: 0,
    zoomedVolumeScale: d3.scaleLinear().domain([0, 1000]).range([80, 0]),
    ownPaneIndicators: [rsi, macd, table],
    indicatorPaneTops: [0, 120, 240],
    indicatorPaneHeights: [120, 120, 200],
    zoomedOwnPaneScales: {
      [rsi.id]: d3.scaleLinear().domain([0, 100]).range([120, 40]),
      [macd.id]: d3.scaleLinear().domain([-2, 2]).range([120, 40]),
      [table.id]: d3.scaleLinear().domain([0, 1]).range([200, 40]),
    },
    ...over,
  };
}

describe("paneDrawings : appartenance d'un dessin", () => {
  it("un dessin enregistré sans panneau reste sur les prix (compatibilité)", () => {
    expect(drawingAxis(line())).toBe("price");
    expect(drawingAxis(line({ valueAxis: "price" }))).toBe("price");
    expect(usesPaneFrame(line())).toBe(false);
    expect(drawingAxis(line({ valueAxis: rsi.id }))).toBe(rsi.id);
    expect(usesPaneFrame(line({ valueAxis: rsi.id }))).toBe(true);
  });
  it("horizontales, demi-droites et verticales gardent leur propre chemin", () => {
    expect(usesPaneFrame(line({ valueAxis: rsi.id, lineType: "horizontal" }))).toBe(false);
    expect(usesPaneFrame(line({ valueAxis: rsi.id, lineType: "ray" }))).toBe(false);
    expect(usesPaneFrame(line({ valueAxis: rsi.id, lineType: "rectangle" }))).toBe(true);
  });
  it("les outils qui parlent en prix restent sur les prix", () => {
    for (const tool of ["trendline", "rectangle", "channel", "text", "brush", "fibonacci", "arrowUp", "horizontal"]) expect(toolDrawsOnPanes(tool)).toBe(true);
    for (const tool of ["measure", "longPosition", "headShoulders", "regressionTrend", "vertical", "zoomIn"]) expect(toolDrawsOnPanes(tool)).toBe(false);
  });
});

describe("paneDrawings : cadre d'un panneau", () => {
  it("donne l'échelle, le haut et la hauteur du panneau", () => {
    const frame = resolvePaneFrame(layout(), rsi.id)!;
    expect(frame.offset).toBe(300);
    expect(frame.height).toBe(120);
    expect(frame.scale(50)).toBe(80);
    const m = resolvePaneFrame(layout(), macd.id)!;
    expect(m.offset).toBe(420);
  });
  it("suit le panneau quand il est déplacé ou redimensionné (aucune position enregistrée)", () => {
    const moved = layout({ ownPaneIndicators: [macd, rsi, table], indicatorPaneTops: [0, 200, 320], indicatorPaneHeights: [200, 120, 200] });
    expect(resolvePaneFrame(moved, rsi.id)!.offset).toBe(500);
  });
  it("aucun cadre pour un panneau retiré, replié, ou sans axe de valeurs", () => {
    expect(resolvePaneFrame(layout(), "sma-20-gone")).toBeNull();
    expect(resolvePaneFrame(layout({ ownPaneIndicators: [{ ...rsi, paneCollapsed: true }, macd, table] }), rsi.id)).toBeNull();
    expect(resolvePaneFrame(layout(), table.id)).toBeNull();
    expect(resolvePaneFrame(layout(), "volume")).toBeNull();
    expect(resolvePaneFrame(layout({ volumeVisible: true, volumeTop: 0, volumeHeight: 80 }), "volume")!.offset).toBe(300);
  });
  it("trouve le panneau sous le pointeur, null sur le tableau MTF", () => {
    expect(drawableAxisAtY(layout(), 120)).toBe("price");
    expect(drawableAxisAtY(layout(), 350)).toBe(rsi.id);
    expect(drawableAxisAtY(layout(), 500)).toBe(macd.id);
    expect(drawableAxisAtY(layout(), 600)).toBeNull();
  });
  it("convertit pixel ↔ valeur sur l'échelle du panneau, aller et retour", () => {
    const frame = resolvePaneFrame(layout(), rsi.id)!;
    expect(frameValueAt(frame, 380)).toBeCloseTo(50);
    expect(framePixelAt(frame, 70)).toBeCloseTo(300 + frame.scale(70));
    expect(frameValueAt(frame, framePixelAt(frame, 63.25))).toBeCloseTo(63.25);
  });
});

describe("paneDrawings : création, retrait, aimant", () => {
  it("le dessin créé retient le panneau où il est posé, les autres ne changent pas", () => {
    const prev = [line({ id: "old" })];
    const next = [...prev, line({ id: "new" })];
    const tagged = tagNewDrawings(prev, next, rsi.id);
    expect(tagged[0]).toBe(prev[0]);
    expect(tagged[1].valueAxis).toBe(rsi.id);
    expect(tagNewDrawings(prev, next, "price")).toBe(next);
    expect(tagNewDrawings(prev, [...prev, line({ id: "m", lineType: "longPosition" })], rsi.id)[1].valueAxis).toBeUndefined();
  });
  it("le retrait d'un panneau emporte ses dessins, jamais ceux des prix", () => {
    const list = [line({ id: "a" }), line({ id: "b", valueAxis: rsi.id }), line({ id: "c", valueAxis: macd.id })];
    expect(drawingsWithoutPanes(list, [rsi.id]).map((d) => d.id)).toEqual(["a", "c"]);
    expect(drawingsWithoutPanes(list, ["other"])).toBe(list);
  });
  it("sépare les dessins des prix de ceux de chaque panneau", () => {
    const list = [line({ id: "a" }), line({ id: "b", valueAxis: rsi.id }), line({ id: "h", valueAxis: rsi.id, lineType: "horizontal" })];
    expect(priceFrameDrawings(list).map((d) => d.id)).toEqual(["a", "h"]);
    expect(paneFrameDrawings(list, rsi.id).map((d) => d.id)).toEqual(["b"]);
    const params = { visibleDrawings: list, placementAxis: rsi.id, pendingPoint: { x: day(1), y: 40 }, previewPoint: null, pendingSecondPoint: null, pendingExtraPoints: [], brushPreview: null } as unknown as RenderCandlestickChartParams;
    const priceParams = priceDrawingParams(params);
    expect(priceParams.visibleDrawings.map((d) => d.id)).toEqual(["a", "h"]);
    expect(priceParams.pendingPoint).toBeNull();
  });
  it("l'aimant d'un panneau prend la courbe la plus proche", () => {
    const scale = d3.scaleLinear().domain([0, 100]).range([120, 40]);
    expect(snapToPaneValues(48, [30, 51, 70], scale)).toBe(51);
    expect(snapToPaneValues(48, [], scale)).toBe(48);
    expect(snapToPaneValues(48, [90], scale, 10)).toBe(48);
  });
});

describe("paneDrawings : survol dans le panneau", () => {
  const l = layout();
  const xScale = d3.scaleLinear().domain([0, 20]).range([0, 800]);
  const ctx: HitTestContext = {
    dims: { boundedWidth: 800 },
    plotBoundedHeight: 740,
    priceHeight: 300,
    zoomedXScale: xScale,
    zoomedPriceScale: l.zoomedPriceScale,
    indexForDate: (d) => Math.round((d.getTime() - day(0).getTime()) / 86400000),
    pixelYForDrawing: () => 0,
    overlayProjections: [],
    data: [],
    paneFrame: (axis) => resolvePaneFrame(l, axis),
  };
  // Ligne du RSI de (jour 0, 30) à (jour 10, 70) : en pixels du tracé, de (20, 300 + 96) à (420, 300 + 64).
  const rsiLine = line({ valueAxis: rsi.id });
  it("touche le dessin là où il est tracé, dans son panneau", () => {
    expect(distanceToDrawing(rsiLine, 20, 396, ctx)).toBeLessThan(1);
    expect(distanceToDrawing(rsiLine, 420, 364, ctx)).toBeLessThan(1);
  });
  it("jamais aux coordonnées des prix ni dans un autre panneau", () => {
    // Le même point lu sur l'échelle des prix tomberait hors du graphique : aucun survol dans les prix.
    expect(distanceToDrawing(rsiLine, 20, 96, ctx)).toBe(Infinity);
    expect(distanceToDrawing(rsiLine, 20, 516, ctx)).toBe(Infinity);
  });
  it("panneau retiré : le dessin n'est plus touché", () => {
    expect(distanceToDrawing(line({ valueAxis: "gone-1" }), 20, 396, ctx)).toBe(Infinity);
  });
  it("un dessin des prix n'est pas touché sous la zone des prix", () => {
    const priceLine = line({ y1: 100, y2: 100 });
    expect(distanceToDrawing(priceLine, 200, 150, ctx)).toBeLessThan(1);
    expect(distanceToDrawing(priceLine, 200, 350, ctx)).toBe(Infinity);
  });
  it("le rectangle de sélection prend le dessin du panneau à sa place", () => {
    expect(drawingTouchesRect(rsiLine, { left: 0, top: 380, right: 60, bottom: 420 }, ctx)).toBe(true);
    expect(drawingTouchesRect(rsiLine, { left: 0, top: 80, right: 60, bottom: 120 }, ctx)).toBe(false);
  });
  it("sans cadre fourni, tout reste sur l'échelle des prix (appels existants inchangés)", () => {
    const { paneFrame: _ignored, ...plain } = ctx;
    void _ignored;
    const priceLine = line({ y1: 100, y2: 100 });
    expect(distanceToDrawing(priceLine, 200, 150, plain)).toBeLessThan(1);
  });
});
