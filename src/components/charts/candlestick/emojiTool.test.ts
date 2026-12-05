import { describe, expect, it } from "vitest";
import * as d3 from "d3";
import { EMOJI_CATEGORIES, RECENT_EMOJIS_LIMIT, withRecentEmoji } from "./emojiCatalog";
import { distanceToDrawing, type HitTestContext } from "./drawingHitTest";
import { DRAWING_TOOL_CATEGORIES, toolMetaForType } from "./drawingCatalog";
import { allowsDragPlacement } from "./hooks/drawPlacementGesture";
import type { TrendLineDrawing } from "./interfaces/TrendLineDrawing.interface";

const day = (i: number) => new Date(Date.UTC(2026, 0, 1 + i));
const ctx: HitTestContext = {
  dims: { boundedWidth: 1000 },
  plotBoundedHeight: 500,
  priceHeight: 500,
  // Une bougie = 10 px ; prix 0 → 500 px, 100 → 0 px.
  zoomedXScale: d3.scaleLinear().domain([0, 100]).range([0, 1000]),
  zoomedPriceScale: d3.scaleLinear().domain([0, 100]).range([500, 0]),
  indexForDate: (d: Date) => Math.round((d.getTime() - day(0).getTime()) / 86400000),
  pixelYForDrawing: () => 0,
  overlayProjections: [],
  data: [],
};

describe("outil Émojis", () => {
  it("garde les récents en tête, sans doublon, bornés", () => {
    expect(withRecentEmoji(["😀", "🚀"], "🚀")).toEqual(["🚀", "😀"]);
    const many = Array.from({ length: 40 }, (_, i) => String(i));
    expect(withRecentEmoji(many, "🔥")).toHaveLength(RECENT_EMOJIS_LIMIT);
  });

  it("propose les huit catégories, sans doublon dans une catégorie", () => {
    expect(EMOJI_CATEGORIES.map((c) => c.id)).toEqual(["smileys", "animals", "food", "activities", "travel", "objects", "symbols", "flags"]);
    for (const c of EMOJI_CATEGORIES) {
      expect(c.emojis.length).toBeGreaterThan(10);
      expect(c.emojis.join("")).not.toMatch(/[A-Za-z]/);
    }
  });

  it("a sa catégorie juste après « Texte et notes », posée d'un clic", () => {
    const ids = DRAWING_TOOL_CATEGORIES.map((c) => c.id);
    expect(ids.indexOf("emoji")).toBe(ids.indexOf("textNotes") + 1);
    expect(toolMetaForType("emoji").label).toBe("Émojis");
    expect(allowsDragPlacement("emoji")).toBe(false);
  });

  it("touche l'émoji dans sa boîte centrée sur le point", () => {
    const dr: TrendLineDrawing = { id: "e", x1: day(10), y1: 50, x2: day(10), y2: 50, lineType: "emoji", text: "🚀", textSize: 20 };
    // Centre : x = (10 + 0.5) * 10 = 105, y = 250.
    expect(distanceToDrawing(dr, 105, 250, ctx)).toBe(0);
    expect(distanceToDrawing(dr, 114, 259, ctx)).toBe(0);
    expect(distanceToDrawing(dr, 125, 250, ctx)).toBeCloseTo(10, 5);
  });
});

describe("Bulle légende", () => {
  it("est dans « Texte et notes » et se touche sur la bulle comme sur sa pointe", () => {
    expect(DRAWING_TOOL_CATEGORIES.find((c) => c.id === "textNotes")!.tools.some((t) => t.type === "callout")).toBe(true);
    const dr: TrendLineDrawing = { id: "c", x1: day(10), y1: 20, x2: day(30), y2: 60, lineType: "callout", text: "Cassure", textSize: 12 };
    // Bulle : coin bas gauche (305, 200), elle monte au-dessus.
    expect(distanceToDrawing(dr, 310, 190, ctx)).toBe(0);
    // Ancre (105, 400) : sur la pointe.
    expect(distanceToDrawing(dr, 105, 400, ctx)).toBeCloseTo(0, 5);
    expect(distanceToDrawing(dr, 900, 450, ctx)).toBeGreaterThan(100);
  });
});
