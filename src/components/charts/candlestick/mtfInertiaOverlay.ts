import type { Candle } from "./interfaces/Candle.interface";
import {
  inferBarMs,
  mtfInertiaTfColor,
  mtfPhaseKey,
  mtfPointPhaseLabel,
  type IndicatorMtfInertiaPoint,
  type MtfInertiaPhase,
  type MtfInertiaSettings,
  type MtfInertiaTimeframe,
} from "./mtfInertia";

/*
 * « Inertie multi-UT », calque sur les prix : la géométrie, partagée par le dessin (render/drawMtfInertiaPrice.ts) et
 * les bulles au survol (components/MtfInertiaPriceTip.tsx), pour que la bulle tombe exactement sur ce qui est peint.
 *
 * - une droite par UT : celle qui a donné l'inertie de la bougie d'ancrage (la plus à droite à l'écran), sur la fenêtre
 *   de N bougies de cette UT, dans la couleur de sa courbe du panneau ; bande ± 1 ATR (le dénominateur) autour ;
 * - une étiquette sur la bougie où la phase change (et tient au moins deux bougies) ;
 * - une colonne teintée sur chaque bougie où toutes les UT sont synchronisées (100 %), et une pastille « Sync 100 % »
 *   au début de chaque série.
 */

export interface MtfOverlayLine {
  tf: MtfInertiaTimeframe;
  color: string;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  /** Demi-hauteur de la bande ± 1 ATR, en px (0 : pas de bande). */
  band: number;
  /** Indice de la bougie d'ancrage (celle dont la bulle donne les chiffres). */
  anchor: number;
}

export interface MtfOverlayBox {
  i: number;
  x: number;
  y: number;
  w: number;
  h: number;
  text: string;
}

export interface MtfOverlayMarker extends MtfOverlayBox {
  phase: MtfInertiaPhase;
  /** Sens du score sur cette bougie : 1, −1 ou 0. */
  dir: number;
}

export interface MtfOverlayGeometry {
  lines: MtfOverlayLine[];
  markers: MtfOverlayMarker[];
  /** Bougies entièrement synchronisées : x de gauche, largeur, sens. */
  tints: { i: number; x: number; w: number; dir: number }[];
  syncTags: (MtfOverlayBox & { dir: number })[];
}

/** Taille des étiquettes (px) ; largeur estimée sans canevas (la bulle n'en a pas), assez large pour le texte. */
export const MTF_OVERLAY_FONT = 10;
export const overlayTextWidth = (text: string, fs = MTF_OVERLAY_FONT) => Math.ceil(text.length * fs * 0.56) + 10;

/** Position (en indice fractionnaire de bougie du graphique) d'un instant, d'après les dates des bougies. */
export function timeToIndex(data: Candle[], t: number, barMs: number): number {
  let lo = 0;
  let hi = data.length - 1;
  if (hi < 0) return NaN;
  if (t <= data[0].date.getTime()) return (t - data[0].date.getTime()) / barMs;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (data[mid].date.getTime() <= t) lo = mid;
    else hi = mid - 1;
  }
  const frac = Math.min(1, (t - data[lo].date.getTime()) / barMs);
  return lo + frac;
}

export interface MtfOverlayInput {
  /** Valeurs de l'indicateur sur toutes les bougies du graphique (null : pas de valeur). */
  values: (IndicatorMtfInertiaPoint | null)[];
  /** Bougies du graphique. */
  data: Candle[];
  /** Plage d'indices à traiter (bougies visibles, marge comprise). */
  from: number;
  to: number;
  xAt: (i: number) => number;
  yAt: (price: number) => number;
  width: number;
  height: number;
  cfg: MtfInertiaSettings;
  language: "fr" | "en" | "es";
  /** Couleur de l'UT neutre (1J par défaut) : celle du texte du thème. */
  neutralColor?: string;
}

export function mtfOverlayGeometry({ values, data, from, to, xAt, yAt, width, height, cfg, language, neutralColor }: MtfOverlayInput): MtfOverlayGeometry {
  const out: MtfOverlayGeometry = { lines: [], markers: [], tints: [], syncTags: [] };
  const lo = Math.max(0, from);
  const hi = Math.min(data.length - 1, to);
  if (hi < lo) return out;
  const step = Math.max(1, Math.abs(xAt(1) - xAt(0)));

  // Ancre : la dernière bougie à l'écran qui a une valeur.
  let anchor = -1;
  for (let i = hi; i >= lo; i--) {
    if (values[i] && xAt(i + 0.5) <= width + 0.5) {
      anchor = i;
      break;
    }
  }
  if (anchor >= 0 && cfg.showPriceSlopes) {
    const p = values[anchor]!;
    const barMs = inferBarMs(data);
    for (const u of p.uts) {
      const d = u.d;
      if (!d || u.value === null) continue;
      // Centres de la première et de la dernière bougie de la fenêtre, reportés sur l'axe du temps du graphique.
      const i0 = timeToIndex(data, d.t0 + d.tfMs / 2, barMs);
      const i1 = Math.min(anchor + 1, timeToIndex(data, d.t + d.tfMs / 2, barMs));
      if (!Number.isFinite(i0) || !Number.isFinite(i1)) continue;
      const x0 = xAt(i0);
      const x1 = xAt(Math.max(i1, i0 + 0.5));
      const y0 = yAt(d.y0);
      const y1 = yAt(d.y1);
      const band = cfg.showPriceAtrBand && Number.isFinite(d.den) ? Math.abs(yAt(d.y1 + d.den) - y1) : 0;
      out.lines.push({ tf: u.tf, color: mtfInertiaTfColor(cfg, u.tf, neutralColor), x0, y0, x1, y1, band, anchor });
    }
  }

  if (cfg.showPriceSyncTint) {
    let prevSynced = false;
    for (let i = lo; i <= hi; i++) {
      const v = values[i];
      const synced = !!v && v.sync >= 99.5 && v.score !== 0 && v.uts.every((u) => u.value !== null);
      if (synced) {
        const dir = v!.score > 0 ? 1 : -1;
        out.tints.push({ i, x: xAt(i), w: step + 0.5, dir });
        if (!prevSynced) {
          const text = "Sync 100 %";
          const w = overlayTextWidth(text);
          out.syncTags.push({ i, x: xAt(i), y: 4, w, h: MTF_OVERLAY_FONT + 6, text, dir });
        }
      }
      prevSynced = synced;
    }
  }

  if (cfg.showPhaseMarkers) {
    let lastRight = -Infinity;
    for (let i = Math.max(lo, 1); i <= hi; i++) {
      const v = values[i];
      const prev = values[i - 1];
      if (!v || !prev || mtfPhaseKey(v) === mtfPhaseKey(prev)) continue;
      // La nouvelle phase doit tenir au moins deux bougies (sinon un bruit d'une bougie poserait une étiquette).
      const next = values[i + 1];
      if (i < data.length - 1 && (!next || mtfPhaseKey(next) !== mtfPhaseKey(v))) continue;
      const c = data[i];
      const text = mtfPointPhaseLabel(v, language ?? "fr");
      const w = overlayTextWidth(text);
      const h = MTF_OVERLAY_FONT + 6;
      const xc = xAt(i + 0.5);
      const x = xc - w / 2;
      if (x < lastRight + 4) continue;
      const above = v.dir >= 0;
      let y = above ? yAt(c.high) - h - 6 : yAt(c.low) + 6;
      y = Math.min(Math.max(y, 2), height - h - 2);
      out.markers.push({ i, x, y, w, h, text, phase: v.phase, dir: v.dir });
      lastRight = x + w;
    }
  }
  return out;
}

/** Distance d'un point à un segment (px). */
export function distToSegment(px: number, py: number, l: { x0: number; y0: number; x1: number; y1: number }): number {
  const dx = l.x1 - l.x0;
  const dy = l.y1 - l.y0;
  const len2 = dx * dx + dy * dy;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - l.x0) * dx + (py - l.y0) * dy) / len2));
  return Math.hypot(px - (l.x0 + t * dx), py - (l.y0 + t * dy));
}
