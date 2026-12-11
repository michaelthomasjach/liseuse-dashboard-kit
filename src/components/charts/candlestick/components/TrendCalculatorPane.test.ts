import { describe, expect, it } from "vitest";
import { TREND_CALC_DEFAULTS } from "../trendCalculator";
import { trendCalcTips, trendTipText } from "./TrendCalculatorPane";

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
