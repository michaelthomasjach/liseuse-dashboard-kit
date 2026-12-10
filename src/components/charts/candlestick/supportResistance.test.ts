import { describe, expect, it } from "vitest";
import { isHorizontalDrawing, srAutoActive, srBand, srColorsOf, srSegments } from "./supportResistance";

const base = { id: "c", x1: new Date(0), x2: new Date(1), y1: 100, y2: 100 } as never;

describe("supportResistance", () => {
  it("détecte un canal horizontal", () => {
    expect(isHorizontalDrawing({ lineType: "channel", y1: 100, y2: 100 })).toBe(true);
    expect(isHorizontalDrawing({ lineType: "channel", y1: 100, y2: 101 })).toBe(false);
    expect(isHorizontalDrawing({ lineType: "horizontal", y1: 1, y2: 5 })).toBe(true);
    expect(isHorizontalDrawing({ lineType: undefined, y1: 1, y2: 1 })).toBe(true);
    expect(isHorizontalDrawing({ lineType: "fibonacci", y1: 1, y2: 1 } as never)).toBe(false);
  });
  it("n'active le mode que sur un tracé horizontal", () => {
    expect(srAutoActive({ ...(base as object), lineType: "channel", srAuto: true } as never)).toBe(true);
    expect(srAutoActive({ ...(base as object), lineType: "channel", srAuto: true, y2: 110 } as never)).toBe(false);
    expect(srAutoActive({ ...(base as object), lineType: "channel" } as never)).toBe(false);
  });
  it("calcule la zone d'un canal, quel que soit le sens du décalage", () => {
    expect(srBand({ lineType: "channel", y1: 100, channelOffset: -10 })).toEqual({ lo: 90, hi: 100 });
    expect(srBand({ lineType: "horizontal", y1: 50 })).toEqual({ lo: 50, hi: 50 });
  });
  it("découpe en support / résistance avec mémoire dans la zone", () => {
    const closes = [80, 85, 95, 120, 95, 80];
    expect(srSegments(closes, 90, 100, 0, 5)).toEqual([
      { from: 0, to: 2, state: "resistance" },
      { from: 3, to: 4, state: "support" },
      { from: 5, to: 5, state: "resistance" },
    ]);
  });
  it("lit l'état de départ sur les bougies d'avant", () => {
    expect(srSegments([120, 95, 95], 90, 100, 1, 2)).toEqual([{ from: 1, to: 2, state: "support" }]);
    expect(srSegments([95, 95], 90, 100, 0, 1)).toEqual([{ from: 0, to: 1, state: null }]);
  });
});

describe("srColorsOf", () => {
  it("prend les couleurs du thème quand rien n'est choisi", () => {
    expect(srColorsOf({}, "#0f0", "#f00")).toEqual({ support: "#0f0", resistance: "#f00" });
  });
  it("prend les couleurs choisies sur le dessin, y compris jour / nuit", () => {
    expect(srColorsOf({ srSupportColor: "#123456", srResistanceColor: "light-dark(#111111, #eeeeee)" }, "#0f0", "#f00")).toEqual({
      support: "#123456",
      resistance: "light-dark(#111111, #eeeeee)",
    });
  });
});
