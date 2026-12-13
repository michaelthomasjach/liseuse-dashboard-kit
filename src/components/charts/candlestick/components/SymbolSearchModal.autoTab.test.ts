import { describe, it, expect } from "vitest";
import { nextAutoTab, indicatorQueryMatch, symbolsAnswerQuery, type SymbolSearchTab } from "../symbolSearchTabs";

const tabs: SymbolSearchTab[] = ["symbols", "indicators", "ai"];
const base = { tabs, query: "xyzzy", pending: false, resultCount: 0, symbolHit: false, indicatorMatch: null, tab: "symbols" as SymbolSearchTab, auto: false, locked: false } as Parameters<typeof nextAutoTab>[0];
const names = ["Supertrend", "Moyenne mobile simple (SMA)", "SMA", "Relative Strength Index (RSI)", "RSI", "rsi", "MACD", "Bandes de Bollinger", "BB"];

describe("indicatorQueryMatch", () => {
  it("nom, abréviation ou identifiant exact", () => {
    expect(indicatorQueryMatch("rsi", names)).toBe("exact");
    expect(indicatorQueryMatch(" MACD ", names)).toBe("exact");
    expect(indicatorQueryMatch("sma", names)).toBe("exact");
  });
  it("début d'un nom ou d'un mot", () => {
    expect(indicatorQueryMatch("supertre", names)).toBe("prefix");
    expect(indicatorQueryMatch("bollin", names)).toBe("prefix");
    expect(indicatorQueryMatch("bb", names)).toBe("prefix");
  });
  it("rien pour un texte court ou sans rapport", () => {
    expect(indicatorQueryMatch("s", names)).toBeNull();
    expect(indicatorQueryMatch("sup", names)).toBeNull();
    expect(indicatorQueryMatch("apple", names)).toBeNull();
  });
});

describe("symbolsAnswerQuery", () => {
  it("ticker ou nom qui commence par le texte", () => {
    expect(symbolsAnswerQuery("boll", [{ ticker: "BOL.PA", name: "Bolloré" }])).toBe(true);
    expect(symbolsAnswerQuery("supertre", [{ ticker: "SMCI", name: "Super Micro Computer" }])).toBe(false);
    expect(symbolsAnswerQuery("supertre", [{ ticker: "DE000SL0HE27.SG", name: "Der Aktionär Biotech Supertrends Index" }])).toBe(false);
  });
});

describe("nextAutoTab", () => {
  it("bascule sur l'IA quand la recherche terminée ne trouve aucun symbole", () => {
    expect(nextAutoTab(base)).toEqual({ tab: "ai", auto: true });
  });
  it("attend la fin de la recherche (pas de clignotement)", () => {
    expect(nextAutoTab({ ...base, pending: true })).toBeNull();
    expect(nextAutoTab({ ...base, resultCount: undefined })).toBeNull();
    expect(nextAutoTab({ ...base, indicatorMatch: "prefix", pending: true })).toBeNull();
  });
  it("nom exact d'un indicateur : Indicateurs tout de suite, même avec des symboles", () => {
    expect(nextAutoTab({ ...base, query: "rsi", indicatorMatch: "exact", pending: true, resultCount: 5 })).toEqual({ tab: "indicators", auto: true });
  });
  it("début d'un nom d'indicateur : Indicateurs si aucun symbole n'y répond", () => {
    expect(nextAutoTab({ ...base, query: "supertre", indicatorMatch: "prefix", resultCount: 2 })).toEqual({ tab: "indicators", auto: true });
    expect(nextAutoTab({ ...base, query: "boll", indicatorMatch: "prefix", resultCount: 2, symbolHit: true })).toBeNull();
  });
  it("ne bascule pas sans texte, avec des symboles, ou avec un seul onglet", () => {
    expect(nextAutoTab({ ...base, query: "  " })).toBeNull();
    expect(nextAutoTab({ ...base, resultCount: 3 })).toBeNull();
    expect(nextAutoTab({ ...base, tabs: ["symbols"] })).toBeNull();
    expect(nextAutoTab({ ...base, tabs: ["symbols", "indicators"] })).toBeNull();
  });
  it("revient sur Symboles quand la bascule automatique avait quitté l'onglet", () => {
    expect(nextAutoTab({ ...base, tab: "ai", auto: true, query: "" })).toEqual({ tab: "symbols", auto: false });
    expect(nextAutoTab({ ...base, tab: "indicators", auto: true, query: "" })).toEqual({ tab: "symbols", auto: false });
    expect(nextAutoTab({ ...base, tab: "ai", auto: true, resultCount: 4 })).toEqual({ tab: "symbols", auto: false });
    expect(nextAutoTab({ ...base, tab: "indicators", auto: true, query: "rsi d", pending: true })).toBeNull();
  });
  it("un choix manuel reste prioritaire", () => {
    expect(nextAutoTab({ ...base, locked: true })).toBeNull();
    expect(nextAutoTab({ ...base, tab: "indicators", locked: true, resultCount: 4 })).toBeNull();
    expect(nextAutoTab({ ...base, tab: "ai", auto: false, query: "" })).toBeNull();
  });
});
