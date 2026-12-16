import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { panelsReleasedByApp } from "./useWorkspaceSymbolRouting";

/** Rejoue ce que fait le hook : symbole choisi dans une fenêtre (fork), puis symboles des enfants donnés par l'application. */
function workspace(initial: Array<string | undefined>) {
  const seen = new Map<number, string | undefined>();
  let forks: Record<number, string> = {};
  let reported = new Set<string>();
  let children = initial;
  panelsReleasedByApp(seen, children, reported);
  return {
    pick(i: number, symbol: string) {
      forks = { ...forks, [i]: symbol };
      reported.add(symbol);
    },
    render(next: Array<string | undefined>) {
      children = next;
      for (const i of panelsReleasedByApp(seen, children, reported)) delete forks[i];
      reported = new Set();
    },
    shown: (i: number) => (i in forks ? forks[i] : children[i]),
  };
}

// Onglets de l'espace de travail : l'espace de travail n'est pas remonté entre onglets, seul le symbole de chaque
// fenêtre (enfant) change. Le choix fait dans une fenêtre d'un onglet ne doit pas suivre dans un autre onglet.
describe("symbole d'une fenêtre et onglets", () => {
  it("la fenêtre de gauche reprend le symbole de l'onglet suivant au lieu de garder celui choisi dans l'onglet précédent", () => {
    // Onglet « CAC + DAX » : ^FCHI à gauche, ^GDAXI à droite ; on change la fenêtre de gauche.
    const ws = workspace(["^FCHI", "^GDAXI"]);
    ws.pick(0, "AAPL");
    // L'application suit le choix (écho) : rien ne change.
    ws.render(["AAPL", "^GDAXI"]);
    expect(ws.shown(0)).toBe("AAPL");
    // Passage à l'onglet « NQ100 » (une fenêtre) : la fenêtre montre ^NDX, pas AAPL.
    ws.render(["^NDX"]);
    expect(ws.shown(0)).toBe("^NDX");
    // Retour à « CAC + DAX » : son propre symbole, à gauche comme à droite.
    ws.render(["AAPL", "^GDAXI"]);
    expect(ws.shown(0)).toBe("AAPL");
    expect(ws.shown(1)).toBe("^GDAXI");
  });

  it("sans écho de l'application, l'onglet suivant l'emporte quand même", () => {
    const ws = workspace(["^FCHI", "^GDAXI"]);
    ws.pick(0, "AAPL");
    ws.render(["^NDX"]);
    expect(ws.shown(0)).toBe("^NDX");
  });

  it("la fenêtre de droite reprend aussi le symbole d'un autre onglet à deux fenêtres", () => {
    const ws = workspace(["^FCHI", "^GDAXI"]);
    ws.pick(1, "MSFT");
    ws.render(["^FCHI", "MSFT"]);
    ws.render(["^GSPC", "^TNX"]);
    expect(ws.shown(1)).toBe("^TNX");
  });

  it("le choix d'une fenêtre tient tant que l'application ne change pas son symbole", () => {
    // Modèle unique répété dans chaque fenêtre : le choix de la fenêtre 1 reste.
    const ws = workspace(["^FCHI", "^FCHI"]);
    ws.pick(1, "MSFT");
    ws.render(["^FCHI", "^FCHI"]);
    expect(ws.shown(1)).toBe("MSFT");
    // La fenêtre 0 choisit AAPL, que l'application reporte sur le modèle (donc sur toutes) : la fenêtre 1 garde MSFT.
    ws.pick(0, "AAPL");
    ws.render(["AAPL", "AAPL"]);
    expect(ws.shown(1)).toBe("MSFT");
  });

  it("un symbole annoncé plus tôt par une autre fenêtre n'empêche pas un autre onglet de l'emporter", () => {
    const ws = workspace(["^FCHI", "^GDAXI"]);
    ws.pick(1, "MSFT");
    ws.render(["^FCHI", "MSFT"]);
    ws.pick(0, "AAPL");
    ws.render(["AAPL", "MSFT"]);
    // Onglet suivant : AAPL à droite. La fenêtre de droite le montre, pas MSFT.
    ws.render(["^GSPC", "AAPL"]);
    expect(ws.shown(1)).toBe("AAPL");
  });

  it("l'espace de travail donne au hook le symbole de chaque fenêtre", () => {
    const src = readFileSync(resolve(__dirname, "..", "ChartWorkspace.tsx"), "utf8");
    expect(src).toMatch(/useWorkspaceSymbolRouting\(\{[\s\S]{0,600}childSymbols: panelElements\.map/);
  });
});
