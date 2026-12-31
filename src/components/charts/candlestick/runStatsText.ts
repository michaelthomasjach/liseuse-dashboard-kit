/** Textes des statistiques de séries (bandeau du bas du graphique et son aide). */
import type { ColorRunStats, RunSideStats } from "./runStats";
import { formatCompactNumber } from "./formatting";
import { uiText } from "./uiText";
import { formatNumber } from "../../../theme/numberFormat";

const locale = () => uiText("fr-FR", "en-US", "es-ES");
const MINUS = "−";

/** Longueur d'une série (briques ou bougies) : une décimale au plus. */
export const fmtRunCount = (n: number) => formatNumber(n, locale(), { maximumFractionDigits: 1, minimumFractionDigits: 0 });

/** Points de prix : entier dès 100, deux décimales dès 1, trois chiffres significatifs en dessous (devises), puis
 *  notation compacte (12.3k, 1.5M) à partir de 10 000, comme les autres valeurs du kit. `scale` : la valeur qui décide
 *  des décimales (pour un écart, la moyenne comparée : « +0,92 » face à 8,92, pas « +0,923 »). */
export function fmtRunPoints(n: number, scale: number = n): string {
  const abs = Math.abs(scale);
  const options: Intl.NumberFormatOptions =
    abs >= 100 ? { maximumFractionDigits: 0 } : abs >= 1 ? { maximumFractionDigits: 2 } : { maximumSignificantDigits: 3 };
  return formatCompactNumber(n, (v) => formatNumber(v, locale(), options));
}

/** Écart signé (« +1,5 », « −20 », « = » quand il s'arrondit à zéro). */
export const signedRun = (n: number, fmt: (n: number) => string) => {
  if (n === 0 || fmt(Math.abs(n)) === "0") return "=";
  return n > 0 ? `+${fmt(n)}` : `${MINUS}${fmt(-n)}`;
};

const pts = () => uiText("pts", "pts", "pts");
const avgLabel = () => uiText("moy", "avg", "med");
const medLabel = () => uiText("méd", "med", "mna");

/** Texte d'un sens : « moy 4,3 (312 pts) · méd 4 (280 pts) · max 11 ». */
export function runSideText(s: RunSideStats): string {
  if (s.count === 0) return uiText("aucune série terminée", "no completed run", "ninguna serie terminada");
  const p = s.points;
  const withPts = (count: number, points: number | undefined) =>
    points === undefined ? fmtRunCount(count) : `${fmtRunCount(count)} (${fmtRunPoints(points)} ${pts()})`;
  return `${avgLabel()} ${withPts(s.mean, p?.mean)} · ${medLabel()} ${withPts(s.median, p?.median)} · max ${fmtRunCount(s.max)}`;
}

/** Textes de la série en cours : « 3 ▲ » et ses écarts « (−1,3 vs moy · −1 vs méd) · 142 pts (−170 vs moy · −138 vs méd) ». */
export function runCurrentText(stats: ColorRunStats): { head: string; compare: string } {
  const cur = stats.current;
  if (!cur) return { head: "—", compare: "" };
  const side = cur.direction === 1 ? stats.up : stats.down;
  const head = `${fmtRunCount(cur.length)} ${cur.direction === 1 ? "▲" : "▼"}`;
  const vsAvg = uiText("vs moy", "vs avg", "vs med");
  const vsMed = uiText("vs méd", "vs med", "vs mna");
  const has = side.count > 0;
  let compare = has ? ` (${signedRun(cur.length - side.mean, fmtRunCount)} ${vsAvg} · ${signedRun(cur.length - side.median, fmtRunCount)} ${vsMed})` : "";
  if (cur.points !== undefined) {
    compare += ` · ${fmtRunPoints(cur.points)} ${pts()}`;
    const sp = side.points;
    if (has && sp) {
      const vs = (ref: number) => signedRun(cur.points! - ref, (n) => fmtRunPoints(n, ref));
      compare += ` (${vs(sp.mean)} ${vsAvg} · ${vs(sp.median)} ${vsMed})`;
    }
  }
  return { head, compare };
}

export const runUpLabel = (stats: ColorRunStats) => `▲ ${uiText("Haussières", "Bullish", "Alcistas")} (${stats.up.count})`;
export const runDownLabel = (stats: ColorRunStats) => `▼ ${uiText("Baissières", "Bearish", "Bajistas")} (${stats.down.count})`;
export const runCurrentLabel = () => uiText("En cours", "Current", "En curso");

