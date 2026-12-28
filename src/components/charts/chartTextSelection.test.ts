import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

// Demande utilisateur : un glisser sur le graphique ne doit plus surligner le texte des légendes, axes, pastilles et
// barres d'outils. Les champs de saisie, l'éditeur de scripts et les textes faits pour être copiés restent sélectionnables.
const css = readFileSync(resolve(__dirname, "charts-shared.css"), "utf8").replace(/\r\n/g, "\n");

describe("sélection de texte sur le graphique", () => {
  it("la surface du graphique et de l'espace de travail n'est pas sélectionnable, appui long tactile compris", () => {
    const block = css.match(/\n\.lq-chart,\n\.lq-chart-workspace \{([^}]*)\}/)?.[1] ?? "";
    expect(block).toContain("user-select: none;");
    expect(block).toContain("-webkit-user-select: none;");
    expect(block).toContain("-webkit-touch-callout: none;");
  });

  it("les champs, l'éditeur de scripts et les textes à copier restent sélectionnables", () => {
    const rule = css.match(/:is\(\.lq-chart, \.lq-chart-workspace\) :is\(([^)]*\)[^)]*)\) \{([^}]*)\}/);
    expect(rule).not.toBeNull();
    const [, selectors, body] = rule!;
    for (const s of ["input", "textarea", "select", "[contenteditable]", ".cm-editor", ".lq-ai__message", ".lq-chart-workspace__symbol-profile-description", ".lq-script-editor-panel__console"]) {
      expect(selectors).toContain(s);
    }
    expect(body).toContain("user-select: text;");
    expect(body).toContain("-webkit-user-select: text;");
  });
});
