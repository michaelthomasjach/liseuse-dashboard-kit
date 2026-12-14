import type { RenderCandlestickChartParams } from "../interfaces/RenderCandlestickChartParams.interface";
import type { ChartCanvasStyle } from "../interfaces/ChartCanvasStyle.interface";
import type { Indicator } from "../interfaces/Indicator.interface";
import type { IndicatorValue } from "../interfaces/IndicatorValue.interface";
import { getIndicatorLanguage } from "../indicatorLanguage";
import { confluenceZoneLabel, isConfluencePoint, resolveConfluenceSettings, type ConfluenceSettings, type ConfluenceZone, type IndicatorConfluencePoint } from "../confluence";
import { textPx } from "./canvasTextScale";

export interface ConfluenceBand {
  zone: ConfluenceZone;
  /** Haut et bas de la bande, en px dans le panneau des prix (au moins 4 px de haut). */
  top: number;
  bottom: number;
  /** Opacité du fond, selon le score. */
  alpha: number;
  /** Étiquette et sa boîte (à droite). */
  label: string;
  box: { x: number; y: number; w: number; h: number };
}

const MIN_BAND_PX = 4;
const LABEL_PAD_X = 6;

/** Géométrie des zones (partagée par le dessin et la bulle au survol). `measure` : largeur d'un texte en px. */
export function confluenceBands(
  p: IndicatorConfluencePoint,
  cfg: ConfluenceSettings,
  yAt: (v: number) => number,
  width: number,
  measure: (text: string) => number
): ConfluenceBand[] {
  const lang = getIndicatorLanguage();
  const maxScore = Math.max(1e-9, ...p.zones.map((z) => z.score));
  const base = cfg.opacity / 100;
  const h = textPx(16);
  const bands = p.zones.map((zone) => {
    let top = yAt(zone.hi);
    let bottom = yAt(zone.lo);
    if (bottom - top < MIN_BAND_PX) {
      const c = (top + bottom) / 2;
      top = c - MIN_BAND_PX / 2;
      bottom = c + MIN_BAND_PX / 2;
    }
    const label = confluenceZoneLabel(zone, p.tolerance, lang);
    const w = measure(label) + LABEL_PAD_X * 2;
    const box = { x: width - w - 6, y: (top + bottom) / 2 - h / 2, w, h };
    return { zone, top, bottom, alpha: base * (0.35 + 0.65 * (zone.score / maxScore)), label, box };
  });
  // Étiquettes de zones voisines : écartées vers le bas pour ne pas se chevaucher (2 px entre deux).
  const byY = [...bands].sort((a, b) => a.box.y - b.box.y);
  for (let k = 1; k < byY.length; k++) {
    const prev = byY[k - 1].box;
    if (byY[k].box.y < prev.y + prev.h + 2) byY[k].box.y = prev.y + prev.h + 2;
  }
  return bands;
}

/** Le dernier résultat parmi les points visibles (le même sur toutes les bougies). */
export function lastConfluencePoint(points: { value: IndicatorValue | null }[]): IndicatorConfluencePoint | null {
  for (let k = points.length - 1; k >= 0; k--) {
    const v = points[k].value;
    if (isConfluencePoint(v)) return v;
  }
  return null;
}

/**
 * « Confluence des niveaux » sur les prix : une bande par zone gardée sur toute la largeur du graphique (plus soutenue quand le
 * score est fort), vert sous le cours (support), rouge au-dessus (résistance), et son étiquette à droite. En option,
 * chaque niveau des sources en trait fin.
 */
export function drawConfluence(
  ctx: CanvasRenderingContext2D,
  indicator: Indicator,
  points: { i: number; value: IndicatorValue }[],
  params: RenderCandlestickChartParams,
  style: ChartCanvasStyle
) {
  const p = lastConfluencePoint(points);
  if (!p) return;
  const { zoomedPriceScale, dims, priceHeight } = params;
  const cfg = resolveConfluenceSettings(indicator.confluence);
  const { isEink, colorText, colorMuted, colorBg, fontFamily } = style;
  const up = isEink ? colorText : (cfg.supportColor ?? style.colorUp);
  const down = isEink ? colorText : (cfg.resistanceColor ?? style.colorDown);
  const toneOf = (z: ConfluenceZone) => (z.side === "support" ? up : z.side === "resistance" ? down : colorText);
  const width = dims.boundedWidth;
  ctx.save();

  // Niveaux des sources, en trait fin pointillé.
  if (cfg.showLevels) {
    ctx.font = `500 ${textPx(9)}px ${fontFamily}`;
    ctx.textAlign = "left";
    ctx.textBaseline = "bottom";
    ctx.lineWidth = 1;
    ctx.setLineDash([2, 3]);
    // Niveaux du plus haut au plus bas : un nom n'est écrit que s'il ne touche pas le précédent.
    let lastTextY = -Infinity;
    for (const l of p.levels) {
      const y = Math.round(zoomedPriceScale(l.price)) + 0.5;
      if (y < -2 || y > priceHeight + 2) continue;
      ctx.globalAlpha = isEink ? 0.5 : 0.45;
      ctx.strokeStyle = colorMuted;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
      ctx.globalAlpha = isEink ? 0.8 : 0.7;
      ctx.fillStyle = colorMuted;
      if (y - lastTextY >= textPx(11)) {
        ctx.fillText(l.label, 4, y - 1);
        lastTextY = y;
      }
    }
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
  }

  ctx.font = `600 ${textPx(10.5)}px ${fontFamily}`;
  const bands = confluenceBands(p, cfg, (v) => zoomedPriceScale(v), width, (t) => ctx.measureText(t).width);
  for (const b of bands) {
    if (b.bottom < 0 || b.top > priceHeight) continue;
    ctx.globalAlpha = isEink ? Math.min(0.3, b.alpha * 0.6) : b.alpha;
    ctx.fillStyle = toneOf(b.zone);
    ctx.fillRect(0, b.top, width, b.bottom - b.top);
  }
  ctx.globalAlpha = 1;

  if (cfg.showLabels) {
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    for (const b of bands) {
      if (b.bottom < 0 || b.top > priceHeight) continue;
      const tone = toneOf(b.zone);
      const r = Math.min(6, b.box.h / 2);
      // Pastille : fond du graphique, teinté de la couleur de la zone (pas de contour).
      ctx.fillStyle = colorBg;
      ctx.globalAlpha = 0.92;
      roundRect(ctx, b.box.x, b.box.y, b.box.w, b.box.h, r);
      ctx.fill();
      ctx.fillStyle = tone;
      ctx.globalAlpha = isEink ? 0.12 : 0.16;
      roundRect(ctx, b.box.x, b.box.y, b.box.w, b.box.h, r);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = tone;
      ctx.fillText(b.label, b.box.x + LABEL_PAD_X, b.box.y + b.box.h / 2 + 0.5);
    }
  }
  ctx.restore();
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.arcTo(x + w, y, x + w, y + r, r);
  ctx.lineTo(x + w, y + h - r);
  ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
  ctx.lineTo(x + r, y + h);
  ctx.arcTo(x, y + h, x, y + h - r, r);
  ctx.lineTo(x, y + r);
  ctx.arcTo(x, y, x + r, y, r);
  ctx.closePath();
}
