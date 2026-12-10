import { describe, expect, it } from "vitest";
import { stepLinePath, volumeBarWidths, EXTRA_CHART_MODES } from "./drawExtraChartModes";
import { CHART_DISPLAY_MODES } from "../chartModes";

describe("volumeBarWidths", () => {
  it("scales each width to its share of the largest visible volume, floored at 15 %", () => {
    expect(volumeBarWidths([100, 50, 1, undefined], 10)).toEqual([10, 5, 1.5, 10]);
  });
  it("keeps the normal width when no volume is known", () => {
    expect(volumeBarWidths([undefined, undefined], 8)).toEqual([8, 8]);
  });
});

describe("stepLinePath", () => {
  it("holds each level until the next point, then jumps vertically", () => {
    expect(stepLinePath([{ x: 0, y: 10 }, { x: 5, y: 20 }, { x: 9, y: 4 }])).toEqual([
      { x: 0, y: 10 }, { x: 5, y: 10 }, { x: 5, y: 20 }, { x: 9, y: 20 }, { x: 9, y: 4 },
    ]);
  });
});

describe("new chart types", () => {
  it("are all listed in the chart-type menu", () => {
    const modes = CHART_DISPLAY_MODES.map((m) => m.mode);
    for (const m of EXTRA_CHART_MODES) expect(modes).toContain(m);
  });
});
