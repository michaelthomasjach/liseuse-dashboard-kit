import { describe, expect, it } from "vitest";
import type { RenderCandlestickChartParams } from "../interfaces/RenderCandlestickChartParams.interface";
import type { ChartCanvasStyle } from "../interfaces/ChartCanvasStyle.interface";
import type { TrendLineDrawing } from "../interfaces/TrendLineDrawing.interface";
import { drawHeadShouldersDrawings } from "./drawHeadShoulders";

/** Contexte 2D minimal : relève chaque tag arrondi (roundRect puis le texte écrit dedans). */
function pillRecorder() {
  const pills: { text: string; x: number; y: number; w: number; h: number }[] = [];
  let pending: { x: number; y: number; w: number; h: number } | null = null;
  const noop = () => {};
  const ctx = {
    font: "", fillStyle: "", strokeStyle: "", globalAlpha: 1, lineWidth: 1, lineJoin: "", textAlign: "", textBaseline: "",
    save: noop, restore: noop, setLineDash: noop, beginPath: noop, moveTo: noop, lineTo: noop, arc: noop, closePath: noop, stroke: noop, fill: noop,
    measureText: (t: string) => ({ width: t.length * 6 }),
    roundRect(x: number, y: number, w: number, h: number) {
      pending = { x, y, w, h };
    },
    fillText(text: string) {
      if (pending) pills.push({ text, ...pending });
      pending = null;
    },
  };
  return { ctx: ctx as unknown as CanvasRenderingContext2D, pills };
}

const day = (i: number) => new Date(Date.UTC(2026, 0, 1 + i));
const style = { colorDown: "#d00", colorUp: "#0a0", colorMuted: "#888", colorAccent: "#36c", colorBg: "#fff", fontFamily: "sans-serif" } as unknown as ChartCanvasStyle;

/** ETE (sommet) à l'échelle des prix à l'endroit (y écran = hauteur − prix), points espacés de 60 px. */
function render(headPrice: number, height = 300) {
  const { ctx, pills } = pillRecorder();
  const dr = {
    id: "hs",
    lineType: "headShoulders",
    x1: day(0), y1: 200,
    x2: day(6), y2: 240,
    extraPoints: [
      { x: day(12), y: 210 }, { x: day(18), y: headPrice }, { x: day(24), y: 211 }, { x: day(30), y: 240 }, { x: day(36), y: 190 },
    ],
    exitOddsHidden: true,
  } as TrendLineDrawing;
  const params = {
    visibleDrawings: [dr],
    hoveredDrawingId: null,
    zoomedXScale: (i: number) => 20 + i * 10,
    zoomedPriceScale: (p: number) => height - p,
    indexForDate: (d: Date) => Math.round((d.getTime() - day(0).getTime()) / 86_400_000),
    dims: { boundedWidth: 600 },
    priceHeight: height,
    data: [],
  } as unknown as RenderCandlestickChartParams;
  drawHeadShouldersDrawings(ctx, params, style);
  return pills;
}

const overlap = (a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }) =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

describe("ETE : tags des points toujours entiers, sans chevauchement", () => {
  it("avec la place, chaque tag reste 26 px au-dessus de son sommet", () => {
    const pills = render(250);
    expect(pills.map((p) => p.text)).toEqual(["Épaule gauche", "Tête", "Épaule droite"]);
    expect(pills[1]!.y + pills[1]!.h / 2).toBe(300 - 250 - 26);
    expect(pills[0]!.y + pills[0]!.h / 2).toBe(300 - 240 - 26);
  });

  it("tête collée au bord haut : « Tête » passe sous la tête, entière, à 6 px au moins du bord", () => {
    const pills = render(296);
    const tete = pills.find((p) => p.text === "Tête")!;
    expect(tete.y).toBeGreaterThanOrEqual(6);
    expect(tete.y + tete.h / 2).toBe(300 - 296 + 18);
    for (let i = 0; i < pills.length; i++) for (let j = i + 1; j < pills.length; j++) expect(overlap(pills[i]!, pills[j]!)).toBe(false);
  });
});
