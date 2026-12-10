import type { RenderCandlestickChartParams } from "../interfaces/RenderCandlestickChartParams.interface";
import type { ChartCanvasStyle } from "../interfaces/ChartCanvasStyle.interface";
import type { ChartDisplayMode } from "../interfaces/ChartDisplayMode.interface";

/** Types de graphique ajoutés après les bougies classiques, dessinés ici. */
export const EXTRA_CHART_MODES = new Set<ChartDisplayMode>(["volumeBar", "column", "highLow", "lineMarkers", "stepLine"]);

/**
 * Barres de volume : largeur de chaque bougie proportionnelle à son volume, rapporté au plus gros volume visible.
 * Au moins 15 % de la largeur normale (une bougie sans volume reste lisible), et au moins 1 px.
 */
export function volumeBarWidths(volumes: (number | undefined)[], candleWidth: number): number[] {
  let max = 0;
  for (const v of volumes) if (v !== undefined && Number.isFinite(v) && v > max) max = v;
  return volumes.map((v) => {
    const share = max > 0 && v !== undefined && Number.isFinite(v) ? Math.max(0.15, v / max) : 1;
    return Math.max(1, candleWidth * share);
  });
}

/** Ligne en escalier : chaque point tient son niveau jusqu'au point suivant, puis saute à la verticale. */
export function stepLinePath(points: { x: number; y: number }[]): { x: number; y: number }[] {
  const out: { x: number; y: number }[] = [];
  points.forEach((p, k) => {
    if (k > 0) out.push({ x: p.x, y: points[k - 1].y });
    out.push(p);
  });
  return out;
}

export function colorWithAlpha(color: string, alpha: number): string {
  const c = color.trim();
  let m = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(c);
  if (m) return `rgba(${parseInt(m[1] + m[1], 16)}, ${parseInt(m[2] + m[2], 16)}, ${parseInt(m[3] + m[3], 16)}, ${alpha})`;
  m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i.exec(c);
  if (m) return `rgba(${parseInt(m[1], 16)}, ${parseInt(m[2], 16)}, ${parseInt(m[3], 16)}, ${alpha})`;
  m = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/i.exec(c);
  if (m) return `rgba(${m[1]}, ${m[2]}, ${m[3]}, ${alpha})`;
  return c;
}

export function drawExtraChartMode(ctx: CanvasRenderingContext2D, params: RenderCandlestickChartParams, style: ChartCanvasStyle): void {
  const { chartDisplayMode: mode, visible, zoomedXScale, zoomedPriceScale, candleWidth, priceHeight } = params;
  if (visible.length === 0) return;
  const { isEink, colorText, colorBg, colorAccent, colorCandleUp, colorCandleDown, wickWidth } = style;
  const t = style.chartTypes;
  const hue = (up: boolean, c?: { up?: string; down?: string }) => (isEink ? colorText : up ? (c?.up ?? colorCandleUp) : (c?.down ?? colorCandleDown));
  ctx.save();
  if (mode === "column" || mode === "highLow") {
    const c = mode === "column" ? t?.column : t?.highLow;
    const w = Math.max(1, candleWidth);
    for (const side of [true, false]) {
      ctx.beginPath();
      for (const { d, i } of visible) {
        if (d.close >= d.open !== side) continue;
        const x = zoomedXScale(i + 0.5) - w / 2;
        const top = zoomedPriceScale(mode === "column" ? d.close : d.high);
        const bottom = mode === "column" ? priceHeight : zoomedPriceScale(d.low);
        ctx.rect(x, top, w, Math.max(1, bottom - top));
      }
      ctx.fillStyle = isEink && side ? colorBg : hue(side, c);
      ctx.fill();
      if (isEink) {
        ctx.strokeStyle = colorText;
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }
  } else if (mode === "volumeBar") {
    const widths = volumeBarWidths(visible.map(({ d }) => d.volume), candleWidth);
    for (const side of [true, false]) {
      const color = hue(side, t?.volumeBar);
      ctx.beginPath();
      visible.forEach(({ d, i }) => {
        if (d.close >= d.open !== side) return;
        const cx = zoomedXScale(i + 0.5);
        ctx.moveTo(cx, zoomedPriceScale(d.high));
        ctx.lineTo(cx, zoomedPriceScale(d.low));
      });
      ctx.lineWidth = wickWidth;
      ctx.strokeStyle = color;
      ctx.stroke();
      ctx.beginPath();
      visible.forEach(({ d, i }, k) => {
        if (d.close >= d.open !== side) return;
        const cx = zoomedXScale(i + 0.5);
        const top = zoomedPriceScale(Math.max(d.open, d.close));
        const bottom = zoomedPriceScale(Math.min(d.open, d.close));
        ctx.rect(cx - widths[k] / 2, top, widths[k], Math.max(1, bottom - top));
      });
      ctx.fillStyle = isEink && side ? colorBg : color;
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  } else {
    const lt = mode === "lineMarkers" ? t?.lineMarkers : t?.stepLine;
    const color = isEink ? colorText : (lt?.color ?? colorAccent);
    const raw = visible.map(({ d, i }) => ({ x: zoomedXScale(i + 0.5), y: zoomedPriceScale(d.close) }));
    const pts = mode === "stepLine" ? stepLinePath(raw) : raw;
    if (lt?.area && pts.length > 1) {
      ctx.beginPath();
      ctx.moveTo(pts[0].x, priceHeight);
      for (const p of pts) ctx.lineTo(p.x, p.y);
      ctx.lineTo(pts[pts.length - 1].x, priceHeight);
      ctx.closePath();
      ctx.fillStyle = lt.areaColor ?? colorWithAlpha(color, 0.15);
      ctx.fill();
    }
    ctx.beginPath();
    pts.forEach((p, k) => (k === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.strokeStyle = color;
    ctx.lineWidth = mode === "stepLine" ? ((lt as { width?: number } | undefined)?.width ?? 2) : 1.5;
    ctx.stroke();
    if (mode === "lineMarkers") {
      const r = (lt as { size?: number } | undefined)?.size ?? 3;
      // Points seulement s'ils ne se chevauchent pas (au dézoom, la ligne seule reste lisible).
      if (raw.length < 2 || raw[1].x - raw[0].x >= r * 2) {
        ctx.beginPath();
        for (const p of raw) {
          ctx.moveTo(p.x + r, p.y);
          ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        }
        ctx.fillStyle = color;
        ctx.fill();
      }
    }
  }
  ctx.restore();
}
