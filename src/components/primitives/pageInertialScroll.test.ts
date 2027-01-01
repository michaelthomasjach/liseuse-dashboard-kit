import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { WheelKindTracker } from "./inertialScroll";
import { attachInertialScrollRegion, canScrollAxis, findScrollTarget, installPageInertialScroll } from "./inertialScrollRegion";

/**
 * Inertie de la page entière (`installPageInertialScroll`), sans navigateur : une fenêtre, un document et des éléments
 * minimaux. Styles lus par `getComputedStyle`, position bordée et arrondie comme Chrome.
 */
interface Style {
  overflowX: string;
  overflowY: string;
  overscrollBehaviorX: string;
  overscrollBehaviorY: string;
  scrollSnapType: string;
  scrollBehavior: string;
}

interface FakeEl {
  tag: string;
  classes: string[];
  attrs: string[];
  style: Style;
  scrollHeight: number;
  clientHeight: number;
  scrollWidth: number;
  clientWidth: number;
  scrollTop: number;
  scrollLeft: number;
  parentElement: FakeEl | null;
  isConnected: boolean;
  ownerDocument: FakeDoc;
  classList: { add: () => void; remove: () => void };
  matches: (sel: string) => boolean;
  closest: (sel: string) => FakeEl | null;
  contains: (other: unknown) => boolean;
  addEventListener: () => void;
  removeEventListener: () => void;
}

interface FakeDoc {
  documentElement: FakeEl;
  body: FakeEl;
  scrollingElement: FakeEl;
  defaultView: FakeWin;
}

type Listener = (e: unknown) => void;
interface FakeWin {
  listeners: Map<string, Listener[]>;
  getComputedStyle: (el: FakeEl) => Style;
  addEventListener: (type: string, fn: Listener) => void;
  removeEventListener: (type: string, fn: Listener) => void;
  requestAnimationFrame: (f: FrameRequestCallback) => number;
  cancelAnimationFrame: () => void;
  setTimeout: () => number;
  matchMedia: () => { matches: boolean };
}

let clock = 0;
let frames: FrameRequestCallback[] = [];
let reduced = false;

function makeWindow(): FakeWin {
  const win: FakeWin = {
    listeners: new Map(),
    getComputedStyle: (el) => el.style,
    addEventListener: (type, fn) => win.listeners.set(type, [...(win.listeners.get(type) ?? []), fn]),
    removeEventListener: (type, fn) => win.listeners.set(type, (win.listeners.get(type) ?? []).filter((f) => f !== fn)),
    requestAnimationFrame: (f) => frames.push(f),
    cancelAnimationFrame: () => {},
    setTimeout: () => 0,
    matchMedia: () => ({ matches: reduced }),
  };
  return win;
}

function fakeEl(doc: FakeDoc, tag: string, parent: FakeEl | null, opts: { classes?: string[]; attrs?: string[]; style?: Partial<Style>; scrollHeight?: number; clientHeight?: number } = {}): FakeEl {
  let top = 0;
  const el: FakeEl = {
    tag,
    classes: opts.classes ?? [],
    attrs: opts.attrs ?? [],
    style: { overflowX: "visible", overflowY: "visible", overscrollBehaviorX: "auto", overscrollBehaviorY: "auto", scrollSnapType: "none", scrollBehavior: "auto", ...opts.style },
    scrollHeight: opts.scrollHeight ?? 0,
    clientHeight: opts.clientHeight ?? 0,
    scrollWidth: 0,
    clientWidth: 0,
    get scrollTop() {
      return top;
    },
    set scrollTop(v: number) {
      top = Math.round(Math.min(Math.max(0, v), Math.max(0, el.scrollHeight - el.clientHeight)));
    },
    scrollLeft: 0,
    parentElement: parent,
    isConnected: true,
    ownerDocument: doc,
    classList: { add: () => {}, remove: () => {} },
    matches: (sel: string) => sel.split(",").some((s) => {
      const t = s.trim();
      if (t === el.tag) return true;
      if (t.startsWith(".")) return el.classes.includes(t.slice(1));
      if (t.startsWith("[")) return el.attrs.includes(t);
      return false;
    }),
    closest: (sel: string) => {
      for (let n: FakeEl | null = el; n; n = n.parentElement) if (n.matches(sel)) return n;
      return null;
    },
    contains: (other: unknown) => {
      for (let n = other as FakeEl | null; n; n = n.parentElement) if (n === el) return true;
      return false;
    },
    addEventListener: () => {},
    removeEventListener: () => {},
  };
  return el;
}

/**
 * Une page de l'application : la page défile (5 000 px, 800 visibles) ; dedans, un panneau qui défile (1 000 / 300),
 * un graphique (`canvas`), un éditeur de code, un champ nombre, une zone `data-native-scroll`, une liste à points
 * d'accroche, une liste `overscroll-behavior: contain`.
 */
function app() {
  const win = makeWindow();
  const doc = {} as FakeDoc;
  doc.defaultView = win;
  const html = fakeEl(doc, "html", null, { style: { overflowX: "clip" }, scrollHeight: 5000, clientHeight: 800 });
  const body = fakeEl(doc, "body", html, { style: { overflowX: "clip" } });
  doc.documentElement = html;
  doc.body = body;
  doc.scrollingElement = html;
  const main = fakeEl(doc, "main", body);
  const text = fakeEl(doc, "p", main);
  const panel = fakeEl(doc, "div", main, { style: { overflowY: "auto" }, scrollHeight: 1000, clientHeight: 300 });
  const row = fakeEl(doc, "button", panel);
  const chart = fakeEl(doc, "div", main);
  const canvas = fakeEl(doc, "canvas", chart);
  const editor = fakeEl(doc, "div", main, { classes: ["cm-editor"] });
  const editorScroller = fakeEl(doc, "div", editor, { classes: ["cm-scroller"], style: { overflowY: "auto" }, scrollHeight: 2000, clientHeight: 200 });
  const editorLine = fakeEl(doc, "div", editorScroller, { classes: ["cm-line"] });
  const number = fakeEl(doc, "input", main);
  const native = fakeEl(doc, "div", main, { attrs: ["[data-native-scroll]"], style: { overflowY: "auto" }, scrollHeight: 900, clientHeight: 300 });
  const snap = fakeEl(doc, "div", main, { style: { overflowY: "auto", scrollSnapType: "y mandatory" }, scrollHeight: 900, clientHeight: 300 });
  const contained = fakeEl(doc, "div", main, { style: { overflowY: "auto", overscrollBehaviorY: "contain" }, scrollHeight: 900, clientHeight: 300 });
  const containedRow = fakeEl(doc, "button", contained);
  return { win, doc, html, body, main, text, panel, row, canvas, editorLine, editorScroller, number, native, snap, contained, containedRow };
}

type App = ReturnType<typeof app>;

function wheelOn(a: App, target: FakeEl, deltaY: number, extra: Record<string, unknown> = {}) {
  let prevented = false;
  const e = { type: "wheel", target, deltaY, deltaX: 0, deltaMode: 0, shiftKey: false, ctrlKey: false, buttons: 0, cancelable: true, defaultPrevented: false, preventDefault: () => { prevented = true; }, ...extra };
  for (const fn of a.win.listeners.get("wheel") ?? []) fn(e);
  return prevented;
}

const runFrames = (n: number, dt = 16) => {
  for (let i = 0; i < n && frames.length; i++) {
    clock += dt;
    const batch = frames;
    frames = [];
    for (const f of batch) f(clock);
  }
};

/** Positions image par image jusqu'à la fin de l'animation. */
function trace(el: FakeEl, max = 60): number[] {
  const seen: number[] = [];
  for (let i = 0; i < max && frames.length; i++) {
    runFrames(1);
    seen.push(el.scrollTop);
  }
  return seen;
}

describe("WheelKindTracker", () => {
  it("crans de molette : animés, même rapprochés", () => {
    const k = new WheelKindTracker();
    expect(k.notched({ deltaMode: 0, deltaX: 0, deltaY: 100 }, 0)).toBe(true);
    expect(k.notched({ deltaMode: 0, deltaX: 0, deltaY: 100 }, 30)).toBe(true);
    expect(k.notched({ deltaMode: 1, deltaX: 0, deltaY: 3 }, 1000)).toBe(true);
  });
  it("pavé tactile : un geste commencé en petits pas le reste, même quand son élan envoie de grands pas", () => {
    const k = new WheelKindTracker();
    expect(k.notched({ deltaMode: 0, deltaX: 0, deltaY: 4 }, 0)).toBe(false);
    expect(k.notched({ deltaMode: 0, deltaX: 0, deltaY: 30 }, 16)).toBe(false);
    expect(k.notched({ deltaMode: 0, deltaX: 0, deltaY: 140 }, 32)).toBe(false);
    expect(k.notched({ deltaMode: 0, deltaX: 0, deltaY: 90 }, 48)).toBe(false);
    // Nouveau geste, après un silence : un cran de molette redevient un cran.
    expect(k.notched({ deltaMode: 0, deltaX: 0, deltaY: 100 }, 400)).toBe(true);
  });
});

describe("la page comme zone qui défile", () => {
  it("<html> défile (overflow visible = auto pour la page), pas <body>", () => {
    const a = app();
    expect(canScrollAxis(a.html as unknown as HTMLElement, "y")).toBe(true);
    expect(canScrollAxis(a.body as unknown as HTMLElement, "y")).toBe(false);
  });
  it("page bloquée (overflow: hidden) : rien", () => {
    const a = app();
    a.html.style.overflowY = "hidden";
    expect(canScrollAxis(a.html as unknown as HTMLElement, "y")).toBe(false);
  });
  it("overflow de <body> propagé quand <html> est entièrement visible", () => {
    const a = app();
    a.html.style.overflowX = "visible";
    a.body.style = { ...a.body.style, overflowX: "hidden", overflowY: "hidden" };
    expect(canScrollAxis(a.html as unknown as HTMLElement, "y")).toBe(false);
  });
  it("la zone la plus proche d'abord, puis la page quand elle est au bord", () => {
    const a = app();
    const root = a.html as unknown as HTMLElement;
    expect(findScrollTarget(root, a.row as unknown as EventTarget, "y", 100)).toBe(a.panel);
    a.panel.scrollTop = 700;
    expect(findScrollTarget(root, a.row as unknown as EventTarget, "y", 100)).toBe(a.html);
    expect(findScrollTarget(root, a.text as unknown as EventTarget, "y", 100)).toBe(a.html);
  });
  it("overscroll-behavior: contain au bord : la page ne prend pas le relais", () => {
    const a = app();
    a.contained.scrollTop = 600;
    expect(findScrollTarget(a.html as unknown as HTMLElement, a.containedRow as unknown as EventTarget, "y", 100)).toBeNull();
    expect(findScrollTarget(a.html as unknown as HTMLElement, a.containedRow as unknown as EventTarget, "y", -100)).toBe(a.contained);
  });
});

describe("installPageInertialScroll / mode page", () => {
  let detach: (() => void) | null = null;
  beforeEach(() => {
    clock = 0;
    frames = [];
    reduced = false;
    vi.spyOn(performance, "now").mockImplementation(() => clock);
  });
  afterEach(() => {
    detach?.();
    detach = null;
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });
  const attach = (a: App) => {
    vi.stubGlobal("window", a.win);
    detach = attachInertialScrollRegion(a.html as unknown as HTMLElement, { page: true });
  };

  it("écoute la fenêtre (après toutes les zones), et seulement la molette", () => {
    const a = app();
    attach(a);
    expect(a.win.listeners.get("wheel")?.length).toBe(1);
    expect(a.win.listeners.get("pointerdown")).toBeUndefined();
    detach?.();
    detach = null;
    expect(a.win.listeners.get("wheel")).toEqual([]);
  });

  it("un cran de molette : la page rejoint sa cible en ralentissant (décélération), sans dépasser", () => {
    const a = app();
    attach(a);
    expect(wheelOn(a, a.text, 100)).toBe(true);
    expect(a.html.scrollTop).toBe(0);
    const seen = trace(a.html);
    const steps = seen.map((v, i) => v - (i ? seen[i - 1]! : 0));
    expect(seen[0]!).toBeGreaterThan(0);
    expect(seen[seen.length - 1]).toBe(100);
    expect(Math.max(...seen)).toBe(100);
    // Chaque pas est plus court que le précédent (ou égal, aux arrondis près) : ça ralentit.
    for (let i = 1; i < steps.length; i++) expect(steps[i]!).toBeLessThanOrEqual(steps[i - 1]! + 1);
    expect(steps[0]!).toBeGreaterThan(steps[steps.length - 1]!);
  });

  it("crans successifs : ils s'additionnent à la position visée", () => {
    const a = app();
    attach(a);
    wheelOn(a, a.text, 100);
    runFrames(2);
    clock += 20;
    wheelOn(a, a.text, 100);
    trace(a.html);
    expect(a.html.scrollTop).toBe(200);
  });

  it("pavé tactile : rien n'est intercepté (inertie du système, pas doublée), et une animation en cours s'efface", () => {
    const a = app();
    attach(a);
    wheelOn(a, a.text, 100);
    runFrames(2);
    const mid = a.html.scrollTop;
    clock += 300;
    expect(wheelOn(a, a.text, 6)).toBe(false);
    expect(wheelOn(a, a.text, 120)).toBe(false);
    runFrames(10);
    expect(a.html.scrollTop).toBe(mid);
  });

  it("prefers-reduced-motion : défilement natif, instantané", () => {
    const a = app();
    attach(a);
    reduced = true;
    expect(wheelOn(a, a.text, 100)).toBe(false);
    expect(frames.length).toBe(0);
  });

  it("zone intérieure d'abord ; son animation s'arrête à son bord sans faire sauter la page", () => {
    const a = app();
    attach(a);
    a.panel.scrollTop = 650;
    expect(wheelOn(a, a.row, 100)).toBe(true);
    trace(a.panel);
    expect(a.panel.scrollTop).toBe(700);
    expect(a.html.scrollTop).toBe(0);
    // Le cran suivant, la zone étant au bord : la page.
    clock += 300;
    wheelOn(a, a.row, 100);
    trace(a.html);
    expect(a.html.scrollTop).toBe(100);
    expect(a.panel.scrollTop).toBe(700);
  });

  it("exclusions : graphique (canvas), éditeur de code, champ, data-native-scroll, points d'accroche", () => {
    const a = app();
    attach(a);
    for (const target of [a.canvas, a.editorLine, a.number, a.native, a.snap]) {
      clock += 300;
      expect(wheelOn(a, target, 100)).toBe(false);
    }
    expect(frames.length).toBe(0);
  });

  it("Ctrl + molette (zoom), Maj + molette, molette horizontale, bouton tenu, déjà pris ailleurs : natif", () => {
    const a = app();
    attach(a);
    const cases: Record<string, unknown>[] = [
      { ctrlKey: true },
      { shiftKey: true },
      { deltaX: 120, deltaY: 0 },
      { buttons: 1 },
      { defaultPrevented: true },
      { cancelable: false },
    ];
    for (const extra of cases) {
      clock += 300;
      expect(wheelOn(a, a.text, 100, extra)).toBe(false);
    }
    expect(frames.length).toBe(0);
    expect(a.html.scrollTop).toBe(0);
  });

  it("page à scroll-behavior: smooth (site public) : le navigateur garde la main", () => {
    const a = app();
    a.html.style.scrollBehavior = "smooth";
    attach(a);
    expect(wheelOn(a, a.text, 100)).toBe(false);
  });

  it("un défilement venu d'ailleurs (clavier, ancre, retour en haut du routeur) arrête l'animation", () => {
    const a = app();
    attach(a);
    wheelOn(a, a.text, 300);
    runFrames(2);
    a.html.scrollTop = 0; // window.scrollTo(0, 0) au changement de page
    runFrames(20);
    expect(a.html.scrollTop).toBe(0);
    expect(frames.length).toBe(0);
  });

  it("installPageInertialScroll : une seule installation, débranchable", () => {
    const a = app();
    vi.stubGlobal("window", a.win);
    vi.stubGlobal("document", a.doc);
    const off = installPageInertialScroll();
    installPageInertialScroll();
    expect(a.win.listeners.get("wheel")?.length).toBe(1);
    off();
    expect(a.win.listeners.get("wheel")).toEqual([]);
  });
});
