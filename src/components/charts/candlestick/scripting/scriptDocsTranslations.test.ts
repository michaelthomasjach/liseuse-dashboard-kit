import { afterEach, describe, expect, it } from "vitest";
import { SCRIPT_API_REFERENCE, getScriptApiReference } from "./scriptApiReference";
import { SCRIPT_API_REFERENCE_EN } from "./scriptApiReferenceEn";
import { SCRIPT_EXAMPLES, getScriptExamples } from "./scriptExamples";
import { SCRIPT_EXAMPLE_COMMENTS_EN, SCRIPT_EXAMPLE_TEXT_EN } from "./scriptExamplesEn";
import { SCRIPT_TUTORIAL_TRACKS, getScriptTutorialTracks } from "./scriptTutorialSteps";
import { SCRIPT_TUTORIAL_COMMENTS_EN, SCRIPT_TUTORIAL_TEXT_EN } from "./scriptTutorialStepsEn";
import { SCRIPT_API_COMPLETIONS, getScriptApiCompletions } from "./scriptApiCompletions";
import { SCRIPT_API_COMPLETION_DETAILS_EN } from "./scriptApiCompletionsEn";
import { SCRIPT_BLOCK_TEMPLATES, getScriptBlockTemplates } from "./scriptBlockTemplates";
import { SCRIPT_BLOCK_TEMPLATE_COMMENTS_EN, SCRIPT_BLOCK_TEMPLATE_TEXT_EN } from "./scriptBlockTemplatesEn";
import { codeComments, translateCodeComments } from "./scriptDocsLanguage";
import { SCRIPT_DOCS_NAV, getScriptDocsNav, searchDocsNav } from "./scriptDocsNav";
import { searchScriptDocs } from "./docsSearch/scriptDocsSearch";
import { checkScriptDocsAnswer, scriptDocsPrompt } from "./docsSearch/scriptDocsAnswer";
import { setIndicatorLanguage } from "../indicatorLanguage";

/** Same code with every comment removed and trailing spaces trimmed: what must stay identical between languages. */
function stripComments(code: string): string {
  const blank = Object.fromEntries(codeComments(code).map((text) => [text, ""]));
  return translateCodeComments(code, blank)
    .split("\n")
    .map((line) => line.replace(/\s*\/\/\s*$/, "").replace(/\s*\/\*\*?\s*\*\/\s*$/, "").trimEnd())
    .join("\n");
}

/** French comments without a translation in `table`. */
function missingComments(codes: string[], table: Record<string, string>): string[] {
  return [...new Set(codes.flatMap(codeComments))].filter((text) => !Object.prototype.hasOwnProperty.call(table, text));
}

afterEach(() => setIndicatorLanguage("fr"));

describe("documentation du scripting en anglais : couverture", () => {
  it("chaque section de la référence a son pendant anglais, bloc pour bloc", () => {
    expect(SCRIPT_API_REFERENCE_EN.map((s) => s.id)).toEqual(SCRIPT_API_REFERENCE.map((s) => s.id));
    SCRIPT_API_REFERENCE.forEach((fr, i) => {
      const en = SCRIPT_API_REFERENCE_EN[i];
      expect(en.blocks.map((b) => b.kind), `section ${fr.id}`).toEqual(fr.blocks.map((b) => b.kind));
      fr.blocks.forEach((frBlock, j) => {
        const enBlock = en.blocks[j];
        const where = `section ${fr.id}, bloc ${j}`;
        expect(enBlock.keywords, where).toEqual(frBlock.keywords);
        expect(enBlock.diagramKey, where).toEqual(frBlock.diagramKey);
        expect(enBlock.items?.length, where).toEqual(frBlock.items?.length);
        if (frBlock.kind === "code") expect(stripComments(enBlock.code ?? ""), where).toEqual(stripComments(frBlock.code ?? ""));
        if (frBlock.kind === "heading" && /^[@a-zA-Z_.…\u200b][\w.]*\s*\(/.test(frBlock.text ?? "")) expect(enBlock.text, where).toEqual(frBlock.text);
        if (frBlock.kind === "text" || frBlock.kind === "heading") expect(enBlock.text, where).toBeTruthy();
      });
    });
  });

  it("chaque exemple a son titre, sa description et ses commentaires en anglais", () => {
    for (const example of SCRIPT_EXAMPLES) {
      expect(SCRIPT_EXAMPLE_TEXT_EN[example.id], example.id).toBeDefined();
    }
    expect(Object.keys(SCRIPT_EXAMPLE_TEXT_EN).sort()).toEqual(SCRIPT_EXAMPLES.map((e) => e.id).sort());
    const codes = SCRIPT_EXAMPLES.flatMap((e) => [e.code, ...(e.files ?? []).map((f) => f.code)]);
    expect(missingComments(codes, SCRIPT_EXAMPLE_COMMENTS_EN)).toEqual([]);
  });

  it("chaque parcours et chaque étape du tutoriel a son texte anglais", () => {
    for (const track of SCRIPT_TUTORIAL_TRACKS) {
      const text = SCRIPT_TUTORIAL_TEXT_EN[track.id];
      expect(text, track.id).toBeDefined();
      for (const step of track.steps) {
        const stepText = text.steps[step.id];
        expect(stepText, `${track.id}/${step.id}`).toBeDefined();
        expect(stepText.paragraphs.length, `${track.id}/${step.id}`).toBe(step.paragraphs.length);
        expect(stepText.list?.length, `${track.id}/${step.id}`).toBe(step.list?.length);
      }
    }
    const codes = SCRIPT_TUTORIAL_TRACKS.flatMap((t) => t.steps.map((s) => s.code ?? ""));
    expect(missingComments(codes, SCRIPT_TUTORIAL_COMMENTS_EN)).toEqual([]);
  });

  it("chaque mot-clé de l'autocomplétion et chaque bloc de la palette a son texte anglais", () => {
    expect(SCRIPT_API_COMPLETIONS.filter((c) => !SCRIPT_API_COMPLETION_DETAILS_EN[c.label]).map((c) => c.label)).toEqual([]);
    expect(SCRIPT_BLOCK_TEMPLATES.filter((b) => !SCRIPT_BLOCK_TEMPLATE_TEXT_EN[b.key]).map((b) => b.key)).toEqual([]);
    expect(missingComments(SCRIPT_BLOCK_TEMPLATES.map((b) => b.body), SCRIPT_BLOCK_TEMPLATE_COMMENTS_EN)).toEqual([]);
  });
});

describe("documentation du scripting : choix de la langue", () => {
  it("le français reste la source, tel quel", () => {
    expect(getScriptApiReference("fr")).toBe(SCRIPT_API_REFERENCE);
    expect(getScriptExamples("fr")).toBe(SCRIPT_EXAMPLES);
    expect(getScriptTutorialTracks("fr")).toBe(SCRIPT_TUTORIAL_TRACKS);
    expect(getScriptApiCompletions("fr")).toBe(SCRIPT_API_COMPLETIONS);
    expect(getScriptBlockTemplates("fr")).toBe(SCRIPT_BLOCK_TEMPLATES);
    expect(getScriptDocsNav("fr")).toBe(SCRIPT_DOCS_NAV);
  });

  it("l'anglais (et l'espagnol, qui le lit) garde le code et traduit seulement ses commentaires", () => {
    const en = getScriptExamples("en");
    expect(getScriptExamples("es")).toBe(en);
    en.forEach((example, i) => {
      expect(example.id).toBe(SCRIPT_EXAMPLES[i].id);
      expect(stripComments(example.code)).toBe(stripComments(SCRIPT_EXAMPLES[i].code));
    });
    const tracks = getScriptTutorialTracks("en");
    expect(tracks[0].steps[0].title).toMatch(/^Step 1/);
  });

  it("les ancres sont les mêmes dans toutes les langues", () => {
    const fr = getScriptDocsNav("fr");
    const en = getScriptDocsNav("en");
    expect(en.map((s) => s.headings.map((h) => h.id))).toEqual(fr.map((s) => s.headings.map((h) => h.id)));
    expect(en.find((s) => s.id === "market")?.title).toBe("market.*");
  });

  it("la recherche et la réponse travaillent sur la documentation anglaise", () => {
    const result = searchScriptDocs("Can I use several timeframes?", { language: "en" });
    expect(result.excerpts.length).toBeGreaterThan(0);
    expect(result.excerpts.map((e) => e.id)).toContain("lq-script-docs-heading-market-market-resample-interval");
    expect(searchDocsNav("moving average", "en").length).toBeGreaterThan(0);
    const { system, prompt } = scriptDocsPrompt("Can I use several timeframes?", result.excerpts, [], "en");
    expect(system).toMatch(/in English/);
    expect(prompt).toMatch(/^Question: /);
    const checked = checkScriptDocsAnswer({ verdict: "absent", explanation: "Not found.", references: [] }, result.excerpts, [{ name: "market.foo", suggestions: ["market.close"] }], "en");
    expect(checked.explanation).toBe("Not found.");
    const guarded = checkScriptDocsAnswer({ verdict: "existe", explanation: "Yes.", references: [] }, result.excerpts, [{ name: "market.foo", suggestions: ["market.close"] }], "en");
    expect(guarded.explanation).toMatch(/^Not found in the documentation: "market.foo" does not exist/);
  });
});
