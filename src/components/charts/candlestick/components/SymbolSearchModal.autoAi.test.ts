import { describe, it, expect } from "vitest";
import { nextAutoAiMode } from "./SymbolSearchModal";

const base = { enabled: true, query: "xyzzy", pending: false, resultCount: 0, mode: "symbols" as const, auto: false };

describe("nextAutoAiMode", () => {
  it("bascule sur l'IA quand la recherche terminée ne trouve aucun symbole", () => {
    expect(nextAutoAiMode(base)).toEqual({ mode: "ai", auto: true });
  });
  it("attend la fin de la recherche (pas de clignotement)", () => {
    expect(nextAutoAiMode({ ...base, pending: true })).toBeNull();
    expect(nextAutoAiMode({ ...base, resultCount: undefined })).toBeNull();
  });
  it("ne bascule pas sans texte, avec des symboles, ou sans IA", () => {
    expect(nextAutoAiMode({ ...base, query: "  " })).toBeNull();
    expect(nextAutoAiMode({ ...base, resultCount: 3 })).toBeNull();
    expect(nextAutoAiMode({ ...base, enabled: false })).toBeNull();
  });
  it("revient sur Symboles si la bascule automatique avait ouvert l'IA", () => {
    expect(nextAutoAiMode({ ...base, mode: "ai", auto: true, query: "" })).toEqual({ mode: "symbols", auto: false });
    expect(nextAutoAiMode({ ...base, mode: "ai", auto: true, resultCount: 4 })).toEqual({ mode: "symbols", auto: false });
    expect(nextAutoAiMode({ ...base, mode: "ai", auto: true, resultCount: 4, pending: true })).toBeNull();
  });
  it("n'écrase pas un choix manuel de l'IA", () => {
    expect(nextAutoAiMode({ ...base, mode: "ai", auto: false, query: "" })).toBeNull();
    expect(nextAutoAiMode({ ...base, mode: "ai", auto: false, resultCount: 4 })).toBeNull();
  });
});
