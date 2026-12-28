import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { HeaderLayout } from "./HeaderLayout";

// Téléphone : la barre du haut n'a pas la place de tout montrer ; l'application passe des commandes au menu replié
// (`menuExtras`), rendues sous les rubriques quand le menu est ouvert.
describe("HeaderLayout · menuExtras", () => {
  const nav = [{ id: "a", label: "Accueil", active: true }];

  it("menu fermé : les commandes du menu ne sont pas rendues, la barre garde ses actions et le bouton du menu", () => {
    const html = renderToStaticMarkup(
      <HeaderLayout navItems={nav} actions={<button type="button">Profil</button>} menuExtras={<button type="button">Horloge</button>}>
        <p>page</p>
      </HeaderLayout>,
    );
    expect(html).toContain("Profil");
    expect(html).toContain('aria-label="Ouvrir le menu"');
    expect(html).not.toContain("Horloge");
    expect(html).not.toContain("lq-header-layout__menu-extras");
  });

  it("menu ouvert : les commandes viennent après les rubriques, dans un bloc à part", () => {
    const src = readFileSync(resolve(__dirname, "HeaderLayout.tsx"), "utf8");
    const mobile = src.slice(src.indexOf('<nav className="lq-header-layout__nav--mobile">'));
    expect(mobile.indexOf("navItems.map")).toBeGreaterThan(-1);
    expect(mobile.indexOf('className="lq-header-layout__menu-extras"')).toBeGreaterThan(mobile.indexOf("navItems.map"));
    const css = readFileSync(resolve(__dirname, "HeaderLayout.css"), "utf8");
    expect(css).toMatch(/\.lq-header-layout__menu-extras \{[^}]*gap: 2px/);
  });
});
