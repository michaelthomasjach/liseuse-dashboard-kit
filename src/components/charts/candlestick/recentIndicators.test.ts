import { describe, expect, it } from "vitest";
import { MAX_RECENT_INDICATORS, pushRecentIndicator, visibleRecentIndicators } from "./recentIndicators";

describe("pushRecentIndicator", () => {
  it("met le dernier indicateur ajouté en tête", () => {
    expect(pushRecentIndicator(["rsi", "macd"], "sma")).toEqual(["sma", "rsi", "macd"]);
  });

  it("ne garde pas de doublon : un indicateur déjà présent remonte en tête", () => {
    expect(pushRecentIndicator(["rsi", "macd", "sma"], "sma")).toEqual(["sma", "rsi", "macd"]);
  });

  it("nettoie une liste enregistrée : doublons et indicateurs masqués retirés", () => {
    expect(pushRecentIndicator(["macd", "longSignal", "rsi", "macd"], "sma", undefined, ["longSignal"])).toEqual(["sma", "macd", "rsi"]);
    expect(pushRecentIndicator([], "longSignal", undefined, ["longSignal"])).toEqual([]);
  });

  it("borne la liste", () => {
    const full = Array.from({ length: MAX_RECENT_INDICATORS }, (_, i) => `k${i}`);
    const next = pushRecentIndicator(full, "new");
    expect(next).toHaveLength(MAX_RECENT_INDICATORS);
    expect(next[0]).toBe("new");
    expect(next).not.toContain(`k${MAX_RECENT_INDICATORS - 1}`);
    expect(pushRecentIndicator(["a", "b", "c"], "d", 2)).toEqual(["d", "a"]);
  });
});

describe("visibleRecentIndicators", () => {
  const all = () => true;

  it("garde l'ordre, le plus récent d'abord", () => {
    expect(visibleRecentIndicators(["sma", "rsi", "macd"], all)).toEqual(["sma", "rsi", "macd"]);
  });

  it("retire les doublons d'une liste enregistrée", () => {
    expect(visibleRecentIndicators(["sma", "rsi", "sma", "rsi"], all)).toEqual(["sma", "rsi"]);
  });

  it("exclut les indicateurs masqués et ceux qui n'existent plus", () => {
    expect(visibleRecentIndicators(["longSignal", "rsi", "gone", "sma"], (k) => k !== "gone", ["longSignal"])).toEqual(["rsi", "sma"]);
  });

  it("montre au plus la limite", () => {
    const list = Array.from({ length: 12 }, (_, i) => `k${i}`);
    expect(visibleRecentIndicators(list, all)).toHaveLength(MAX_RECENT_INDICATORS);
    expect(visibleRecentIndicators(list, all, [], 5)).toEqual(["k0", "k1", "k2", "k3", "k4"]);
  });
});
