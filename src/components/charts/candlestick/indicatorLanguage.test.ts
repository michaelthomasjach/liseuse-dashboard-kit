import { afterEach, describe, expect, it } from "vitest";
import type { Indicator } from "./interfaces/Indicator.interface";
import { indicatorCatalogEntry, indicatorKindName, indicatorLabel, localizedIndicatorCatalog, INDICATOR_CATALOG } from "./indicatorCatalog";
import { indicatorLanguageOf, setIndicatorLanguage, volumeLabel } from "./indicatorLanguage";

const ind = (kind: Indicator["kind"], period = 20): Indicator => ({ id: kind, kind, period });

describe("noms d'indicateurs traduits", () => {
  afterEach(() => setIndicatorLanguage("fr"));

  it("langue d'une locale", () => {
    expect(indicatorLanguageOf("en-GB")).toBe("en");
    expect(indicatorLanguageOf("es-ES")).toBe("es");
    expect(indicatorLanguageOf("fr-FR")).toBe("fr");
    expect(indicatorLanguageOf("de-DE")).toBe("fr");
    expect(indicatorLanguageOf(undefined)).toBe("fr");
  });

  it("moyenne mobile, Bollinger, détection de bougies dans les trois langues", () => {
    expect(indicatorKindName("sma")).toBe("Moyenne mobile simple (SMA)");
    expect(indicatorKindName("candleDetection")).toBe("Détection de bougies");
    setIndicatorLanguage("en");
    expect(indicatorKindName("sma")).toBe("Simple Moving Average (SMA)");
    expect(indicatorKindName("bollinger")).toBe("Bollinger Bands");
    expect(indicatorKindName("candleDetection")).toBe("Candle Detection");
    expect(volumeLabel()).toBe("Volume");
    setIndicatorLanguage("es");
    expect(indicatorKindName("sma")).toBe("Media móvil simple (SMA)");
    expect(indicatorKindName("candleDetection")).toBe("Detección de velas");
    expect(volumeLabel()).toBe("Volumen");
  });

  it("les noms techniques restent tels quels", () => {
    for (const lang of ["fr", "en", "es"] as const) {
      setIndicatorLanguage(lang);
      expect(indicatorLabel({ ...ind("macd"), fastPeriod: 12, slowPeriod: 26, signalPeriod: 9 })).toBe("MACD(12,26,9)");
      expect(indicatorLabel(ind("rsi", 14))).toBe("RSI(14)");
      expect(indicatorKindName("atr")).toBe("Average True Range (ATR)");
      expect(indicatorKindName("vwap")).toBe("Volume Weighted Average Price (VWAP)");
      expect(indicatorKindName("ichimoku")).toBe("Ichimoku Kinko Hyo");
    }
  });

  it("le catalogue traduit garde tous les indicateurs et leurs réglages ; la référence reste en français", () => {
    setIndicatorLanguage("en");
    const list = localizedIndicatorCatalog();
    expect(list.map((e) => e.kind)).toEqual(INDICATOR_CATALOG.map((e) => e.kind));
    expect(indicatorCatalogEntry("rangeDetection")).toMatchObject({ label: "Range Detection (early)", shortLabel: "Early range", community: true });
    expect(INDICATOR_CATALOG.find((e) => e.kind === "sma")?.label).toBe("Moyenne mobile simple (SMA)");
    expect(indicatorLabel(ind("rangeDetection", 14))).toBe("Early range(14)");
  });
});
