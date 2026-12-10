import { describe, expect, it } from "vitest";
import { labelOverflow } from "./labelMarquee";

describe("labelOverflow", () => {
  it("is 0 when the label fits", () => {
    expect(labelOverflow(120, 120)).toBe(0);
    expect(labelOverflow(80, 120)).toBe(0);
  });
  it("ignores sub-pixel rounding", () => {
    expect(labelOverflow(121, 120)).toBe(0);
  });
  it("returns the hidden width when truncated", () => {
    expect(labelOverflow(210.4, 150)).toBe(61);
  });
  it("is 0 for a hidden (zero-width) label", () => {
    expect(labelOverflow(200, 0)).toBe(0);
  });
});
