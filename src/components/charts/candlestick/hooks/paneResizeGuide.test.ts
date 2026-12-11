import { afterEach, describe, expect, it, vi } from "vitest";
import { createPaneResizeGuide } from "./usePaneLayout";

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
    const line = plot.children[0] as ReturnType<typeof fakeEl>;
    expect(line.className).toBe("lq-chart__pane-resize-guide");
    expect(line.style.top).toBe("120px");
    expect(root.classList.contains("lq-pane-resizing")).toBe(true);
    guide.move(-30);
    expect(line.style.top).toBe("90px");
    guide.remove();
    expect(plot.children.length).toBe(0);
    expect(root.classList.contains("lq-pane-resizing")).toBe(false);
  });

  it("sans poignée, rien n'est posé", () => {
    expect(createPaneResizeGuide(null, 0)).toBeNull();
  });
});
