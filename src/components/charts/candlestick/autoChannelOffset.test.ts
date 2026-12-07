import { describe, expect, it } from "vitest";
import { autoChannelOffset } from "./drawingGeometry";

const D = (i: number) => new Date(Date.UTC(2026, 0, 1 + i));
const indexForDate = (d: Date) => Math.round((d.getTime() - D(0).getTime()) / 86_400_000);

describe("autoChannelOffset", () => {
  const data = [
    { high: 105, low: 99 },
    { high: 112, low: 101 },
    { high: 108, low: 102 },
    { high: 115, low: 103 },
  ];
  it("ligne tracée sur les creux : la seconde passe par le plus haut le plus éloigné", () => {
    // ligne de 99 (i=0) à 103 (i=3) : à i=1 elle vaut 100,33 → écart 11,67 ; à i=3, 12.
    expect(autoChannelOffset(data, { x: D(0), y: 99 }, { x: D(3), y: 103 }, indexForDate)).toBeCloseTo(12, 6);
  });
  it("ligne tracée sur les sommets : décalage négatif vers les plus bas", () => {
    expect(autoChannelOffset(data, { x: D(0), y: 116 }, { x: D(3), y: 116 }, indexForDate)).toBeCloseTo(-17, 6);
  });
  it("sans bougie entre les points : 2 % du prix", () => {
    expect(autoChannelOffset([], { x: D(0), y: 100 }, { x: D(3), y: 100 }, indexForDate)).toBeCloseTo(2, 6);
  });
});
