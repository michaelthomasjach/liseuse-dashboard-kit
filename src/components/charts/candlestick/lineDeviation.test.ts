import { describe, expect, it } from "vitest";
import { defaultDeviation, deviationDashArray, deviationFromDrag, deviationLineWidthOf, deviationOf, supportsDeviation } from "./lineDeviation";
import { isHorizontalDrawing, srAutoActive, srBand } from "./supportResistance";

const line = (extra: object) => ({ id: "l", x1: new Date(0), x2: new Date(1), y1: 100, y2: 100, ...extra }) as never;

describe("lineDeviation", () => {
  it("ne concerne que les lignes de tendance, étendues, horizontales et demi-droites", () => {
    expect(supportsDeviation({ lineType: undefined })).toBe(true);
    expect(supportsDeviation({ lineType: "horizontal" })).toBe(true);
    expect(supportsDeviation({ lineType: "channel" })).toBe(false);
    expect(supportsDeviation({ lineType: "horizontal", valueAxis: "volume" } as never)).toBe(false);
  });
  it("vaut 0 quand l'option est éteinte, 0,5 % du prix par défaut", () => {
    expect(deviationOf(line({ deviation: 5 }))).toBe(0);
    expect(deviationOf(line({ deviationOn: true }))).toBe(defaultDeviation({ y1: 100, y2: 100 }));
    expect(defaultDeviation({ y1: 100, y2: 100 })).toBe(0.5);
    expect(deviationOf(line({ deviationOn: true, deviation: 3 }))).toBe(3);
  });
  it("le glisser d'une poignée donne un écart symétrique", () => {
    expect(deviationFromDrag(100, 104)).toBe(4);
    expect(deviationFromDrag(100, 96)).toBe(4);
  });
  it("support / résistance : une ligne de tendance horizontale avec déviation donne une zone ± l'écart", () => {
    const dr = line({ deviationOn: true, deviation: 2, srAuto: true });
    expect(isHorizontalDrawing(dr)).toBe(true);
    expect(srAutoActive(dr)).toBe(true);
    expect(srBand(dr)).toEqual({ lo: 98, hi: 102 });
    expect(srAutoActive(line({ srAuto: true, y2: 120 }))).toBe(false);
  });
});

describe("style des lignes de déviation", () => {
  it("reprend le style et l'épaisseur de la ligne centrale par défaut", () => {
    expect(deviationDashArray({ lineStyle: "dashed" } as never)).toEqual([6, 4]);
    expect(deviationLineWidthOf({} as never, 2)).toBe(2);
  });
  it("suit son propre style et sa propre épaisseur", () => {
    expect(deviationDashArray({ lineStyle: "solid", deviationLineStyle: "dotted" } as never)).toEqual([1.5, 3]);
    expect(deviationLineWidthOf({ deviationLineWidth: 3 } as never, 1.5)).toBe(3);
  });
});
