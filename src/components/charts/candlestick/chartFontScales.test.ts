import { describe, expect, it } from "vitest";
import { effectiveFontScales, fontScaleCssVars, NO_FONT_SCALE, resolveFontScales, setFontScale } from "./chartFontScales";
import { setCanvasTextScale, textPx } from "./render/canvasTextScale";

describe("taille du texte du graphique", () => {
  it("rien de réglé : facteurs à 1, aucune variable CSS", () => {
    expect(resolveFontScales(undefined, "desktop")).toBe(NO_FONT_SCALE);
    expect(fontScaleCssVars(NO_FONT_SCALE)).toEqual({});
  });

  it("chaque appareil n'applique que ses propres réglages", () => {
    const fs = setFontScale(undefined, "mobile", "all", 150);
    expect(resolveFontScales(fs, "mobile")).toEqual({ axisY: 1.5, axisX: 1.5, chartText: 1.5 });
    expect(resolveFontScales(fs, "desktop")).toBe(NO_FONT_SCALE);
  });

  it("un réglage fin l'emporte sur le global ; changer le global efface les réglages fins", () => {
    let fs = setFontScale(undefined, "desktop", "all", 120);
    fs = setFontScale(fs, "desktop", "axisX", 160);
    expect(effectiveFontScales(fs?.desktop)).toEqual({ all: 120, axisY: 120, axisX: 160, chartText: 120 });
    fs = setFontScale(fs, "desktop", "all", 140);
    expect(fs?.desktop).toEqual({ all: 140 });
  });

  it("borne et arrondit au pas ; « Par défaut » retire le réglage, et l'objet vide disparaît", () => {
    let fs = setFontScale(undefined, "desktop", "axisY", 333);
    expect(fs?.desktop?.axisY).toBe(200);
    fs = setFontScale(fs, "desktop", "axisY", 112);
    expect(fs?.desktop?.axisY).toBe(110);
    fs = setFontScale(fs, "desktop", "axisY", undefined);
    expect(fs).toBeUndefined();
    expect(setFontScale({ mobile: { all: 130 } }, "mobile", "all", 100)).toBeUndefined();
  });

  it("le canvas suit le facteur posé au début du dessin", () => {
    setCanvasTextScale(1.5);
    expect(textPx(10)).toBe(15);
    setCanvasTextScale(undefined);
    expect(textPx(10)).toBe(10);
  });
});
