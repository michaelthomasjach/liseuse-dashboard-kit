import { describe, expect, it } from "vitest";
import { clampTagCenter, pillRectAt, placeTag, TAG_EDGE_MARGIN } from "./tagPlacement";

const W = 100;
const H = 17;
const rectOf = (c: { x: number; y: number }) => ({ x: c.x - W / 2, y: c.y - H / 2, w: W, h: H });
const fitsIn = (c: { x: number; y: number }, width: number, height: number) => {
  const r = rectOf(c);
  return r.x >= TAG_EDGE_MARGIN && r.y >= TAG_EDGE_MARGIN && r.x + r.w <= width - TAG_EDGE_MARGIN && r.y + r.h <= height - TAG_EDGE_MARGIN;
};

describe("placement des tags d'une figure", () => {
  it("garde le premier emplacement s'il tient dans le panneau sans chevauchement", () => {
    expect(placeTag(W, H, [{ x: 200, y: 100 }, { x: 200, y: 300 }], [], 800, 600)).toEqual({ x: 200, y: 100 });
  });

  it("au-dessus d'un sommet sans la place (bord haut) : passe de l'autre côté de la figure", () => {
    expect(placeTag(W, H, [{ x: 200, y: 4 }, { x: 200, y: 300 }], [], 800, 600)).toEqual({ x: 200, y: 300 });
  });

  it("emplacement qui chevauche un autre tag (« Tête ») : passe au suivant", () => {
    const tete = pillRectAt(200, 40, 30);
    expect(placeTag(W, H, [{ x: 200, y: 30 }, { x: 420, y: 200 }], [tete], 800, 600)).toEqual({ x: 420, y: 200 });
  });

  it("aucune place : l'emplacement est ramené entier dans le panneau, à 6 px du bord", () => {
    const at = placeTag(W, H, [{ x: 200, y: -10 }, { x: 790, y: 598 }], [], 800, 600);
    expect(fitsIn(at, 800, 600)).toBe(true);
    expect(at).toEqual({ x: 200, y: TAG_EDGE_MARGIN + H / 2 });
  });

  it("ramené dans le panneau, il chevaucherait un tag : place libre la plus proche, sans chevauchement", () => {
    const obstacles = [pillRectAt(60, 15, 60), pillRectAt(60, 40, 60)];
    const at = placeTag(W, H, [{ x: 60, y: -20 }, { x: 60, y: 30 }], obstacles, 300, 120);
    const r = rectOf(at);
    expect(fitsIn(at, 300, 120)).toBe(true);
    for (const o of obstacles) expect(r.x < o.x + o.w && o.x < r.x + r.w && r.y < o.y + o.h && o.y < r.y + r.h).toBe(false);
  });

  it("clampTagCenter ne bouge pas un tag déjà entier", () => {
    expect(clampTagCenter(300, 200, W, H, 800, 600)).toEqual({ x: 300, y: 200 });
    expect(fitsIn(clampTagCenter(-50, -50, W, H, 800, 600), 800, 600)).toBe(true);
  });
});
