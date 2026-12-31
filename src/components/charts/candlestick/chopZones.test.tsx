import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { scaleLinear } from "d3";
import type { Indicator } from "./interfaces/Indicator.interface";
import type { ChartCanvasStyle } from "./interfaces/ChartCanvasStyle.interface";
import { chopZoneLabel, chopZonesEnabled, layoutChopZoneTexts, patchChopZoneText, resolveChopZoneText } from "./chopZones";
import { crispLineY, paneLevelLines } from "./paneLevelLines";
import { drawOwnPaneIndicatorSeries } from "./render/drawOwnPaneIndicatorSeries";
import { IndicatorSettingsInputs, IndicatorSettingsStyle } from "./components/IndicatorSettingsFields";
import { indicatorHelpPage } from "./indicatorHelp";
import { LqThemeProvider } from "../../../theme/ThemeProvider";
import type { ReactNode } from "react";

const themed = (node: ReactNode) => renderToStaticMarkup(<LqThemeProvider>{node}</LqThemeProvider>);

// Zones de lecture du CHOP : lignes à 61,8 / 38,2 et texte de chaque zone, activées par défaut (même sur un CHOP
// enregistré avant l'option, qui n'a pas le champ `chopZones`).

const chop: Indicator = { id: "c", kind: "chop", period: 14 };
const measure = (t: string) => t.length * 6;
const scale = scaleLinear().domain([0, 100]).range([200, 0]);

function fakeCtx() {
  const texts: { text: string; x: number; y: number; align: string; baseline: string; font: string; fill: string }[] = [];
  const lines: { y: number; dash: number[]; stroke: string; width: number }[] = [];
  let dash: number[] = [];
  let lastY = 0;
  const ctx = {
    font: "",
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 1,
    textAlign: "left",
    textBaseline: "alphabetic",
    globalAlpha: 1,
    save() {},
    restore() {},
    beginPath() {},
    moveTo(_x: number, y: number) {
      lastY = y;
    },
    lineTo() {},
    stroke() {
      lines.push({ y: lastY, dash, stroke: ctx.strokeStyle, width: ctx.lineWidth });
    },
    setLineDash(d: number[]) {
      dash = d;
    },
    measureText: (t: string) => ({ width: measure(t) }),
    strokeText() {},
    fillText(text: string, x: number, y: number) {
      texts.push({ text, x, y, align: ctx.textAlign, baseline: ctx.textBaseline, font: ctx.font, fill: ctx.fillStyle });
    },
  };
  return { ctx: ctx as unknown as CanvasRenderingContext2D, texts, lines };
}

const style = { colorText: "#111111", colorMuted: "#787b86", colorGrid: "#cccccc", fontFamily: "sans-serif", isEink: false } as ChartCanvasStyle;

function draw(ind: Indicator) {
  const f = fakeCtx();
  drawOwnPaneIndicatorSeries(f.ctx, ind, [{ i: 0, value: 50 }, { i: 1, value: 40 }], (i) => i * 10, 5, 600, [ind], scale, style);
  return f;
}

describe("zones de lecture du CHOP", () => {
  it("sont activées par défaut, y compris sur un CHOP enregistré sans le champ", () => {
    expect(chopZonesEnabled(chop)).toBe(true);
    expect(chopZonesEnabled({ ...chop, chopZones: false })).toBe(false);
    expect(resolveChopZoneText(chop)).toEqual({ show: true, size: 11, color: null, align: "center", vAlign: "middle", bold: false });
    expect(paneLevelLines(chop).map((l) => [l.key, l.value])).toEqual([
      ["chopUpper", 61.8],
      ["chopLower", 38.2],
    ]);
    expect(paneLevelLines({ ...chop, chopZones: false })).toEqual([]);
  });

  it("dessinent les deux lignes et les trois textes dans leurs zones", () => {
    const { texts, lines } = draw(chop);
    // Deux lignes de seuil (pointillés, calées sur la grille des pixels) puis la courbe.
    expect(lines.map((l) => l.y)).toEqual([crispLineY(scale(61.8), 1), crispLineY(scale(38.2), 1), scale(50)]);
    expect(texts.map((t) => t.text)).toEqual([
      "Marché indécis (consolidation / range)",
      "Zone de transition, sans verdict net",
      "Marché directionnel (tendance)",
    ]);
    const [choppy, transition, trending] = texts;
    expect(choppy.y).toBeLessThan(scale(61.8));
    expect(transition.y).toBeGreaterThan(scale(61.8));
    expect(transition.y).toBeLessThan(scale(38.2));
    expect(trending.y).toBeGreaterThan(scale(38.2));
    expect(texts.every((t) => t.align === "center" && t.x === 300 && t.fill === "#787b86")).toBe(true);
  });

  it("n'en dessinent aucun une fois l'option décochée", () => {
    const { texts, lines } = draw({ ...chop, chopZones: false });
    expect(texts).toEqual([]);
    expect(lines).toHaveLength(1); // la courbe seule
  });

  it("appliquent les réglages : seuils, texte masqué, taille, couleur, position, gras", () => {
    const ind: Indicator = {
      ...chop,
      chopUpperThreshold: 70,
      chopLowerThreshold: 30,
      chopZoneText: { size: 14, color: "#ff000080", align: "right", vAlign: "top", bold: true },
    };
    const { texts } = draw(ind);
    expect(texts).toHaveLength(3);
    expect(texts[1].y).toBe(scale(70) + 4);
    expect(texts.every((t) => t.align === "right" && t.x === 592 && t.baseline === "top" && t.fill === "#ff000080" && t.font.startsWith("600 14px"))).toBe(true);
    expect(draw({ ...chop, chopZoneText: { show: false } }).texts).toEqual([]);
    expect(draw({ ...chop, levelLines: { chopUpper: { show: false } } }).lines).toHaveLength(2);
  });

  it("n'écrivent pas un texte dans une zone hors du panneau ou trop étroite", () => {
    const fitted = scaleLinear().domain([45, 70]).range([100, 0]);
    const boxes = layoutChopZoneTexts({ ind: chop, yOf: fitted, top: 0, bottom: 100, width: 600, lineHeight: 13, measure });
    // La zone directionnelle (sous 38,2) n'est pas visible.
    expect(boxes.map((b) => b.key)).toEqual(["choppy", "transition"]);
    expect(layoutChopZoneTexts({ ind: chop, yOf: scale, top: 0, bottom: 200, width: 100, lineHeight: 13, measure })).toEqual([]);
    // Calé à gauche, le texte du haut passe sous l'en-tête du panneau.
    const left = layoutChopZoneTexts({ ind: { ...chop, chopZoneText: { align: "left", vAlign: "top" } }, yOf: scale, top: 0, bottom: 200, width: 600, lineHeight: 13, measure, headerHeight: 22 });
    expect(left[0]).toMatchObject({ key: "choppy", x: 8, y: 26 });
  });

  it("traduisent les textes et nettoient les réglages remis par défaut", () => {
    expect(chopZoneLabel("choppy", "en")).toBe("Choppy market (consolidation / range)");
    expect(chopZoneLabel("trending", "es")).toBe("Mercado direccional (tendencia)");
    expect(patchChopZoneText({ ...chop, chopZoneText: { size: 14 } }, { size: undefined })).toEqual({ chopZoneText: undefined });
  });

  it("se règlent dans la fenêtre des paramètres et sont documentées dans l'aide", () => {
    const noop = () => {};
    const inputs = themed(<IndicatorSettingsInputs indicatorDraft={chop} setIndicatorDraft={noop} indicators={[chop]} />);
    expect(inputs).toContain("Zones de lecture");
    const styleTab = themed(<IndicatorSettingsStyle indicatorDraft={chop} setIndicatorDraft={noop} indicators={[chop]} />);
    expect(styleTab).toContain("Seuil haut, marché indécis (61.8)");
    expect(styleTab).toContain("Textes des zones");
    expect(styleTab).toContain("Position horizontale");
    const off = themed(<IndicatorSettingsStyle indicatorDraft={{ ...chop, chopZones: false }} setIndicatorDraft={noop} indicators={[chop]} />);
    expect(off).not.toContain("Textes des zones");
    const labels = indicatorHelpPage("chop")!.params.map((p) => p.label);
    expect(labels).toEqual(expect.arrayContaining(["Zones de lecture : lignes aux seuils et texte de chaque zone", "Textes des zones", "Taille du texte", "Position horizontale"]));
  });
});
