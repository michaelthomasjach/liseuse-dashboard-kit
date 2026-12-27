import { afterEach, describe, expect, it, vi } from "vitest";
import { contrastRatio } from "../../forms/themedColor";
import { AXIS_BADGE_MIN_CONTRAST, applyAxisBadgeContrast, axisBadgeColors, bestTextOn, compositeOver } from "./axisBadgeContrast";

describe("axisBadgeColors : étiquettes d'axe lisibles", () => {
  it("vert pâle en mode jour : texte foncé au lieu du blanc du thème", () => {
    const c = axisBadgeColors("#c8e6c9", "#f8f8f7", "#ffffff")!;
    expect(c.text).toBe("#000000");
    expect(contrastRatio(c.text, c.fill)).toBeGreaterThanOrEqual(AXIS_BADGE_MIN_CONTRAST);
    expect(c.opaque).toBe(true);
  });

  it("le gris clair de la capture (rgb 244 244 245) avec un texte blanc : texte noir", () => {
    expect(axisBadgeColors("rgb(244, 244, 245)", "rgb(248, 248, 247)", "rgb(255, 255, 255)")!.text).toBe("#000000");
  });

  it("rouge foncé : texte blanc", () => {
    const c = axisBadgeColors("#8b0000", "#ffffff", "#0a0a0a")!;
    expect(c.text).toBe("#ffffff");
    expect(contrastRatio(c.text, c.fill)).toBeGreaterThanOrEqual(AXIS_BADGE_MIN_CONTRAST);
  });

  it("garde le texte du thème quand il se lit déjà", () => {
    expect(axisBadgeColors("#111111", "#ffffff", "rgb(241, 238, 230)")!.text).toBe("rgb(241, 238, 230)");
  });

  it("couleur translucide : fond opaque posé sur le fond du graphique, texte choisi sur ce fond", () => {
    const day = axisBadgeColors("rgba(41, 98, 255, 0.25)", "#ffffff", "#ffffff")!;
    expect(day.opaque).toBe(false);
    expect(day.fill).toBe("rgb(202, 216, 255)");
    expect(day.text).toBe("#000000");
    const night = axisBadgeColors("rgba(41, 98, 255, 0.25)", "#0f1420", "#0f1420")!;
    expect(night.fill).toBe("rgb(22, 40, 88)");
    expect(night.text).toBe("#ffffff");
    expect(contrastRatio(night.text, night.fill)).toBeGreaterThanOrEqual(AXIS_BADGE_MIN_CONTRAST);
  });

  it("#rrggbbaa et fond du graphique translucide ou inconnu (repli blanc)", () => {
    expect(axisBadgeColors("#00008033", undefined, "#ffffff")!.fill).toBe("rgb(204, 204, 230)");
    expect(axisBadgeColors("#00008033", "rgba(0, 0, 0, 0)", "#ffffff")!.text).toBe("#000000");
  });

  it("texte translucide jugé sur le fond", () => {
    // Blanc à 30 % sur du noir : gris foncé, illisible.
    expect(axisBadgeColors("#000000", "#ffffff", "rgba(255, 255, 255, 0.3)")!.text).toBe("#ffffff");
  });

  it("couleur illisible : null", () => {
    expect(axisBadgeColors("pas une couleur", "#ffffff")).toBeNull();
  });

  it("noir ou blanc atteint toujours 4,5:1", () => {
    for (let v = 0; v <= 255; v += 5) {
      const bg = `rgb(${v}, ${v}, ${v})`;
      expect(contrastRatio(bestTextOn(bg), bg)).toBeGreaterThanOrEqual(AXIS_BADGE_MIN_CONTRAST);
    }
    expect(compositeOver({ r: 0, g: 0, b: 0, a: 0.5 }, { r: 255, g: 255, b: 255, a: 1 })).toEqual({ r: 128, g: 128, b: 128, a: 1 });
  });
});

/* Pas de DOM dans les tests du kit : un faux minimal, où le style calculé d'un élément est son style en ligne, sinon
   celui posé par le « thème » (`theme`). Les couleurs sont écrites comme le navigateur les rend (rgb). */
interface FakeEl {
  style: { backgroundColor: string; color: string };
  theme: { backgroundColor: string; color: string };
  parentElement: FakeEl | null;
  badges?: FakeEl[];
  querySelectorAll?: () => { length: number; forEach: (fn: (el: FakeEl) => void) => void };
}
function toRgb(c: string): string {
  const m = /^#([0-9a-f]{6})$/i.exec(c);
  if (!m) return c;
  const n = parseInt(m[1], 16);
  return `rgb(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255})`;
}
function el(theme: { backgroundColor: string; color: string }, parent: FakeEl | null = null): FakeEl {
  return { style: { backgroundColor: "", color: "" }, theme, parentElement: parent };
}
function computed(e: FakeEl) {
  return { backgroundColor: toRgb(e.style.backgroundColor || e.theme.backgroundColor), color: toRgb(e.style.color || e.theme.color) };
}

describe("applyAxisBadgeContrast : étiquettes posées dans le graphique", () => {
  afterEach(() => vi.unstubAllGlobals());

  function setup(badgeTheme: { backgroundColor: string; color: string }, chartBg = "rgb(255, 255, 255)") {
    vi.stubGlobal("getComputedStyle", (e: FakeEl) => computed(e));
    const root = el({ backgroundColor: chartBg, color: "rgb(0, 0, 0)" });
    const badge = el(badgeTheme, root);
    root.querySelectorAll = () => ({ length: 1, forEach: (fn) => fn(badge) });
    return { root, badge, run: () => applyAxisBadgeContrast(root as unknown as HTMLElement) };
  }

  it("vert pâle et texte blanc du thème : le texte passe au noir, le fond reste celui de la ligne", () => {
    const { badge, run } = setup({ backgroundColor: "rgb(200, 230, 201)", color: "rgb(255, 255, 255)" });
    run();
    expect(computed(badge).color).toBe("rgb(0, 0, 0)");
    expect(badge.style.backgroundColor).toBe("");
  });

  it("fond translucide rendu opaque, recalculé au passage en nuit, rendu à React quand la couleur change", () => {
    const { root, badge, run } = setup({ backgroundColor: "rgb(0, 0, 0)", color: "rgb(255, 255, 255)" });
    badge.style.backgroundColor = "rgba(41, 98, 255, 0.25)";
    run();
    expect(badge.style.backgroundColor).toBe("rgb(202, 216, 255)");
    expect(computed(badge).color).toBe("rgb(0, 0, 0)");
    // Deuxième passage sans changement : rien ne bouge (l'opacité n'est pas appliquée deux fois).
    run();
    expect(badge.style.backgroundColor).toBe("rgb(202, 216, 255)");
    // Fond du graphique passé en nuit : recalculé depuis la couleur d'origine, texte revenu au blanc du thème.
    root.theme.backgroundColor = "rgb(15, 20, 32)";
    run();
    expect(badge.style.backgroundColor).toBe("rgb(22, 40, 88)");
    expect(computed(badge).color).toBe("rgb(255, 255, 255)");
    expect(badge.style.color).toBe("");
    // React pose une autre couleur, opaque : gardée telle quelle.
    badge.style.backgroundColor = "rgb(26, 35, 126)";
    run();
    expect(badge.style.backgroundColor).toBe("rgb(26, 35, 126)");
  });
});
