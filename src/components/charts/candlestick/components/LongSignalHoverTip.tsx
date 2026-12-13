import type * as d3 from "d3";
import type { Candle } from "../interfaces/Candle.interface";
import type { Indicator } from "../interfaces/Indicator.interface";
import type { IndicatorValue } from "../interfaces/IndicatorValue.interface";
import { isLongSignalPoint, LONG_SIGNAL_DEFAULTS, longSignalCriteria, longSignalOptionsOf } from "../longSignal";
import { longSignalCenterY, longSignalRadius } from "../render/drawLongSignal";
import { getIndicatorLanguage } from "../indicatorLanguage";
import "./CandleDetectionHoverTip.css";

export interface LongSignalHoverTipProps {
  hoverIndex: number | null;
  /** Pointeur sur le graphique des prix (null ailleurs). */
  hoverY: number | null;
  data: Candle[];
  indicatorValues: { indicator: Indicator; values: (IndicatorValue | null)[] }[];
  zoomedXScale: d3.ScaleLinear<number, number>;
  zoomedPriceScale: d3.ScaleLinear<number, number>;
  dims: { margin: { top: number; left: number }; boundedWidth: number };
  priceHeight: number;
}

/** « Signal Long RSI/MACD/3LB » : au survol d'une pastille L, les six critères réunis sur cette bougie. Même boîte que
 *  l'infobulle de « Détection de bougies », sans capter le pointeur. */
export function LongSignalHoverTip({ hoverIndex, hoverY, data, indicatorValues, zoomedXScale, zoomedPriceScale, dims, priceHeight }: LongSignalHoverTipProps) {
  if (hoverIndex === null || hoverY === null) return null;
  const candle = data[hoverIndex];
  if (!candle) return null;
  const hit = indicatorValues.find(({ indicator, values }) => indicator.kind === "longSignal" && !indicator.hidden && isLongSignalPoint(values[hoverIndex]));
  if (!hit) return null;
  const r = longSignalRadius();
  const cy = longSignalCenterY(zoomedPriceScale(candle.low), priceHeight, r);
  if (Math.abs(hoverY - cy) > r + 6) return null;
  const x = zoomedXScale(hoverIndex + 0.5);
  if (!Number.isFinite(x) || x < 0 || x > dims.boundedWidth) return null;
  const language = getIndicatorLanguage();
  const criteria = longSignalCriteria(longSignalOptionsOf(hit.indicator), language);
  const color = hit.indicator.lsigColor ?? LONG_SIGNAL_DEFAULTS.color;
  const title = language === "en" ? "LONG signal: 6 criteria met" : language === "es" ? "Señal LONG: 6 criterios cumplidos" : "Signal LONG : 6 critères réunis";
  const onLeft = x > dims.boundedWidth * 0.66;
  return (
    <div className={`lq-chart__cdl-tip${onLeft ? " lq-chart__cdl-tip--left" : ""}`} role="tooltip" style={{ top: dims.margin.top + cy, left: dims.margin.left + x }}>
      <span className="lq-chart__cdl-tip-row">{title}</span>
      {criteria.map((c, k) => (
        <span key={k} className="lq-chart__cdl-tip-row">
          <span className="lq-chart__cdl-tip-dot" aria-hidden="true" style={{ background: color }} />
          {k + 1}. {c}
        </span>
      ))}
    </div>
  );
}
