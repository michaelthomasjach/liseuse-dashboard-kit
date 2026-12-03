import { describe, expect, it } from "vitest";
import type { RenderCandlestickChartParams } from "../interfaces/RenderCandlestickChartParams.interface";
import type { ChartCanvasStyle } from "../interfaces/ChartCanvasStyle.interface";
import type { TrendLineDrawing } from "../interfaces/TrendLineDrawing.interface";
import { FILL_ALPHA } from "../drawingFills";
import { targetProjectionOn } from "../patternTargets";
import { drawDoubleTripleBottomDrawings } from "./drawDoubleTripleBottom";

type Op = { kind: "stroke" | "fill"; path: [number, number][]; closed: boolean; dash: number[]; style: string; alpha: number; width: number };

/** Contexte 2D minimal qui enregistre chaque tracé (points, pointillé, couleur, opacité) au moment du stroke/fill. */
function recordingContext() {
  const ops: Op[] = [];
  const pills: { x: number; y: number; w: number; h: number; text: string }[] = [];
  let path: [number, number][] = [];
  let closed = false;
  let dash: number[] = [];
  const stack: { dash: number[]; strokeStyle: string; fillStyle: string; globalAlpha: number; lineWidth: number }[] = [];
  const ctx = {
    strokeStyle: "",
    fillStyle: "",
    globalAlpha: 1,
    lineWidth: 1,
    lineJoin: "miter",
    font: "",
    textAlign: "start",
    textBaseline: "alphabetic",
    save() {
      stack.push({ dash, strokeStyle: ctx.strokeStyle, fillStyle: ctx.fillStyle, globalAlpha: ctx.globalAlpha, lineWidth: ctx.lineWidth });
    },
    restore() {
      const s = stack.pop()!;
      dash = s.dash;
      Object.assign(ctx, { strokeStyle: s.strokeStyle, fillStyle: s.fillStyle, globalAlpha: s.globalAlpha, lineWidth: s.lineWidth });
    },
    setLineDash(d: number[]) {
      dash = d;
    },
    beginPath() {
      path = [];
      closed = false;
    },
    moveTo(x: number, y: number) {
      path.push([x, y]);
    },
    lineTo(x: number, y: number) {
      path.push([x, y]);
    },
    arc() {},
    roundRect(x: number, y: number, w: number, h: number) {
      path.push([x, y], [x + w, y + h]);
      pills.push({ x, y, w, h, text: "" });
    },
    measureText(text: string) {
      return { width: text.length * 6 };
    },
    closePath() {
      closed = true;
    },
    stroke() {
      ops.push({ kind: "stroke", path: [...path], closed, dash, style: ctx.strokeStyle, alpha: ctx.globalAlpha, width: ctx.lineWidth });
    },
    fill() {
      ops.push({ kind: "fill", path: [...path], closed, dash, style: ctx.fillStyle, alpha: ctx.globalAlpha, width: ctx.lineWidth });
    },
    fillText(text: string) {
      const pill = pills[pills.length - 1];
      if (pill && !pill.text) pill.text = text;
    },
  };
  return { ctx: ctx as unknown as CanvasRenderingContext2D, ops, pills };
}

const day = (i: number) => new Date(Date.UTC(2026, 0, 1 + i));
const style = { colorDown: "#d00", colorUp: "#0a0", colorMuted: "#888", colorAccent: "#36c", colorBg: "#fff", fontFamily: "sans-serif" } as unknown as ChartCanvasStyle;

function renderAll(drawing: Partial<TrendLineDrawing>, priceHeight = 1000, invertPrice = false) {
  const { ctx, ops, pills } = recordingContext();
  const params = {
    visibleDrawings: [drawing as TrendLineDrawing],
    hoveredDrawingId: null,
    // x : 10 px par barre (le +0,5 de centrage donne 5, 15, 25…) ; y : le prix tel quel, pour lire les points directement.
    zoomedXScale: (i: number) => i * 10,
    zoomedPriceScale: (p: number) => (invertPrice ? priceHeight - p : p),
    indexForDate: (d: Date) => Math.round((d.getTime() - day(0).getTime()) / 86_400_000),
    dims: { boundedWidth: 500 },
    priceHeight,
    data: [],
  } as unknown as RenderCandlestickChartParams;
  drawDoubleTripleBottomDrawings(ctx, params, style);
  return { ops, pills };
}
const render = (drawing: Partial<TrendLineDrawing>) => renderAll(drawing).ops;

// Double creux : départ, creux 1, sommet, creux 2, sortie (prix = y écran avec l'échelle identité).
const doubleBottom: Partial<TrendLineDrawing> = {
  id: "db",
  lineType: "doubleBottom",
  x1: day(0),
  y1: 120,
  x2: day(2),
  y2: 80,
  extraPoints: [
    { x: day(4), y: 110 },
    { x: day(6), y: 82 },
    { x: day(8), y: 125 },
  ],
};
const dbScreen: [number, number][] = [[5, 120], [25, 80], [45, 110], [65, 82], [85, 125]];

/** Le même double creux décalé et espacé (x de 205 à 445, 60 px entre points) : ses tags tiennent sans se toucher. */
const shifted: Partial<TrendLineDrawing> = {
  ...doubleBottom,
  x1: day(20),
  x2: day(26),
  extraPoints: doubleBottom.extraPoints!.map((p, i) => ({ ...p, x: day(32 + i * 6) })),
};

const isNeckline = (o: Op) => o.kind === "stroke" && o.dash.join() === "1.5,3";

describe("double / triple creux et sommet : ligne de cou en pointillé et fond", () => {
  it("relie le premier et le dernier point par une ligne de cou en pointillé, couleur et épaisseur de la figure", () => {
    const necklines = render(doubleBottom).filter(isNeckline);
    expect(necklines).toHaveLength(1);
    expect(necklines[0]!.path).toEqual([dbScreen[0], dbScreen[4]]);
    expect(necklines[0]!.style).toBe("#36c");
    expect(necklines[0]!.width).toBe(1.5);
  });

  it("remplit la figure fermée par la ligne de cou, à l'opacité commune des fonds", () => {
    const fills = render(doubleBottom).filter((o) => o.kind === "fill" && o.alpha === FILL_ALPHA);
    expect(fills).toHaveLength(1);
    expect(fills[0]!.path).toEqual(dbScreen);
    expect(fills[0]!.closed).toBe(true);
    expect(fills[0]!.style).toBe("#36c");
  });

  it("reprend les réglages de l'épaule-tête-épaule : couleur de ligne, couleur de fond, épaisseur", () => {
    const ops = render({ ...doubleBottom, color: "#a0a", fillColor: "#0cc", strokeWidth: 3 });
    const neck = ops.find(isNeckline)!;
    expect(neck.style).toBe("#a0a");
    expect(neck.width).toBe(3);
    expect(ops.find((o) => o.kind === "fill" && o.alpha === FILL_ALPHA)!.style).toBe("#0cc");
  });

  it("triple sommet (figure à l'envers) : ligne de cou du point 1 au point 7 et fond sur les 7 points", () => {
    const tripleTop: Partial<TrendLineDrawing> = {
      id: "tt",
      lineType: "tripleBottom",
      x1: day(0),
      y1: 80,
      x2: day(2),
      y2: 130,
      extraPoints: [
        { x: day(4), y: 100 },
        { x: day(6), y: 131 },
        { x: day(8), y: 101 },
        { x: day(10), y: 129 },
        { x: day(12), y: 75 },
      ],
    };
    const ops = render(tripleTop);
    const neck = ops.filter(isNeckline);
    expect(neck).toHaveLength(1);
    expect(neck[0]!.path).toEqual([[5, 80], [125, 75]]);
    const fill = ops.find((o) => o.kind === "fill" && o.alpha === FILL_ALPHA)!;
    expect(fill.path).toHaveLength(7);
    expect(fill.closed).toBe(true);
  });

  it("un dessin enregistré avant (sans fillColor ni strokeWidth) s'affiche avec la ligne de cou et le fond par défaut", () => {
    const legacy = { ...doubleBottom };
    delete legacy.fillColor;
    delete legacy.strokeWidth;
    delete legacy.color;
    const ops = render(legacy);
    expect(ops.filter(isNeckline)).toHaveLength(1);
    expect(ops.filter((o) => o.kind === "fill" && o.alpha === FILL_ALPHA)).toHaveLength(1);
  });

  it("une figure incomplète (points manquants) ne trace rien", () => {
    expect(render({ ...doubleBottom, extraPoints: doubleBottom.extraPoints!.slice(0, 2) })).toHaveLength(0);
  });

  it("nomme creux et sommets dans des tags arrondis (comme l'épaule-tête-épaule), sous les creux et au-dessus du sommet", () => {
    const { pills } = renderAll({ ...shifted, exitOddsHidden: true });
    expect(pills.map((p) => p.text)).toEqual(["Creux 1", "Sommet", "Creux 2"]);
    // Tag de 17 px, rayon h/2 : centré 18 px sous le creux 1 (y = 80), 18 px au-dessus du sommet (y = 110).
    expect(pills[0]!.y + pills[0]!.h / 2).toBe(98);
    expect(pills[1]!.y + pills[1]!.h / 2).toBe(92);
  });

  it("l'option « Étiquettes des points » décochée masque les tags", () => {
    expect(renderAll({ ...doubleBottom, patternLabelsHidden: true, exitOddsHidden: true }).pills).toHaveLength(0);
  });

  it("sans bougies avant le point 1 : pas de mouvement initial, tag des probabilités dans les deux sens de sortie", () => {
    const { ops, pills } = renderAll(doubleBottom);
    expect(pills.map((p) => p.text)).toContain("Sortie baissière 44 % · haussière 56 %");
    // Seuls les traits de la figure : ligne de cou, niveau, ligne brisée (aucun trait de mouvement initial).
    expect(ops.filter((o) => o.kind === "stroke")).toHaveLength(3);
  });
});

describe("objectif théorique affiché par défaut sur le double / triple creux ou sommet", () => {
  it("activé sans valeur enregistrée pour ces figures, désactivé pour les autres, la valeur explicite l'emporte", () => {
    expect(targetProjectionOn({ lineType: "doubleBottom" })).toBe(true);
    expect(targetProjectionOn({ lineType: "tripleBottom" })).toBe(true);
    expect(targetProjectionOn({ lineType: "doubleBottom", targetProjection: false })).toBe(false);
    expect(targetProjectionOn({ lineType: "headShoulders" })).toBe(true);
    expect(targetProjectionOn({ lineType: "headShoulders", targetProjection: false })).toBe(false);
  });
});

describe("tag des probabilités toujours entier et sans chevauchement", () => {
  const ODDS = "Sortie baissière 44 % · haussière 56 %";
  const overlap = (a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }) =>
    a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

  it.each([1000, 150, 135])("panneau de %i px de haut : tag entier, à 6 px des bords, sans toucher les tags des points", (height) => {
    const { pills } = renderAll(doubleBottom, height);
    const odds = pills.find((p) => p.text === ODDS)!;
    expect(odds).toBeDefined();
    expect(odds.x).toBeGreaterThanOrEqual(6);
    expect(odds.y).toBeGreaterThanOrEqual(6);
    expect(odds.x + odds.w).toBeLessThanOrEqual(500 - 6);
    expect(odds.y + odds.h).toBeLessThanOrEqual(height - 6);
    for (const other of pills.filter((p) => p !== odds)) expect(overlap(odds, other)).toBe(false);
  });

  it("sans place sous les creux (bord bas), le tag passe de l'autre côté de la figure", () => {
    const { pills } = renderAll(shifted, 150);
    const odds = pills.find((p) => p.text === ODDS)!;
    // Points de y = 80 à 125 ; le côté voulu (y = 175) sort du panneau : le tag passe de l'autre côté, avant y = 80.
    expect(odds.y + odds.h).toBeLessThan(80);
    expect(odds.y).toBeGreaterThanOrEqual(6);
  });
});

describe("tags des points toujours entiers dans le panneau, sans chevauchement", () => {
  const overlap = (a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }) =>
    a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

  it("sommet collé au bord haut (comme « Tête ») : son tag passe sous le point, entier, à 6 px du bord", () => {
    // Échelle des prix à l'endroit, panneau de 200 px : sommets aux prix 196 et 194, soit y = 4 et 6 à l'écran.
    const doubleTop: Partial<TrendLineDrawing> = {
      ...shifted,
      y1: 140,
      y2: 196,
      extraPoints: [
        { x: day(32), y: 160 },
        { x: day(38), y: 194 },
        { x: day(44), y: 138 },
      ],
      exitOddsHidden: true,
    };
    const { pills } = renderAll(doubleTop, 200, true);
    expect(pills.map((p) => p.text)).toEqual(["Sommet 1", "Creux", "Sommet 2"]);
    for (const p of pills) {
      expect(p.y).toBeGreaterThanOrEqual(6);
      expect(p.y + p.h).toBeLessThanOrEqual(200 - 6);
    }
    // Décalés sous leur point, vers l'intérieur de la figure, plutôt que coupés.
    expect(pills[0]!.y + pills[0]!.h / 2).toBe(4 + 18);
    expect(pills[2]!.y + pills[2]!.h / 2).toBe(6 + 18);
    // « Creux » (prix 160, y = 40) garde sa place habituelle, sous le point.
    expect(pills[1]!.y + pills[1]!.h / 2).toBe(40 + 18);
    for (let i = 0; i < pills.length; i++) for (let j = i + 1; j < pills.length; j++) expect(overlap(pills[i]!, pills[j]!)).toBe(false);
  });

  it("figure collée au bord gauche : les tags sont ramenés à 6 px du bord", () => {
    const { pills } = renderAll({ ...doubleBottom, exitOddsHidden: true });
    for (const p of pills) expect(p.x).toBeGreaterThanOrEqual(6);
  });
});
