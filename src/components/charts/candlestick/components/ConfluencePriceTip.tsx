import { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type * as d3 from "d3";
import { LqThemeProvider } from "../../../../theme";
import { useLqThemeOptional } from "../../../../theme/ThemeProvider";
import type { Indicator } from "../interfaces/Indicator.interface";
import type { IndicatorValue } from "../interfaces/IndicatorValue.interface";
import { getIndicatorLanguage } from "../indicatorLanguage";
import { decimalsFor, formatConfluencePrice, isConfluencePoint, resolveConfluenceSettings, type ConfluenceZone, type IndicatorConfluencePoint } from "../confluence";
import { confluenceBands } from "../render/drawConfluence";
import { uiText } from "../uiText";
import "./TrendCalculatorPane.css";
import "./ConfluencePriceTip.css";
import { formatNumber } from "../../../../theme/numberFormat";

export interface ConfluencePriceTipProps {
  /** Bougie sous le pointeur (même dans l'espace vide à droite des bougies), null hors du graphique. */
  pointerIndex: number | null;
  /** Pointeur sur le graphique des prix (null ailleurs). */
  hoverY: number | null;
  indicatorValues: { indicator: Indicator; values: (IndicatorValue | null)[] }[];
  zoomedXScale: d3.ScaleLinear<number, number>;
  zoomedPriceScale: d3.ScaleLinear<number, number>;
  dims: { margin: { top: number; left: number }; boundedWidth: number };
  priceHeight: number;
}

/**
 * « Confluence des niveaux » : au survol d'une zone (sa bande ou son étiquette), la liste des niveaux qui la composent, chacun avec
 * sa source et son prix exact, le score et ce qu'il compte. Bulle en portail, sans capter le pointeur.
 */
export function ConfluencePriceTip(props: ConfluencePriceTipProps) {
  const { pointerIndex, hoverY, dims } = props;
  const hit = resolveHit(props);
  const anchorRef = useRef<HTMLSpanElement>(null);
  const bubbleRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const theme = useLqThemeOptional();
  const key = hit ? `${hit.zone.lo}-${hit.zone.hi}` : "";
  useLayoutEffect(() => {
    const a = anchorRef.current?.getBoundingClientRect();
    const b = bubbleRef.current;
    if (!a || !b) return setPos(null);
    const w = b.offsetWidth;
    const h = b.offsetHeight;
    const M = 6;
    let left = a.left + 16;
    if (left + w > window.innerWidth - M) left = a.left - 16 - w;
    let top = a.top + 14;
    if (top + h > window.innerHeight - M) top = a.top - 14 - h;
    setPos({ top: Math.max(M, top), left: Math.max(M, left) });
  }, [key, pointerIndex, hoverY]);
  if (!hit) return null;
  const bubble = (
    <div ref={bubbleRef} role="tooltip" className="lq-tooltip lq-tcalc__bubble lq-confluence-tip" style={pos ?? { top: 0, left: 0, visibility: "hidden" }}>
      <ZoneCard zone={hit.zone} point={hit.point} />
    </div>
  );
  return (
    <>
      <span ref={anchorRef} aria-hidden="true" style={{ position: "absolute", top: dims.margin.top + hit.y, left: dims.margin.left + hit.x, width: 1, height: 1, pointerEvents: "none" }} />
      {typeof document !== "undefined"
        ? createPortal(
            theme ? (
              <LqThemeProvider palette={theme.palette} surface={theme.surface} font={theme.font} style={{ display: "contents" }}>
                {bubble}
              </LqThemeProvider>
            ) : (
              bubble
            ),
            document.body
          )
        : null}
    </>
  );
}

function ZoneCard({ zone, point }: { zone: ConfluenceZone; point: IndicatorConfluencePoint }) {
  const lang = getIndicatorLanguage();
  const dec = decimalsFor(point.tolerance);
  const fmt = (v: number, extra = 1) => formatConfluencePrice(v, dec + extra, lang);
  const side =
    zone.side === "support"
      ? uiText("Support (sous le cours)", "Support (below price)", "Soporte (bajo el precio)")
      : zone.side === "resistance"
        ? uiText("Résistance (au-dessus du cours)", "Resistance (above price)", "Resistencia (sobre el precio)")
        : uiText("Le cours est dans la zone", "Price is inside the zone", "El precio está en la zona");
  const dist = zone.side === "at" ? 0 : zone.side === "support" ? point.close - zone.hi : zone.lo - point.close;
  const distAtr = point.atr ? dist / point.atr : null;
  const score = formatNumber(Math.round(zone.score * 100) / 100, lang === "fr" ? "fr-FR" : "en-US");
  return (
    <div className={`lq-tcalc__tipcard lq-confluence-tip__card is-${zone.side}`}>
      <div className="lq-confluence-tip__head">
        <span className="lq-confluence-tip__title">
          Confluence ×{zone.count} · {fmt(zone.lo, 0)}
          {zone.hi !== zone.lo ? `–${fmt(zone.hi, 0)}` : ""}
        </span>
        <span className="lq-confluence-tip__side">{side}</span>
      </div>
      <ul className="lq-confluence-tip__list">
        {[...zone.levels]
          .sort((a, b) => b.price - a.price)
          .map((l, i) => (
            <li key={i} className="lq-confluence-tip__row">
              <span className="lq-confluence-tip__name">{l.label}</span>
              <span className="lq-confluence-tip__price">{fmt(l.price)}</span>
            </li>
          ))}
      </ul>
      <p className="lq-confluence-tip__meta">
        {uiText(
          `Score ${score} (${zone.count} source${zone.count > 1 ? "s" : ""} distincte${zone.count > 1 ? "s" : ""}, pondérées)`,
          `Score ${score} (${zone.count} distinct source${zone.count > 1 ? "s" : ""}, weighted)`,
          `Puntuación ${score} (${zone.count} fuentes)`
        )}
        {zone.side !== "at"
          ? ` · ${uiText("à", "", "a")} ${fmt(dist, 0)}${distAtr !== null ? ` (${formatNumber(Math.round(distAtr * 10) / 10, lang === "fr" ? "fr-FR" : "en-US")} ATR)` : ""} ${uiText("du cours", "from price", "del precio")}`
          : ""}
      </p>
      {point.missing.length > 0 && (
        <p className="lq-confluence-tip__meta">
          {uiText("Sources ignorées", "Sources ignored", "Fuentes ignoradas")} : {point.missing.map((m) => `${m.label} (${m.reason})`).join(" · ")}
        </p>
      )}
    </div>
  );
}

function resolveHit({ pointerIndex, hoverY, indicatorValues, zoomedXScale, zoomedPriceScale, dims, priceHeight }: ConfluencePriceTipProps): {
  zone: ConfluenceZone;
  point: IndicatorConfluencePoint;
  x: number;
  y: number;
} | null {
  if (pointerIndex === null || hoverY === null || hoverY < 0 || hoverY > priceHeight) return null;
  const x = zoomedXScale(pointerIndex + 0.5);
  for (const { indicator, values } of indicatorValues) {
    if (indicator.kind !== "confluence" || indicator.hidden) continue;
    let p: IndicatorConfluencePoint | null = null;
    for (let i = values.length - 1; i >= 0 && !p; i--) if (isConfluencePoint(values[i])) p = values[i] as IndicatorConfluencePoint;
    if (!p || !p.zones.length) continue;
    const cfg = resolveConfluenceSettings(indicator.confluence);
    const bands = confluenceBands(p, cfg, (v) => zoomedPriceScale(v), dims.boundedWidth, (t) => t.length * 6.2);
    // La plus fine d'abord quand deux bandes se chevauchent à l'écran.
    const hits = bands.filter((b) => (hoverY >= b.top - 2 && hoverY <= b.bottom + 2) || (cfg.showLabels && x >= b.box.x && hoverY >= b.box.y && hoverY <= b.box.y + b.box.h));
    if (!hits.length) continue;
    hits.sort((a, b) => a.bottom - a.top - (b.bottom - b.top));
    return { zone: hits[0].zone, point: p, x: Math.min(Math.max(0, x), dims.boundedWidth), y: hoverY };
  }
  return null;
}
