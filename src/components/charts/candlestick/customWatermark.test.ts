import { describe, expect, it } from "vitest";
import {
  compactCustomWatermark,
  customWatermarkMoved,
  customWatermarkShown,
  customWatermarkSummary,
  dataUrlBytes,
  encodeWithinBudget,
  fitWithin,
  isImageFile,
  resetCustomWatermarkPosition,
  resolveCustomWatermark,
} from "./customWatermark";

const fakeUrl = (type: string, bytes: number) => `data:${type};base64,${"A".repeat(Math.ceil((bytes * 4) / 3))}`;

describe("filigrane personnalisé", () => {
  it("applique les défauts et borne les valeurs", () => {
    const r = resolveCustomWatermark({ text: "Mon analyse", textSize: 900, textOpacity: 3, imageSize: 2 });
    expect(r.visible).toBe(false);
    expect(r.textSize).toBe(200);
    expect(r.textOpacity).toBe(1);
    expect(r.imageSize).toBe(20);
    expect(r.textBold).toBe(true);
    expect(r.textPos).toEqual({ x: 0.5, y: 0.5 });
  });

  it("place l'image au-dessus du texte quand il y a les deux, sans position choisie", () => {
    const r = resolveCustomWatermark({ text: "A", image: "data:image/png;base64,AAAA" });
    expect(r.imagePos.y).toBeLessThan(r.textPos.y);
    const moved = resolveCustomWatermark({ text: "A", image: "data:image/png;base64,AAAA", textX: 0.1, textY: 1.4 });
    expect(moved.textPos).toEqual({ x: 0.1, y: 1 });
  });

  it("ignore une image qui n'est pas une data URL d'image", () => {
    expect(resolveCustomWatermark({ image: "https://exemple.org/logo.png" }).hasImage).toBe(false);
    expect(resolveCustomWatermark({ image: "data:text/html;base64,AAAA" }).hasImage).toBe(false);
  });

  it("ne s'affiche qu'activé et avec un contenu", () => {
    expect(customWatermarkShown({ visible: true })).toBe(false);
    expect(customWatermarkShown({ visible: true, text: "   " })).toBe(false);
    expect(customWatermarkShown({ visible: false, text: "A" })).toBe(false);
    expect(customWatermarkShown({ visible: true, text: "A" })).toBe(true);
  });

  it("réinitialise la position sans toucher au reste", () => {
    const w = { visible: true, text: "A", textX: 0.2, textY: 0.3, imageX: 0.4, imageY: 0.5 };
    expect(customWatermarkMoved(w)).toBe(true);
    const reset = resetCustomWatermarkPosition(w);
    expect(reset).toEqual({ visible: true, text: "A" });
    expect(customWatermarkMoved(reset)).toBe(false);
  });

  it("retire les champs vides de l'objet enregistré", () => {
    expect(compactCustomWatermark({ text: "", image: undefined, textSize: 40, visible: false })).toEqual({ textSize: 40, visible: false });
  });

  it("résume le réglage pour l'assistant", () => {
    expect(customWatermarkSummary({})).toBe("aucun");
    expect(customWatermarkSummary({ visible: true, text: "Hello", textX: 0.25 })).toContain("« Hello »");
  });
});

describe("image du filigrane", () => {
  it("refuse un fichier qui n'est pas une image", () => {
    expect(isImageFile({ type: "image/png", name: "a.png" })).toBe(true);
    expect(isImageFile({ type: "application/pdf", name: "a.pdf" })).toBe(false);
    expect(isImageFile({ type: "text/plain", name: "a.png" })).toBe(false);
    expect(isImageFile({ type: "", name: "logo.SVG" })).toBe(true);
    expect(isImageFile({ type: "", name: "notes.txt" })).toBe(false);
  });

  it("réduit le côté le plus long à 800 px sans jamais agrandir", () => {
    expect(fitWithin(1600, 900, 800)).toEqual({ width: 800, height: 450 });
    expect(fitWithin(300, 1200, 800)).toEqual({ width: 200, height: 800 });
    expect(fitWithin(120, 60, 800)).toEqual({ width: 120, height: 60 });
  });

  it("mesure le poids d'une data URL", () => {
    expect(dataUrlBytes("data:image/png;base64,QUJD")).toBe(3);
    expect(dataUrlBytes("data:image/png;base64,QUI=")).toBe(2);
  });

  it("baisse la qualité puis la taille jusqu'à tenir sous le poids voulu", () => {
    const calls: string[] = [];
    // WebP : 400 ko à qualité 0.92, 120 ko à 0.82.
    const encode = (scale: number, type: string, q?: number) => {
      calls.push(`${scale}|${type}|${q ?? ""}`);
      if (type === "image/webp") return fakeUrl(type, q! > 0.9 ? 400_000 : 120_000);
      return fakeUrl(type, 900_000);
    };
    const out = encodeWithinBudget(encode, 150_000);
    expect(out.startsWith("data:image/webp")).toBe(true);
    expect(dataUrlBytes(out)).toBeLessThanOrEqual(150_000);
    expect(calls).toEqual(["1|image/webp|0.92", "1|image/webp|0.82"]);
  });

  it("sans WebP, passe au PNG, puis au JPEG, puis réduit l'image", () => {
    const encode = (scale: number, type: string, q?: number) => {
      // Le navigateur rend du PNG pour un type qu'il ne sait pas écrire.
      const t = type === "image/webp" ? "image/png" : type;
      const base = t === "image/png" ? 600_000 : 300_000 * (q ?? 1);
      return fakeUrl(t, base * scale * scale);
    };
    const out = encodeWithinBudget(encode, 150_000);
    expect(out.startsWith("data:image/jpeg")).toBe(true);
    expect(dataUrlBytes(out)).toBeLessThanOrEqual(150_000);
  });
});
