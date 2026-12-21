import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

// Fenêtre agrandie d'un espace de travail à plusieurs fenêtres : elle garde le fond réglé par l'utilisateur (opacité du
// fond comprise), et ce sont les autres fenêtres qui sont masquées le temps de l'agrandissement.
const css = readFileSync(resolve(__dirname, "ChartWorkspace.css"), "utf8");
const rules = [...css.matchAll(/([^{}]+)\{([^}]*)\}/g)].map((m) => ({ selector: m[1].replace(/\/\*[\s\S]*?\*\//g, "").trim(), body: m[2] }));

describe("fenêtre agrandie d'un espace de travail", () => {
  it("n'impose aucun fond à la fenêtre agrandie (un fond translucide le reste)", () => {
    const forced = rules.filter(
      (r) => /panel--focused(?![\w-])/.test(r.selector.split(",").map((s) => s.trim().split(/\s+/).pop()).join(" ")) && /background(-color)?\s*:/.test(r.body),
    );
    expect(forced).toEqual([]);
  });

  it("masque les autres fenêtres : invisibles, transparentes et non cliquables, sans les démonter", () => {
    const hide = rules.find((r) => r.selector.includes(".lq-chart-workspace__grid--focused > :not(.lq-chart-workspace__panel--focused)"));
    expect(hide).toBeDefined();
    expect(hide!.body).toMatch(/opacity:\s*0/);
    expect(hide!.body).toMatch(/visibility:\s*hidden/);
    expect(hide!.body).toMatch(/pointer-events:\s*none/);
    expect(hide!.body).not.toMatch(/display:\s*none/);
  });

  // Sans :has() : devant un sujet universel, il faisait revérifier le style de toute la page à chaque image d’un glisser.
  it("masque les autres fenêtres sans :has()", () => {
    expect(css).not.toMatch(/:has\([^)]*\)\s*>\s*:not\(/);
  });
});
