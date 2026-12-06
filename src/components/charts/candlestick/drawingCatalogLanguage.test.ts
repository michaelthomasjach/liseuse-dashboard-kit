import { afterEach, describe, expect, it } from "vitest";
import { setIndicatorLanguage } from "./indicatorLanguage";
import { DRAWING_TOOL_CATEGORIES, DRAWING_TOOL_SUBGROUP_LABELS, MULTI_POINT_TOOLS, drawingNoun, toolMetaForType } from "./drawingCatalog";
import { drawingToolDescription, drawingToolSummary } from "./drawingDescriptions";
import { LINE_STYLE_LABELS } from "./components/LineStrokePickers";

afterEach(() => setIndicatorLanguage("fr"));

describe("outils de dessin dans la langue de l'interface", () => {
  it("garde les noms français par défaut", () => {
    expect(toolMetaForType("trendline").label).toBe("Ligne de tendance");
    expect(DRAWING_TOOL_CATEGORIES[0].label).toBe("Lignes");
    expect(DRAWING_TOOL_SUBGROUP_LABELS.channels).toBe("Canaux");
    expect(MULTI_POINT_TOOLS.longPosition!.labels).toEqual(["Entrée", "Objectif", "Stop"]);
    expect(drawingNoun({ lineType: "rectangle" })).toEqual({ the: "le rectangle", of: "du rectangle", bare: "rectangle" });
    expect(LINE_STYLE_LABELS.dashed).toBe("Tirets");
    expect(drawingToolSummary("trendline")).toMatch(/^Deux clics/);
  });

  it("traduit en anglais", () => {
    setIndicatorLanguage("en");
    expect(toolMetaForType("trendline").label).toBe("Trend line");
    expect(DRAWING_TOOL_CATEGORIES.find((c) => c.id === "textNotes")!.label).toBe("Text and notes");
    expect(DRAWING_TOOL_SUBGROUP_LABELS.channels).toBe("Channels");
    expect(MULTI_POINT_TOOLS.longPosition!.labels).toEqual(["Entry", "Target", "Stop"]);
    expect(drawingNoun({ lineType: "rectangle" })).toEqual({ the: "the rectangle", of: "of the rectangle", bare: "rectangle" });
    expect(LINE_STYLE_LABELS.dashed).toBe("Dashed");
    expect(drawingToolSummary("trendline")).toMatch(/^Two clicks/);
  });

  it("traduit en espagnol, l'anglais à défaut", () => {
    setIndicatorLanguage("es");
    expect(toolMetaForType("trendline").label).toBe("Línea de tendencia");
    expect(drawingNoun({ lineType: "channel" }).of).toBe("del canal");
    expect(drawingToolDescription("measure")).toMatch(/^\*\*Two clicks/);
  });

  it("a une explication anglaise pour chaque outil expliqué en français", () => {
    setIndicatorLanguage("en");
    for (const category of DRAWING_TOOL_CATEGORIES) {
      for (const tool of category.tools) {
        setIndicatorLanguage("fr");
        const fr = drawingToolDescription(tool.type);
        setIndicatorLanguage("en");
        if (fr) expect(drawingToolDescription(tool.type), tool.type).not.toBe(fr);
      }
    }
  });
});
