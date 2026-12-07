import { describe, expect, it } from "vitest";
import {
  pickEraseTarget,
  recognizeSketch,
  sketchCandidateToDrawing,
  snapToNearestLevel,
  type SketchCandidate,
  type SketchPoint,
  type SketchShapeKind,
} from "./sketchRecognition";

// Bruit pseudo-aléatoire reproductible (une main qui tremble de ±amp px).
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

/** Une ligne brisée par ses sommets, échantillonnée tous les `step` px, avec un bruit de ±amp px. */
function stroke(vertices: SketchPoint[], { step = 3, amp = 1.5, seed = 1 } = {}): SketchPoint[] {
  const r = rng(seed);
  const out: SketchPoint[] = [];
  for (let i = 1; i < vertices.length; i++) {
    const a = vertices[i - 1];
    const b = vertices[i];
    const n = Math.max(1, Math.round(Math.hypot(b.x - a.x, b.y - a.y) / step));
    for (let k = i === 1 ? 0 : 1; k <= n; k++) {
      const t = k / n;
      out.push({ x: a.x + (b.x - a.x) * t + (r() * 2 - 1) * amp, y: a.y + (b.y - a.y) * t + (r() * 2 - 1) * amp });
    }
  }
  return out;
}

function ellipseStroke(cx: number, cy: number, rx: number, ry: number, { amp = 1.5, seed = 2, turns = 1.03 } = {}): SketchPoint[] {
  const r = rng(seed);
  const n = 120;
  return Array.from({ length: Math.round(n * turns) + 1 }, (_, i) => {
    const t = (i / n) * Math.PI * 2;
    return { x: cx + rx * Math.cos(t) + (r() * 2 - 1) * amp, y: cy + ry * Math.sin(t) + (r() * 2 - 1) * amp };
  });
}

const top = (s: SketchPoint[], opts = {}): SketchShapeKind | undefined => recognizeSketch(s, opts)[0]?.kind;

describe("recognizeSketch", () => {
  it("ignore un tracé trop court", () => {
    expect(recognizeSketch([{ x: 0, y: 0 }, { x: 5, y: 3 }])).toEqual([]);
    expect(recognizeSketch([])).toEqual([]);
  });

  it("reconnaît une ligne de tendance (trait oblique)", () => {
    const s = stroke([{ x: 20, y: 200 }, { x: 260, y: 60 }]);
    const res = recognizeSketch(s);
    expect(res[0].kind).toBe("trendline");
    expect(res[0].confidence).toBeGreaterThan(0.7);
    expect(res[0].points[0].x).toBeCloseTo(s[0].x, 5);
  });

  it("reconnaît une ligne horizontale et propose la ligne de tendance en second", () => {
    const res = recognizeSketch(stroke([{ x: 30, y: 120 }, { x: 280, y: 124 }], { seed: 3 }));
    expect(res[0].kind).toBe("horizontal");
    expect(res.map((c) => c.kind)).toContain("trendline");
    expect(res[0].points[0].y).toBeGreaterThan(118);
    expect(res[0].points[0].y).toBeLessThan(126);
  });

  it("reconnaît une ligne verticale", () => {
    expect(top(stroke([{ x: 150, y: 20 }, { x: 153, y: 220 }], { seed: 4 }))).toBe("vertical");
  });

  it("un trait horizontal qui finit sur l'axe des prix devient une demi-droite horizontale", () => {
    const res = recognizeSketch(stroke([{ x: 100, y: 80 }, { x: 420, y: 82 }], { seed: 5 }), { priceAxisX: 400 });
    expect(res[0].kind).toBe("horizontalRay");
    expect(res[1].kind).toBe("horizontal");
  });

  it("un trait oblique qui finit sur l'axe des prix devient une demi-droite", () => {
    expect(top(stroke([{ x: 100, y: 200 }, { x: 420, y: 60 }], { seed: 6 }), { priceAxisX: 400 })).toBe("trendRay");
  });

  it("un trait qui s'arrête avant l'axe reste une ligne", () => {
    expect(top(stroke([{ x: 100, y: 200 }, { x: 300, y: 60 }], { seed: 6 }), { priceAxisX: 400 })).toBe("trendline");
  });

  it("reconnaît un rectangle fermé, malgré le tremblement", () => {
    const s = stroke([{ x: 50, y: 50 }, { x: 250, y: 52 }, { x: 248, y: 160 }, { x: 52, y: 158 }, { x: 55, y: 54 }], { amp: 2, seed: 7 });
    const res = recognizeSketch(s);
    expect(res[0].kind).toBe("rectangle");
    expect(res[1].kind).toBe("ellipse");
    const [a, b] = res[0].points;
    expect(a.x).toBeLessThan(55);
    expect(b.y).toBeGreaterThan(155);
  });

  it("reconnaît une ellipse (boucle ronde)", () => {
    const res = recognizeSketch(ellipseStroke(200, 150, 120, 60));
    expect(res[0].kind).toBe("ellipse");
    expect(res[0].points).toHaveLength(3);
    expect(res.map((c) => c.kind)).toContain("rectangle");
  });

  it("un cercle propose aussi le cercle", () => {
    const kinds = recognizeSketch(ellipseStroke(200, 150, 80, 80, { seed: 9 })).map((c) => c.kind);
    expect(kinds[0]).toBe("ellipse");
    expect(kinds).toContain("circle");
  });

  it("reconnaît un triangle fermé (trois coins)", () => {
    const res = recognizeSketch(stroke([{ x: 0, y: 160 }, { x: 110, y: 20 }, { x: 220, y: 160 }, { x: 3, y: 158 }], { seed: 16 }));
    expect(res[0].kind).toBe("triangle");
    expect(res[0].points).toHaveLength(3);
  });

  it("une forte main tremblante (±3 px) garde la ligne et la flèche", () => {
    expect(top(stroke([{ x: 0, y: 200 }, { x: 300, y: 100 }], { amp: 3, seed: 17 }))).toBe("trendline");
    expect(top(stroke([{ x: 0, y: 200 }, { x: 300, y: 150 }, { x: 285, y: 142 }], { amp: 3, seed: 18 }))).toBe("arrow");
  });

  it("reconnaît un retracement de Fibonacci (baisse, hausse, baisse) entre les extrêmes du mouvement", () => {
    const s = stroke([{ x: 40, y: 40 }, { x: 140, y: 220 }, { x: 200, y: 110 }, { x: 290, y: 250 }], { seed: 10 });
    const res = recognizeSketch(s);
    expect(res[0].kind).toBe("fibonacci");
    const [p1, p2] = res[0].points;
    // Du plus haut (le départ) au plus bas (la fin).
    expect(p1.y).toBeLessThan(50);
    expect(p2.y).toBeGreaterThan(240);
    expect(res.map((c) => c.kind)).toContain("path");
  });

  it("reconnaît un tracé brisé ouvert (angles vifs)", () => {
    const s = stroke([{ x: 20, y: 200 }, { x: 120, y: 60 }, { x: 220, y: 70 }, { x: 260, y: 200 }, { x: 380, y: 210 }], { seed: 11 });
    const res = recognizeSketch(s);
    expect(res[0].kind).toBe("path");
    expect(res[0].points.length).toBeGreaterThanOrEqual(4);
  });

  it("reconnaît une flèche (trait droit puis petit crochet au bout)", () => {
    const s = stroke([{ x: 20, y: 200 }, { x: 260, y: 80 }, { x: 236, y: 80 }], { seed: 12, amp: 1 });
    const res = recognizeSketch(s);
    expect(res[0].kind).toBe("arrow");
    expect(res[0].points[1].x).toBeGreaterThan(250);
  });

  it("une flèche à deux barbes reste une flèche", () => {
    const s = stroke([{ x: 300, y: 100 }, { x: 60, y: 110 }, { x: 80, y: 95 }, { x: 60, y: 110 }, { x: 80, y: 125 }], { seed: 13, amp: 1 });
    expect(top(s)).toBe("arrow");
  });

  it("reconnaît un gribouillis serré (effacer)", () => {
    const zig: SketchPoint[] = [];
    for (let i = 0; i < 10; i++) zig.push({ x: i % 2 ? 180 : 100, y: 100 + i * 4 });
    const res = recognizeSketch(stroke(zig, { seed: 14 }));
    expect(res[0].kind).toBe("erase");
    expect(res[0].confidence).toBeGreaterThan(0.8);
  });

  it("un tracé courbe sans forme propose le tracé libre en tête", () => {
    const s = Array.from({ length: 80 }, (_, i) => ({ x: i * 4, y: 100 + 60 * Math.sin(i / 8) }));
    const kinds = recognizeSketch(s).map((c) => c.kind);
    expect(kinds).toContain("freehand");
    expect(kinds[0]).not.toBe("rectangle");
  });

  it("propose toujours le tracé libre et classe par confiance décroissante", () => {
    const res = recognizeSketch(stroke([{ x: 20, y: 200 }, { x: 260, y: 60 }]));
    expect(res.some((c) => c.kind === "freehand")).toBe(true);
    for (let i = 1; i < res.length; i++) {
      if (res[i].kind === "freehand") continue;
      expect(res[i - 1].confidence).toBeGreaterThanOrEqual(res[i].confidence);
    }
  });

  it("reste stable avec plusieurs graines de bruit", () => {
    for (let seed = 20; seed < 30; seed++) {
      expect(top(stroke([{ x: 50, y: 50 }, { x: 250, y: 50 }, { x: 250, y: 160 }, { x: 50, y: 160 }, { x: 52, y: 52 }], { amp: 2, seed }))).toBe("rectangle");
      expect(top(ellipseStroke(200, 150, 100, 70, { amp: 2, seed }))).toBe("ellipse");
      expect(top(stroke([{ x: 20, y: 180 }, { x: 300, y: 90 }], { amp: 2, seed }))).toBe("trendline");
    }
  });
});

describe("snapToNearestLevel", () => {
  const levels = [
    { px: 100, value: 12.5 },
    { px: 140, value: 11 },
  ];
  it("accroche au niveau le plus proche dans la tolérance", () => {
    expect(snapToNearestLevel(104, levels)).toBe(12.5);
    expect(snapToNearestLevel(137, levels)).toBe(11);
  });
  it("rend null hors de portée", () => {
    expect(snapToNearestLevel(120, levels)).toBeNull();
  });
});

describe("pickEraseTarget", () => {
  const scribble = stroke(
    Array.from({ length: 10 }, (_, i) => ({ x: i % 2 ? 180 : 100, y: 95 + i * 2 })),
    { seed: 15 },
  );
  it("choisit le dessin que le gribouillis recouvre", () => {
    const targets = [
      { id: "loin", distanceAt: (_x: number, y: number) => Math.abs(y - 300) },
      { id: "dessous", distanceAt: (_x: number, y: number) => Math.abs(y - 104) },
    ];
    expect(pickEraseTarget(scribble, targets)).toBe("dessous");
  });
  it("un rectangle dont le cadre contient le gribouillis est pris", () => {
    const targets = [{ id: "rect", distanceAt: () => 40, bounds: { minX: 60, minY: 60, maxX: 220, maxY: 160 } }];
    expect(pickEraseTarget(scribble, targets)).toBe("rect");
  });
  it("rien sous le gribouillis : null", () => {
    expect(pickEraseTarget(scribble, [{ id: "a", distanceAt: () => 200 }])).toBeNull();
  });
});

describe("sketchCandidateToDrawing", () => {
  const base = new Date(Date.UTC(2026, 0, 1));
  const ctx = {
    id: "drawing-9",
    style: { color: "#123456", strokeWidth: 1.5 },
    toData: (p: SketchPoint) => ({ x: new Date(base.getTime() + Math.round(p.x) * 86400000), y: 1000 - p.y }),
    firstDate: new Date(Date.UTC(2025, 0, 1)),
    lastDate: new Date(Date.UTC(2027, 0, 1)),
  };
  const make = (kind: SketchShapeKind, points: SketchPoint[]): SketchCandidate => ({ kind, confidence: 1, points });

  it("ligne horizontale : toute la largeur des données, accrochée à la mèche", () => {
    const dr = sketchCandidateToDrawing(make("horizontal", [{ x: 10, y: 100 }, { x: 90, y: 100 }]), { ...ctx, snapLevel: () => 905.25 })!;
    expect(dr.lineType).toBe("horizontal");
    expect(dr.y1).toBe(905.25);
    expect(dr.y2).toBe(905.25);
    expect(dr.x1).toEqual(ctx.firstDate);
    expect(dr.x2).toEqual(ctx.lastDate);
  });

  it("demi-droite horizontale : lineType « ray » ancré au début du trait", () => {
    const dr = sketchCandidateToDrawing(make("horizontalRay", [{ x: 10, y: 100 }, { x: 90, y: 100 }]), ctx)!;
    expect(dr.lineType).toBe("ray");
    expect(dr.y1).toBe(900);
    expect(dr.x1).toEqual(dr.x2);
  });

  it("demi-droite oblique : une ligne libre prolongée à droite, de gauche à droite", () => {
    const dr = sketchCandidateToDrawing(make("trendRay", [{ x: 90, y: 10 }, { x: 10, y: 100 }]), ctx)!;
    expect(dr.lineType).toBeUndefined();
    expect(dr.extend).toBe("right");
    expect(dr.x1.getTime()).toBeLessThan(dr.x2.getTime());
  });

  it("flèche : la pointe au bout du tracé", () => {
    expect(sketchCandidateToDrawing(make("arrow", [{ x: 10, y: 10 }, { x: 90, y: 50 }]), ctx)!.arrowRight).toBe(true);
    expect(sketchCandidateToDrawing(make("arrow", [{ x: 90, y: 10 }, { x: 10, y: 50 }]), ctx)!.arrowLeft).toBe(true);
  });

  it("rectangle, ellipse, Fibonacci, tracé brisé et tracé libre", () => {
    expect(sketchCandidateToDrawing(make("rectangle", [{ x: 0, y: 0 }, { x: 50, y: 40 }]), ctx)!.lineType).toBe("rectangle");
    const ell = sketchCandidateToDrawing(make("ellipse", [{ x: 0, y: 20 }, { x: 50, y: 20 }, { x: 25, y: 0 }]), ctx)!;
    expect(ell.lineType).toBe("ellipse");
    expect(ell.extraPoints).toHaveLength(1);
    const tri = sketchCandidateToDrawing(make("triangle", [{ x: 0, y: 40 }, { x: 20, y: 0 }, { x: 40, y: 40 }]), ctx)!;
    expect(tri.lineType).toBe("triangle");
    expect(tri.extraPoints).toHaveLength(1);
    expect(sketchCandidateToDrawing(make("fibonacci", [{ x: 0, y: 0 }, { x: 50, y: 40 }]), ctx)!.lineType).toBe("fibonacci");
    const path = sketchCandidateToDrawing(make("path", [{ x: 0, y: 0 }, { x: 20, y: 40 }, { x: 40, y: 0 }, { x: 60, y: 40 }]), ctx)!;
    expect(path.lineType).toBe("elbowArrow");
    expect(path.extraPoints).toHaveLength(2);
    const free = sketchCandidateToDrawing(make("freehand", [{ x: 0, y: 0 }, { x: 5, y: 3 }, { x: 9, y: 9 }]), ctx)!;
    expect(free.lineType).toBe("brush");
    expect(free.extraPoints).toHaveLength(1);
  });

  it("effacer ne crée rien", () => {
    expect(sketchCandidateToDrawing(make("erase", [{ x: 0, y: 0 }]), ctx)).toBeNull();
  });

  it("garde l'id et le style donnés", () => {
    const dr = sketchCandidateToDrawing(make("trendline", [{ x: 0, y: 0 }, { x: 10, y: 10 }]), ctx)!;
    expect(dr.id).toBe("drawing-9");
    expect(dr.color).toBe("#123456");
  });
});

describe("rectangle tracé à la main", () => {
  // Côtés un peu penchés et tremblés, coins arrondis, départ au milieu d'un côté : ce que la souris donne vraiment.
  function handRect(): { x: number; y: number }[] {
    const pts: { x: number; y: number }[] = [];
    const W = 220;
    const H = 90;
    const r = 9;
    const wob = (i: number) => Math.sin(i * 1.7) * 1.8;
    let i = 0;
    const line = (x0: number, y0: number, x1: number, y1: number, n: number) => {
      for (let k = 0; k <= n; k++) pts.push({ x: x0 + ((x1 - x0) * k) / n + wob(i++), y: y0 + ((y1 - y0) * k) / n + wob(i++) });
    };
    const arc = (cx: number, cy: number, a0: number, a1: number) => {
      for (let k = 0; k <= 6; k++) {
        const a = a0 + ((a1 - a0) * k) / 6;
        pts.push({ x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) });
      }
    };
    line(W / 2, 0, W - r, 3, 20);
    arc(W - r, r + 3, -Math.PI / 2, 0);
    line(W + 2, r + 3, W - 2, H - r, 14);
    arc(W - r - 2, H - r, 0, Math.PI / 2);
    line(W - r, H + 2, r, H - 2, 30);
    arc(r, H - r - 2, Math.PI / 2, Math.PI);
    line(0, H - r, 3, r, 14);
    arc(r + 3, r, Math.PI, 1.5 * Math.PI);
    line(r + 3, 0, W / 2 - 6, 1, 14);
    return pts;
  }
  it("est reconnu comme un rectangle, pas une ellipse", () => {
    const c = recognizeSketch(handRect());
    expect(c[0]?.kind).toBe("rectangle");
  });
  it("une boucle ronde reste une ellipse", () => {
    const pts = Array.from({ length: 80 }, (_, k) => ({ x: 150 + 110 * Math.cos((k / 79) * 2 * Math.PI) + Math.sin(k) * 1.5, y: 100 + 45 * Math.sin((k / 79) * 2 * Math.PI) }));
    expect(recognizeSketch(pts)[0]?.kind).toBe("ellipse");
  });
});
