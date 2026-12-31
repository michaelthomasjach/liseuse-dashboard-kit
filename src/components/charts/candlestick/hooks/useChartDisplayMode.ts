import { useEffect, useMemo, useRef, useState } from "react";
import type { Candle } from "../interfaces/Candle.interface";
import type { ChartDisplayMode } from "../interfaces/ChartDisplayMode.interface";
import { computeHeikinAshiCandles, resolveRenkoBrickSize, computeRenkoBricks, computeLineBreakBricks, type RenkoSettings } from "../chartModes";

export interface UseChartDisplayModeArgs {
  data: Candle[];
  visibleRange: { start: number; end: number };
  renkoAtrPeriod: number;
  /** Renko : taille fixe ou ATR, et prix suivis (clôture ou plus haut / plus bas) — réglages de l'onglet Renko. */
  renko?: Omit<RenkoSettings, "atrPeriod">;
  /** Line Break : lignes à dépasser pour un renversement (défaut 3). */
  lineBreakLines?: number;
  defaultChartDisplayMode: ChartDisplayMode | undefined;
  /** Mode tenu par l'application (prop `chartDisplayMode`) : suivi à chaque changement (onglet, fenêtre). */
  chartDisplayMode?: ChartDisplayMode;
}

/** How the price series itself is drawn (candle/line/Heikin Ashi/Renko/Line Break) — see
 *  `CandlestickChartProps.defaultChartDisplayMode`/`onChartDisplayModeChange` — plus every
 *  display-mode-specific transform of `data` the canvas draw effect actually paints from. */
export function useChartDisplayMode({ data, visibleRange, renkoAtrPeriod, renko, lineBreakLines = 3, defaultChartDisplayMode, chartDisplayMode: controlledMode }: UseChartDisplayModeArgs) {
  const [chartDisplayMode, setChartDisplayMode] = useState<ChartDisplayMode>(controlledMode ?? defaultChartDisplayMode ?? "candle");
  useEffect(() => {
    if (controlledMode) setChartDisplayMode(controlledMode);
  }, [controlledMode]);
  const [displayModeOpen, setDisplayModeOpen] = useState(false);
  const displayModeAnchorRef = useRef<HTMLButtonElement>(null);

  // Each entry carries its absolute index in `data` (not just its position within this slice)
  // — that's what positions it on the index-based `zoomedXScale` (as `i + 0.5`, the slot center).
  const visible = useMemo(() => {
    if (data.length === 0) return [];
    const start = Math.max(0, visibleRange.start - 2);
    const end = Math.min(data.length, visibleRange.end + 2);
    return data.slice(start, end).map((d, k) => ({ d, i: start + k }));
  }, [data, visibleRange]);

  // Gated on the active mode (not just `data`) so the other two never do their O(n) pass while
  // unused — cheap to flip back and forth since switching modes just recomputes the one that's
  // now active instead of paying for all three on every data change.
  const heikinAshiCandles = useMemo(
    () => (chartDisplayMode === "heikinAshi" ? computeHeikinAshiCandles(data) : null),
    [data, chartDisplayMode]
  );
  const renkoBricks = useMemo(() => {
    if (chartDisplayMode !== "renko") return [];
    const brickSize = resolveRenkoBrickSize(data, { ...renko, atrPeriod: renkoAtrPeriod });
    return computeRenkoBricks(data, brickSize, renko?.source);
  }, [data, chartDisplayMode, renkoAtrPeriod, renko?.boxMode, renko?.boxSize, renko?.source]); // eslint-disable-line react-hooks/exhaustive-deps
  const lineBreakBricks = useMemo(
    () => (chartDisplayMode === "lineBreak" ? computeLineBreakBricks(data, Math.max(2, Math.round(lineBreakLines))) : []),
    [data, chartDisplayMode, lineBreakLines]
  );

  return {
    chartDisplayMode,
    setChartDisplayMode,
    displayModeOpen,
    setDisplayModeOpen,
    displayModeAnchorRef,
    visible,
    heikinAshiCandles,
    renkoBricks,
    lineBreakBricks,
  };
}
