import { describe, expect, it, vi } from "vitest";
import { drawReplayMask } from "./drawReplayMask";
import type { RenderCandlestickChartParams } from "../interfaces/RenderCandlestickChartParams.interface";
import type { ChartCanvasStyle } from "../interfaces/ChartCanvasStyle.interface";

function fakeCtx() {
  const calls: string[] = [];
  const handler: ProxyHandler<Record<string, unknown>> = {
    get: (t, k: string) => (k in t ? t[k] : (...a: unknown[]) => calls.push(`${k}(${a.join(",")})`)),
    set: (t, k: string, v) => ((t[k] = v), true),
  };
  return { ctx: new Proxy({} as Record<string, unknown>, handler) as unknown as CanvasRenderingContext2D, calls };
}

const style = { colorBg: "rgba(255,255,255,0.6)", colorGrid: "#eee", colorMuted: "#888", fontFamily: "sans-serif" } as unknown as ChartCanvasStyle;
const base = {
  zoomedXScale: (i: number) => i * 10,
  zoomedPriceScale: Object.assign((v: number) => v, { ticks: () => [] }),
  dims: { boundedWidth: 500 },
  plotBoundedHeight: 300,
  hovered: false,
  hoverY: null,
  hoverIndex: null,
  futureZoneVisible: false,
  replayPreviewIndex: null,
  replayCutoffIndex: 19,
} as unknown as RenderCandlestickChartParams;

describe("drawReplayMask", () => {
  it("efface le futur (même avec un fond translucide) une fois le replay lancé", () => {
    const { ctx, calls } = fakeCtx();
    drawReplayMask(ctx, { ...base, replayActive: true, replayArmed: false }, style);
    expect(calls).toContain("clearRect(200,0,300,300)");
    expect(calls.some((c) => c.startsWith("fillRect(200"))).toBe(false);
  });
  it("garde l'aperçu translucide pendant le choix du point de départ", () => {
    const { ctx, calls } = fakeCtx();
    drawReplayMask(ctx, { ...base, replayActive: false, replayArmed: true, replayPreviewIndex: 19, replayCutoffIndex: null }, style);
    expect(calls).toContain("fillRect(200,0,300,300)");
    expect(calls.some((c) => c.startsWith("clearRect"))).toBe(false);
  });
});
