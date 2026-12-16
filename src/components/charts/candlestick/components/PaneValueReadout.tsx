import type { Indicator } from "../interfaces/Indicator.interface";
import type { IndicatorValue } from "../interfaces/IndicatorValue.interface";
import { defaultIndicatorColor, paneValueFormatter } from "../indicatorCatalog";
import { formatCompactNumber } from "../formatting";

/** Une valeur de la ligne de titre d'un panneau : son nom (facultatif), sa valeur, sa couleur de tracé. */
interface ReadoutPart {
  key: string;
  label?: string;
  text: string;
  /** Couleur explicite, sinon une classe de sens (hausse / baisse) ou la couleur atténuée du thème. */
  color?: string;
  tone?: "up" | "down" | "muted";
}

/** Les valeurs d'un indicateur de panneau à une bougie, une par série tracée (MACD : MACD, signal, histogramme ;
 *  ADX : ADX, +DI, −DI ; panneau de script : chacune de ses séries ; RSI, CHOP… : la valeur seule), avec la couleur
 *  de leur trait — la même que `drawOwnPaneIndicatorSeries`. */
export function paneReadoutParts(ind: Indicator, value: IndicatorValue, colorIndex: number): ReadoutPart[] | null {
  const base = ind.color ?? (colorIndex >= 0 ? defaultIndicatorColor(colorIndex) : undefined);
  const fmt = paneValueFormatter(ind) ?? formatCompactNumber;
  if (typeof value === "number") return [{ key: "v", text: fmt(value), color: base }];
  if (typeof value !== "object" || value === null) return null;
  if ("macd" in value) {
    const hist = value.histogram;
    const histColor = hist === null ? undefined : hist >= 0 ? ind.macdHistogramUpColor : ind.macdHistogramDownColor;
    const macdColor = ind.macdCrossColors && value.signal !== null ? (value.macd >= value.signal ? ind.macdLineAboveColor : ind.macdLineBelowColor) : base;
    return [
      { key: "macd", label: "MACD", text: formatCompactNumber(value.macd), color: macdColor ?? base, tone: macdColor ? undefined : ind.macdCrossColors && value.signal !== null ? (value.macd >= value.signal ? "up" : "down") : undefined },
      { key: "signal", label: "Signal", text: value.signal !== null ? formatCompactNumber(value.signal) : "–", color: ind.macdSignalColor, tone: ind.macdSignalColor ? undefined : "muted" },
      { key: "hist", label: "Hist", text: hist !== null ? formatCompactNumber(hist) : "–", color: histColor, tone: histColor || hist === null ? undefined : hist >= 0 ? "up" : "down" },
    ];
  }
  if ("adx" in value && "plusDI" in value) {
    return [
      { key: "adx", label: "ADX", text: formatCompactNumber(value.adx), color: base },
      { key: "plus", label: "+DI", text: formatCompactNumber(value.plusDI), color: ind.adxPlusColor, tone: ind.adxPlusColor ? undefined : "up" },
      { key: "minus", label: "-DI", text: formatCompactNumber(value.minusDI), color: ind.adxMinusColor, tone: ind.adxMinusColor ? undefined : "down" },
    ];
  }
  if ("multi" in value) {
    return (ind.customData?.multiSeries ?? [])
      .map((entry, subIdx): ReadoutPart | null => {
        const sub = value.multi[entry.key];
        if (sub === null || sub === undefined) return null;
        const text = typeof sub === "number" ? fmt(sub) : `${formatCompactNumber(sub.upper)}/${formatCompactNumber(sub.lower)}`;
        return { key: entry.key, label: entry.label, text, color: entry.color ?? (colorIndex >= 0 ? defaultIndicatorColor(colorIndex + subIdx) : undefined) };
      })
      .filter((p): p is ReadoutPart => p !== null);
  }
  return null;
}

/** Valeurs d'un panneau d'indicateur, chacune dans la couleur de sa série : ligne de titre dépliée comme repliée, en
 *  bas comme sur les côtés. */
export function PaneValueReadout({ ind, value, colorIndex }: { ind: Indicator; value: IndicatorValue; colorIndex: number }) {
  const parts = paneReadoutParts(ind, value, colorIndex);
  if (!parts || parts.length === 0) return null;
  return (
    <span className="lq-chart__symbol-info-ohlc lq-chart__pane-readout">
      {parts.map((p) => (
        <span
          key={p.key}
          className={["lq-chart__pane-readout-item", p.tone && !p.color && `lq-chart__pane-readout-item--${p.tone}`].filter(Boolean).join(" ")}
          style={p.color ? { color: p.color } : undefined}
        >
          {p.label && <span className="lq-chart__pane-readout-label">{p.label}</span>}
          {p.text}
        </span>
      ))}
    </span>
  );
}
