import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { TimeframeSheetBody, TIMEFRAME_SHEET_QUERY, type TimeframeSheetGroup } from "./TimeframeSheet";

// Téléphone : l'unité de temps se choisit dans une feuille aux grandes cases, qui ne montre que les unités (demande
// utilisateur : pas besoin des favoris sur le téléphone). Un appui sur une case choisit l'unité et ferme la feuille.
const groups: TimeframeSheetGroup[] = [
  { label: "Minutes", options: [{ value: "1m", label: "1 minute", short: "1mn" }, { value: "5m", label: "5 minutes", short: "5mn" }] },
  { label: "Heures", options: [{ value: "1h", label: "1 heure", short: "1H" }, { value: "4h", label: "4 heures", short: "4H" }] },
  { label: "Jours", options: [{ value: "1d", label: "1 jour", short: "1J" }] },
];
const noop = () => {};
const render = () => renderToStaticMarkup(<TimeframeSheetBody groups={groups} current="1h" onSelect={noop} onClose={noop} />);
const css = readFileSync(resolve(__dirname, "../../charts-shared.css"), "utf8");

describe("feuille des unités de temps (téléphone)", () => {
  it("seulement les unités, chacune une fois : ni groupe « Favoris », ni étoile, ni bouton de réglage des favoris", () => {
    const html = render();
    expect(html).not.toMatch(/Favoris|Favorites/);
    expect(html).not.toContain("star");
    expect(html).not.toContain("lq-tf-sheet__edit");
    const labels = [...html.matchAll(/class="lq-tf-sheet__group-label">([^<]*)</g)].map((m) => m[1]);
    expect(labels).toEqual(["Minutes", "Heures", "Jours"]);
    const values = [...html.matchAll(/data-tf-value="([^"]*)"/g)].map((m) => m[1]);
    expect(values).toEqual(["1m", "5m", "1h", "4h", "1d"]);
    // Les cases et la croix, rien d'autre.
    expect(html.match(/<button/g)!.length).toBe(values.length + 1);
    expect(html).toContain("Unité de temps");
  });

  it("l'unité affichée est marquée", () => {
    const html = render();
    expect(html).toMatch(/class="lq-tf-sheet__cell lq-tf-sheet__cell--selected" aria-label="1 heure" aria-current="true"/);
    expect(html.match(/lq-tf-sheet__cell--selected/g)!.length).toBe(1);
  });

  it("grandes cases au doigt seulement ; l'ordinateur garde la liste déroulante et ses favoris", () => {
    expect(css).toMatch(/\.lq-tf-sheet__cell \{[^}]*min-height: 52px/);
    expect(css).not.toContain("lq-tf-sheet__star");
    expect(TIMEFRAME_SHEET_QUERY).toBe("(pointer: coarse) and (max-width: 900px)");
    const header = readFileSync(resolve(__dirname, "ChartHeader.tsx"), "utf8");
    expect(header).toContain("const tfSheet = phone && coarsePhone;");
    expect(header).toContain("<Popover open={tfOpen && !tfSheet}");
    const sheet = header.slice(header.indexOf("<TimeframeSheet"), header.indexOf("<Popover open={tfOpen && !tfSheet}"));
    expect(sheet).not.toMatch(/favorite/i);
  });

  it("téléphone au doigt : pas de raccourcis des unités favorites dans la barre, ordinateur inchangé", () => {
    const header = readFileSync(resolve(__dirname, "ChartHeader.tsx"), "utf8");
    expect(header).toContain("{favoriteTimeframes && !compact && !tfSheet ? (");
    // Les raccourcis `.lq-chart__tf-quick` ne sont rendus que dans cette branche.
    const branch = header.slice(header.indexOf("{favoriteTimeframes && !compact && !tfSheet ? ("), header.indexOf("<TimeframeSheet"));
    expect(branch).toContain("lq-chart__tf-quick");
    expect(header.match(/lq-chart__tf-quick"/g)?.length ?? 0).toBeLessThanOrEqual(1);
  });
});
