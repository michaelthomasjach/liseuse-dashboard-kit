import { describe, expect, it } from "vitest";
import { supertrendGeometry } from "./supertrendGeometry";
import { hideIndicatorLabels } from "../chartLabels";
import { indicatorQuickToggles } from "../components/ChartLegend";

const pts = (spec: [number, "up" | "down"][]) => spec.map(([value, trend], i) => ({ i, value: { value, trend } }));

describe("supertrendGeometry", () => {
  it("coupe la ligne à chaque bascule : aucun tronçon ne relie l'ancienne bande à la nouvelle", () => {
    const { runs } = supertrendGeometry(pts([[90, "up"], [91, "up"], [92, "up"], [110, "down"], [109, "down"], [95, "up"]]));
    expect(runs.map((r) => r.trend)).toEqual(["up", "down", "up"]);
    expect(runs[0].points.map((p) => p.i)).toEqual([0, 1, 2]);
    // La bande baissière repart à la bougie de bascule, sans reprendre le dernier point haussier.
    expect(runs[1].points.map((p) => p.i)).toEqual([3, 4]);
    expect(runs[2].points.map((p) => p.i)).toEqual([5]);
  });

  it("une étiquette Achat / Vente à chaque bascule, au niveau de la nouvelle bande", () => {
    const { flips } = supertrendGeometry(pts([[90, "up"], [110, "down"], [109, "down"], [95, "up"]]));
    expect(flips).toEqual([
      { i: 1, value: 110, kind: "sell" },
      { i: 3, value: 95, kind: "buy" },
    ]);
  });

  it("pas de bascule sur une seule tendance", () => {
    expect(supertrendGeometry(pts([[90, "up"], [91, "up"]])).flips).toEqual([]);
  });

  it("étiquettes : masquées par « Masquer les libellés » et basculées depuis le menu de la légende", () => {
    const ind = { id: "st", kind: "supertrend" as const, period: 10 };
    expect(hideIndicatorLabels(ind).supertrendShowLabels).toBe(false);
    let patch: unknown = null;
    const toggles = indicatorQuickToggles(ind, (_id, p) => (patch = p));
    expect(toggles).toHaveLength(1);
    toggles![0].onToggle();
    expect(patch).toEqual({ supertrendShowLabels: false });
  });
});
