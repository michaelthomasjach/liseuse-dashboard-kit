import type { CSSProperties } from "react";
import type { ColorRunStats, RunSideStats } from "../runStats";
import { uiText } from "../uiText";
import "./RunStatsBand.css";

/** Hauteur du bandeau (px) : le tracé des prix se réduit d'autant pour qu'il ne couvre jamais les dernières bougies. */
export const RUN_STATS_BAND_HEIGHT = 20;

const fmt = (n: number) =>
  n.toLocaleString(uiText("fr-FR", "en-US", "es-ES"), { maximumFractionDigits: 1, minimumFractionDigits: 0 });
const signed = (n: number) => (n > 0 ? `+${fmt(n)}` : n < 0 ? `−${fmt(-n)}` : "=");

function side(s: RunSideStats): string {
  if (s.count === 0) return uiText("aucune série terminée", "no completed run", "ninguna serie terminada");
  return `${uiText("moy", "avg", "med")} ${fmt(s.mean)} · ${uiText("méd", "med", "mna")} ${fmt(s.median)} · max ${fmt(s.max)}`;
}

export interface RunStatsBandProps {
  stats: ColorRunStats;
  upColor: string;
  downColor: string;
  style: CSSProperties;
}

/**
 * Bandeau des séries de même couleur (Line Break, Renko, Heikin Ashi), posé en bas du tracé des prix, juste au-dessus de
 * l'axe du temps : longueur moyenne, médiane et maximum des séries haussières et baissières terminées, et la série en
 * cours comparée à la moyenne et à la médiane de son sens. Purement informatif : les gestes du graphique le traversent.
 */
export function RunStatsBand({ stats, upColor, downColor, style }: RunStatsBandProps) {
  const cur = stats.current;
  const curSide = cur ? (cur.direction === 1 ? stats.up : stats.down) : null;
  const upLabel = `▲ ${uiText("Haussières", "Bullish", "Alcistas")} (${stats.up.count})`;
  const downLabel = `▼ ${uiText("Baissières", "Bearish", "Bajistas")} (${stats.down.count})`;
  const curText = cur ? `${cur.length} ${cur.direction === 1 ? "▲" : "▼"}` : "—";
  const curCompare =
    cur && curSide && curSide.count > 0
      ? ` (${signed(cur.length - curSide.mean)} ${uiText("vs moy", "vs avg", "vs med")} · ${signed(cur.length - curSide.median)} ${uiText("vs méd", "vs med", "vs mna")})`
      : "";
  const title = `${upLabel} : ${side(stats.up)} | ${downLabel} : ${side(stats.down)} | ${uiText("En cours", "Current", "En curso")} : ${curText}${curCompare}`;
  return (
    <div
      className="lq-chart__run-stats"
      style={{ ...style, height: RUN_STATS_BAND_HEIGHT, "--lq-run-up": upColor, "--lq-run-down": downColor } as CSSProperties}
      role="status"
      aria-label={title}
      title={title}
    >
      <span className="lq-chart__run-stats-side lq-chart__run-stats-side--up">
        <b>{upLabel} :</b> {side(stats.up)}
      </span>
      <span className="lq-chart__run-stats-sep" aria-hidden="true">|</span>
      <span className="lq-chart__run-stats-side lq-chart__run-stats-side--down">
        <b>{downLabel} :</b> {side(stats.down)}
      </span>
      <span className="lq-chart__run-stats-sep" aria-hidden="true">|</span>
      <span className="lq-chart__run-stats-current">
        {uiText("En cours", "Current", "En curso")} :{" "}
        <b className={cur ? (cur.direction === 1 ? "lq-chart__run-stats-up" : "lq-chart__run-stats-down") : undefined}>{curText}</b>
        {curCompare}
      </span>
    </div>
  );
}
