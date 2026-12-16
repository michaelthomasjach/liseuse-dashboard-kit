import { useState, type CSSProperties } from "react";
import type { ColorRunStats } from "../runStats";
import { runCurrentLabel, runCurrentText, runDownLabel, runSideText, runUpLabel } from "../runStatsText";
import { uiText } from "../uiText";
import { RunStatsHelp, type RunStatsMode } from "./RunStatsHelp";
import { MarqueeText } from "../../../primitives/MarqueeText";
import "./RunStatsBand.css";

/** Hauteur du bandeau (px) : le tracé des prix se réduit d'autant pour qu'il ne couvre jamais les dernières bougies. */
export const RUN_STATS_BAND_HEIGHT = 20;

export interface RunStatsBandProps {
  stats: ColorRunStats;
  upColor: string;
  downColor: string;
  style: CSSProperties;
  /** Type affiché : le vocabulaire de l'aide (briques ou bougies). Défaut « renko ». */
  mode?: RunStatsMode;
}

/**
 * Bandeau des séries de même couleur (Line Break, Renko, Heikin Ashi), posé en bas du tracé des prix, juste au-dessus de
 * l'axe du temps : longueur moyenne, médiane et maximum des séries haussières et baissières terminées, avec leur
 * amplitude en points, et la série en cours comparée à la moyenne et à la médiane de son sens. Purement informatif : les
 * gestes du graphique le traversent, sauf le bouton « ? » en tête qui ouvre l'aide (schéma annoté et chiffres complets,
 * utile aussi quand la barre est coupée sur un écran étroit).
 */
export function RunStatsBand({ stats, upColor, downColor, style, mode = "renko" }: RunStatsBandProps) {
  const [helpOpen, setHelpOpen] = useState(false);
  const cur = stats.current;
  const upLabel = runUpLabel(stats);
  const downLabel = runDownLabel(stats);
  const { head: curText, compare: curCompare } = runCurrentText(stats);
  const title = `${upLabel} : ${runSideText(stats.up)} | ${downLabel} : ${runSideText(stats.down)} | ${runCurrentLabel()} : ${curText}${curCompare}`;
  const colors = { "--lq-run-up": upColor, "--lq-run-down": downColor } as CSSProperties;
  return (
    <>
      <div
        className="lq-chart__run-stats"
        style={{ ...style, height: RUN_STATS_BAND_HEIGHT, ...colors }}
        role="status"
        aria-label={title}
        title={title}
      >
        <button
          type="button"
          className="lq-chart__run-stats-help lq-indicator-help-button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            setHelpOpen(true);
          }}
          aria-label={uiText("Aide : que veulent dire ces chiffres ?", "Help: what do these figures mean?", "Ayuda: ¿qué significan estas cifras?")}
          title={uiText("Que veulent dire ces chiffres ?", "What do these figures mean?", "¿Qué significan estas cifras?")}
        >
          ?
        </button>
        {/* Texte trop long pour la largeur (téléphone) : il défile, le « ? » reste en tête. */}
        <MarqueeText className="lq-chart__run-stats-text">
          <span className="lq-chart__run-stats-side lq-chart__run-stats-side--up">
            <b>{upLabel} :</b> {runSideText(stats.up)}
          </span>
          <span className="lq-chart__run-stats-sep" aria-hidden="true">|</span>
          <span className="lq-chart__run-stats-side lq-chart__run-stats-side--down">
            <b>{downLabel} :</b> {runSideText(stats.down)}
          </span>
          <span className="lq-chart__run-stats-sep" aria-hidden="true">|</span>
          <span className="lq-chart__run-stats-current">
            {runCurrentLabel()} :{" "}
            <b className={cur ? (cur.direction === 1 ? "lq-chart__run-stats-up" : "lq-chart__run-stats-down") : undefined}>{curText}</b>
            {curCompare}
          </span>
        </MarqueeText>
      </div>
      {helpOpen && <RunStatsHelp stats={stats} mode={mode} upColor={upColor} downColor={downColor} onClose={() => setHelpOpen(false)} />}
    </>
  );
}
