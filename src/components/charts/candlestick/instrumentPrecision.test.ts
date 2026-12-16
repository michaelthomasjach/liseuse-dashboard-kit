import { describe, expect, it } from "vitest";
import { instrumentPriceDecimals, instrumentPriceFormatter, priceFormatterFor } from "./instrumentPrecision";

describe("instrumentPriceDecimals", () => {
  it("cote les paires de devises au pip (4), jamais à la pipette", () => {
    expect(instrumentPriceDecimals({ symbol: "EURUSD" })).toBe(4);
    expect(instrumentPriceDecimals({ symbol: "EUR/USD" })).toBe(4);
    expect(instrumentPriceDecimals({ symbol: "EURUSD=X", kind: "FX", price: 1.0612 })).toBe(4);
    expect(instrumentPriceDecimals({ symbol: "FX:GBPUSD" })).toBe(4);
    expect(instrumentPriceDecimals({ symbol: "USDCHF=X" })).toBe(4);
    expect(instrumentPriceDecimals({ symbol: "EURGBP=X" })).toBe(4);
    expect(instrumentPriceDecimals({ symbol: "EURUSD", minTick: 0.00001 })).toBe(4);
    expect(instrumentPriceDecimals({ symbol: "Euro / dollar", kind: "FX" })).toBe(4);
  });
  it("cote les paires contre le yen et les devises à gros nombres à 2", () => {
    expect(instrumentPriceDecimals({ symbol: "USDJPY" })).toBe(2);
    expect(instrumentPriceDecimals({ symbol: "EURJPY=X" })).toBe(2);
    expect(instrumentPriceDecimals({ symbol: "USD/HUF" })).toBe(2);
    expect(instrumentPriceDecimals({ symbol: "USDKRW" })).toBe(2);
    expect(instrumentPriceDecimals({ symbol: "Dollar / yen", kind: "FX", currency: "JPY" })).toBe(2);
    expect(instrumentPriceDecimals({ symbol: "Dollar / yen", kind: "Devise", price: 161.4 })).toBe(2);
    expect(instrumentPriceDecimals({ symbol: "Euro / dollar", kind: "Devise", price: 1.0694 })).toBe(4);
    expect(instrumentPriceDecimals({ symbol: "Taux US 10 ans", kind: "Taux", price: 4.25 })).toBe(3);
  });
  it("garde les chiffres significatifs d'une paire cotée sous 0,1", () => {
    expect(instrumentPriceDecimals({ symbol: "JPYUSD", price: 0.006631 })).toBe(6);
  });
  it("actions, ETF et indices à 2", () => {
    expect(instrumentPriceDecimals({ symbol: "AAPL", kind: "STOCK", price: 231.4 })).toBe(2);
    expect(instrumentPriceDecimals({ symbol: "AAPL" })).toBe(2);
    expect(instrumentPriceDecimals({ symbol: "^FCHI", kind: "INDEX", price: 8207.8 })).toBe(2);
    expect(instrumentPriceDecimals({ symbol: "CAC 40" })).toBe(2);
    expect(instrumentPriceDecimals({ symbol: "SPY", kind: "ETF" })).toBe(2);
    expect(instrumentPriceDecimals({ symbol: "DX", kind: "STOCK", price: 12.3 })).toBe(2);
  });
  it("penny stocks : au moins 4 décimales sous 1", () => {
    expect(instrumentPriceDecimals({ symbol: "XYZ", kind: "STOCK", price: 0.0345 })).toBe(4);
    expect(instrumentPriceDecimals({ symbol: "XYZ", kind: "STOCK", price: 0.00123 })).toBe(5);
    expect(instrumentPriceDecimals({ symbol: "XYZ", kind: "STOCK", price: 4.56 })).toBe(2);
  });
  it("métaux, indice dollar, taux", () => {
    expect(instrumentPriceDecimals({ symbol: "XAUUSD" })).toBe(2);
    expect(instrumentPriceDecimals({ symbol: "OANDA:XAGUSD" })).toBe(3);
    expect(instrumentPriceDecimals({ symbol: "GC=F", kind: "COMMODITY" })).toBe(2);
    expect(instrumentPriceDecimals({ symbol: "NG=F", kind: "COMMODITY" })).toBe(3);
    expect(instrumentPriceDecimals({ symbol: "HG=F" })).toBe(4);
    expect(instrumentPriceDecimals({ symbol: "DX-Y.NYB", kind: "FX", price: 104.2 })).toBe(3);
    expect(instrumentPriceDecimals({ symbol: "DXY" })).toBe(3);
    expect(instrumentPriceDecimals({ symbol: "US10Y" })).toBe(3);
    expect(instrumentPriceDecimals({ symbol: "^TNX", kind: "RATE" })).toBe(3);
    expect(instrumentPriceDecimals({ symbol: "DE10Y" })).toBe(3);
  });
  it("cryptos selon le prix", () => {
    expect(instrumentPriceDecimals({ symbol: "BTC" })).toBe(2);
    expect(instrumentPriceDecimals({ symbol: "BTC-USD", kind: "CRYPTO", price: 96000 })).toBe(2);
    expect(instrumentPriceDecimals({ symbol: "ETHUSDT", price: 3400 })).toBe(2);
    expect(instrumentPriceDecimals({ symbol: "XRP-USD", price: 0.5234 })).toBe(4);
    expect(instrumentPriceDecimals({ symbol: "DOGEUSD", price: 0.08123 })).toBe(5);
  });
  it("les métadonnées du fournisseur passent devant la détection", () => {
    expect(instrumentPriceDecimals({ symbol: "AAPL", minTick: 0.0001 })).toBe(4);
    expect(instrumentPriceDecimals({ symbol: "ES", pricescale: 100 })).toBe(2);
    expect(instrumentPriceDecimals({ symbol: "ZN", minTick: 0.015625 })).toBe(6);
  });
});

describe("instrumentPriceFormatter", () => {
  it("écrit le cours au format de la langue, décimales fixes", () => {
    expect(instrumentPriceFormatter({ symbol: "EURUSD=X" })(1.06)).toBe("1,0600");
    expect(instrumentPriceFormatter({ symbol: "USDJPY=X" }, "en-US")(151.234)).toBe("151.23");
    expect(priceFormatterFor(2)).toBe(priceFormatterFor(2));
  });
});
