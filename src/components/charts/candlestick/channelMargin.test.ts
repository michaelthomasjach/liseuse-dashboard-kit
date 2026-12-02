import { describe, expect, it } from "vitest";
import { channelEdges, channelMarginPctOf, clampChannelMarginPct, marginBand } from "./channelMargin";
import type { TrendLineDrawing } from "./interfaces/TrendLineDrawing.interface";

const d1 = new Date("2026-11-20T10:00:00Z");
const d2 = new Date("2026-11-28T10:00:00Z");
const channel = (patch: Partial<TrendLineDrawing> = {}): TrendLineDrawing =>
  ({ id: "c", lineType: "channel", x1: d1, y1: 100, x2: d2, y2: 120, channelOffset: -20, ...patch }) as TrendLineDrawing;

describe("marge d'erreur d'un canal", () => {
  it("éteinte par défaut, et seulement pour les canaux", () => {
    expect(channelMarginPctOf(channel())).toBeNull();
    expect(channelMarginPctOf(channel({ channelMargin: true }))).toBe(0.5);
    expect(channelMarginPctOf({ ...channel({ channelMargin: true }), lineType: "extended" } as TrendLineDrawing)).toBeNull();
  });

  it("borne et arrondit le pourcentage", () => {
    expect(clampChannelMarginPct(0)).toBe(0.1);
    expect(clampChannelMarginPct(42)).toBe(10);
    expect(clampChannelMarginPct(1.234)).toBe(1.2);
    expect(clampChannelMarginPct(undefined)).toBe(0.5);
  });

  it("une bande par bord, à ± x % du prix du bord à chaque extrémité", () => {
    const edges = channelEdges(channel());
    expect(edges).toHaveLength(2);
    expect(edges[1][0].y).toBe(80);
    expect(edges[1][1].y).toBe(100);
    const band = marginBand(edges[0], 1);
    expect(band.upper[0].y).toBeCloseTo(101);
    expect(band.upper[1].y).toBeCloseTo(121.2);
    expect(band.lower[0].y).toBeCloseTo(99);
    expect(band.lower[1].y).toBeCloseTo(118.8);
    expect(band.upper[0].x).toBe(d1);
  });

  it("canal disjoint : le second bord va de son point face à x1 vers celui face à x2", () => {
    const d3 = new Date("2026-11-27T10:00:00Z");
    const d4 = new Date("2026-11-21T10:00:00Z");
    const edges = channelEdges(channel({ lineType: "disjointChannel", extraPoints: [{ x: d3, y: 90 }, { x: d4, y: 75 }] }));
    expect(edges[1][0]).toEqual({ x: d4, y: 75 });
    expect(edges[1][1]).toEqual({ x: d3, y: 90 });
  });
});
