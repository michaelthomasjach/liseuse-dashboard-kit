import { describe, expect, it } from "vitest";
import { TREND_CALC_DEFAULTS } from "../trendCalculator";
import { trendCalcTips, trendTipText, verdictTrendText } from "./TrendCalculatorPane";

describe("bulles d'aide du calculateur tendance MTF", () => {
  it("donne un texte à chaque titre de colonne, de groupe et de ligne de consensus", () => {
    const t = trendCalcTips({ ...TREND_CALC_DEFAULTS });
    for (const [k, v] of Object.entries(t)) expect(trendTipText(v).length, k).toBeGreaterThan(30);
    for (const k of ["maGrp", "rsiGrp", "macdGrp", "stGrp", "atrGrp", "scoreGrp", "sumShort", "sumAll", "ma2", "ma5", "ut"]) expect(t).toHaveProperty(k);
  });
  it("reprend les réglages en cours dans les textes", () => {
    const t = trendCalcTips({ ...TREND_CALC_DEFAULTS, rsiLen: 21, fastLen: 8, slowLen: 30, atrLen: 9, maT1: "EMA", maL1: 11 });
    expect(trendTipText(t.rsi)).toContain("RSI 21");
    expect(trendTipText(t.macd)).toContain("EMA 8 − EMA 30");
    expect(trendTipText(t.atr)).toContain("ATR 9");
    expect(trendTipText(t.ma1)).toContain("EMA 11 Moyenne mobile exponentielle des 11 dernières clôtures");
  });
});

describe("phrase du sens du score (bulle de la jauge Verdict)", () => {
  it("dit si la pression haussière ou baissière augmente ou diminue", () => {
    expect(verdictTrendText(-17, 8, "3 bougies 10m")).toBe("Score −17, en hausse de +8 sur 3 bougies 10m : la pression baissière diminue.");
    expect(verdictTrendText(-17, -12, "3 bougies 10m")).toBe("Score −17, en baisse de −12 sur 3 bougies 10m : la pression baissière augmente.");
    expect(verdictTrendText(40, 25, "3 bougies 1h")).toContain("la pression haussière augmente");
    expect(verdictTrendText(40, -4, "3 bougies 1h")).toContain("la pression haussière diminue");
    expect(verdictTrendText(0, 5, "3 bougies 1m")).toContain("le score part vers le haussier");
    expect(verdictTrendText(12, 1.4, "3 bougies 1m")).toBe("Score +12, stable sur 3 bougies 1m (+1) : la pression ne change pas.");
    expect(verdictTrendText(12, NaN, "3 bougies 1m")).toContain("indisponible");
  });
  it("aide du Verdict : seuils des chevrons", () => {
    expect(trendTipText(trendCalcTips({ ...TREND_CALC_DEFAULTS }).verdict)).toContain("1 chevron à partir de 3 points de variation, 2 à partir de 10, 3 à partir de 20");
  });
});
