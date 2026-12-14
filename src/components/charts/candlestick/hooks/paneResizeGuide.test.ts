import { afterEach, describe, expect, it, vi } from "vitest";
import { createPaneResizeGuide, equalPaneHeightFractions } from "./usePaneLayout";

// Pas de DOM dans les tests : de quoi imiter le strict nécessaire.
function fakeEl() {
  const children: unknown[] = [];
  const classes = new Set<string>();
  const el = {
    className: "",
    style: {} as Record<string, string>,
    children,
    attrs: {} as Record<string, string>,
    setAttribute(k: string, v: string) { el.attrs[k] = v; },
    appendChild(c: { parent?: unknown }) { children.push(c); c.parent = el; },
    remove() { const p = (el as { parent?: { children: unknown[] } }).parent; if (p) p.children.splice(p.children.indexOf(el), 1); },
    classList: { add: (c: string) => classes.add(c), remove: (c: string) => classes.delete(c), contains: (c: string) => classes.has(c) },
    getBoundingClientRect: () => ({ top: 100 }),
    closest: (_: string) => null as unknown,
    parentElement: null as unknown,
  };
  return el;
}

afterEach(() => vi.unstubAllGlobals());

describe("createPaneResizeGuide", () => {
  it("pose une ligne guide dans le graphique, la déplace, puis la retire", () => {
    const root = fakeEl();
    const plot = fakeEl();
    const handle = fakeEl();
    handle.closest = () => plot;
    vi.stubGlobal("document", { documentElement: root, createElement: () => fakeEl() });
    const guide = createPaneResizeGuide(handle as unknown as HTMLElement, 220)!;
    const shade = plot.children[0] as ReturnType<typeof fakeEl>;
    const line = plot.children[1] as ReturnType<typeof fakeEl>;
    expect(shade.className).toBe("lq-chart__pane-resize-shade");
    expect(line.className).toBe("lq-chart__pane-resize-guide");
    expect(line.style.top).toBe("120px");
    expect(shade.style.height).toBe("0px");
    expect(root.classList.contains("lq-pane-resizing")).toBe(true);
    // Vers le haut : la zone ombrée va de la ligne guide à la séparation de départ.
    guide.move(-30);
    expect(line.style.top).toBe("90px");
    expect(shade.style.top).toBe("90px");
    expect(shade.style.height).toBe("30px");
    // Vers le bas : elle part de la séparation de départ.
    guide.move(45);
    expect(line.style.top).toBe("165px");
    expect(shade.style.top).toBe("120px");
    expect(shade.style.height).toBe("45px");
    guide.remove();
    expect(plot.children.length).toBe(0);
    expect(root.classList.contains("lq-pane-resizing")).toBe(false);
  });

  it("sans poignée, rien n'est posé", () => {
    expect(createPaneResizeGuide(null, 0)).toBeNull();
  });
});

describe("equalPaneHeightFractions", () => {
  it("répartit à parts égales la hauteur totale des panneaux du bas", () => {
    const out = equalPaneHeightFractions({ rsi: 0.3, macd: 0.05, mtf: 0.1 }, 0.08);
    expect(out.rsi).toBeCloseTo(0.15);
    expect(out.macd).toBeCloseTo(0.15);
    expect(out.mtf).toBeCloseTo(0.15);
  });

  it("respecte la hauteur minimale", () => {
    expect(equalPaneHeightFractions({ a: 0.1, b: 0.06 }, 0.1)).toEqual({ a: 0.1, b: 0.1 });
  });

  it("sans panneau déplié, rien", () => {
    expect(equalPaneHeightFractions({}, 0.08)).toEqual({});
  });
});
