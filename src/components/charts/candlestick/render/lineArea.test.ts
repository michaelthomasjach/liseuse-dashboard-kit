import { describe, expect, it } from "vitest";
import type { RenderCandlestickChartParams } from "../interfaces/RenderCandlestickChartParams.interface";
import type { ChartCanvasStyle } from "../interfaces/ChartCanvasStyle.interface";
import type { ChartStyleSettings } from "../chartStyle";
import { drawCloseLine, DEFAULT_LINE_AREA_ALPHA } from "./lineArea";
import { drawExtraChartMode } from "./drawExtraChartModes";
import { applyChartStyle } from "./readChartCanvasStyle";
import { stabilizeParams } from "../hooks/stableParams";

/* ------------------------------------------------------------------------------------------------------------------
 * Petit canevas logiciel : assez de l'API 2D pour peindre les remplissages (chemins de segments, règle « nonzero »,
 * couleurs CSS simples, dégradé linéaire vertical, globalAlpha, save / restore) et relire les pixels. jsdom n'a pas de
 * canevas : c'est ce qui permet de vérifier ici que l'aire est bien PEINTE sous la courbe, et visible.
 * ---------------------------------------------------------------------------------------------------------------- */
type Rgba = [number, number, number, number];

function parseCss(c: string): Rgba {
  const s = c.trim();
  let m = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(s);
  if (m) return [parseInt(m[1] + m[1], 16), parseInt(m[2] + m[2], 16), parseInt(m[3] + m[3], 16), 1];
  m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})?$/i.exec(s);
  if (m) return [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16), m[4] ? parseInt(m[4], 16) / 255 : 1];
  m = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:[\s,/]+([\d.]+))?\s*\)$/i.exec(s);
  if (m) return [Number(m[1]), Number(m[2]), Number(m[3]), m[4] !== undefined ? Number(m[4]) : 1];
  throw new Error(`couleur non lue par le canevas de test : ${c}`);
}

class FakeGradient {
  stops: [number, Rgba][] = [];
  constructor(readonly y0: number, readonly y1: number) {}
  addColorStop(offset: number, color: string) {
    this.stops.push([offset, parseCss(color)]);
  }
  at(y: number): Rgba {
    const t = Math.min(1, Math.max(0, (y - this.y0) / (this.y1 - this.y0 || 1)));
    const s = [...this.stops].sort((a, b) => a[0] - b[0]);
    if (t <= s[0][0]) return s[0][1];
    for (let k = 1; k < s.length; k++) {
      if (t <= s[k][0]) {
        const u = (t - s[k - 1][0]) / (s[k][0] - s[k - 1][0] || 1);
        return s[k - 1][1].map((v, j) => v + (s[k][1][j] - v) * u) as Rgba;
      }
    }
    return s[s.length - 1][1];
  }
}

class RasterCanvas {
  /** Pixels RGBA (alpha 0–1), fond transparent. */
  readonly px: Float64Array;
  private path: { x: number; y: number }[][] = [];
  private state = { fillStyle: "#000000" as string | FakeGradient, globalAlpha: 1 };
  private stack: (typeof this.state)[] = [];
  strokeStyle: unknown = "#000";
  lineWidth = 1;
  constructor(readonly w: number, readonly h: number) {
    this.px = new Float64Array(w * h * 4);
  }
  get fillStyle() {
    return this.state.fillStyle;
  }
  set fillStyle(v: string | FakeGradient) {
    this.state.fillStyle = v;
  }
  get globalAlpha() {
    return this.state.globalAlpha;
  }
  set globalAlpha(v: number) {
    this.state.globalAlpha = v;
  }
  save() {
    this.stack.push({ ...this.state });
  }
  restore() {
    const s = this.stack.pop();
    if (s) this.state = s;
  }
  beginPath() {
    this.path = [];
  }
  moveTo(x: number, y: number) {
    this.path.push([{ x, y }]);
  }
  lineTo(x: number, y: number) {
    // Comme un vrai canevas : un point non fini est ignoré.
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    if (this.path.length === 0) this.path.push([]);
    this.path[this.path.length - 1].push({ x, y });
  }
  closePath() {}
  arc() {}
  setLineDash() {}
  stroke() {}
  createLinearGradient(_x0: number, y0: number, _x1: number, y1: number) {
    for (const v of [_x0, y0, _x1, y1]) if (!Number.isFinite(v)) throw new TypeError("non-finite gradient");
    return new FakeGradient(y0, y1);
  }
  fill() {
    const { fillStyle, globalAlpha } = this.state;
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        const cx = x + 0.5;
        const cy = y + 0.5;
        let winding = 0;
        for (const sub of this.path) {
          for (let k = 0; k < sub.length; k++) {
            const a = sub[k];
            const b = sub[(k + 1) % sub.length];
            if (a.y <= cy && b.y > cy && (b.x - a.x) * (cy - a.y) - (cx - a.x) * (b.y - a.y) > 0) winding++;
            else if (a.y > cy && b.y <= cy && (b.x - a.x) * (cy - a.y) - (cx - a.x) * (b.y - a.y) < 0) winding--;
          }
        }
        if (winding === 0) continue;
        const [r, g, b, a0] = typeof fillStyle === "string" ? parseCss(fillStyle) : fillStyle.at(cy);
        const a = a0 * globalAlpha;
        const i = (y * this.w + x) * 4;
        const da = this.px[i + 3];
        const oa = a + da * (1 - a);
        if (oa > 0) {
          this.px[i] = (r * a + this.px[i] * da * (1 - a)) / oa;
          this.px[i + 1] = (g * a + this.px[i + 1] * da * (1 - a)) / oa;
          this.px[i + 2] = (b * a + this.px[i + 2] * da * (1 - a)) / oa;
        }
        this.px[i + 3] = oa;
      }
    }
  }
  /** Le pixel (x, y) posé sur un fond opaque `bg` : ce que l'œil voit. */
  over(x: number, y: number, bg: Rgba): Rgba {
    const i = (Math.floor(y) * this.w + Math.floor(x)) * 4;
    const a = this.px[i + 3];
    return [0, 1, 2].map((j) => this.px[i + j] * a + bg[j] * (1 - a)).concat(1) as Rgba;
  }
  alpha(x: number, y: number): number {
    return this.px[(Math.floor(y) * this.w + Math.floor(x)) * 4 + 3];
  }
}

/* ------------------------------------------------------------------------------------------------------------------ */

const W = 120;
const H = 80;
/** Cours bas au milieu, hauts aux bords : sous le point du milieu (x ≈ 60), y > 50 est sous la courbe, y < 40 au-dessus. */
const CLOSES = [70, 60, 50, 40, 30, 30, 40, 50, 60, 70];
const visible = CLOSES.map((close, i) => ({ d: { date: new Date(Date.UTC(2026, 0, 1 + i)), open: close, high: close, low: close, close, volume: 1 }, i }));

const MODES = {
  day: { bg: [255, 255, 255, 1] as Rgba, line: "#131722" },
  night: { bg: [18, 18, 18, 1] as Rgba, line: "#f5f5f5" },
};

function params(mode: string): RenderCandlestickChartParams {
  return {
    chartDisplayMode: mode,
    visible,
    zoomedXScale: (i: number) => 6 + i * 12,
    zoomedPriceScale: (p: number) => H - p,
    candleWidth: 8,
    priceHeight: H,
  } as unknown as RenderCandlestickChartParams;
}

function canvasStyle(day: keyof typeof MODES, chartStyle: ChartStyleSettings): ChartCanvasStyle {
  const base = {
    colorUp: "#26a69a", colorDown: "#ef5350", colorCandleUp: "#26a69a", colorCandleDown: "#ef5350", colorBg: day === "day" ? "#ffffff" : "#121212",
    colorText: MODES[day].line, colorMuted: "#888888", colorAccent: MODES[day].line, colorGrid: "#cccccc", fontFamily: "sans-serif", isEink: false,
    wickWidth: 1, gridWidth: 1, gridDash: [], volumeOpacity: 0.5,
  } as unknown as ChartCanvasStyle;
  // Le même chemin que le rendu réel : les réglages (dont les interrupteurs « Aire ») passent par applyChartStyle.
  return applyChartStyle(base, chartStyle);
}

/** Le type de graphique peint avec son interrupteur « Aire » allumé ou non. */
function paint(mode: "line" | "lineMarkers" | "stepLine", day: keyof typeof MODES, area: boolean): RasterCanvas {
  const flag = mode === "line" ? "lineFill" : mode === "lineMarkers" ? "lineMarkersArea" : "stepLineArea";
  const style = canvasStyle(day, area ? { [flag]: true } : {});
  const canvas = new RasterCanvas(W, H);
  const ctx = canvas as unknown as CanvasRenderingContext2D;
  if (mode === "line") drawCloseLine(ctx, params(mode), style, visible as unknown as RenderCandlestickChartParams["visible"]);
  else drawExtraChartMode(ctx, params(mode), style);
  return canvas;
}

const luminance = ([r, g, b]: Rgba) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

describe("Aire sous la courbe (interrupteur « Aire » du menu des types de graphique)", () => {
  for (const mode of ["line", "lineMarkers", "stepLine"] as const) {
    for (const day of ["day", "night"] as const) {
      it(`${mode}, ${day === "day" ? "jour" : "nuit"} : peinte sous la courbe et visible quand l'interrupteur est allumé`, () => {
        const c = paint(mode, day, true);
        // Sous la courbe (au milieu, la courbe est à y = 50 ; la toile descend à 80) : l'aire est là.
        expect(c.alpha(66, 70)).toBeGreaterThanOrEqual(DEFAULT_LINE_AREA_ALPHA - 0.01);
        // Et elle se voit sur la toile : au moins 40 niveaux de luminance d'écart avec le fond (l'ancienne aire à 8 %
        // n'en donnait que ~19 : invisible sur la toile translucide du mode nuit).
        const bg = MODES[day].bg;
        expect(Math.abs(luminance(c.over(66, 70, bg)) - luminance(bg))).toBeGreaterThanOrEqual(40);
        // Au-dessus de la courbe : rien.
        expect(c.alpha(66, 20)).toBe(0);
      });

      it(`${mode}, ${day === "day" ? "jour" : "nuit"} : aucune aire quand l'interrupteur est éteint`, () => {
        const c = paint(mode, day, false);
        expect(c.alpha(66, 70)).toBe(0);
        expect(c.alpha(20, 75)).toBe(0);
      });
    }
  }

  it("une couleur d'aire choisie l'emporte (opacité comprise)", () => {
    const style = canvasStyle("night", { lineFill: true, lineFillColor: "#ff000080" });
    const c = new RasterCanvas(W, H);
    drawCloseLine(c as unknown as CanvasRenderingContext2D, params("line"), style, visible as unknown as RenderCandlestickChartParams["visible"]);
    expect(c.alpha(66, 70)).toBeCloseTo(128 / 255, 2);
    expect(c.over(66, 70, [0, 0, 0, 1])[0]).toBeGreaterThan(120);
  });

  it("dégradé : du haut de la courbe au bas du panneau, sans planter sur un cours manquant", () => {
    const withGap = visible.map((v, k) => (k === 3 ? { ...v, d: { ...v.d, close: Number.NaN } } : v));
    const style = canvasStyle("night", { lineFill: true, lineFillGradient: true });
    const c = new RasterCanvas(W, H);
    expect(() => drawCloseLine(c as unknown as CanvasRenderingContext2D, params("line"), style, withGap as unknown as RenderCandlestickChartParams["visible"])).not.toThrow();
    // Plus opaque près de la courbe qu'en bas du panneau.
    expect(c.alpha(66, 52)).toBeGreaterThan(c.alpha(66, 78));
    expect(c.alpha(66, 52)).toBeGreaterThan(0.1);
  });

  it("basculer l'interrupteur change les paramètres du dessin : le canevas est repeint", () => {
    const off = { chartStyle: {} as ChartStyleSettings, chartDisplayMode: "line" };
    const on = { chartStyle: { lineFill: true } as ChartStyleSettings, chartDisplayMode: "line" };
    const first = stabilizeParams(off, null);
    const second = stabilizeParams(on, first);
    expect(second).not.toBe(first);
    expect(second.chartStyle).not.toBe(first.chartStyle);
    const third = stabilizeParams({ chartStyle: {} as ChartStyleSettings, chartDisplayMode: "line" }, second);
    expect(third).not.toBe(second);
    for (const [flag, read] of [
      ["lineFill", (s: ChartCanvasStyle) => s.chartTypes?.line.fill],
      ["lineMarkersArea", (s: ChartCanvasStyle) => s.chartTypes?.lineMarkers?.area],
      ["stepLineArea", (s: ChartCanvasStyle) => s.chartTypes?.stepLine?.area],
    ] as const) {
      expect(read(canvasStyle("day", { [flag]: true }))).toBe(true);
      expect(read(canvasStyle("day", { countdown: false }))).toBeFalsy();
    }
  });
});
