import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { attachInertialScrollRegion, findScrollTarget, hasRoomToScroll } from "./inertialScrollRegion";

/** Un élément minimal, sans navigateur : `overflow` lu par `getComputedStyle`, position bordée et arrondie comme Chrome. */
interface FakeEl {
  tag: string;
  role?: string;
  overflowY: string;
  scrollHeight: number;
  clientHeight: number;
  scrollWidth: number;
  clientWidth: number;
  scrollTop: number;
  scrollLeft: number;
  parentElement: FakeEl | null;
  isConnected: boolean;
  classList: { add: () => void; remove: () => void };
  ownerDocument: { defaultView: { getComputedStyle: (el: FakeEl) => { overflowY: string; overflowX: string } } };
  matches: (sel: string) => boolean;
  closest: (sel: string) => FakeEl | null;
  contains: (other: unknown) => boolean;
  setPointerCapture: () => void;
  releasePointerCapture: () => void;
  addEventListener: (type: string, fn: (e: unknown) => void) => void;
  removeEventListener: (type: string, fn: (e: unknown) => void) => void;
  listeners: Map<string, ((e: unknown) => void)[]>;
}

const view = { getComputedStyle: (el: FakeEl) => ({ overflowY: el.overflowY, overflowX: "hidden" }) };

function fakeEl(tag: string, parent: FakeEl | null, opts: Partial<Pick<FakeEl, "overflowY" | "scrollHeight" | "clientHeight" | "role">> = {}): FakeEl {
  let top = 0;
  const el: FakeEl = {
    tag,
    role: opts.role,
    overflowY: opts.overflowY ?? "visible",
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
    classList: { add: () => {}, remove: () => {} },
    ownerDocument: { defaultView: view },
    matches: (sel: string) => sel.split(",").some((s) => {
      const t = s.trim();
      return t === el.tag || (el.role !== undefined && t === `[role="${el.role}"]`);
    }),
    closest: (sel: string) => {
      for (let n: FakeEl | null = el; n; n = n.parentElement) if (n.matches(sel)) return n;
      return null;
    },
    contains: (other: unknown) => {
      for (let n = other as FakeEl | null; n; n = n.parentElement) if (n === el) return true;
      return false;
    },
    setPointerCapture: () => {},
    releasePointerCapture: () => {},
    listeners: new Map(),
    addEventListener: (type, fn) => el.listeners.set(type, [...(el.listeners.get(type) ?? []), fn]),
    removeEventListener: (type, fn) => el.listeners.set(type, (el.listeners.get(type) ?? []).filter((f) => f !== fn)),
  };
  return el;
}

/** Fenêtre de recherche : conteneur > liste qui défile (400 px visibles sur 2 000) > ligne (bouton) / texte (p). */
function modal() {
  const root = fakeEl("div", null);
  const list = fakeEl("div", root, { overflowY: "auto", scrollHeight: 2000, clientHeight: 400 });
  const row = fakeEl("button", list);
  const label = fakeEl("span", row);
  const text = fakeEl("p", list);
  const input = fakeEl("textarea", root, { overflowY: "auto", scrollHeight: 300, clientHeight: 60 });
  return { root, list, row, label, text, input };
}

function fire(root: FakeEl, type: string, init: Record<string, unknown>) {
  let prevented = false;
  let stopped = false;
  const e = {
    type,
    defaultPrevented: false,
    preventDefault: () => { prevented = true; },
    stopPropagation: () => { stopped = true; },
    ...init,
  };
  for (const fn of root.listeners.get(type) ?? []) fn(e);
  return { prevented, stopped };
}

const wheel = (target: FakeEl, deltaY: number) => ({ target, deltaY, deltaX: 0, deltaMode: 0, shiftKey: false, ctrlKey: false });
const ptr = (target: FakeEl, x: number, y: number) => ({ target, clientX: x, clientY: y, pointerId: 1, pointerType: "mouse", button: 0 });

describe("hasRoomToScroll", () => {
  const box = { scrollTop: 0, scrollLeft: 0, scrollHeight: 1000, scrollWidth: 0, clientHeight: 400, clientWidth: 0 };
  it("rien vers le haut quand on est en haut, de la place vers le bas", () => {
    expect(hasRoomToScroll(box, "y", -100)).toBe(false);
    expect(hasRoomToScroll(box, "y", 100)).toBe(true);
    expect(hasRoomToScroll({ ...box, scrollTop: 600 }, "y", 100)).toBe(false);
    expect(hasRoomToScroll(box, "y", 0)).toBe(false);
  });
});

describe("findScrollTarget", () => {
  it("trouve la liste qui défile depuis une ligne, rien depuis un champ de saisie", () => {
    const m = modal();
    expect(findScrollTarget(m.root as unknown as HTMLElement, m.label as unknown as EventTarget, "y", 100)).toBe(m.list);
    expect(findScrollTarget(m.root as unknown as HTMLElement, m.input as unknown as EventTarget, "y", 100)).toBeNull();
  });
  it("une liste arrivée au bord laisse la molette à ce qui l'entoure", () => {
    const m = modal();
    m.list.scrollTop = 1600;
    expect(findScrollTarget(m.root as unknown as HTMLElement, m.row as unknown as EventTarget, "y", 100)).toBeNull();
    expect(findScrollTarget(m.root as unknown as HTMLElement, m.row as unknown as EventTarget, "y", -100)).toBe(m.list);
  });
});

describe("attachInertialScrollRegion", () => {
  let clock = 0;
  let frames: FrameRequestCallback[] = [];
  let reduced = false;
  const runFrames = (n: number, dt = 16) => {
    for (let i = 0; i < n && frames.length; i++) {
      clock += dt;
      const batch = frames;
      frames = [];
      for (const f of batch) f(clock);
    }
  };
  beforeEach(() => {
    clock = 0;
    frames = [];
    reduced = false;
    vi.spyOn(performance, "now").mockImplementation(() => clock);
    vi.stubGlobal("window", {
      requestAnimationFrame: (f: FrameRequestCallback) => frames.push(f),
      cancelAnimationFrame: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      setTimeout: () => 0,
      matchMedia: () => ({ matches: reduced }),
    });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("un cran de molette glisse en douceur : la liste continue d'avancer après l'évènement", () => {
    const m = modal();
    const detach = attachInertialScrollRegion(m.root as unknown as HTMLElement);
    expect(fire(m.root, "wheel", wheel(m.label, 100)).prevented).toBe(true);
    expect(m.list.scrollTop).toBe(0);
    const seen: number[] = [];
    for (let i = 0; i < 40 && frames.length; i++) {
      runFrames(1);
      seen.push(m.list.scrollTop);
    }
    expect(seen[0]!).toBeGreaterThan(0);
    expect(seen[0]!).toBeLessThan(100);
    expect(seen.filter((v) => v > 0 && v < 100).length).toBeGreaterThan(3);
    expect(seen[seen.length - 1]).toBe(100);
    detach();
    expect(m.root.listeners.get("wheel")).toEqual([]);
  });

  it("pavé tactile (petits pas) et prefers-reduced-motion : défilement direct", () => {
    const m = modal();
    attachInertialScrollRegion(m.root as unknown as HTMLElement);
    fire(m.root, "wheel", wheel(m.row, 12));
    expect(m.list.scrollTop).toBe(12);
    reduced = true;
    fire(m.root, "wheel", wheel(m.row, 100));
    expect(m.list.scrollTop).toBe(112);
    expect(frames.length).toBe(0);
  });

  it("la molette d'un champ de saisie reste native", () => {
    const m = modal();
    attachInertialScrollRegion(m.root as unknown as HTMLElement);
    expect(fire(m.root, "wheel", wheel(m.input, 100)).prevented).toBe(false);
  });

  it("glisser depuis une ligne fait défiler, puis le clic de fin est avalé ; un clic simple passe", () => {
    const m = modal();
    attachInertialScrollRegion(m.root as unknown as HTMLElement);
    // Clic simple (moins que le seuil) : le clic n'est pas touché.
    fire(m.root, "pointerdown", ptr(m.label, 100, 300));
    fire(m.root, "pointermove", ptr(m.label, 101, 301));
    fire(m.root, "pointerup", ptr(m.label, 101, 301));
    expect(fire(m.root, "click", { target: m.label }).prevented).toBe(false);
    expect(m.list.scrollTop).toBe(0);
    // Glisser vers le haut de 150 px : la liste descend d'autant.
    fire(m.root, "pointerdown", ptr(m.label, 100, 300));
    for (let i = 1; i <= 15; i++) {
      clock += 10;
      fire(m.root, "pointermove", ptr(m.label, 100, 300 - i * 10));
    }
    expect(m.list.scrollTop).toBe(150);
    fire(m.root, "pointerup", ptr(m.label, 100, 150));
    expect(fire(m.root, "click", { target: m.label }).prevented).toBe(true);
    // Lancé à 1 px/ms : la liste continue après le relâchement.
    runFrames(10);
    expect(m.list.scrollTop).toBeGreaterThan(150);
  });

  it("pas de glisser depuis un texte (la sélection reste possible)", () => {
    const m = modal();
    attachInertialScrollRegion(m.root as unknown as HTMLElement);
    fire(m.root, "pointerdown", ptr(m.text, 100, 300));
    const move = fire(m.root, "pointermove", ptr(m.text, 100, 200));
    expect(move.prevented).toBe(false);
    expect(m.list.scrollTop).toBe(0);
  });

  it("au doigt : rien (défilement natif et son inertie)", () => {
    const m = modal();
    attachInertialScrollRegion(m.root as unknown as HTMLElement);
    fire(m.root, "pointerdown", { ...ptr(m.label, 100, 300), pointerType: "touch" });
    expect(fire(m.root, "pointermove", { ...ptr(m.label, 100, 200), pointerType: "touch" }).prevented).toBe(false);
    expect(m.list.scrollTop).toBe(0);
  });
});
