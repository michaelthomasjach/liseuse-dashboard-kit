import { describe, expect, it } from "vitest";
import { panelSize } from "./usePopoverPosition";

// Un panneau mesuré pendant son animation d'ouverture (scale 0.97) paraissait plus étroit qu'il n'est : un panneau
// large, ouvert près du bord droit, n'était pas décalé et débordait de la fenêtre.
describe("panelSize", () => {
  it("prend la taille de mise en page, pas celle réduite par l'animation", () => {
    const el = { offsetWidth: 366, offsetHeight: 420, getBoundingClientRect: () => ({ width: 355, height: 407 }) as DOMRect };
    expect(panelSize(el)).toEqual({ width: 366, height: 420 });
  });

  it("sans taille de mise en page (élément détaché), garde la mesure à l'écran", () => {
    const el = { offsetWidth: 0, offsetHeight: 0, getBoundingClientRect: () => ({ width: 120, height: 40 }) as DOMRect };
    expect(panelSize(el)).toEqual({ width: 120, height: 40 });
  });
});
