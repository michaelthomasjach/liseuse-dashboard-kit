import { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type * as d3 from "d3";
import { LqThemeProvider } from "../../../../theme";
import { useLqThemeOptional } from "../../../../theme/ThemeProvider";
import type { Candle } from "../interfaces/Candle.interface";
import type { Indicator } from "../interfaces/Indicator.interface";
import type { IndicatorValue } from "../interfaces/IndicatorValue.interface";
import { getIndicatorLanguage } from "../indicatorLanguage";
import { fmtSigned, isMtfInertiaPoint, mtfPointPhaseLabel, mtfTfLabel, resolveMtfInertiaSettings, type IndicatorMtfInertiaPoint } from "../mtfInertia";
import { distToSegment, mtfOverlayGeometry } from "../mtfInertiaOverlay";
import { mtfInertiaTips } from "../mtfInertiaTips";
import { TrendTipCard, type TrendTip } from "./TrendCalculatorPane";
import "./TrendCalculatorPane.css";

export interface MtfInertiaPriceTipProps {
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

/**
 * « Inertie multi-UT », calque sur les prix : au survol d'une étiquette de phase, d'une pastille « Sync 100 % » ou de la
 * droite d'une UT, la bulle structurée de ce qu'elle montre, avec le calcul pas à pas sur les chiffres de la bougie.
 * Même géométrie que le dessin (mtfOverlayGeometry) ; bulle en portail, sans capter le pointeur.
 */
export function MtfInertiaPriceTip(props: MtfInertiaPriceTipProps) {
  const { hoverIndex, hoverY, dims } = props;
  const hit = resolveHit(props);
  const anchorRef = useRef<HTMLSpanElement>(null);
  const bubbleRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const theme = useLqThemeOptional();
  const key = hit ? `${hit.key}` : "";
  useLayoutEffect(() => {
    const a = anchorRef.current?.getBoundingClientRect();
    const b = bubbleRef.current;
    if (!a || !b) return setPos(null);
    const w = b.offsetWidth;
    const h = b.offsetHeight;
    const M = 6;
    let left = a.left + 14;
    if (left + w > window.innerWidth - M) left = a.left - 14 - w;
    let top = a.top - h / 2;
    top = Math.min(Math.max(M, top), window.innerHeight - h - M);
    setPos({ top, left: Math.max(M, left) });
  }, [key, hoverIndex, hoverY]);
  if (!hit) return null;
  const bubble = (
    <div ref={bubbleRef} role="tooltip" className="lq-tooltip lq-tcalc__bubble" style={pos ?? { top: 0, left: 0, visibility: "hidden" }}>
      <TrendTipCard tip={hit.tip} value={hit.value} />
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

function resolveHit({ hoverIndex, hoverY, data, indicatorValues, zoomedXScale, zoomedPriceScale, dims, priceHeight }: MtfInertiaPriceTipProps): {
  key: string;
  tip: TrendTip;
  value: string;
  x: number;
  y: number;
} | null {
  if (hoverIndex === null || hoverY === null) return null;
  const lang = getIndicatorLanguage();
  const fr = lang === "fr";
  for (const { indicator, values } of indicatorValues) {
    if (indicator.kind !== "mtfInertia" || indicator.hidden) continue;
    const cfg = resolveMtfInertiaSettings(indicator.mtfInertia);
    const pts = values.map((v) => (isMtfInertiaPoint(v) ? v : null)) as (IndicatorMtfInertiaPoint | null)[];
    const from = Math.max(0, Math.floor(zoomedXScale.invert(0)) - 2);
    const to = Math.min(data.length - 1, Math.ceil(zoomedXScale.invert(dims.boundedWidth)) + 2);
    const geo = mtfOverlayGeometry({ values: pts, data, from, to, xAt: (i) => zoomedXScale(i), yAt: (v) => zoomedPriceScale(v), width: dims.boundedWidth, height: priceHeight, cfg, language: lang });
    const x = zoomedXScale(hoverIndex + 0.5);
    const inBox = (b: { x: number; y: number; w: number; h: number }) => x >= b.x - 2 && x <= b.x + b.w + 2 && hoverY >= b.y - 3 && hoverY <= b.y + b.h + 3;
    const marker = geo.markers.find(inBox);
    if (marker) {
      const p = pts[marker.i]!;
      const prev = pts[marker.i - 1];
      const tip = mtfInertiaTips(cfg, p, lang).phase;
      const change = prev
        ? fr
          ? `**Changement de phase sur cette bougie** : ${mtfPointPhaseLabel(prev, lang)} → ${mtfPointPhaseLabel(p, lang)} (la nouvelle phase tient au moins deux bougies).`
          : `**Phase change on this candle**: ${mtfPointPhaseLabel(prev, lang)} → ${mtfPointPhaseLabel(p, lang)} (the new phase holds at least two candles).`
        : "";
      return { key: `m${marker.i}`, tip: { ...tip, notes: [change, ...(tip.notes ?? [])].filter(Boolean) }, value: mtfPointPhaseLabel(p, lang), x: marker.x + marker.w / 2, y: marker.y + marker.h / 2 };
    }
    const tag = geo.syncTags.find(inBox);
    if (tag) {
      const p = pts[tag.i]!;
      const tip = mtfInertiaTips(cfg, p, lang).sync;
      const note = fr
        ? "**Fond teinté sur les prix** : sur chaque bougie où toutes les UT vont dans le même sens que le score avec une inertie d'au moins le seuil de force."
        : "**Tinted price background**: on every candle where all timeframes move the score's way with at least the strength threshold.";
      return { key: `s${tag.i}`, tip: { ...tip, notes: [note] }, value: `${Math.round(p.sync)} %`, x: tag.x + tag.w / 2, y: tag.y + tag.h / 2 };
    }
    let best: { d: number; line: (typeof geo.lines)[number] } | null = null;
    for (const line of geo.lines) {
      const d = distToSegment(x, hoverY, line);
      if (d <= 6 && (!best || d < best.d)) best = { d, line };
    }
    if (best) {
      const p = pts[best.line.anchor]!;
      const u = p.uts.find((v) => v.tf === best!.line.tf)!;
      const l = mtfTfLabel(u.tf, lang);
      const base = mtfInertiaTips(cfg, p, lang).ut(u.tf);
      const note = fr
        ? `**Ce que montre la droite ${l}** : la droite de régression des ${cfg.length} dernières clôtures ${l}, celle qui donne l'inertie ${l} de la courbe du panneau (même couleur). Plus elle est pentue par rapport à la bande ± 1 ATR (pointillés), plus l'inertie est forte.`
        : `**What the ${l} line shows**: the regression line of the last ${cfg.length} ${l} closes, which gives the ${l} inertia of the pane curve (same color). The steeper it is relative to the ± 1 ATR band (dotted), the stronger the inertia.`;
      return { key: `l${u.tf}`, tip: { ...base, notes: [note] }, value: `${fmtSigned(u.value)} (acc. ${fmtSigned(u.accel)})`, x, y: hoverY };
    }
  }
  return null;
}
