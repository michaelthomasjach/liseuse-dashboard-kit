import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

// Téléphone : la rangée des onglets montre, fixes à droite, l'ouverture, le cours et la variation du jour de la fenêtre
// active (comme le bout de la barre d'outils sur ordinateur) ; les onglets défilent dans la place qui reste.
// Et les boutons ETH / RTH, A, L et réveil restent dans le coin des axes, sur l'axe du temps, quelle que soit la largeur.
const read = (p: string) => readFileSync(resolve(__dirname, p), "utf8");

describe("cours du jour dans la rangée des onglets (téléphone)", () => {
  it("l'espace de travail mobile pose un emplacement fixe hors de la zone qui défile", () => {
    const ws = read("ChartWorkspace.tsx");
    const row = ws.slice(ws.indexOf('"lq-chart-workspace__mobile-topbar lq-chart-workspace__mobile-tabs"'));
    const scroll = row.indexOf('"lq-chart-workspace__mobile-tabs-scroll"');
    const quote = row.indexOf('"lq-chart-workspace__mobile-quote"');
    expect(scroll).toBeGreaterThan(0);
    expect(quote).toBeGreaterThan(scroll);
  });

  it("n'y est plus posé : il reste dans l'en-tête du graphique (téléphone, demande utilisateur)", () => {
    const header = read("candlestick/components/ChartHeader.tsx");
    expect(header).not.toMatch(/replaySlot\.quoteEl && replaySlot\.active &&\s*createPortal\(/);
    expect(header).toContain('phone && "lq-chart__header--phone"');
    const css = read("charts-shared.css");
    expect(css).toMatch(/\.lq-chart__header--phone \.lq-chart__day-price \{[^}]*display: inline-flex/);
    expect(css).toMatch(/\.lq-chart__header--phone \.lq-chart__day-change \{[^}]*display: inline-flex/);
  });

  it("téléphone : les boutons des modèles sont masqués, leurs commandes passent dans le menu contextuel", () => {
    const src = read("CandlestickChart.tsx");
    expect(src).toContain("isPhoneLayout && hasTemplateCommands");
    for (const fn of ["save()", "saveAs()", "openList()"]) expect(src).toContain(`templateControlsRef.current?.${fn}`);
    expect(read("candlestick/components/TemplateControls.tsx")).toContain("hidden={hideButtons || undefined}");
  });

  it("n'est pas masqué par la règle des barres étroites, et la zone des onglets reste défilante", () => {
    const css = read("ChartWorkspace.css");
    expect(css).toMatch(/\.lq-chart-workspace__mobile-quote \.lq-chart__day-price \{[^}]*display: inline-flex/);
    expect(css).toMatch(/\.lq-chart-workspace__mobile-quote \.lq-chart__day-change \{[^}]*display: inline-flex/);
    expect(css).toMatch(/\.lq-chart-workspace__mobile-tabs > \.lq-chart-workspace__mobile-tabs-scroll \{[^}]*min-width: 0;[^}]*overflow-x: auto/);
  });
});

describe("coin des axes sur téléphone", () => {
  it("est rendu dès que l'échelle des prix a une largeur, avec ETH / RTH, A, L et réveil", () => {
    const src = read("CandlestickChart.tsx");
    expect(src).toContain("{yAxisWidth > 0 && plotBoundedHeight > 0 && (");
    const corner = src.slice(src.indexOf('"lq-chart__axis-corner", isNarrowLayout && "lq-chart__axis-corner--touch"'));
    expect(corner).toContain('extendedHours ? "ETH" : "RTH"');
    expect(corner.indexOf("<AlarmClockIcon")).toBeGreaterThan(0);
  });

  it("aucune règle ne le masque", () => {
    for (const file of ["charts-shared.css", "ChartWorkspace.css"]) {
      expect(read(file)).not.toMatch(/\.lq-chart__axis-corner[^{]*\{[^}]*(display:\s*none|visibility:\s*hidden)/);
    }
  });
});
