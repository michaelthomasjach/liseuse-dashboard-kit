import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { TimeframeSheetBody, timeframeSheetTap, TIMEFRAME_SHEET_QUERY, type TimeframeSheetGroup } from "./TimeframeSheet";

// Téléphone : l'unité de temps se choisit dans une feuille aux grandes cases. Un appui sur une case la choisit toujours ;
// l'étoile n'est qu'un repère, les favoris se règlent dans un mode à part (demande utilisateur : on touchait l'étoile
// en voulant changer d'unité).
const groups: TimeframeSheetGroup[] = [
  { label: "Minutes", options: [{ value: "1m", label: "1 minute", short: "1mn" }, { value: "5m", label: "5 minutes", short: "5mn" }] },
  { label: "Heures", options: [{ value: "1h", label: "1 heure", short: "1H" }, { value: "4h", label: "4 heures", short: "4H" }] },
];
const noop = () => {};
const render = (editing: boolean, favorites: string[] | null = ["5m", "1h"]) =>
  renderToStaticMarkup(
    <TimeframeSheetBody groups={groups} current="1h" favorites={favorites ?? undefined} editing={editing} onEditingChange={noop} onSelect={noop} onToggleFavorite={favorites ? noop : undefined} onClose={noop} />,
  );
const css = readFileSync(resolve(__dirname, "../../charts-shared.css"), "utf8");

describe("feuille des unités de temps (téléphone)", () => {
  it("un appui choisit l'unité hors du mode favoris, et ne fait que basculer le favori dans ce mode", () => {
    expect(timeframeSheetTap(false)).toBe("select");
    expect(timeframeSheetTap(true)).toBe("toggle-favorite");
  });

  it("chaque case est un seul bouton : l'étoile n'est jamais un bouton à part", () => {
    for (const editing of [false, true]) {
      const html = render(editing);
      const cells = html.match(/<button[^>]*class="lq-tf-sheet__cell[^"]*"/g) ?? [];
      expect(cells.length).toBeGreaterThanOrEqual(4);
      expect(html).not.toContain("lq-chart__tf-star");
      // Pas de bouton dans un bouton : l'étoile est un <span aria-hidden>.
      expect(html).toMatch(/<span class="lq-tf-sheet__star" aria-hidden="true">/);
      expect(html.match(/<button/g)!.length).toBe(cells.length + 2); // + « Favoris » / « Terminé » et la croix
    }
  });

  it("les favoris viennent d'abord, l'unité affichée est marquée, le mode favoris l'annonce", () => {
    const html = render(false);
    expect(html.indexOf("Favoris</div>")).toBeLessThan(html.indexOf("Minutes</div>"));
    expect(html).toMatch(/class="lq-tf-sheet__cell lq-tf-sheet__cell--selected lq-tf-sheet__cell--fav"[^>]*aria-current="true"/);
    expect(html).toContain('aria-pressed="false"');
    const edit = render(true);
    expect(edit).not.toContain("Favoris</div>");
    expect(edit).toContain("Choisir les favoris");
    expect(edit).toContain('aria-label="Retirer 5 minutes des favoris" aria-pressed="true"');
    expect(edit).toContain('aria-label="Ajouter 1 minute aux favoris" aria-pressed="false"');
    expect(edit).not.toContain("lq-tf-sheet__cell--selected");
  });

  it("sans favoris (pas de rappel de l'hôte), ni bouton « Favoris » ni étoile", () => {
    const html = render(false, null);
    expect(html).not.toContain("lq-tf-sheet__edit");
    expect(html).not.toContain("lq-tf-sheet__star");
  });

  it("grandes cases et étoile inerte, au doigt seulement ; l'ordinateur garde la liste déroulante", () => {
    expect(css).toMatch(/\.lq-tf-sheet__cell \{[^}]*min-height: 52px/);
    expect(css).toMatch(/\.lq-tf-sheet__star \{[^}]*pointer-events: none/);
    expect(TIMEFRAME_SHEET_QUERY).toBe("(pointer: coarse) and (max-width: 900px)");
    const header = readFileSync(resolve(__dirname, "ChartHeader.tsx"), "utf8");
    expect(header).toContain("const tfSheet = phone && coarsePhone;");
    expect(header).toContain("<Popover open={tfOpen && !tfSheet}");
  });
});
