import { afterEach, describe, expect, it } from "vitest";
import { setIndicatorLanguage } from "./indicatorLanguage";
import { CANDLE_COLOR_METRICS, CANDLE_COLOR_RULE_TEMPLATES } from "./candleColorRules";

afterEach(() => setIndicatorLanguage("fr"));

describe("candleColorRules : libellés selon la langue de l'interface", () => {
  it("garde le français par défaut", () => {
    expect(CANDLE_COLOR_METRICS.find((m) => m.value === "bullish")?.label).toBe("Bougie haussière");
    expect(CANDLE_COLOR_RULE_TEMPLATES[0].label).toBe("Forte hausse > +0,3 %");
    expect(CANDLE_COLOR_RULE_TEMPLATES[0].rule().name).toBe("Forte hausse");
  });

  it("lit les libellés à la demande, dans la langue en cours", () => {
    setIndicatorLanguage("en");
    expect(CANDLE_COLOR_METRICS.find((m) => m.value === "bullish")?.label).toBe("Bullish candle");
    expect(CANDLE_COLOR_METRICS.find((m) => m.value === "volume")?.unit).toBe("×");
    expect(CANDLE_COLOR_RULE_TEMPLATES[0].label).toBe("Strong rise > +0.3%");
    expect(CANDLE_COLOR_RULE_TEMPLATES[0].rule().name).toBe("Strong rise");
    setIndicatorLanguage("es");
    expect(CANDLE_COLOR_METRICS.find((m) => m.value === "bearish")?.label).toBe("Vela bajista");
  });
});
