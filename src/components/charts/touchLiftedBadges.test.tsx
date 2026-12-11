import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { TOUCH_LIFTED_BADGE_MS } from "./candlestick/constants";

// Téléphone : après la levée du doigt, l'étiquette de prix (avec son « + ») et celle de la date ne doivent pas rester
// affichées sur les axes une fois le réticule parti : court délai, ou toucher ailleurs, puis tout le survol est effacé.
const src = readFileSync(resolve(__dirname, "CandlestickChart.tsx"), "utf8");

describe("pastilles d'axe après un toucher", () => {
  it("disparaissent après un court délai", () => {
    expect(TOUCH_LIFTED_BADGE_MS).toBeGreaterThan(1000);
    expect(TOUCH_LIFTED_BADGE_MS).toBeLessThanOrEqual(4000);
    expect(src).toMatch(/if \(!touchLifted\) return;[\s\S]{0,400}setHoverIndex\(null\);\s*setHoverY\(null\);[\s\S]{0,300}setTimeout\(clear, TOUCH_LIFTED_BADGE_MS\)/);
  });

  it("disparaissent au toucher hors du graphique", () => {
    expect(src).toMatch(/document\.addEventListener\("pointerdown", onOutside, true\)/);
  });
});
