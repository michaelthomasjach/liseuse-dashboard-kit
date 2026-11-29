import type * as d3 from "d3";
import type { Candle } from "../interfaces/Candle.interface";
import type { Indicator } from "../interfaces/Indicator.interface";
import type { IndicatorValue } from "../interfaces/IndicatorValue.interface";
import type { IndicatorCandleMatch } from "../interfaces/IndicatorCandleMatch.interface";
import { candleDetectionName, candleMatchesOf } from "../candleDetection";
import { getIndicatorLanguage } from "../indicatorLanguage";
import "./CandleDetectionHoverTip.css";

export interface CandleDetectionHoverTipProps {
  hoverIndex: number | null;
  /** Pointeur sur le graphique des prix (null ailleurs : volume, autres panneaux). */
  hoverY: number | null;
  data: Candle[];
  indicatorValues: { indicator: Indicator; values: (IndicatorValue | null)[] }[];
  zoomedXScale: d3.ScaleLinear<number, number>;
  zoomedPriceScale: d3.ScaleLinear<number, number>;
  dims: { margin: { top: number; left: number }; boundedWidth: number };
  priceHeight: number;
  upColor?: string;
  downColor?: string;
}

/** « Détection de bougies » : au survol d'une bougie marquée, le nom complet de chaque figure (les tags du graphique
 *  n'en montrent que l'abréviation), dans la langue de l'interface. Posée à côté de la bougie, du côté où il y a de la
 *  place, sans capter le pointeur. */
export function CandleDetectionHoverTip({ hoverIndex, hoverY, data, indicatorValues, zoomedXScale, zoomedPriceScale, dims, priceHeight, upColor, downColor }: CandleDetectionHoverTipProps) {
  if (hoverIndex === null || hoverY === null) return null;
  const candle = data[hoverIndex];
  if (!candle) return null;
  const matches: IndicatorCandleMatch[] = [];
  for (const { indicator, values } of indicatorValues) {
    if (indicator.kind !== "candleDetection" || indicator.hidden) continue;
    const v = values[hoverIndex];
    if (v && typeof v === "object" && "spanIndex" in v) matches.push(...candleMatchesOf(v));
  }
  if (matches.length === 0) return null;
  const language = getIndicatorLanguage();
  const x = zoomedXScale(hoverIndex + 0.5);
  if (!Number.isFinite(x) || x < 0 || x > dims.boundedWidth) return null;
  const y = Math.max(0, Math.min(priceHeight, zoomedPriceScale((candle.high + candle.low) / 2)));
  const onLeft = x > dims.boundedWidth * 0.66;
  return (
    <div
      className={`lq-chart__cdl-tip${onLeft ? " lq-chart__cdl-tip--left" : ""}`}
      role="tooltip"
      style={{ top: dims.margin.top + y, left: dims.margin.left + x }}
    >
      {matches.map((m) => (
        <span key={m.type} className={`lq-chart__cdl-tip-row lq-chart__cdl-tip-row--${m.direction}`}>
          <span
            className="lq-chart__cdl-tip-dot"
            aria-hidden="true"
            style={m.direction === "bullish" && upColor ? { background: upColor } : m.direction === "bearish" && downColor ? { background: downColor } : undefined}
          />
          {candleDetectionName(m.type, language)}
        </span>
      ))}
    </div>
  );
}
