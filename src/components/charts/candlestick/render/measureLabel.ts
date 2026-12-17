import type { DataPoint } from "../interfaces/DataPoint.interface";
import { formatCompactNumber, formatPlainNumber } from "../formatting";
import { textPx } from "./canvasTextScale";

/** Encart de la mesure (outil « Mesure », Maj + clic) : ses lignes et sa boîte, partagées par le dessin sur le
 *  canvas (drawPriceDrawings) et par la croix « Supprimer la mesure » de la couche SVG (ChartCanvasOverlay), qui
 *  s'ancre au coin bas-droit de cette boîte au même rendu, sans attendre le dessin suivant. */
export const MEASURE_LABEL_PADDING = 6;
export const MEASURE_LABEL_LINE_HEIGHT = 14;
/** Écart entre le bord droit du rectangle mesuré et l'encart. */
export const MEASURE_LABEL_GAP = 8;

export function measureLabelFont(fontFamily: string): string {
  return `600 ${textPx(11)}px ${fontFamily}`;
}

/** Durée de moins d'un jour, pour l'encart de la mesure : « 45 min », « 3 h », « 3 h 20 min ». */
function formatShortDuration(ms: number): string {
  const totalMinutes = Math.round(ms / 60_000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours === 0) return `${minutes} min`;
  return minutes === 0 ? `${hours} h` : `${hours} h ${minutes} min`;
}

/** Les quatre lignes de l'encart : variation en %, nombre de barres, durée, écart en points. */
export function measureLabelLines(p1: DataPoint, p2: DataPoint, indexForDate: (date: Date) => number): string[] {
  // Un nombre entier de barres : indexForDate rend un index fractionnaire pour un point posé au-delà des
  // données (voir sa doc), d'où l'arrondi — l'encart écrivait « 50.000 barres ».
  const bars = Math.round(Math.abs(indexForDate(p2.x) - indexForDate(p1.x)));
  const durationMs = Math.abs(p2.x.getTime() - p1.x.getTime());
  const days = Math.round(durationMs / 86_400_000);
  const priceDelta = p2.y - p1.y;
  const pct = p1.y !== 0 ? (priceDelta / p1.y) * 100 : 0;
  // Format du kit : pas de zéros inutiles, k / M / B au-delà de 10 000, « + » devant une hausse, « − » devant une
  // baisse. Le pourcentage garde deux décimales au plus (0,004 % s'écrit « 0% »).
  const signed = (text: string, value: number) => (value > 0 && text !== "0" ? `+${text}` : text);
  const pctText = formatCompactNumber(pct, (v) => String(Number(v.toFixed(2))));
  const priceText = formatCompactNumber(priceDelta, formatPlainNumber);
  const integer = (v: number) => formatCompactNumber(v, (x) => String(x));
  return [
    `${signed(pctText, pct)}%`,
    `${integer(bars)} barre${bars > 1 ? "s" : ""}`,
    // Sous une journée (unités intrajournalières), la durée en heures et minutes plutôt que « 0 jour ».
    durationMs < 86_400_000 ? formatShortDuration(durationMs) : `${integer(days)} jour${days > 1 ? "s" : ""}`,
    `${signed(priceText, priceDelta)} point${Math.abs(priceDelta) >= 2 ? "s" : ""}`,
  ];
}

/** La boîte de l'encart, en pixels du tracé, à droite du rectangle mesuré et alignée sur son haut. */
export function measureLabelBox(mx1: number, my1: number, mx2: number, my2: number, textWidth: number, lineCount: number) {
  return {
    x: Math.max(mx1, mx2) + MEASURE_LABEL_GAP,
    y: Math.min(my1, my2),
    width: textWidth + MEASURE_LABEL_PADDING * 2,
    height: lineCount * MEASURE_LABEL_LINE_HEIGHT + MEASURE_LABEL_PADDING * 2,
  };
}

let measuringContext: CanvasRenderingContext2D | null | undefined;

/** Largeur du texte le plus long de l'encart, mesurée comme le canvas la mesure (même police). Sans canvas (tests),
 *  une estimation. */
export function measureLabelTextWidth(lines: string[], fontFamily: string): number {
  if (measuringContext === undefined) {
    try {
      measuringContext = typeof document === "undefined" ? null : document.createElement("canvas").getContext("2d");
    } catch {
      measuringContext = null;
    }
  }
  const ctx = measuringContext;
  if (!ctx) return Math.max(0, ...lines.map((l) => l.length)) * textPx(11) * 0.6;
  ctx.font = measureLabelFont(fontFamily);
  return Math.max(0, ...lines.map((l) => ctx.measureText(l).width));
}
