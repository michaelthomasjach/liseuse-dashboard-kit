import { describe, expect, it } from "vitest";
import type { Candle } from "./interfaces/Candle.interface";
import { confluenceNeededTimeframes, confluenceTfLabel, defaultConfluenceSource, resolveConfluenceSettings } from "./confluence";
import { barsPerDayForTimeframe } from "./hooks/useBarRangeSelection";
import { CANDLE_TIMEFRAMES, inferBarMs, TREND_CALC_TF_SECONDS, TREND_CALC_TIMEFRAMES, tfLabel, timeframeShortLabel } from "./trendCalculator";

const H = 3_600_000;
/** Séances de 4 bougies espacées de `step`, une séance par jour (trou de nuit entre deux). */
function sessions(step: number, days = 5): Candle[] {
  const out: Candle[] = [];
  for (let d = 0; d < days; d++) {
    const open = Date.UTC(2026, 11, 7 + d, 14, 30);
    for (let i = 0; i < 4; i++) out.push({ date: new Date(open + i * step), open: 1, high: 1, low: 1, close: 1, volume: 0 });
  }
  return out;
}

describe("unités de temps 2 h et 3 h", () => {
  it("connues, rangées entre 1 h et 4 h, hors des rangées du Calculateur tendance MTF", () => {
    expect(CANDLE_TIMEFRAMES.slice(CANDLE_TIMEFRAMES.indexOf("1h"), CANDLE_TIMEFRAMES.indexOf("4h") + 1)).toEqual(["1h", "2h", "3h", "4h"]);
    expect(TREND_CALC_TF_SECONDS["2h"]).toBe(7200);
    expect(TREND_CALC_TF_SECONDS["3h"]).toBe(10800);
    expect(TREND_CALC_TIMEFRAMES).not.toContain("2h");
    expect(TREND_CALC_TIMEFRAMES).not.toContain("3h");
  });

  it("libellés courts et longs", () => {
    expect(timeframeShortLabel("2h")).toBe("2H");
    expect(timeframeShortLabel("3h", "en")).toBe("3H");
    expect(tfLabel("2h", false)).toBe("2 h");
    expect(confluenceTfLabel("3h", "es")).toBe("3H");
  });

  it("durée d'une bougie calée sur 2 h et 3 h (trous de nuit ignorés)", () => {
    expect(inferBarMs(sessions(2 * H))).toBe(2 * H);
    expect(inferBarMs(sessions(3 * H))).toBe(3 * H);
  });

  it("une source de Confluence en 2 h ou 3 h demande les bougies de cette unité", () => {
    const cfg = resolveConfluenceSettings({
      sources: [
        { ...defaultConfluenceSource("ma", "a"), tf: "2h" },
        { ...defaultConfluenceSource("bollinger", "b"), tf: "3h" },
      ],
    });
    expect(confluenceNeededTimeframes(cfg)).toEqual(expect.arrayContaining(["2h", "3h"]));
  });

  it("nombre de bougies par jour (plages « Zone visible »)", () => {
    expect(barsPerDayForTimeframe("2hour")).toBe(12);
    expect(barsPerDayForTimeframe("3hour")).toBe(8);
  });
});
