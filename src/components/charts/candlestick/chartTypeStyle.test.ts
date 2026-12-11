import { describe, expect, it } from "vitest";
import { pickChartTypeStyle } from "./chartStyle";

describe("pickChartTypeStyle", () => {
  it("garde seulement les interrupteurs du type de graphique allumés", () => {
    expect(pickChartTypeStyle({ hollowCandles: true, lineFill: false, stepLineArea: true, countdown: false })).toEqual({ hollowCandles: true, stepLineArea: true });
    expect(pickChartTypeStyle(undefined)).toEqual({});
  });
});
