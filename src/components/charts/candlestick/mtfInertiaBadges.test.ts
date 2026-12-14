import { describe, expect, it } from "vitest";
import { curveYAt, layoutMtfBadges, readableTextOn, type MtfBadge } from "./mtfInertiaBadges";

const line = (y: number, x0 = 0, x1 = 1000) => [{ x: x0, y }, { x: x1, y }];
const opts = { left: 0, right: 1000, top: 0, bottom: 200, spacing: 280, height: 15, measure: (t: string) => t.length * 7 };
const overlap = (a: MtfBadge, b: MtfBadge) => Math.abs(a.x - b.x) < (a.w + b.w) / 2 && Math.abs(a.y - b.y) < (a.h + b.h) / 2;

describe("Inertie multi-UT : badges des courbes", () => {
  it("interpole l'ordonnée de la courbe", () => {
    expect(curveYAt([{ x: 0, y: 0 }, { x: 10, y: 20 }], 5)).toBe(10);
    expect(curveYAt([{ x: 0, y: 0 }, { x: 10, y: 20 }], 11)).toBeNull();
  });
  it("plusieurs badges par courbe, centrés sur la ligne, plus un près du bord droit", () => {
    const b = layoutMtfBadges([{ key: "1d", label: "1J", pts: line(100) }], opts);
    expect(b.length).toBeGreaterThanOrEqual(4);
    expect(b.every((x) => x.y === 100)).toBe(true);
    expect(Math.max(...b.map((x) => x.x))).toBeGreaterThan(980);
  });
  it("décale les badges d'une courbe à l'autre et n'en superpose jamais deux", () => {
    const curves = ["1J", "4H", "1H", "15m", "5m"].map((label, k) => ({ key: label, label, pts: line(100 + k * 2) }));
    const b = layoutMtfBadges(curves, opts);
    for (let i = 0; i < b.length; i++) for (let j = i + 1; j < b.length; j++) expect(overlap(b[i], b[j])).toBe(false);
    // La plus longue UT garde tous ses badges ; une courbe plus courte cède quand la place manque.
    expect(b.filter((x) => x.key === "1J").length).toBeGreaterThanOrEqual(4);
    expect(new Set(b.map((x) => x.key)).size).toBe(5);
  });
  it("évite les zones occupées (étiquette de phase)", () => {
    const obstacle = { key: "phase", label: "", x: 960, y: 100, w: 120, h: 20 };
    const b = layoutMtfBadges([{ key: "1d", label: "1J", pts: line(100) }], { ...opts, obstacles: [obstacle] });
    expect(b.some((x) => overlap(x, obstacle))).toBe(false);
  });
  it("reste dans le panneau", () => {
    const b = layoutMtfBadges([{ key: "s", label: "Score", pts: line(-50) }], opts);
    expect(b.every((x) => x.y - x.h / 2 >= 0)).toBe(true);
  });
  it("texte lisible sur la couleur du badge", () => {
    expect(readableTextOn("#e7e9ee")).toBe("#111");
    expect(readableTextOn("#e5484d")).toBe("#fff");
    expect(readableTextOn("rgb(20, 20, 20)")).toBe("#fff");
  });
});
