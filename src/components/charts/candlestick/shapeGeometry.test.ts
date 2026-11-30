import { describe, expect, it } from "vitest";
import {
  arcPoints,
  circleRadius,
  circleThrough,
  distanceToShape,
  ellipseParams,
  ellipsePoints,
  rotatedRectCorners,
  shapeOutline,
  thicknessHandles,
  thicknessOf,
} from "./shapeGeometry";
import { DRAWING_TOOL_CATEGORIES, MULTI_POINT_TOOLS } from "./drawingCatalog";
import { DRAWING_TOOL_DESCRIPTIONS } from "./drawingDescriptions";
import { allowsDragPlacement } from "./hooks/drawPlacementGesture";

const close = (a: { x: number; y: number }, b: { x: number; y: number }) => {
  expect(a.x).toBeCloseTo(b.x, 6);
  expect(a.y).toBeCloseTo(b.y, 6);
};

describe("formes : cercle", () => {
  it("le rayon est la distance du centre au point du bord, à l'écran", () => {
    expect(circleRadius({ x: 10, y: 10 }, { x: 13, y: 14 })).toBe(5);
  });
  it("survol : 0 à l'intérieur, distance au bord à l'extérieur", () => {
    const pts = [{ x: 0, y: 0 }, { x: 10, y: 0 }];
    expect(distanceToShape("circle", pts, 2, 2)).toBe(0);
    expect(distanceToShape("circle", pts, 20, 0)).toBeCloseTo(10, 1);
  });
});

describe("formes : axe et épaisseur (rectangle orientable, ellipse)", () => {
  const p1 = { x: 0, y: 0 };
  const p2 = { x: 10, y: 0 };
  it("l'épaisseur est la distance perpendiculaire à l'axe, de quelque côté que soit le point", () => {
    expect(thicknessOf(p1, p2, { x: 3, y: 4 })).toBe(4);
    expect(thicknessOf(p1, p2, { x: 7, y: -4 })).toBe(4);
  });
  it("poignées d'épaisseur de part et d'autre du milieu de l'axe", () => {
    const [a, b] = thicknessHandles(p1, p2, 4);
    close(a, { x: 5, y: 4 });
    close(b, { x: 5, y: -4 });
  });
  it("coins du rectangle orientable, axe incliné à 45°", () => {
    const q2 = { x: 10, y: 10 };
    const h = Math.SQRT2;
    const [c1, c2, c3, c4] = rotatedRectCorners(p1, q2, h);
    close(c1, { x: -1, y: 1 });
    close(c2, { x: 9, y: 11 });
    close(c3, { x: 11, y: 9 });
    close(c4, { x: 1, y: -1 });
  });
  it("ellipse : centre, demi-axes et rotation ; le contour passe par les bouts des deux axes", () => {
    const e = ellipseParams({ x: 0, y: 0 }, { x: 0, y: 10 }, 3);
    expect(e).toMatchObject({ cx: 0, cy: 5, rx: 5, ry: 3 });
    expect(e.rotation).toBeCloseTo(Math.PI / 2, 6);
    const pts = ellipsePoints(p1, p2, 2, 4);
    close(pts[0], { x: 10, y: 0 });
    close(pts[1], { x: 5, y: 2 });
    close(pts[2], { x: 0, y: 0 });
  });
  it("survol du rectangle orientable : intérieur, puis distance au contour", () => {
    const pts = [p1, p2, { x: 5, y: 2 }];
    expect(distanceToShape("rotatedRectangle", pts, 5, 1)).toBe(0);
    expect(distanceToShape("rotatedRectangle", pts, 5, 5)).toBeCloseTo(3, 6);
  });
});

describe("formes : arc, courbes, triangle, surligneur", () => {
  it("cercle par trois points ; alignés : aucun", () => {
    const c = circleThrough({ x: -1, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 })!;
    expect(c.cx).toBeCloseTo(0, 6);
    expect(c.cy).toBeCloseTo(0, 6);
    expect(c.r).toBeCloseTo(1, 6);
    expect(circleThrough({ x: 0, y: 0 }, { x: 1, y: 1 }, { x: 2, y: 2 })).toBeNull();
  });
  it("l'arc va du départ à l'arrivée en passant par le point choisi", () => {
    const pts = arcPoints({ x: -1, y: 0 }, { x: 1, y: 0 }, { x: 0, y: -1 }, 40);
    close(pts[0], { x: -1, y: 0 });
    close(pts[pts.length - 1], { x: 1, y: 0 });
    // Passe par le haut (y = -1), pas par le bas.
    expect(Math.min(...pts.map((p) => p.y))).toBeCloseTo(-1, 2);
    expect(Math.max(...pts.map((p) => p.y))).toBeLessThan(1e-9);
  });
  it("courbe et double courbe : partent du premier point, finissent sur le deuxième", () => {
    const q = shapeOutline("curve", [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 5, y: 10 }])!;
    close(q.points[0], { x: 0, y: 0 });
    close(q.points[q.points.length - 1], { x: 10, y: 0 });
    const c = shapeOutline("doubleCurve", [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 3, y: 10 }, { x: 7, y: -10 }])!;
    close(c.points[c.points.length - 1], { x: 10, y: 0 });
    expect(q.closed).toBe(false);
  });
  it("triangle fermé, intérieur survolé", () => {
    const pts = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 5, y: 10 }];
    expect(shapeOutline("triangle", pts)!.closed).toBe(true);
    expect(distanceToShape("triangle", pts, 5, 3)).toBe(0);
  });
  it("surligneur : la distance compte à partir du bord du trait épais", () => {
    const pts = [{ x: 0, y: 0 }, { x: 100, y: 0 }];
    expect(distanceToShape("highlighter", pts, 50, 5, 14)).toBe(0);
    expect(distanceToShape("highlighter", pts, 50, 17, 14)).toBe(10);
  });
});

describe("formes : catalogue", () => {
  it("onglet « Formes » : rectangle, flèches et pinceau y sont, plus dans « Lignes »", () => {
    const shapes = DRAWING_TOOL_CATEGORIES.find((c) => c.id === "shapes")!;
    const lines = DRAWING_TOOL_CATEGORIES.find((c) => c.id === "lines")!;
    const moved = ["rectangle", "elbowArrow", "brush", "arrowUp", "arrowDown", "arrowLine"];
    const added = ["circle", "rotatedRectangle", "ellipse", "triangle", "arc", "curve", "doubleCurve", "highlighter"];
    for (const t of [...moved, ...added]) expect(shapes.tools.some((x) => x.type === t)).toBe(true);
    for (const t of moved) expect(lines.tools.some((x) => x.type === t)).toBe(false);
    for (const t of added) expect(DRAWING_TOOL_DESCRIPTIONS[t as keyof typeof DRAWING_TOOL_DESCRIPTIONS]).toBeTruthy();
  });
  it("nombre de clics : cercle 2 (glisser possible), ellipse et rectangle orientable 3, double courbe 4", () => {
    expect(allowsDragPlacement("circle")).toBe(true);
    expect(MULTI_POINT_TOOLS.ellipse!.extraPoints).toBe(1);
    expect(MULTI_POINT_TOOLS.rotatedRectangle!.extraPoints).toBe(1);
    expect(MULTI_POINT_TOOLS.doubleCurve!.extraPoints).toBe(2);
    expect(allowsDragPlacement("highlighter")).toBe(false);
  });
});
