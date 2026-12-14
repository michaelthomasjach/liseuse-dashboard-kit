import type { RenderCandlestickChartParams } from "../interfaces/RenderCandlestickChartParams.interface";
import type { ChartCanvasStyle } from "../interfaces/ChartCanvasStyle.interface";
import type { Indicator } from "../interfaces/Indicator.interface";
import type { IndicatorValue } from "../interfaces/IndicatorValue.interface";
import { getIndicatorLanguage } from "../indicatorLanguage";
import { isMtfInertiaPoint, mtfInertiaLineWidth, mtfPhaseTone, mtfTfLabel, resolveMtfInertiaSettings, type IndicatorMtfInertiaPoint } from "../mtfInertia";
import { MTF_OVERLAY_FONT, mtfOverlayGeometry } from "../mtfInertiaOverlay";
import { textPx } from "./canvasTextScale";

/**
 * « Inertie multi-UT » : son calque sur les prix (l'indicateur garde son panneau ; il peint aussi ici). Fond teinté des
 * bougies où toutes les UT sont synchronisées, droite de régression de chaque UT sur sa fenêtre (± 1 ATR), étiquettes
 * aux changements de phase. Couleurs identiques à celles du panneau.
 */
export function drawMtfInertiaPrice(
  ctx: CanvasRenderingContext2D,
  indicator: Indicator,
  points: { i: number; value: IndicatorValue }[],
  params: RenderCandlestickChartParams,
  style: ChartCanvasStyle
) {
  if (!points.length) return;
  const { data, zoomedXScale, zoomedPriceScale, dims, priceHeight } = params;
  const cfg = resolveMtfInertiaSettings(indicator.mtfInertia);
  const values: (IndicatorMtfInertiaPoint | null)[] = new Array(data.length).fill(null);
  for (const p of points) if (isMtfInertiaPoint(p.value)) values[p.i] = p.value;
  const geo = mtfOverlayGeometry({
    values,
    data,
    from: points[0].i,
    to: points[points.length - 1].i,
    xAt: (i) => zoomedXScale(i),
    yAt: (v) => zoomedPriceScale(v),
    width: dims.boundedWidth,
    height: priceHeight,
    cfg,
    language: getIndicatorLanguage(),
    neutralColor: style.colorText,
  });
  const { isEink, colorText, colorMuted, colorBg } = style;
  const up = isEink ? colorText : (cfg.upColor ?? style.colorUp);
  const down = isEink ? colorText : (cfg.downColor ?? style.colorDown);
  const toneColor = (t: "up" | "down" | "flat") => (t === "up" ? up : t === "down" ? down : colorMuted);
  ctx.save();

  // Fond : bougies où toutes les UT vont dans le même sens avec force.
  for (const t of geo.tints) {
    ctx.globalAlpha = isEink ? 0.05 : 0.07;
    ctx.fillStyle = t.dir > 0 ? up : down;
    ctx.fillRect(t.x, 0, t.w, priceHeight);
  }
  ctx.globalAlpha = 1;

  // Droites (et bande ± 1 ATR) de chaque UT, de la plus longue à la plus courte.
  for (const l of [...geo.lines].reverse()) {
    const color = isEink ? colorText : l.color;
    if (l.band > 0.5) {
      ctx.globalAlpha = isEink ? 0.06 : 0.08;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(l.x0, l.y0 - l.band);
      ctx.lineTo(l.x1, l.y1 - l.band);
      ctx.lineTo(l.x1, l.y1 + l.band);
      ctx.lineTo(l.x0, l.y0 + l.band);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 0.45;
      ctx.strokeStyle = color;
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(l.x0, l.y0 + s * l.band);
        ctx.lineTo(l.x1, l.y1 + s * l.band);
        ctx.stroke();
      }
      ctx.setLineDash([]);
    }
    ctx.globalAlpha = 1;
    ctx.strokeStyle = color;
    // Même épaisseur que la courbe de l'UT dans le panneau (la plus longue UT la plus épaisse).
    ctx.lineWidth = mtfInertiaLineWidth(cfg, l.tf);
    ctx.beginPath();
    ctx.moveTo(l.x0, l.y0);
    ctx.lineTo(l.x1, l.y1);
    ctx.stroke();
    // Le nom de l'UT au bout de sa droite.
    ctx.font = `600 ${textPx(MTF_OVERLAY_FONT)}px ${style.fontFamily}`;
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    ctx.fillStyle = color;
    ctx.fillText(mtfTfLabel(l.tf, getIndicatorLanguage()), l.x1 + 3, l.y1);
  }

  // Pastilles « Sync 100 % » et étiquettes de phase.
  const pill = (x: number, y: number, w: number, h: number, text: string, color: string) => {
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = colorBg;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, h / 2);
    ctx.fill();
    ctx.globalAlpha = isEink ? 0.14 : 0.22;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, h / 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = color === colorMuted ? colorText : color;
    ctx.font = `600 ${textPx(MTF_OVERLAY_FONT)}px ${style.fontFamily}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, x + w / 2, y + h / 2 + 0.5);
  };
  for (const t of geo.syncTags) pill(t.x, t.y, t.w, t.h, t.text, t.dir > 0 ? up : down);
  for (const m of geo.markers) pill(m.x, m.y, m.w, m.h, m.text, toneColor(mtfPhaseTone(m.phase, m.dir)));
  ctx.restore();
}
