import type { RenderCandlestickChartParams } from "../interfaces/RenderCandlestickChartParams.interface";
import type { ChartCanvasStyle } from "../interfaces/ChartCanvasStyle.interface";
import type { Indicator } from "../interfaces/Indicator.interface";
import { MA_RIBBON_COUNT, MA_RIBBON_DEFAULTS, type IndicatorMaRibbonPoint, type MaRibbonAlignment } from "../maRibbon";
import { withAlpha } from "../../../forms/colorUtils";
import { isDarkColor } from "../chartStyle";
import { textPx } from "./canvasTextScale";

/** Dégradés de verts (alignement haussier) et de rouges (baissier), de la moyenne la plus courte à la plus longue. */
const GREENS = { dark: ["#7dffa8", "#5ef08f", "#3fdc78", "#2ec468", "#22a857", "#188a47"], light: ["#43c46b", "#33b05b", "#26994d", "#1c8442", "#136f37", "#0b5a2c"] };
const REDS = { dark: ["#ff9b9b", "#ff7d7d", "#ff6262", "#f24a4a", "#d93a3a", "#b82e2e"], light: ["#f26b6b", "#e65252", "#d93d3d", "#c42f2f", "#a82424", "#8c1b1b"] };

/** Les six couleurs du ruban : réglages de l'indicateur, sinon l'arc-en-ciel du thème (jour ou nuit). */
export function maRibbonColors(indicator: Indicator, colorBg: string): string[] {
  const base = isDarkColor(colorBg) ? MA_RIBBON_DEFAULTS.colorsDark : MA_RIBBON_DEFAULTS.colorsLight;
  return Array.from({ length: MA_RIBBON_COUNT }, (_, k) => indicator.ribbonColors?.[k] ?? base[k]);
}

/** La couleur de la moyenne `k` sur une bougie d'alignement donné : arc-en-ciel, ou (couleurs selon la tendance)
 *  dégradé de verts / de rouges, et arc-en-ciel atténué quand l'alignement est mixte. */
function colorAt(k: number, alignment: MaRibbonAlignment, rainbow: string[], trend: boolean, dark: boolean): { color: string; dim: number } {
  if (!trend) return { color: rainbow[k], dim: 1 };
  if (alignment === "up") return { color: (dark ? GREENS.dark : GREENS.light)[k], dim: 1 };
  if (alignment === "down") return { color: (dark ? REDS.dark : REDS.light)[k], dim: 1 };
  return { color: rainbow[k], dim: 0.35 };
}

/** « Ruban arc-en-ciel (6 MM) » : les cinq bandes remplies entre moyennes consécutives (couleur de la plus courte des
 *  deux), bougie par bougie pour suivre l'alignement, puis les six lignes fines, puis les triangles ▲ / ▼ aux
 *  alignements complets. Fonds teintés seulement, aucune barre sur un bord. */
export function drawMaRibbon(
  ctx: CanvasRenderingContext2D,
  points: { i: number; value: IndicatorMaRibbonPoint }[],
  indicator: Indicator,
  params: RenderCandlestickChartParams,
  style: ChartCanvasStyle
) {
  if (points.length < 2) return;
  const { zoomedXScale, zoomedPriceScale } = params;
  const dark = isDarkColor(style.colorBg);
  const rainbow = maRibbonColors(indicator, style.colorBg);
  const opacity = Math.max(0, Math.min(100, indicator.ribbonOpacity ?? MA_RIBBON_DEFAULTS.opacity)) / 100;
  const trend = indicator.ribbonTrendColors ?? MA_RIBBON_DEFAULTS.trendColors;
  const x = (i: number) => zoomedXScale(i + 0.5);

  ctx.save();
  ctx.setLineDash([]);
  // 1. Bandes : un quadrilatère par paire de bougies consécutives et par paire de moyennes.
  for (let p = 1; p < points.length; p++) {
    const a = points[p - 1];
    const b = points[p];
    if (b.i !== a.i + 1) continue;
    for (let k = 0; k < MA_RIBBON_COUNT - 1; k++) {
      const a0 = a.value.ribbon[k];
      const a1 = a.value.ribbon[k + 1];
      const b0 = b.value.ribbon[k];
      const b1 = b.value.ribbon[k + 1];
      if (a0 === null || a1 === null || b0 === null || b1 === null) continue;
      const { color, dim } = colorAt(k, b.value.alignment, rainbow, trend, dark);
      ctx.fillStyle = withAlpha(color, opacity * dim);
      ctx.beginPath();
      ctx.moveTo(x(a.i), zoomedPriceScale(a0));
      ctx.lineTo(x(b.i), zoomedPriceScale(b0));
      ctx.lineTo(x(b.i), zoomedPriceScale(b1));
      ctx.lineTo(x(a.i), zoomedPriceScale(a1));
      ctx.closePath();
      ctx.fill();
    }
  }
  // 2. Lignes fines, un segment par bougie (la couleur peut changer avec l'alignement).
  ctx.lineWidth = 1;
  for (let k = 0; k < MA_RIBBON_COUNT; k++) {
    for (let p = 1; p < points.length; p++) {
      const a = points[p - 1];
      const b = points[p];
      const va = a.value.ribbon[k];
      const vb = b.value.ribbon[k];
      if (b.i !== a.i + 1 || va === null || vb === null) continue;
      const { color, dim } = colorAt(k, b.value.alignment, rainbow, trend, dark);
      ctx.strokeStyle = withAlpha(color, Math.min(1, 0.9 * (dim < 1 ? 0.6 : 1)));
      ctx.beginPath();
      ctx.moveTo(x(a.i), zoomedPriceScale(va));
      ctx.lineTo(x(b.i), zoomedPriceScale(vb));
      ctx.stroke();
    }
  }
  // 3. Triangles aux alignements complets : ▲ sous le ruban, ▼ au-dessus.
  if (indicator.ribbonShowSignals ?? MA_RIBBON_DEFAULTS.showSignals) {
    ctx.font = `${textPx(11)}px ${style.fontFamily}`;
    ctx.textAlign = "center";
    for (const p of points) {
      if (!p.value.signal) continue;
      const vals = p.value.ribbon.filter((v): v is number => v !== null);
      if (vals.length === 0) continue;
      const up = p.value.signal === "up";
      const y = zoomedPriceScale(up ? Math.min(...vals) : Math.max(...vals));
      ctx.fillStyle = up ? (dark ? GREENS.dark[2] : GREENS.light[2]) : dark ? REDS.dark[2] : REDS.light[2];
      ctx.textBaseline = up ? "top" : "bottom";
      ctx.fillText(up ? "▲" : "▼", x(p.i), y + (up ? 6 : -6));
    }
  }
  ctx.restore();
}
