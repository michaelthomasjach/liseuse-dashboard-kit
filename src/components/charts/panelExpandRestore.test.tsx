import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

// Fenêtre agrandie d'un espace de travail à plusieurs fenêtres : le bouton « Revenir aux fenêtres » en haut à droite
// doit rester au-dessus de la légende du haut (qui s'étire sur toute la largeur d'une fenêtre étroite), bien visible,
// et Échap doit aussi ramener la grille.
const css = readFileSync(resolve(__dirname, "charts-shared.css"), "utf8");
const zIndexOf = (selector: string) => {
  const m = css.match(new RegExp(`${selector.replace(/[.]/g, "\\.")}\\s*\\{[^}]*?z-index:\\s*(\\d+)`));
  return m ? Number(m[1]) : NaN;
};

describe("bouton de retour d'une fenêtre agrandie", () => {
  it("passe au-dessus de la légende du haut", () => {
    expect(zIndexOf(".lq-chart__panel-expand")).toBeGreaterThan(zIndexOf(".lq-chart__plot-topleft"));
  });

  it("a un style marqué en mode agrandi", () => {
    expect(css).toMatch(/\.lq-chart__panel-expand\.lq-chart__panel-expand--restore\s*\{[^}]*color:\s*var\(--lq-color-text\)/);
  });

  it("le bouton porte le libellé « Revenir aux fenêtres » et la classe --restore une fois agrandi", () => {
    const src = readFileSync(resolve(__dirname, "CandlestickChart.tsx"), "utf8");
    expect(src).toMatch(/isFullscreen && "lq-chart__panel-expand--restore"/);
    expect(src).toContain('uiText("Revenir aux fenêtres"');
  });

  it("Échap ramène la grille (mode contrôlé de l'espace de travail)", () => {
    const hook = readFileSync(resolve(__dirname, "internal/useFullscreen.ts"), "utf8");
    expect(hook).toMatch(/e\.key === "Escape"\) setIsFullscreenRef\.current\(false\)/);
    expect(hook).toMatch(/controlled\?\.onChange/);
  });
});
