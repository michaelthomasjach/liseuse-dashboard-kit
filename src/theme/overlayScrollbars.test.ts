import { afterEach, describe, expect, it, vi } from "vitest";
import { InertialScroller, interruptInertialScroll } from "../components/primitives/inertialScroll";
import { OVERLAY_SCROLLBARS_CLASS, installOverlayScrollbars, scrollForThumbDrag, thumbGeometry } from "./overlayScrollbars";

describe("thumbGeometry", () => {
  it("pouce proportionnel à la part visible, calé en haut puis en bas", () => {
    expect(thumbGeometry(400, 900, 3600, 0)).toEqual({ size: 100, offset: 0 });
    expect(thumbGeometry(400, 900, 3600, 2700)).toEqual({ size: 100, offset: 300 });
    expect(thumbGeometry(400, 900, 3600, 1350)).toEqual({ size: 100, offset: 150 });
  });

  it("taille minimale pour rester saisissable, position bornée", () => {
    const g = thumbGeometry(400, 100, 100_000, 99_900);
    expect(g.size).toBe(28);
    expect(g.offset).toBe(372);
    expect(thumbGeometry(400, 900, 3600, -50).offset).toBe(0);
    expect(thumbGeometry(400, 900, 3600, 9999).offset).toBe(300);
  });

  it("rien à faire défiler : pas de décalage", () => {
    expect(thumbGeometry(400, 900, 900, 0)).toEqual({ size: 400, offset: 0 });
    expect(thumbGeometry(0, 900, 3600, 100)).toEqual({ size: 0, offset: 0 });
  });
});

describe("scrollForThumbDrag", () => {
  it("le contenu suit le pouce à l'échelle de la piste", () => {
    // Piste 400, pouce 100 : 300 px de course pour 2700 px de défilement.
    expect(scrollForThumbDrag(0, 100, 400, 100, 900, 3600)).toBe(900);
    expect(scrollForThumbDrag(900, -50, 400, 100, 900, 3600)).toBe(450);
  });

  it("bordé aux deux extrémités", () => {
    expect(scrollForThumbDrag(0, -40, 400, 100, 900, 3600)).toBe(0);
    expect(scrollForThumbDrag(2000, 500, 400, 100, 900, 3600)).toBe(2700);
  });
});

describe("interruptInertialScroll", () => {
  it("arrête l'animation de la molette en cours sur l'élément", () => {
    const frames: FrameRequestCallback[] = [];
    vi.stubGlobal("window", {
      requestAnimationFrame: (cb: FrameRequestCallback) => frames.push(cb),
      cancelAnimationFrame: vi.fn(),
      matchMedia: () => ({ matches: false }),
    });
    const el = { scrollLeft: 0, scrollTop: 0, scrollWidth: 100, clientWidth: 100, scrollHeight: 5000, clientHeight: 500 } as unknown as HTMLElement;
    const s = new InertialScroller(el);
    s.wheel(0, 400, true);
    expect(frames.length).toBe(1);
    interruptInertialScroll(el);
    // L'image déjà demandée ne fait plus rien : la position reste celle de l'utilisateur.
    frames[0](16);
    expect(el.scrollTop).toBe(0);
    expect(frames.length).toBe(1);
    s.destroy();
    vi.unstubAllGlobals();
  });
});

/* ------------------------------------------------------------------ */
/* Installation, sans navigateur : un document et des éléments minimaux. */
/* ------------------------------------------------------------------ */

type Listener = (e: unknown) => void;

class FakeClassList {
  set = new Set<string>();
  add(...c: string[]) { c.forEach((x) => this.set.add(x)); }
  remove(...c: string[]) { c.forEach((x) => this.set.delete(x)); }
  toggle(c: string, on?: boolean) { if (on ?? !this.set.has(c)) this.set.add(c); else this.set.delete(c); }
  contains(c: string) { return this.set.has(c); }
}

class FakeEl {
  classList = new FakeClassList();
  style: Record<string, string> = {};
  children: FakeEl[] = [];
  parentElement: FakeEl | null = null;
  listeners = new Map<string, Listener[]>();
  attrs = new Map<string, string>();
  id = "";
  className = "";
  textContent = "";
  scrollTop = 0;
  scrollLeft = 0;
  scrollHeight = 0;
  scrollWidth = 0;
  clientHeight = 0;
  clientWidth = 0;
  clientTop = 0;
  clientLeft = 0;
  offsetWidth = 0;
  rect = { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 };
  computed: Record<string, string> = { overflowX: "visible", overflowY: "visible", color: "rgb(230, 230, 230)" };
  constructor(public ownerDocument: FakeDoc, public tag = "div") {}
  get isConnected(): boolean {
    if (this === this.ownerDocument.documentElement) return true;
    let p = this.parentElement;
    while (p) {
      if (p === this.ownerDocument.documentElement) return true;
      p = p.parentElement;
    }
    return false;
  }
  appendChild(c: FakeEl) { c.parentElement = this; this.children.push(c); return c; }
  remove() { if (this.parentElement) this.parentElement.children = this.parentElement.children.filter((x) => x !== this); this.parentElement = null; }
  contains(o: unknown): boolean { let p = o as FakeEl | null; while (p) { if (p === this) return true; p = p.parentElement; } return false; }
  matches(sel: string) { return sel.split(",").some((s) => s.trim() === `.${this.className}`); }
  setAttribute(k: string, v: string) { this.attrs.set(k, v); }
  getBoundingClientRect() { return this.rect; }
  addEventListener(t: string, l: Listener) { this.listeners.set(t, [...(this.listeners.get(t) ?? []), l]); }
  removeEventListener(t: string, l: Listener) { this.listeners.set(t, (this.listeners.get(t) ?? []).filter((x) => x !== l)); }
  scrollBy() {}
}

class FakeDoc {
  listeners = new Map<string, Listener[]>();
  documentElement: FakeEl;
  head: FakeEl;
  body: FakeEl;
  constructor() {
    this.documentElement = new FakeEl(this, "html");
    this.head = this.documentElement.appendChild(new FakeEl(this, "head"));
    this.body = this.documentElement.appendChild(new FakeEl(this, "body"));
  }
  get scrollingElement() { return this.documentElement; }
  get defaultView() { return window; }
  createElement(tag: string) { return new FakeEl(this, tag); }
  getElementById(id: string) { return this.head.children.find((c) => c.id === id) ?? null; }
  addEventListener(t: string, l: Listener) { this.listeners.set(t, [...(this.listeners.get(t) ?? []), l]); }
  removeEventListener(t: string, l: Listener) { this.listeners.set(t, (this.listeners.get(t) ?? []).filter((x) => x !== l)); }
  dispatch(t: string, e: unknown) { (this.listeners.get(t) ?? []).forEach((l) => l(e)); }
}

function setup(fine = true) {
  const doc = new FakeDoc();
  const frames: FrameRequestCallback[] = [];
  const win = {
    matchMedia: (q: string) => ({ matches: q.includes("pointer: fine") ? fine : false, addEventListener: vi.fn(), removeEventListener: vi.fn() }),
    requestAnimationFrame: (cb: FrameRequestCallback) => frames.push(cb),
    cancelAnimationFrame: vi.fn(),
    setTimeout: (cb: () => void, ms: number) => setTimeout(cb, ms),
    clearTimeout: (id: number) => clearTimeout(id),
    getComputedStyle: (el: FakeEl) => ({ ...el.computed, getPropertyValue: (p: string) => el.computed[p] ?? "" }),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    CSS: { registerProperty: vi.fn() },
  };
  vi.stubGlobal("window", win);
  vi.stubGlobal("document", doc);
  vi.stubGlobal("Element", FakeEl);
  const runFrames = () => { while (frames.length) frames.shift()!(16); };
  return { doc, win, runFrames };
}

function trackOf(doc: FakeDoc) {
  const layer = doc.body.children.find((c) => c.className === "lq-oscroll");
  return layer?.children ?? [];
}

describe("installOverlayScrollbars", () => {
  let off: (() => void) | null = null;
  afterEach(() => {
    off?.();
    off = null;
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("masque les barres natives et le retire au débranchement", () => {
    const { doc } = setup();
    off = installOverlayScrollbars();
    expect(doc.documentElement.classList.contains(OVERLAY_SCROLLBARS_CLASS)).toBe(true);
    const style = doc.getElementById("lq-overlay-scrollbars-style");
    expect(style?.textContent).toContain("scrollbar-width: none !important");
    expect(style?.textContent).toContain("(hover: hover) and (pointer: fine)");
    // Deux installations : une seule.
    expect(installOverlayScrollbars()).toBe(off);
    off();
    off = null;
    expect(doc.documentElement.classList.contains(OVERLAY_SCROLLBARS_CLASS)).toBe(false);
    expect(doc.getElementById("lq-overlay-scrollbars-style")).toBeNull();
  });

  it("la page défile : un pouce flotte sur le bord droit, suit la position puis s'efface", () => {
    vi.useFakeTimers();
    const { doc, runFrames } = setup();
    Object.assign(doc.documentElement, { clientWidth: 1440, clientHeight: 900, scrollHeight: 3600, scrollWidth: 1440 });
    off = installOverlayScrollbars();
    doc.documentElement.scrollTop = 1350;
    doc.dispatch("scroll", { target: doc });
    runFrames();
    const [track] = trackOf(doc);
    expect(track).toBeDefined();
    expect(track.classList.contains("lq-oscroll__track--shown")).toBe(true);
    // Bord droit de la fenêtre, sans prendre de place : la piste de 12 px est posée par-dessus.
    expect(track.style.transform).toBe("translate(1428px, 2px)");
    expect(track.style.height).toBe("896px");
    const thumb = track.children[0];
    expect(thumb.style.height).toBe("224px");
    expect(thumb.style.transform).toBe("translateY(336px)");
    // Ne capte aucun clic tant que le pointeur n'est pas contre le bord.
    expect(track.classList.contains("lq-oscroll__track--grab")).toBe(false);
    vi.advanceTimersByTime(900);
    expect(track.classList.contains("lq-oscroll__track--shown")).toBe(false);
  });

  it("zone exclue (barre cachée exprès) ou page qui ne déborde pas : pas de barre", () => {
    const { doc, runFrames } = setup();
    Object.assign(doc.documentElement, { clientWidth: 1440, clientHeight: 900, scrollHeight: 900, scrollWidth: 1440 });
    off = installOverlayScrollbars();
    const strip = doc.body.appendChild(new FakeEl(doc));
    strip.className = "lq-floating-nav__list";
    Object.assign(strip, { clientWidth: 300, scrollWidth: 900, clientHeight: 40, scrollHeight: 40, scrollLeft: 120 });
    strip.computed.overflowX = "auto";
    doc.dispatch("scroll", { target: strip });
    const marked = doc.body.appendChild(new FakeEl(doc));
    Object.assign(marked, { clientWidth: 300, scrollWidth: 300, clientHeight: 200, scrollHeight: 800, scrollTop: 50 });
    marked.computed.overflowY = "auto";
    marked.computed["--lq-scrollbar"] = "none";
    doc.dispatch("scroll", { target: marked });
    doc.dispatch("scroll", { target: doc });
    runFrames();
    expect(trackOf(doc)).toHaveLength(0);
  });

  it("pointeur tactile ou sans survol : rien n'est dessiné", () => {
    const { doc, runFrames } = setup(false);
    Object.assign(doc.documentElement, { clientWidth: 400, clientHeight: 800, scrollHeight: 3000, scrollWidth: 400, scrollTop: 300 });
    off = installOverlayScrollbars();
    doc.dispatch("scroll", { target: doc });
    runFrames();
    expect(trackOf(doc)).toHaveLength(0);
  });
});
