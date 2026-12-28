import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import type { Indicator } from "./interfaces/Indicator.interface";
import {
  PANE_LEVEL_LINE_THEME_ALPHA,
  PANE_MIDLINE_THEME_ALPHA,
  crispLineY,
  isPaneMidline,
  paneLevelLineDash,
  paneLevelLineThemeAlpha,
  paneLevelLineThemeColor,
  paneLevelLines,
  patchPaneLevelLine,
  resolvePaneLevelLine,
} from "./paneLevelLines";
import { RSI_LEVEL_COLOR } from "./indicatorCatalog";
import { blendColors, contrastRatio } from "../../forms/themedColor";
import { scaleLinear } from "d3";
import type { ChartCanvasStyle } from "./interfaces/ChartCanvasStyle.interface";
import { drawOwnPaneIndicatorSeries } from "./render/drawOwnPaneIndicatorSeries";

const rsi: Indicator = { id: "r", kind: "rsi", period: 14 };
const macd: Indicator = { id: "m", kind: "macd", period: 0 };

describe("paneLevelLines", () => {
  it("liste les lignes de chaque oscillateur", () => {
    expect(paneLevelLines({ ...rsi, rsiOverbought: 80 }).map((l) => [l.key, l.value])).toEqual([
      ["rsiUpper", 80],
      ["rsiLower", 30],
      ["rsiMiddle", 50],
    ]);
    expect(paneLevelLines(macd).map((l) => l.key)).toEqual(["macdZero"]);
    expect(paneLevelLines({ id: "c", kind: "correlation", period: 20 }).map((l) => l.value)).toEqual([0, 0.7, -0.7]);
    expect(paneLevelLines({ id: "a", kind: "adx", period: 14 }).map((l) => l.value)).toEqual([25]);
    expect(paneLevelLines({ id: "s", kind: "sma", period: 20 })).toEqual([]);
  });

  it("par défaut : 1 px, pointillés [2, 3], seuils du RSI gris, médiane et ligne 0 du MACD affichées dans la couleur du thème", () => {
    expect(resolvePaneLevelLine(rsi, "rsiUpper")).toEqual({ show: true, color: RSI_LEVEL_COLOR, width: 1, lineStyle: "dotted" });
    expect(resolvePaneLevelLine(rsi, "rsiMiddle")).toEqual({ show: true, color: null, width: 1, lineStyle: "dotted" });
    expect(resolvePaneLevelLine(macd, "macdZero")).toEqual({ show: true, color: null, width: 1, lineStyle: "dotted" });
    expect(paneLevelLineDash("dotted")).toEqual([2, 3]);
    expect(paneLevelLineDash("solid")).toEqual([]);
  });

  it("lit les anciens champs du RSI", () => {
    const ind: Indicator = { ...rsi, rsiUpperColor: "#ff0000", rsiShowMiddle: false };
    expect(resolvePaneLevelLine(ind, "rsiUpper").color).toBe("#ff0000");
    expect(resolvePaneLevelLine(ind, "rsiMiddle").show).toBe(false);
  });

  it("enregistre épaisseur et style dans levelLines, couleur et médiane du RSI dans leurs champs d'origine", () => {
    let ind: Indicator = rsi;
    ind = { ...ind, ...patchPaneLevelLine(ind, "rsiMiddle", { width: 3, lineStyle: "solid" }) };
    ind = { ...ind, ...patchPaneLevelLine(ind, "rsiMiddle", { color: "#123456" }) };
    ind = { ...ind, ...patchPaneLevelLine(ind, "rsiMiddle", { show: false }) };
    expect(ind.levelLines).toEqual({ rsiMiddle: { width: 3, lineStyle: "solid" } });
    expect(ind.rsiMiddleColor).toBe("#123456");
    expect(ind.rsiShowMiddle).toBe(false);
    expect(resolvePaneLevelLine(ind, "rsiMiddle")).toEqual({ show: false, color: "#123456", width: 3, lineStyle: "solid" });
    ind = { ...ind, ...patchPaneLevelLine(ind, "rsiMiddle", { show: undefined }) };
    expect(resolvePaneLevelLine(ind, "rsiMiddle").show).toBe(true);
  });

  it("masque la ligne neutre du MACD et la rétablit", () => {
    let ind: Indicator = { ...macd, ...patchPaneLevelLine(macd, "macdZero", { show: false, color: "#00ff00" }) };
    expect(resolvePaneLevelLine(ind, "macdZero")).toMatchObject({ show: false, color: "#00ff00" });
    ind = { ...ind, ...patchPaneLevelLine(ind, "macdZero", { show: undefined, color: undefined }) };
    expect(ind.levelLines).toBeUndefined();
  });

  it("garde la couleur de médiane réglée par l'utilisateur", () => {
    expect(resolvePaneLevelLine({ ...rsi, rsiMiddleColor: "#787b8666" }, "rsiMiddle").color).toBe("#787b8666");
    expect(resolvePaneLevelLine({ ...macd, levelLines: { macdZero: { color: "#ff000033" } } }, "macdZero").color).toBe("#ff000033");
  });

  it("distingue les médianes (50 du RSI, 0 du MACD et de la corrélation) des seuils", () => {
    expect(["rsiMiddle", "macdZero", "correlationZero"].every((k) => isPaneMidline(k as never))).toBe(true);
    expect(["rsiUpper", "rsiLower", "chopUpper", "chopLower", "adxThreshold", "correlationUpper", "correlationLower"].some((k) => isPaneMidline(k as never))).toBe(false);
    expect(paneLevelLineThemeAlpha("macdZero")).toBe(PANE_MIDLINE_THEME_ALPHA);
    expect(paneLevelLineThemeAlpha("adxThreshold")).toBe(PANE_LEVEL_LINE_THEME_ALPHA);
  });

  it("cale un trait de 1 px sur un demi-pixel et un trait de 2 px sur un pixel entier", () => {
    expect(crispLineY(40, 1)).toBe(40.5);
    expect(crispLineY(40.7, 1)).toBe(40.5);
    expect(crispLineY(40.7, 2)).toBe(41);
  });

  // La médiane presque transparente (gris à 40 % : 1,6:1, grille du thème : 1,1:1) ne doit pas revenir : dans chaque
  // palette et chaque mode, sur le fond de la page comme sur celui d'un panneau, au moins 3:1 ; les seuils au moins 2:1 et
  // toujours moins marqués que la médiane.
  describe("contraste par défaut avec le fond, dans chaque thème du kit", () => {
    const css = readFileSync(resolve(__dirname, "../../../theme/tokens.css"), "utf8");
    const themes = [...css.matchAll(/\[data-lq-palette="(\w+)"\]\[data-lq-surface="(\w+)"\]\s*\{([^}]*)\}/g)].map((m) => {
      const v = (name: string) => new RegExp(`${name}:\\s*(#[0-9a-fA-F]{3,8})`).exec(m[3])?.[1] ?? "";
      return { name: `${m[1]} ${m[2]}`, bgs: [v("--lq-color-bg"), v("--lq-color-panel")], muted: v("--lq-color-text-muted") };
    });

    it("trouve les quatre thèmes", () => {
      expect(themes.map((t) => t.name).sort()).toEqual(["color dark", "color light", "eink dark", "eink light"]);
    });

    it.each(themes)("$name", ({ bgs, muted }) => {
      for (const bg of bgs) {
        expect(bg).toMatch(/^#/);
        const mid = contrastRatio(blendColors(muted, bg, PANE_MIDLINE_THEME_ALPHA), bg);
        const level = contrastRatio(blendColors(muted, bg, PANE_LEVEL_LINE_THEME_ALPHA), bg);
        expect(mid).toBeGreaterThanOrEqual(3);
        expect(level).toBeGreaterThanOrEqual(2);
        expect(mid).toBeGreaterThan(level);
        // Plus discrète que le texte du thème à pleine opacité.
        expect(mid).toBeLessThan(contrastRatio(muted, bg));
        // Ce que trace le canvas : la même chose, opacité comprise.
        expect(contrastRatio(blendColors(paneLevelLineThemeColor("rsiMiddle", muted, bg)!, bg, 1), bg)).toBeCloseTo(mid, 1);
      }
    });
  });

  it("remonte l'opacité quand le gris atténué du thème est trop pâle, sans dépasser l'opaque", () => {
    const pale = paneLevelLineThemeColor("macdZero", "#a0a0a0", "#ffffff")!;
    expect(contrastRatio(blendColors(pale, "#ffffff", 1), "#ffffff")).toBeGreaterThanOrEqual(2.5);
    expect(paneLevelLineThemeColor("macdZero", "#a0a0a0", "#ffffff")).toBe("#a0a0a0");
    const thin = paneLevelLineThemeColor("macdZero", "rgba(33, 33, 33, 0.62)", "#ffffff")!;
    expect(contrastRatio(blendColors(thin, "#ffffff", 1), "#ffffff")).toBeGreaterThanOrEqual(3);
    expect(paneLevelLineThemeColor("rsiMiddle", "color-mix(in srgb, red 50%, blue)", "#fff")).toBeNull();
  });

  describe("tracé sur le canvas", () => {
    function strokes(ind: Indicator, points: { i: number; value: unknown }[], style: Partial<ChartCanvasStyle>) {
      const out: { y: number; stroke: string; alpha: number; dash: number[] }[] = [];
      let y = 0;
      let dash: number[] = [];
      const ctx = {
        strokeStyle: "",
        fillStyle: "",
        lineWidth: 1,
        globalAlpha: 1,
        save() {},
        restore() {},
        beginPath() {},
        moveTo(_x: number, yy: number) {
          y = yy;
        },
        lineTo() {},
        fillRect() {},
        stroke() {
          out.push({ y, stroke: ctx.strokeStyle, alpha: ctx.globalAlpha, dash });
        },
        setLineDash(d: number[]) {
          dash = d;
        },
      };
      const full = { colorUp: "#0a0", colorDown: "#a00", colorText: "#111111", colorGrid: "#ecedf1", fontFamily: "sans-serif", isEink: false, ...style } as ChartCanvasStyle;
      drawOwnPaneIndicatorSeries(ctx as unknown as CanvasRenderingContext2D, ind, points as never, (i) => i * 10, 5, 600, [ind], scaleLinear().domain([0, 100]).range([200, 0]), full);
      return out;
    }

    it.each([
      ["jour", "#656b78", "#f4f5f7"],
      ["nuit", "#8b93a7", "#0f1420"],
    ])("médiane du RSI et ligne 0 du MACD à au moins 3:1 du fond (%s), en pointillés de 1 px", (_mode, muted, bg) => {
      const style = { colorMuted: muted, colorBg: bg };
      const rsiMid = strokes(rsi, [{ i: 0, value: 40 }, { i: 1, value: 60 }], style).find((l) => l.y === crispLineY(100, 1))!;
      const macdZero = strokes(macd, [{ i: 0, value: { macd: 1, signal: 0.5, histogram: 0.5 } }], style)[0];
      for (const line of [rsiMid, macdZero]) {
        expect(line.dash).toEqual([2, 3]);
        expect(contrastRatio(blendColors(line.stroke, bg, line.alpha), bg)).toBeGreaterThanOrEqual(3);
      }
    });

    it("garde la couleur réglée par l'utilisateur, même pâle", () => {
      const [zero] = strokes({ ...macd, levelLines: { macdZero: { color: "#ff000022" } } }, [{ i: 0, value: { macd: 1, signal: 0.5, histogram: 0.5 } }], { colorMuted: "#656b78", colorBg: "#ffffff" });
      expect(zero.stroke).toBe("#ff000022");
      expect(zero.alpha).toBe(1);
    });
  });
});
