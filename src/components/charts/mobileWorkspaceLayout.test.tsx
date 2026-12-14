import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

// Sur téléphone, l'espace de travail garde la disposition choisie (2 × 2 reste 2 × 2, côte à côte reste côte à côte) :
// aucune règle `--mobile` ne remplace la grille ni la place des fenêtres, et chaque fenêtre garde son bouton
// « Agrandir la fenêtre » / « Revenir aux fenêtres » sur le tracé.
const css = readFileSync(resolve(__dirname, "ChartWorkspace.css"), "utf8");

describe("disposition des fenêtres sur téléphone", () => {
  it("ne réorganise pas la grille en une colonne", () => {
    expect(css).not.toMatch(/\.lq-chart-workspace--mobile \.lq-chart-workspace__grid\s*\{/);
    expect(css).not.toMatch(/\.lq-chart-workspace--mobile \.lq-chart-workspace__grid > \.lq-chart/);
  });

  it("montre le bouton d'agrandissement des fenêtres de l'espace de travail mobile", () => {
    const src = readFileSync(resolve(__dirname, "CandlestickChart.tsx"), "utf8");
    expect(src).toContain("(railDocked || panelExpandButton) && plotBoundedHeight > 0");
    const ws = readFileSync(resolve(__dirname, "ChartWorkspace.tsx"), "utf8");
    expect(ws).toContain("panelExpandButton: isMobileWorkspace && panels >= 2");
  });
});
