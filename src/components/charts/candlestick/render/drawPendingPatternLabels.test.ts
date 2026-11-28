import { describe, expect, it } from "vitest";
import type { DataPoint } from "../interfaces/DataPoint.interface";
import { drawPendingPatternLabels } from "./drawPendingPatternLabels";

/** Contexte 2D minimal : relève le texte et la position de chaque tag arrondi (roundRect puis fillText). */
function pillRecorder() {
  const pills: { text: string; x: number; y: number; h: number; r: number }[] = [];
  const ctx = {
    font: "",
    fillStyle: "",
    textAlign: "",
    textBaseline: "",
    save() {},
    restore() {},
    beginPath() {},
    fill() {},
    measureText: (t: string) => ({ width: t.length * 6 }),
    roundRect(x: number, y: number, _w: number, h: number, r: number) {
      pills.push({ text: "", x, y, h, r });
    },
    fillText(t: string) {
      pills[pills.length - 1]!.text = t;
    },
  };
  return { ctx: ctx as unknown as CanvasRenderingContext2D, pills };
}

const day = (i: number) => new Date(Date.UTC(2026, 0, 1 + i));
const toScreen = (p: DataPoint) => ({ x: Math.round((p.x.getTime() - day(0).getTime()) / 86_400_000) * 10, y: 300 - p.y });
const render = (tool: "headShoulders" | "doubleBottom" | "tripleBottom", placed: DataPoint[], style: { patternLabelsHidden?: boolean } | null = null) => {
  const { ctx, pills } = pillRecorder();
  drawPendingPatternLabels(ctx, tool, placed, toScreen, style, "#36c", "#fff", "sans-serif");
  return pills;
};

describe("aperçu d'une figure en cours de tracé : tags des points au fil des clics", () => {
  it("ETE après 2 clics : « Épaule gauche » sur le point 2 (le pointeur, point 3, n'a pas de nom)", () => {
    const pills = render("headShoulders", [{ x: day(0), y: 100 }, { x: day(2), y: 120 }, { x: day(3), y: 110 }]);
    expect(pills.map((p) => p.text)).toEqual(["Épaule gauche"]);
    // Même tag arrondi que la figure terminée : rayon = moitié de la hauteur, 26 px au-dessus du point.
    expect(pills[0]!.r).toBe(pills[0]!.h / 2);
    expect(pills[0]!.y + pills[0]!.h / 2).toBe(300 - 120 - 26);
  });

  it("ETE : « Tête » apparaît dès que le pointeur arrive au point 4", () => {
    const placed = [100, 120, 105, 130].map((y, i) => ({ x: day(i * 2), y }));
    expect(render("headShoulders", placed).map((p) => p.text)).toEqual(["Épaule gauche", "Tête"]);
  });

  it("double creux après 2 clics : « Creux 1 » sous le creux, puis « Sommet » au troisième point", () => {
    const two = render("doubleBottom", [{ x: day(0), y: 120 }, { x: day(2), y: 100 }]);
    expect(two.map((p) => p.text)).toEqual(["Creux 1"]);
    expect(two[0]!.y + two[0]!.h / 2).toBe(300 - 100 + 18);
    const three = render("doubleBottom", [{ x: day(0), y: 120 }, { x: day(2), y: 100 }, { x: day(4), y: 115 }]);
    expect(three.map((p) => p.text)).toEqual(["Creux 1", "Sommet"]);
  });

  it("triple sommet (tracé à l'envers) : « Sommet 1 », « Creux 1 », « Sommet 2 »", () => {
    const placed = [80, 130, 100, 131].map((y, i) => ({ x: day(i * 2), y }));
    expect(render("tripleBottom", placed).map((p) => p.text)).toEqual(["Sommet 1", "Creux 1", "Sommet 2"]);
  });

  it("étiquettes masquées dans les réglages par défaut de l'outil : aucun tag pendant le tracé", () => {
    expect(render("headShoulders", [{ x: day(0), y: 100 }, { x: day(2), y: 120 }], { patternLabelsHidden: true })).toHaveLength(0);
  });
});
