import { describe, expect, it } from "vitest";
import { isScriptDirty, unsavedScripts } from "./scriptDirty";
import type { ScriptDef } from "../interfaces/ScriptDef.interface";

const script = (id: string, code: string): ScriptDef => ({ id, name: `Script ${id}`, code }) as ScriptDef;

describe("scripts non enregistrés (confirmation avant de fermer l'éditeur)", () => {
  it("un script sans brouillon, ou dont le brouillon est revenu au texte enregistré, n'est pas modifié", () => {
    const s = script("1", "plot(close)");
    expect(isScriptDirty(s, undefined)).toBe(false);
    expect(isScriptDirty(s, { code: "plot(close)", files: [] })).toBe(false);
  });

  it("un code ou un fichier changé par rapport à la dernière version enregistrée compte comme modifié", () => {
    const s = script("1", "plot(close)");
    expect(isScriptDirty(s, { code: "plot(open)", files: [] })).toBe(true);
    expect(isScriptDirty(s, { code: "plot(close)", files: [{ name: "util", code: "export const a = 1;" }] })).toBe(true);
  });

  it("liste, dans l'ordre, les scripts que la fermeture de la fenêtre ferait perdre", () => {
    const scripts = [script("1", "a"), script("2", "b"), script("3", "c")];
    const drafts = { "1": { code: "a", files: [] }, "2": { code: "b2", files: [] }, "3": { code: "c3", files: [] } };
    expect(unsavedScripts(scripts, drafts).map((s) => s.id)).toEqual(["2", "3"]);
    expect(unsavedScripts(scripts, {})).toEqual([]);
  });
});
