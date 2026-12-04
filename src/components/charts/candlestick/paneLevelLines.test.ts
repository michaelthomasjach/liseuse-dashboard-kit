import { describe, expect, it } from "vitest";
import type { Indicator } from "./interfaces/Indicator.interface";
import { paneLevelLineDash, paneLevelLines, patchPaneLevelLine, resolvePaneLevelLine } from "./paneLevelLines";
import { RSI_LEVEL_COLOR, RSI_MIDDLE_COLOR } from "./indicatorCatalog";

const rsi: Indicator = { id: "r", kind: "rsi", period: 14 };
const macd: Indicator = { id: "m", kind: "macd", period: 0 };

describe("paneLevelLines", () => {
  it("liste les lignes de chaque oscillateur", () => {
    expect(paneLevelLines({ ...rsi, rsiOverbought: 80 }).map((l) => [l.key, l.value])).toEqual([
      ["rsiUpper", 80],
      ["rsiLower", 30],
      ["rsiMiddle", 50],
    ]);
    expect(paneLevelLines(macd).map((l) => l.key)).toEqual(["macdZero"]);
    expect(paneLevelLines({ id: "c", kind: "correlation", period: 20 }).map((l) => l.value)).toEqual([0, 0.7, -0.7]);
    expect(paneLevelLines({ id: "a", kind: "adx", period: 14 }).map((l) => l.value)).toEqual([25]);
    expect(paneLevelLines({ id: "s", kind: "sma", period: 20 })).toEqual([]);
  });

  it("garde le rendu d'avant par défaut : 1 px, pointillés [2, 3], gris, médiane affichée, ligne 0 du MACD affichée", () => {
    expect(resolvePaneLevelLine(rsi, "rsiUpper")).toEqual({ show: true, color: RSI_LEVEL_COLOR, width: 1, lineStyle: "dotted" });
    expect(resolvePaneLevelLine(rsi, "rsiMiddle")).toEqual({ show: true, color: RSI_MIDDLE_COLOR, width: 1, lineStyle: "dotted" });
    expect(resolvePaneLevelLine(macd, "macdZero")).toEqual({ show: true, color: null, width: 1, lineStyle: "dotted" });
    expect(paneLevelLineDash("dotted")).toEqual([2, 3]);
    expect(paneLevelLineDash("solid")).toEqual([]);
  });

  it("lit les anciens champs du RSI", () => {
    const ind: Indicator = { ...rsi, rsiUpperColor: "#ff0000", rsiShowMiddle: false };
    expect(resolvePaneLevelLine(ind, "rsiUpper").color).toBe("#ff0000");
    expect(resolvePaneLevelLine(ind, "rsiMiddle").show).toBe(false);
  });

  it("enregistre épaisseur et style dans levelLines, couleur et médiane du RSI dans leurs champs d'origine", () => {
    let ind: Indicator = rsi;
    ind = { ...ind, ...patchPaneLevelLine(ind, "rsiMiddle", { width: 3, lineStyle: "solid" }) };
    ind = { ...ind, ...patchPaneLevelLine(ind, "rsiMiddle", { color: "#123456" }) };
    ind = { ...ind, ...patchPaneLevelLine(ind, "rsiMiddle", { show: false }) };
    expect(ind.levelLines).toEqual({ rsiMiddle: { width: 3, lineStyle: "solid" } });
    expect(ind.rsiMiddleColor).toBe("#123456");
    expect(ind.rsiShowMiddle).toBe(false);
    expect(resolvePaneLevelLine(ind, "rsiMiddle")).toEqual({ show: false, color: "#123456", width: 3, lineStyle: "solid" });
    ind = { ...ind, ...patchPaneLevelLine(ind, "rsiMiddle", { show: undefined }) };
    expect(resolvePaneLevelLine(ind, "rsiMiddle").show).toBe(true);
  });

  it("masque la ligne neutre du MACD et la rétablit", () => {
    let ind: Indicator = { ...macd, ...patchPaneLevelLine(macd, "macdZero", { show: false, color: "#00ff00" }) };
    expect(resolvePaneLevelLine(ind, "macdZero")).toMatchObject({ show: false, color: "#00ff00" });
    ind = { ...ind, ...patchPaneLevelLine(ind, "macdZero", { show: undefined, color: undefined }) };
    expect(ind.levelLines).toBeUndefined();
  });
});
