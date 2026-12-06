import { afterEach, describe, expect, it } from "vitest";
import type { IndicatorKind } from "./interfaces/IndicatorKind.interface";
import type { DrawingToolType } from "./interfaces/DrawingToolType.interface";
import { setIndicatorLanguage } from "./indicatorLanguage";
import { INDICATOR_DESCRIPTIONS, VOLUME_DESCRIPTION, indicatorDescription, volumeDescription } from "./indicatorDescriptions";
import { INDICATOR_DESCRIPTIONS_EN, VOLUME_DESCRIPTION_EN } from "./indicatorDescriptions.en";
import { INDICATOR_HELP_DETAILS, INDICATOR_HELP_KINDS, indicatorHelpPage } from "./indicatorHelp";
import { INDICATOR_HELP_DETAILS_EN } from "./indicatorHelp.en";
import { DRAWING_TOOL_DESCRIPTIONS } from "./drawingDescriptions";
import { DRAWING_TOOL_DESCRIPTIONS_EN } from "./drawingDescriptions.en";
import { RSI_ZONE_LINE_LABELS } from "./rsiZones";
import { MACD_ZONE_LINE_LABELS } from "./macdZones";
import { DONCHIAN_LINE_LABELS } from "./donchian";

afterEach(() => setIndicatorLanguage("fr"));

const keys = <T extends object>(o: T) => Object.keys(o).sort();
const ILLUSTRATIONS = /\[\[illustration:([\w-]+)\|/g;
const illustrations = (text: string) => [...text.matchAll(ILLUSTRATIONS)].map((m) => m[1]);
const headingCount = (text: string) => (text.match(/^## /gm) ?? []).length;

describe("aide des indicateurs et des outils de dessin en anglais", () => {
  it("chaque description française a son pendant anglais, mêmes parties et mêmes illustrations", () => {
    expect(keys(INDICATOR_DESCRIPTIONS_EN)).toEqual(keys(INDICATOR_DESCRIPTIONS));
    for (const kind of keys(INDICATOR_DESCRIPTIONS) as IndicatorKind[]) {
      const fr = INDICATOR_DESCRIPTIONS[kind]!;
      const en = INDICATOR_DESCRIPTIONS_EN[kind]!;
      expect(en, kind).not.toBe(fr);
      expect(headingCount(en), kind).toBe(headingCount(fr));
      expect(illustrations(en), kind).toEqual(illustrations(fr));
    }
    expect(headingCount(VOLUME_DESCRIPTION_EN)).toBe(headingCount(VOLUME_DESCRIPTION));
  });

  it("chaque fiche d'aide française a son pendant anglais, mêmes réglages", () => {
    expect(keys(INDICATOR_HELP_DETAILS_EN)).toEqual(keys(INDICATOR_HELP_DETAILS));
    for (const kind of keys(INDICATOR_HELP_DETAILS) as IndicatorKind[]) {
      const fr = INDICATOR_HELP_DETAILS[kind]!;
      const en = INDICATOR_HELP_DETAILS_EN[kind]!;
      expect(en.params.length, kind).toBe(fr.params.length);
      expect(en.params.map((p) => p.tab), kind).toEqual(fr.params.map((p) => p.tab));
      expect(en.formula.length, kind).toBe(fr.formula.length);
      expect(en.related, kind).toEqual(fr.related);
    }
  });

  it("chaque outil de dessin expliqué en français l'est entièrement en anglais", () => {
    expect(keys(DRAWING_TOOL_DESCRIPTIONS_EN)).toEqual(keys(DRAWING_TOOL_DESCRIPTIONS));
    for (const tool of keys(DRAWING_TOOL_DESCRIPTIONS) as DrawingToolType[]) {
      expect(headingCount(DRAWING_TOOL_DESCRIPTIONS_EN[tool]!), tool).toBe(headingCount(DRAWING_TOOL_DESCRIPTIONS[tool]!));
    }
  });

  it("les pages d'aide anglaises retrouvent toutes leurs parties", () => {
    for (const kind of INDICATOR_HELP_KINDS) {
      setIndicatorLanguage("fr");
      const fr = indicatorHelpPage(kind)!;
      setIndicatorLanguage("en");
      const en = indicatorHelpPage(kind)!;
      expect(en.definition, kind).toBe(INDICATOR_DESCRIPTIONS_EN[kind]!.split(/^## /m)[0].trim());
      for (const part of ["history", "basics", "summary", "limits", "settingsNotes"] as const) {
        expect(en[part] === null, `${kind} ${part}`).toBe(fr[part] === null);
      }
      expect(en.lookFor?.cases.length, kind).toBe(fr.lookFor?.cases.length);
      expect(en.reading.length, kind).toBe(fr.reading.length);
      expect(en.params, kind).toBe(INDICATOR_HELP_DETAILS_EN[kind]!.params);
    }
  });

  it("garde le français par défaut et donne l'anglais à l'espagnol", () => {
    expect(indicatorDescription("sma")).toBe(INDICATOR_DESCRIPTIONS.sma);
    expect(volumeDescription()).toBe(VOLUME_DESCRIPTION);
    expect(indicatorHelpPage("rsi")!.params).toBe(INDICATOR_HELP_DETAILS.rsi!.params);
    setIndicatorLanguage("es");
    expect(indicatorDescription("sma")).toBe(INDICATOR_DESCRIPTIONS_EN.sma);
    expect(volumeDescription()).toBe(VOLUME_DESCRIPTION_EN);
  });

  it("traduit les noms des lignes RSI, MACD et Donchian à l'affichage", () => {
    expect(RSI_ZONE_LINE_LABELS.overboughtMean).toEqual({ name: "Surachat : moyenne des pics", short: "Moy. surachat" });
    expect(MACD_ZONE_LINE_LABELS.peakMax.short).toBe("Max pics");
    expect(DONCHIAN_LINE_LABELS.upper).toBe("Bande supérieure");
    setIndicatorLanguage("en");
    expect(RSI_ZONE_LINE_LABELS.overboughtMean.name).toBe("Overbought: average of peaks");
    expect(MACD_ZONE_LINE_LABELS.troughMin.short).toBe("Min troughs");
    expect(DONCHIAN_LINE_LABELS.upper).toBe("Upper band");
  });
});
