import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

// Téléphone au doigt : cibles agrandies sans rien déplacer (barre du bas, interrupteurs, en-tête).
const read = (p: string) => readFileSync(resolve(__dirname, p), "utf8");
const phoneBlock = (css: string) => {
  const i = css.lastIndexOf("@media (pointer: coarse) and (max-width: 900px)");
  expect(i).toBeGreaterThan(-1);
  return css.slice(i);
};

describe("cibles au doigt sur téléphone (suite)", () => {
  it("barre du bas : l'icône porte une largeur minimale de 44 px, les cases restent égales quand il y a la place", () => {
    const block = phoneBlock(read("ChartWorkspace.css"));
    expect(block).toMatch(/mobile-bottomnav-item > :is\(svg, \.lq-chart-workspace__mobile-bottomnav-icon\) \{ margin-inline: 11px; \}/);
    expect(block).toMatch(/mobile-bottomnav-item \{ padding-inline: 1px; \}/);
    expect(read("ChartWorkspace.css")).toMatch(/\.lq-chart-workspace__mobile-bottomnav-item \{[^}]*flex: 1 1 0;/);
  });

  it("interrupteur, bouton du menu et menu du profil : même dessin, zone de toucher étendue", () => {
    expect(phoneBlock(read("../primitives/Toggle.css"))).toMatch(/\.lq-toggle::after \{ content: ""; position: absolute; inset: -10px -2px; \}/);
    expect(phoneBlock(read("../layout/HeaderLayout.css"))).toMatch(/\.lq-header-layout__menu-button::after \{ content: ""; position: absolute;/);
    expect(phoneBlock(read("../finance/UserMenu.css"))).toMatch(/\.lq-user-menu__trigger::after \{ content: ""; position: absolute;/);
  });
});
