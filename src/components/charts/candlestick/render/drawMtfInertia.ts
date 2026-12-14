import type { ScaleLinear } from "d3";
import type { ChartCanvasStyle } from "../interfaces/ChartCanvasStyle.interface";
import type { Indicator } from "../interfaces/Indicator.interface";
import { getIndicatorLanguage } from "../indicatorLanguage";
import { mtfInertiaLineWidth, mtfInertiaTfColor, mtfTfLabel, resolveMtfInertiaSettings, type IndicatorMtfInertiaPoint } from "../mtfInertia";
import { textPx } from "./canvasTextScale";
import { layoutMtfBadges, readableTextOn, type MtfBadgeCurve } from "../mtfInertiaBadges";

/**
 * « Inertie multi-UT » dans son panneau (échelle fixe −100 … +100) : bandeau de synchronisation en fond, lignes zéro
 * et ± seuil de force, une ligne (ou un histogramme) par UT, la courbe du score par-dessus, les badges des courbes.
 * Affichage imbriqué (défaut) : chaque UT oscille autour de la courbe de l'UT supérieure
 * (`plot`, voir applyMtfInertiaPlot) ; épaisseur croissante avec l'UT (mtfInertiaLineWidth).
 */
export function drawMtfInertia(
  ctx: CanvasRenderingContext2D,
  ind: Indicator,
  points: { i: number; value: IndicatorMtfInertiaPoint }[],
  zoomedXScale: (i: number) => number,
  candleWidth: number,
  width: number,
  scale: ScaleLinear<number, number>,
  style: ChartCanvasStyle
) {
  if (!points.length) return;
  const cfg = resolveMtfInertiaSettings(ind.mtfInertia);
  const { isEink, colorText, colorMuted } = style;
  const up = isEink ? colorText : (cfg.upColor ?? style.colorUp);
  const down = isEink ? colorText : (cfg.downColor ?? style.colorDown);
  const [yBottom, yTop] = scale.range();
  const paneTop = Math.min(yTop, yBottom);
  const paneBottom = Math.max(yTop, yBottom);
  const step = Math.max(1, Math.abs(zoomedXScale(1) - zoomedXScale(0)));
  const nested = cfg.display === "nested";
  ctx.save();

  // 1. Bandeau de synchronisation : fond teinté là où la synchronisation dépasse son seuil, plus soutenu à 100 %.
  if (cfg.showSyncBand) {
    for (const p of points) {
      const v = p.value;
      if (v.sync < cfg.sync || v.score === 0) continue;
      const full = v.sync >= 99.5;
      const t = (v.sync - cfg.sync) / Math.max(1, 100 - cfg.sync);
      ctx.globalAlpha = isEink ? (full ? 0.12 : 0.06) : full ? 0.2 : 0.05 + 0.09 * t;
      ctx.fillStyle = v.score > 0 ? up : down;
      const x = zoomedXScale(p.i);
      ctx.fillRect(x, paneTop, step + 0.5, paneBottom - paneTop);
    }
    ctx.globalAlpha = 1;
  }

  // 2. Repères : zéro (plein, discret), ± seuil de force (tirets).
  ctx.strokeStyle = colorMuted;
  ctx.lineWidth = 1;
  ctx.globalAlpha = 0.5;
  const hline = (v: number, dash: number[]) => {
    const y = Math.round(scale(v)) + 0.5;
    ctx.setLineDash(dash);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  };
  hline(0, []);
  hline(cfg.strength, [3, 3]);
  hline(-cfg.strength, [3, 3]);
  // ±100 : repères discrets, quand l'échelle (ajustée en imbriqué) les contient.
  ctx.globalAlpha = 0.25;
  const [d0, d1] = scale.domain();
  for (const v of [100, -100]) if (v >= Math.min(d0, d1) && v <= Math.max(d0, d1)) hline(v, [1, 4]);
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;

  // Courbes à badger (« 1J », « 4H »… puis « Score »), dans l'ordre de priorité : la plus longue UT d'abord.
  const badgeCurves: (MtfBadgeCurve & { color: string })[] = [];
  const lang = getIndicatorLanguage();
  const onScreen = (x: number) => x >= -20 && x <= width + 20;

  // 3. Une série par UT, de la plus longue (au fond) à la plus courte.
  if (cfg.showUts) {
    const n = cfg.timeframes.length;
    // Absolu : bornée à ±106 ; imbriqué : l'échelle du panneau s'ajuste aux courbes tracées.
    const yOf = (v: number) => scale(nested ? v : Math.max(-106, Math.min(106, v)));
    for (let k = n - 1; k >= 0; k--) {
      const tf = cfg.timeframes[k];
      const color = isEink ? colorText : mtfInertiaTfColor(cfg, tf, colorText);
      // Plus fine que le graphique : une valeur par fin de bougie, en dents de scie ; plus pâle, pour laisser lire les autres.
      const finer = points[points.length - 1].value.uts[k]?.finer === true;
      if (cfg.showBadges) {
        const pts: { x: number; y: number }[] = [];
        for (const p of points) {
          const u = p.value.uts[k];
          const x = zoomedXScale(p.i + 0.5);
          if (u && u.value !== null && onScreen(x)) pts.push({ x, y: yOf(u.plot ?? u.value) });
        }
        badgeCurves.push({ key: tf, label: mtfTfLabel(tf, lang), pts, color });
      }
      if (cfg.utStyle === "histogram") {
        // Barres superposées, plus étroites pour les UT courtes : les grandes restent visibles derrière.
        const w = Math.max(1, candleWidth * (0.45 + (0.55 * (k + 1)) / n));
        ctx.fillStyle = color;
        ctx.globalAlpha = isEink ? 0.15 + 0.1 * (k / Math.max(1, n - 1)) : finer ? 0.22 : 0.4;
        for (const p of points) {
          const u = p.value.uts[k];
          if (!u || u.value === null) continue;
          const x = zoomedXScale(p.i + 0.5);
          // Imbriqué : la barre part de la courbe de l'UT supérieure.
          const y = yOf(u.plot ?? u.value);
          const y0 = yOf(u.plotBase ?? 0);
          ctx.fillRect(x - w / 2, Math.min(y, y0), w, Math.max(0.5, Math.abs(y - y0)));
        }
        ctx.globalAlpha = 1;
      } else {
        ctx.strokeStyle = color;
        // Épaisseur selon l'UT (la plus longue la plus épaisse) ; une UT plus fine que le graphique reste un peu plus fine.
        ctx.lineWidth = mtfInertiaLineWidth(cfg, tf) * (finer ? 0.85 : 1);
        ctx.lineJoin = "round";
        ctx.globalAlpha = isEink ? 0.35 + 0.4 * (k / Math.max(1, n - 1)) : finer ? (nested ? 0.85 : 0.4) : 0.95;
        if (isEink) ctx.setLineDash(k % 2 ? [4, 2] : []);
        ctx.beginPath();
        let started = false;
        for (const p of points) {
          const u = p.value.uts[k];
          if (!u || u.value === null) {
            started = false;
            continue;
          }
          const x = zoomedXScale(p.i + 0.5);
          const y = yOf(u.plot ?? u.value);
          if (!started) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
          started = true;
        }
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.globalAlpha = 1;
      }
    }
  }

  // 4. Score global, plus épais, par-dessus.
  if (cfg.showScore) {
    // Imbriqué : la courbe neutre est celle de la plus longue UT ; le score passe en tirets gris pour ne pas s'y confondre.
    ctx.strokeStyle = cfg.scoreColor ?? ind.color ?? (nested ? colorMuted : colorText);
    ctx.lineWidth = ind.lineWidth ?? (nested ? 1.5 : 2.2);
    if (nested && !isEink) ctx.setLineDash([5, 3]);
    ctx.lineJoin = "round";
    ctx.beginPath();
    points.forEach((p, k) => {
      const x = zoomedXScale(p.i + 0.5);
      const y = scale(p.value.score);
      if (k === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
    ctx.setLineDash([]);
    if (cfg.showBadges && cfg.showScoreBadge) {
      const pts = points.map((p) => ({ x: zoomedXScale(p.i + 0.5), y: scale(p.value.score) })).filter((q) => onScreen(q.x));
      badgeCurves.push({ key: "score", label: lang === "fr" ? "Score" : lang === "es" ? "Puntuación" : "Score", pts, color: String(ctx.strokeStyle) });
    }
  }

  // 4 bis. Badges sur les courbes : plusieurs par courbe, décalés d'une courbe à l'autre, sans chevauchement.
  if (cfg.showBadges && badgeCurves.length) {
    const fs = textPx(10);
    ctx.font = `600 ${fs}px ${style.fontFamily}`;
    const badges = layoutMtfBadges(badgeCurves, {
      left: 0,
      right: width,
      top: paneTop,
      bottom: paneBottom,
      height: Math.round(fs + 5),
      measure: (t) => ctx.measureText(t).width,
    });
    ctx.textBaseline = "middle";
    ctx.textAlign = "center";
    for (const b of badges) {
      const c = badgeCurves.find((x) => x.key === b.key)!;
      ctx.globalAlpha = 1;
      ctx.fillStyle = isEink ? style.colorBg : c.color;
      ctx.beginPath();
      ctx.roundRect(b.x - b.w / 2, b.y - b.h / 2, b.w, b.h, b.h / 2);
      ctx.fill();
      ctx.fillStyle = isEink ? colorText : readableTextOn(c.color, "#111418", "#ffffff");
      ctx.fillText(b.label, b.x, b.y + 0.5);
    }
  }

  // La phase n'est plus écrite dans le panneau : elle est dans la légende (à côté du score, de la sync et de l'accélération).
  ctx.restore();
}
