import { describe, expect, it } from "vitest";
import { dragPanOverflow, dragPanStarted, DRAG_PAN_THRESHOLD } from "./useDragPan";

describe("dragPanOverflow", () => {
  it("détecte un dépassement horizontal, vertical, ou aucun", () => {
    expect(dragPanOverflow({ scrollWidth: 1400, clientWidth: 1000, scrollHeight: 300, clientHeight: 300 })).toEqual({ x: true, y: false });
    expect(dragPanOverflow({ scrollWidth: 800, clientWidth: 800, scrollHeight: 500, clientHeight: 200 })).toEqual({ x: false, y: true });
    expect(dragPanOverflow({ scrollWidth: 800, clientWidth: 800, scrollHeight: 200, clientHeight: 200 })).toEqual({ x: false, y: false });
  });
  it("ignore un dépassement d'arrondi (1 px)", () => {
    expect(dragPanOverflow({ scrollWidth: 801, clientWidth: 800, scrollHeight: 201, clientHeight: 200 })).toEqual({ x: false, y: false });
  });
});

describe("dragPanStarted", () => {
  it("reste un clic sous le seuil, devient un déplacement au-delà", () => {
    expect(dragPanStarted(1, 2)).toBe(false);
    expect(dragPanStarted(DRAG_PAN_THRESHOLD, 0)).toBe(true);
    expect(dragPanStarted(3, 3)).toBe(true);
  });
});
