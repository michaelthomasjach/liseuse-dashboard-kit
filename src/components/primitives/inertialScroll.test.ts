import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PAN_INERTIA, PanVelocityTracker } from "../charts/internal/panInertia";
import { InertialScroller, clampScroll, glideDistance, isNotchedWheel, smoothingFactor, wheelDeltaPx, WHEEL_LINE_PX } from "./inertialScroll";

describe("clampScroll", () => {
  it("garde la position entre le début et la fin", () => {
    expect(clampScroll(-30, 500)).toBe(0);
    expect(clampScroll(620, 500)).toBe(500);
    expect(clampScroll(123.4, 500)).toBe(123.4);
    expect(clampScroll(40, -5)).toBe(0);
  });
});

describe("smoothingFactor", () => {
  it("ne dépend pas du rythme des images", () => {
    const one = smoothingFactor(16, 70);
    const twoHalves = 1 - (1 - smoothingFactor(8, 70)) ** 2;
    expect(twoHalves).toBeCloseTo(one, 10);
  });
  it("vaut 0 sans temps écoulé, tend vers 1", () => {
    expect(smoothingFactor(0, 70)).toBe(0);
    expect(smoothingFactor(1000, 70)).toBeGreaterThan(0.999);
    expect(smoothingFactor(16, 0)).toBe(1);
  });
});

describe("glideDistance", () => {
  it("rien sous la vitesse minimale, plafonné au-delà de la vitesse maximale", () => {
    expect(glideDistance(PAN_INERTIA.minSpeed / 2)).toBe(0);
    expect(glideDistance(PAN_INERTIA.maxSpeed * 4)).toBeCloseTo(glideDistance(PAN_INERTIA.maxSpeed), 10);
  });
  it("un lancer à 1 000 px/s glisse d'environ vitesse × τ, dans son sens", () => {
    const d = glideDistance(1);
    expect(d).toBeGreaterThan(0.9 * PAN_INERTIA.timeConstantMs);
    expect(d).toBeLessThanOrEqual(PAN_INERTIA.timeConstantMs);
    expect(glideDistance(-1)).toBeCloseTo(-d, 10);
  });
});

describe("molette", () => {
  it("convertit lignes et pages en px", () => {
    expect(wheelDeltaPx(3, 1, 800)).toBe(3 * WHEEL_LINE_PX);
    expect(wheelDeltaPx(1, 2, 800)).toBe(800);
    expect(wheelDeltaPx(12.5, 0, 800)).toBe(12.5);
  });
  it("anime les crans, laisse passer les petits pas d'un pavé tactile", () => {
    expect(isNotchedWheel({ deltaMode: 0, deltaX: 0, deltaY: 100 })).toBe(true);
    expect(isNotchedWheel({ deltaMode: 1, deltaX: 0, deltaY: 3 })).toBe(true);
    expect(isNotchedWheel({ deltaMode: 0, deltaX: 4, deltaY: 2.5 })).toBe(false);
  });
});

describe("PanVelocityTracker (mesure partagée avec le graphique)", () => {
  it("mesure la vitesse sur la fin du geste, pas sur tout le geste", () => {
    const t = new PanVelocityTracker();
    // Lent au début (0,1 px/ms) puis rapide (2 px/ms) pendant les 100 dernières ms.
    for (let ms = 0; ms <= 300; ms += 10) t.push(ms * 0.1, 0, ms);
    for (let ms = 310; ms <= 400; ms += 10) t.push(30 + (ms - 300) * 2, 0, ms);
    const v = t.release(400)!;
    expect(v.vx).toBeGreaterThan(1.5);
    expect(v.vy).toBe(0);
  });
  it("rien si le pointeur s'est arrêté avant de lâcher", () => {
    const t = new PanVelocityTracker();
    for (let ms = 0; ms <= 100; ms += 10) t.push(ms * 2, 0, ms);
    expect(t.release(100 + PAN_INERTIA.idleMs + 20)).toBeNull();
  });
});

/** Un élément qui défile, sans navigateur : `scrollLeft` arrondi au pixel comme dans Chrome, bordé à [0, max]. */
function fakeScroller(scrollWidth = 2000, clientWidth = 500) {
  let left = 0;
  return {
    scrollWidth,
    clientWidth,
    scrollHeight: 40,
    clientHeight: 40,
    scrollTop: 0,
    get scrollLeft() {
      return left;
    },
    set scrollLeft(v: number) {
      left = Math.round(Math.min(Math.max(0, v), scrollWidth - clientWidth));
    },
  } as unknown as HTMLElement;
}

describe("InertialScroller", () => {
  let clock = 0;
  let frames: FrameRequestCallback[] = [];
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
    vi.spyOn(performance, "now").mockImplementation(() => clock);
    vi.stubGlobal("window", {
      requestAnimationFrame: (f: FrameRequestCallback) => frames.push(f),
      cancelAnimationFrame: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      matchMedia: () => ({ matches: false }),
    });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  const fling = (s: InertialScroller, fromX: number, speed: number) => {
    s.beginDrag(fromX, 0);
    for (let i = 1; i <= 10; i++) {
      clock += 10;
      s.drag(fromX + i * 10 * speed, 0);
    }
    return s.endDrag();
  };

  it("le glisser suit le pointeur, puis le lancer continue et ralentit", () => {
    const el = fakeScroller();
    el.scrollLeft = 800;
    const s = new InertialScroller(el);
    // Vers la gauche à 1,5 px/ms : le contenu part à gauche, la position de défilement avance.
    expect(fling(s, 600, -1.5)).toBe(true);
    expect(el.scrollLeft).toBe(950);
    const positions: number[] = [];
    for (let i = 0; i < 40 && frames.length; i++) {
      runFrames(1);
      positions.push(el.scrollLeft);
    }
    const steps = positions.map((p, i) => p - (i ? positions[i - 1]! : 950));
    expect(positions[positions.length - 1]!).toBeGreaterThan(950 + 0.8 * glideDistance(1.5));
    expect(steps[0]!).toBeGreaterThan(steps[steps.length - 1]!);
    expect(frames.length).toBe(0);
  });

  it("s'arrête net au bord, sans dépasser", () => {
    const el = fakeScroller();
    el.scrollLeft = 1300;
    const s = new InertialScroller(el);
    expect(fling(s, 600, -1.5)).toBe(true);
    expect(el.scrollLeft).toBe(1450);
    runFrames(3);
    expect(el.scrollLeft).toBeLessThanOrEqual(1500);
    runFrames(60);
    expect(el.scrollLeft).toBe(1500);
    expect(frames.length).toBe(0);
  });

  it("pas d'inertie sous prefers-reduced-motion, molette instantanée", () => {
    vi.stubGlobal("window", { ...(globalThis.window as object), matchMedia: () => ({ matches: true }) });
    const el = fakeScroller();
    const s = new InertialScroller(el);
    expect(fling(s, 600, -2)).toBe(false);
    s.wheel(100, 0);
    expect(el.scrollLeft).toBe(300);
  });

  it("un cran de molette glisse en douceur jusqu'à sa cible, les crans s'additionnent", () => {
    const el = fakeScroller();
    const s = new InertialScroller(el);
    s.wheel(100, 0);
    s.wheel(100, 0);
    expect(el.scrollLeft).toBe(0);
    runFrames(1);
    const first = el.scrollLeft;
    expect(first).toBeGreaterThan(0);
    expect(first).toBeLessThan(200);
    runFrames(60);
    expect(el.scrollLeft).toBe(200);
    expect(frames.length).toBe(0);
  });

  it("la cible de la molette reste dans la zone", () => {
    const el = fakeScroller();
    el.scrollLeft = 1450;
    const s = new InertialScroller(el);
    s.wheel(300, 0);
    runFrames(60);
    expect(el.scrollLeft).toBe(1500);
  });

  it("un appui pendant un lancer l'arrête et se signale (son clic sera avalé)", () => {
    const el = fakeScroller();
    el.scrollLeft = 500;
    const s = new InertialScroller(el);
    fling(s, 600, -2);
    runFrames(2);
    const at = el.scrollLeft;
    expect(s.pressed()).toBe(true);
    runFrames(10);
    expect(el.scrollLeft).toBe(at);
    clock += 500;
    expect(s.pressed()).toBe(false);
  });
});
