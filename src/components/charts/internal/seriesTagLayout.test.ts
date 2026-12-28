import { describe, expect, it } from "vitest";
import { estimateSeriesTagWidth, layoutSeriesTags, SERIES_TAG_HEIGHT, type PlacedSeriesTag, type SeriesTagAnchor } from "./seriesTagLayout";

const tag = (id: string, x: number, y: number): SeriesTagAnchor => ({ id, x, y, width: estimateSeriesTagWidth(id), height: SERIES_TAG_HEIGHT });

function expectNoOverlap(placed: PlacedSeriesTag[]) {
  for (let i = 0; i < placed.length; i++)
    for (let j = i + 1; j < placed.length; j++) {
      const a = placed[i];
      const b = placed[j];
      const apart = a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y;
      expect(apart, `${a.id} chevauche ${b.id}`).toBe(true);
    }
}
function expectInside(placed: PlacedSeriesTag[], W: number, H: number) {
  for (const p of placed) {
    expect(p.x).toBeGreaterThanOrEqual(0);
    expect(p.y).toBeGreaterThanOrEqual(0);
    expect(p.x + p.width).toBeLessThanOrEqual(W);
    expect(p.y + p.height).toBeLessThanOrEqual(H);
  }
}

describe("étiquettes de courbe : placement", () => {
  it("au réticule, alternées à droite puis à gauche de haut en bas, centrées sur leur point quand la place le permet", () => {
    const placed = layoutSeriesTags([tag("2022", 500, 100), tag("2021", 500, 200), tag("2023", 500, 300)], { width: 1000, height: 400, mode: "crosshair" });
    expect(placed.map((p) => [p.id, p.side])).toEqual([["2022", "right"], ["2021", "left"], ["2023", "right"]]);
    for (const p of placed) expect(p.y + p.height / 2).toBeCloseTo(({ "2022": 100, "2021": 200, "2023": 300 } as Record<string, number>)[p.id]);
    // Le trait arrive sur le bord tourné vers le point.
    const right = placed.find((p) => p.side === "right")!;
    expect(right.leaderX).toBe(right.x);
    const left = placed.find((p) => p.side === "left")!;
    expect(left.leaderX).toBe(left.x + left.width);
  });

  it("des points serrés (six années au même endroit) : aucune étiquette n'en chevauche une autre", () => {
    const anchors = ["2020", "2021", "2022", "2023", "2024", "2025"].map((y, i) => tag(y, 600, 200 + i * 3));
    const placed = layoutSeriesTags(anchors, { width: 1000, height: 400, mode: "crosshair" });
    expect(placed).toHaveLength(6);
    expectNoOverlap(placed);
    expectInside(placed, 1000, 400);
  });

  it("près du bord droit, l'étiquette passe à gauche ; près du bord gauche, à droite", () => {
    const placed = layoutSeriesTags([tag("2020", 990, 100), tag("2021", 5, 100)], { width: 1000, height: 400, mode: "end" });
    expect(placed.find((p) => p.id === "2020")!.side).toBe("left");
    expect(placed.find((p) => p.id === "2021")!.side).toBe("right");
    expectInside(placed, 1000, 400);
  });

  it("des points tout en haut ou tout en bas : étiquettes gardées dans le tracé", () => {
    const placed = layoutSeriesTags([tag("2020", 300, 0), tag("2021", 300, 1), tag("2022", 300, 399), tag("2023", 300, 400)], { width: 600, height: 400, mode: "crosshair" });
    expect(placed).toHaveLength(4);
    expectNoOverlap(placed);
    expectInside(placed, 600, 400);
  });

  it("en fin de courbe, des fins proches les unes des autres (même date) ne se chevauchent pas", () => {
    const anchors = Array.from({ length: 10 }, (_, i) => tag(String(2015 + i), 940, 180 + i));
    const placed = layoutSeriesTags(anchors, { width: 1000, height: 400, mode: "end" });
    expect(placed).toHaveLength(10);
    expectNoOverlap(placed);
    expectInside(placed, 1000, 400);
  });

  it("téléphone, tracé étroit et bas avec beaucoup d'années : jamais de chevauchement, quitte à laisser une étiquette de côté", () => {
    const anchors = Array.from({ length: 20 }, (_, i) => tag(String(2005 + i), 180, 60 + (i % 5)));
    const placed = layoutSeriesTags(anchors, { width: 360, height: 120, mode: "crosshair" });
    expect(placed.length).toBeGreaterThan(0);
    expectNoOverlap(placed);
    expectInside(placed, 360, 120);
  });

  it("un point hors du tracé (vue zoomée) n'a pas d'étiquette", () => {
    const placed = layoutSeriesTags([tag("2020", -10, 100), tag("2021", 200, 500), tag("2022", 200, 100)], { width: 400, height: 400, mode: "end" });
    expect(placed.map((p) => p.id)).toEqual(["2022"]);
  });
});
