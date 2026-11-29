import { describe, expect, it } from "vitest";
import { contrastRatio } from "../../forms/themedColor";
import { PILL_FILL_MIN_CONTRAST, PILL_TEXT_MIN_CONTRAST, bestTextOn, pillPalette, strokeNeedsHalo } from "./pillPalette";

describe("pillPalette : texte lisible sur les tags des figures", () => {
  it("figure blanche sur graphique clair : tag assombri, texte à 4,5:1 au moins (le bug : blanc sur blanc)", () => {
    const p = pillPalette("#ffffff", "#ffffff", "#ffffff");
    expect(contrastRatio(p.fill, "#ffffff")).toBeGreaterThanOrEqual(PILL_FILL_MIN_CONTRAST);
    expect(p.text).not.toBe("#ffffff");
    expect(contrastRatio(p.text, p.fill)).toBeGreaterThanOrEqual(PILL_TEXT_MIN_CONTRAST);
  });

  it("figure noire sur graphique sombre : tag éclairci, texte lisible", () => {
    const p = pillPalette("#000000", "#101418", "#101418");
    expect(contrastRatio(p.fill, "#101418")).toBeGreaterThanOrEqual(PILL_FILL_MIN_CONTRAST);
    expect(contrastRatio(p.text, p.fill)).toBeGreaterThanOrEqual(PILL_TEXT_MIN_CONTRAST);
  });

  it("garde la couleur et le texte demandés quand ils sont déjà lisibles", () => {
    expect(pillPalette("#3366cc", "#ffffff", "#ffffff")).toEqual({ fill: "#3366cc", alpha: 1, text: "#ffffff" });
  });

  it("texte demandé trop peu contrasté (blanc sur vert vif) : noir à la place", () => {
    const p = pillPalette("#00aa00", "#ffffff", "#ffffff");
    expect(p.fill).toBe("#00aa00");
    expect(p.text).toBe("#000000");
  });

  it("tient compte de l'opacité du tag sur le fond du graphique", () => {
    // Bleu nuit à 20 % sur blanc : le fond peint est presque blanc, le texte doit être sombre.
    const p = pillPalette("#000080", "#ffffff", "#ffffff", 0.2);
    expect(p.text).toBe("#000000");
    // Même couleur opaque : texte blanc.
    expect(pillPalette("#000080", "#ffffff", "#ffffff").text).toBe("#ffffff");
    // Opacité écrite dans la couleur elle-même (#rrggbbaa).
    expect(pillPalette("#00008033", "#ffffff", "#ffffff").text).toBe("#000000");
  });

  it("fond du graphique transparent ou inconnu : couleur gardée, texte choisi sur elle", () => {
    expect(pillPalette("#ffffff", "transparent", "#ffffff")).toEqual({ fill: "#ffffff", alpha: 1, text: "#000000" });
    expect(pillPalette("#ffffff", undefined, "#ffffff").text).toBe("#000000");
  });

  it("noir ou blanc atteint toujours 4,5:1, même sur un gris médian", () => {
    for (const bg of ["#777777", "#808080", "#959595", "#ff0000", "#00ff00", "#0000ff", "#ffff00"]) {
      expect(contrastRatio(bestTextOn(bg), bg)).toBeGreaterThanOrEqual(PILL_TEXT_MIN_CONTRAST);
    }
  });
});

describe("strokeNeedsHalo", () => {
  it("trait blanc sur graphique clair : ombre ; trait coloré : rien", () => {
    expect(strokeNeedsHalo("#ffffff", "#ffffff")).toBe(true);
    expect(strokeNeedsHalo("#f4f4f4", "#ffffff")).toBe(true);
    expect(strokeNeedsHalo("#3366cc", "#ffffff")).toBe(false);
    expect(strokeNeedsHalo("#ffffff", "#101418")).toBe(false);
    expect(strokeNeedsHalo("#ffffff", "transparent")).toBe(false);
  });
});
