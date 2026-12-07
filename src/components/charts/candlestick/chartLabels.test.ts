import { describe, expect, it } from "vitest";
import { hideDrawingLabels, hideIndicatorLabels } from "./chartLabels";
import type { TrendLineDrawing } from "./interfaces/TrendLineDrawing.interface";
import type { Indicator } from "./interfaces/Indicator.interface";

const base = { id: "d", x1: new Date(0), y1: 1, x2: new Date(1), y2: 2, color: "#fff", strokeWidth: 1 } as unknown as TrendLineDrawing;

describe("masquer les libellés", () => {
  it("retire le texte d'une ligne et l'étiquette d'unité, garde celui d'un texte", () => {
    const line = hideDrawingLabels({ ...base, lineType: "ray", text: "Support", timeframe: "1hour" } as TrendLineDrawing);
    expect(line.text).toBe("");
    expect(line.timeframeLabelHidden).toBe(true);
    const note = hideDrawingLabels({ ...base, lineType: "text", text: "Ma note" } as TrendLineDrawing);
    expect(note.text).toBe("Ma note");
  });
  it("coupe les étiquettes des indicateurs", () => {
    const ind = hideIndicatorLabels({ id: "z", kind: "zigzag" } as unknown as Indicator);
    expect(ind.zigzagShowLabels).toBe(false);
    expect(ind.zoneShowLabels).toBe(false);
  });
});
