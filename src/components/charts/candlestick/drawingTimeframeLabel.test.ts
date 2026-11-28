import { describe, expect, it } from "vitest";
import { showsTimeframeLabel } from "./drawingTimeframeLabel";

describe("étiquette d'unité de temps d'un dessin", () => {
  const channel = { lineType: "channel" as const, timeframe: "30min" };

  it("même unité que le tracé → pas d'étiquette ; autre unité → étiquette", () => {
    expect(showsTimeframeLabel(channel, "30min")).toBe(false);
    expect(showsTimeframeLabel(channel, "1hour")).toBe(true);
  });

  it("« Afficher aussi sur l'unité de temps du tracé » la montre aussi sur la sienne", () => {
    expect(showsTimeframeLabel({ ...channel, timeframeLabelOnOwnTimeframe: true }, "30min")).toBe(true);
  });

  it("étiquette désactivée, dessin sans unité, superposition de symbole : jamais", () => {
    expect(showsTimeframeLabel({ ...channel, timeframeLabelHidden: true }, "1hour")).toBe(false);
    expect(showsTimeframeLabel({ lineType: "channel" }, "1hour")).toBe(false);
    expect(showsTimeframeLabel({ lineType: "symbolOverlay", timeframe: "30min" }, "1hour")).toBe(false);
  });

  it("unité courante inconnue (hôte qui ne la donne pas) : étiquette affichée, comme avant", () => {
    expect(showsTimeframeLabel(channel, undefined)).toBe(true);
  });
});
