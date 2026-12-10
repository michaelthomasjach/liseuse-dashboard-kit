import { describe, expect, it } from "vitest";
import { TREND_CALC_DEFAULTS } from "../trendCalculator";
import { trendCalcTips } from "./TrendCalculatorPane";

describe("bulles d'aide du calculateur tendance MTF", () => {
  it("donne un texte à chaque titre de colonne, de groupe et de ligne de consensus", () => {
    const t = trendCalcTips({ ...TREND_CALC_DEFAULTS });
    for (const [k, v] of Object.entries(t)) expect(v.length, k).toBeGreaterThan(30);
    for (const k of ["maGrp", "rsiGrp", "macdGrp", "stGrp", "atrGrp", "scoreGrp", "sumShort", "sumAll", "ma2", "ma5", "ut"]) expect(t).toHaveProperty(k);
  });
  it("reprend les réglages en cours dans les textes", () => {
    const t = trendCalcTips({ ...TREND_CALC_DEFAULTS, rsiLen: 21, fastLen: 8, slowLen: 30, atrLen: 9, maT1: "EMA", maL1: 11 });
    expect(t.rsi).toContain("RSI 21");
    expect(t.macd).toContain("EMA 8 − EMA 30");
    expect(t.atr).toContain("ATR 9");
    expect(t.ma1).toContain("EMA 11 : moyenne mobile exponentielle des 11 dernières clôtures");
  });
});
