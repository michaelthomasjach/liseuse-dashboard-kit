import { describe, expect, it } from "vitest";
import { sameContent, stabilizeParams } from "./stableParams";

describe("sameContent", () => {
  it("tient pour égaux un tableau vide ou un petit objet recréés", () => {
    expect(sameContent([], [])).toBe(true);
    expect(sameContent({}, {})).toBe(true);
    expect(sameContent({ drawingIds: [], priceLevels: [1, 2] }, { drawingIds: [], priceLevels: [1, 2] })).toBe(true);
    expect(sameContent([{ id: "a", price: 1, label: "x" }], [{ id: "a", price: 1, label: "x" }])).toBe(true);
  });
  it("voit un contenu changé", () => {
    expect(sameContent([1], [2])).toBe(false);
    expect(sameContent({ a: 1 }, { a: 1, b: 2 })).toBe(false);
    expect(sameContent([{ id: "a", price: 1 }], [{ id: "a", price: 2 }])).toBe(false);
  });
  it("garde l'identité pour les fonctions, les dates et les instances", () => {
    expect(sameContent(() => 1, () => 1)).toBe(false);
    expect(sameContent(new Date(0), new Date(0))).toBe(false);
    class P { x = 1 }
    expect(sameContent(new P(), new P())).toBe(false);
  });
  it("s'arrête au-delà de sa profondeur", () => {
    expect(sameContent([[[[1]]]], [[[[1]]]])).toBe(false);
  });
});

describe("stabilizeParams", () => {
  it("rend l'objet précédent quand rien n'a changé que des identités", () => {
    const data = [{ close: 1 }];
    const first = stabilizeParams({ data, lines: [] as number[], markers: { ids: [] as string[] } }, null);
    const second = stabilizeParams({ data, lines: [] as number[], markers: { ids: [] as string[] } }, first);
    expect(second).toBe(first);
  });
  it("garde les valeurs inchangées et prend les nouvelles", () => {
    const first = stabilizeParams({ a: [1], b: [2] }, null);
    const second = stabilizeParams({ a: [1], b: [3] }, first);
    expect(second).not.toBe(first);
    expect(second.a).toBe(first.a);
    expect(second.b).toEqual([3]);
  });
});
