import { describe, expect, it } from "vitest";
import type { DrawingToolType } from "../interfaces/DrawingToolType.interface";
import { allowsDragPlacement, isDragMove, startsDrawPress } from "./drawPlacementGesture";

/** Rejoue la logique de pose de useDrawingInteractions sur un geste souris complet — pointerdown, pointermove(s),
 *  pointerup puis le `click` natif — avec les mêmes fonctions que le hook, et rend les points posés. */
function replayClick(tool: DrawingToolType, moves: [number, number][], start: [number, number] = [100, 100]): [number, number][] {
  const placed: [number, number][] = [];
  let press: { x: number; y: number; dragging: boolean } | null = null;
  let suppressClick = false;
  // pointerdown
  if (startsDrawPress(tool, placed.length > 0, "mouse", 0)) press = { x: start[0], y: start[1], dragging: false };
  // pointermove
  let last = start;
  for (const m of moves) {
    last = m;
    if (press && !press.dragging && isDragMove(press.x, press.y, m[0], m[1])) {
      press.dragging = true;
      placed.push([press.x, press.y]); // premier point, là où l'appui a commencé
    }
  }
  // pointerup
  if (press) {
    if (press.dragging) {
      suppressClick = true;
      placed.push(last); // second point au relâchement
    }
    press = null;
  }
  // click natif
  if (!suppressClick) placed.push(last);
  return placed;
}

describe("un clic pose un seul point sur les outils à points multiples", () => {
  it.each(["headShoulders", "doubleBottom", "tripleBottom", "elliottImpulse", "cupHandle", "pitchfork"] as DrawingToolType[])(
    "%s : pointerdown, pointermove de 10 px, pointerup → un seul point",
    (tool) => {
      expect(replayClick(tool, [[105, 100], [110, 100]])).toEqual([[110, 100]]);
      expect(allowsDragPlacement(tool)).toBe(false);
    }
  );

  it("la ligne de tendance garde le glisser pour tracer : le même geste pose ses deux points", () => {
    expect(allowsDragPlacement("trendline" as DrawingToolType)).toBe(true);
    expect(replayClick("trendline" as DrawingToolType, [[105, 100], [110, 100]])).toEqual([[100, 100], [110, 100]]);
  });

  it("sans déplacement, un clic pose un point, quel que soit l'outil", () => {
    expect(replayClick("headShoulders", [])).toEqual([[100, 100]]);
    expect(replayClick("trendline" as DrawingToolType, [[101, 101]])).toEqual([[101, 101]]);
  });
});
