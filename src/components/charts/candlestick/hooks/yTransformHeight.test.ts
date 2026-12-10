import { describe, expect, it } from "vitest";
import * as d3 from "d3";
import { rescaleYTransformToHeight } from "./useZoomAndScales";

const domainAt = (t: d3.ZoomTransform, h: number) => t.rescaleY(d3.scaleLinear().domain([100, 200]).range([h, 0])).domain();

describe("rescaleYTransformToHeight", () => {
  it("garde la même plage de prix quand le panneau des prix change de hauteur", () => {
    const t = new d3.ZoomTransform(2.5, 0, -340);
    const before = domainAt(t, 400);
    for (const h of [250, 520, 731]) {
      const after = domainAt(rescaleYTransformToHeight(t, 400, h), h);
      expect(after[0]).toBeCloseTo(before[0], 9);
      expect(after[1]).toBeCloseTo(before[1], 9);
    }
  });
  it("sans conversion, la plage glissait (le défaut corrigé)", () => {
    const t = new d3.ZoomTransform(2.5, 0, -340);
    expect(domainAt(t, 600)[1]).not.toBeCloseTo(domainAt(t, 400)[1], 3);
  });
  it("laisse l'identité et les hauteurs nulles telles quelles", () => {
    expect(rescaleYTransformToHeight(d3.zoomIdentity, 400, 600)).toBe(d3.zoomIdentity);
    const t = new d3.ZoomTransform(2, 0, -10);
    expect(rescaleYTransformToHeight(t, 0, 600)).toBe(t);
  });
});
