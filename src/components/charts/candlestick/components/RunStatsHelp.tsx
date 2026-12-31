import type { CSSProperties } from "react";
import { Modal } from "../../../primitives/Modal";
import { computeColorRunStats, type ColorRunStats, type RunDirection } from "../runStats";
import { fmtRunCount, fmtRunPoints, runCurrentLabel, runCurrentText, runDownLabel, runSideText, runUpLabel, signedRun } from "../runStatsText";
import { uiText } from "../uiText";
import "./RunStatsHelp.css";

/** Type affiché par le graphique : décide du vocabulaire (briques ou bougies). */
export type RunStatsMode = "renko" | "lineBreak" | "heikinAshi";

// Exemple du schéma : briques de 10 points qui s'enchaînent, 4 ▲ / 2 ▼ / 3 ▲ / 3 ▼ puis 2 ▲ en cours.
const EXAMPLE = "++++--+++---++";
const STEP = 10;
const EXAMPLE_BRICKS = (() => {
  let price = 100;
  return [...EXAMPLE].map((c) => {
    const direction: RunDirection = c === "+" ? 1 : -1;
    const open = price;
    price += direction * STEP;
    return { open, close: price, direction };
  });
})();
const EXAMPLE_STATS = computeColorRunStats(
  EXAMPLE_BRICKS.map((b) => b.direction),
  EXAMPLE_BRICKS
);
/** Séries de l'exemple : premier et dernier indice de brique. La dernière est en cours. */
const EXAMPLE_RUNS: { from: number; to: number; direction: RunDirection }[] = (() => {
  const runs: { from: number; to: number; direction: RunDirection }[] = [];
  EXAMPLE_BRICKS.forEach((b, i) => {
    const last = runs[runs.length - 1];
    if (last && last.direction === b.direction) last.to = i;
    else runs.push({ from: i, to: i, direction: b.direction });
  });
  return runs;
})();

// Géométrie du schéma (unités du viewBox). Deux mises en page : large (cases côte à côte, texte en ligne) et étroite
// (téléphone : briques resserrées, cases plus étroites et plus hautes), choisie en CSS selon la largeur de l'aide.
interface DiagramLayout {
  compact: boolean;
  w: number;
  h: number;
  x0: number;
  pitch: number;
  brickW: number;
  pxPerPoint: number;
  baseY: number;
  bracketY: number;
  ampArrowX: number;
  boxY: number;
  boxH: number;
  boxW: number;
  boxesX: readonly [number, number, number];
  boxPad: number;
  line: number;
}
const WIDE: DiagramLayout = {
  compact: false, w: 640, h: 400, x0: 100, pitch: 30, brickW: 24, pxPerPoint: 3, baseY: 210, bracketY: 228, ampArrowX: 84,
  boxY: 272, boxH: 118, boxW: 200, boxesX: [10, 220, 430], boxPad: 12, line: 18,
};
const NARROW: DiagramLayout = {
  compact: true, w: 414, h: 380, x0: 88, pitch: 19, brickW: 15, pxPerPoint: 2.4, baseY: 170, bracketY: 186, ampArrowX: 74,
  boxY: 236, boxH: 138, boxW: 126, boxesX: [4, 144, 284], boxPad: 8, line: 18,
};
const BASE_PRICE = 100;

type BoxLine = { text: string; strong?: boolean; muted?: boolean };

function Box({ l, x, tone, lines }: { l: DiagramLayout; x: number; tone: "up" | "down" | "current"; lines: BoxLine[] }) {
  return (
    <g>
      <rect x={x} y={l.boxY} width={l.boxW} height={l.boxH} rx={10} className={`lq-run-help__box lq-run-help__box--${tone}`} />
      {lines.map((line, i) => (
        <text
          key={i}
          x={x + l.boxPad}
          y={l.boxY + 22 + i * l.line}
          className={["lq-run-help__text", line.strong ? `lq-run-help__text--strong lq-run-help__text--${tone}` : "", line.muted ? "lq-run-help__text--muted" : ""].join(" ")}
        >
          {line.text}
        </text>
      ))}
    </g>
  );
}

/** Schéma annoté : briques vertes puis rouges, longueur et amplitude d'une série, série en cours, et traits qui relient
 *  chaque série à la case du bandeau où elle compte. Couleurs du thème (variables CSS) et des briques du graphique. */
function RunStatsDiagram({ unit, l }: { unit: string; l: DiagramLayout }) {
  const s = EXAMPLE_STATS;
  const cur = s.current!;
  const up = s.up.points!;
  const down = s.down.points!;
  const y = (price: number) => l.baseY - (price - BASE_PRICE) * l.pxPerPoint;
  const brickX = (i: number) => l.x0 + i * l.pitch;
  const runCenter = (r: { from: number; to: number }) => (brickX(r.from) + brickX(r.to) + l.brickW) / 2;
  const runA = EXAMPLE_RUNS[0];
  const runCur = EXAMPLE_RUNS[EXAMPLE_RUNS.length - 1];
  const aOpen = EXAMPLE_BRICKS[runA.from].open;
  const aClose = EXAMPLE_BRICKS[runA.to].close;
  const cOpen = EXAMPLE_BRICKS[runCur.from].open;
  const cClose = EXAMPLE_BRICKS[runCur.to].close;
  const curArrowX = brickX(runCur.to) + l.brickW + (l.compact ? 10 : 14);
  const vsAvg = uiText("vs moy", "vs avg", "vs med");
  const vsMed = uiText("vs méd", "vs med", "vs mna");
  const avg = uiText("moy", "avg", "med");
  const med = uiText("méd", "med", "mna");
  const ptsTxt = (n: number) => `${fmtRunPoints(n)} pts`;
  const sgnCount = (n: number) => signedRun(n, fmtRunCount);
  const sgnPts = (n: number) => signedRun(n, fmtRunPoints);
  const boxCenter = (k: number) => l.boxesX[k] + l.boxW / 2;
  const completed = (n: number) =>
    l.compact
      ? uiText(`(${n}) = terminées`, `(${n}) = completed`, `(${n}) = terminadas`)
      : uiText(`(${n}) = séries terminées`, `(${n}) = completed runs`, `(${n}) = series terminadas`);
  const sideLines = (label: string, n: number, mean: number, median: number, max: number, p: { mean: number; median: number }): BoxLine[] => [
    { text: label, strong: true },
    { text: completed(n), muted: true },
    { text: `${avg} ${fmtRunCount(mean)} (${ptsTxt(p.mean)})` },
    { text: `${med} ${fmtRunCount(median)} (${ptsTxt(p.median)})` },
    { text: `max ${fmtRunCount(max)}` },
  ];
  const curHead = `${runCurrentLabel()} : ${fmtRunCount(cur.length)} ▲`;
  const curLines: BoxLine[] = l.compact
    ? [
        { text: curHead, strong: true },
        { text: `${sgnCount(cur.length - s.up.mean)} ${vsAvg}` },
        { text: `${sgnCount(cur.length - s.up.median)} ${vsMed}` },
        { text: ptsTxt(cur.points!), strong: true },
        { text: `${sgnPts(cur.points! - up.mean)} ${vsAvg}` },
        { text: `${sgnPts(cur.points! - up.median)} ${vsMed}` },
      ]
    : [
        { text: curHead, strong: true },
        { text: uiText("pas encore terminée", "not finished yet", "aún sin terminar"), muted: true },
        { text: `${sgnCount(cur.length - s.up.mean)} ${vsAvg} · ${sgnCount(cur.length - s.up.median)} ${vsMed}` },
        { text: ptsTxt(cur.points!) },
        { text: `${sgnPts(cur.points! - up.mean)} ${vsAvg} · ${sgnPts(cur.points! - up.median)} ${vsMed}` },
      ];
  const markerId = `lq-run-help-arrow-${l.compact ? "n" : "w"}`;
  return (
    <svg
      className={`lq-run-help__diagram lq-run-help__diagram--${l.compact ? "narrow" : "wide"}`}
      viewBox={`0 0 ${l.w} ${l.h}`}
      role="img"
      aria-label={uiText(
        "Schéma : quatre briques haussières, deux baissières, trois haussières, trois baissières, puis deux haussières en cours, reliées aux chiffres du bandeau.",
        "Diagram: four up bricks, two down, three up, three down, then two up in progress, linked to the band's figures.",
        "Esquema: cuatro ladrillos alcistas, dos bajistas, tres alcistas, tres bajistas y dos alcistas en curso, unidos a las cifras de la barra."
      )}
    >
      <defs>
        <marker id={markerId} viewBox="0 0 10 10" refX="5" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M0,0 L10,5 L0,10 z" className="lq-run-help__arrowhead" />
        </marker>
      </defs>

      {/* Traits de rappel : de chaque série vers sa case. */}
      {EXAMPLE_RUNS.map((r, i) => {
        const isCur = i === EXAMPLE_RUNS.length - 1;
        const k = isCur ? 2 : r.direction === 1 ? 0 : 1;
        const order = EXAMPLE_RUNS.slice(0, -1).filter((o) => o.direction === r.direction).indexOf(r);
        const spread = l.boxW / 5;
        const tx = isCur ? boxCenter(2) : boxCenter(k) + (order === 0 ? -spread : spread);
        return (
          <g key={`link-${i}`} className={`lq-run-help__link lq-run-help__link--${isCur ? "current" : r.direction === 1 ? "up" : "down"}`}>
            <line x1={runCenter(r)} y1={l.bracketY + 22} x2={tx} y2={l.boxY - 4} />
            <circle cx={tx} cy={l.boxY - 4} r={3} />
          </g>
        );
      })}

      {/* Briques. */}
      {EXAMPLE_BRICKS.map((b, i) => (
        <rect
          key={i}
          x={brickX(i)}
          y={Math.min(y(b.open), y(b.close))}
          width={l.brickW}
          height={Math.abs(y(b.open) - y(b.close))}
          rx={2}
          className={`lq-run-help__brick lq-run-help__brick--${b.direction === 1 ? "up" : "down"}${i >= runCur.from ? " lq-run-help__brick--current" : ""}`}
        />
      ))}

      {/* Longueur de chaque série (accolade sous les briques). */}
      {EXAMPLE_RUNS.map((r, i) => {
        const x1 = brickX(r.from);
        const x2 = brickX(r.to) + l.brickW;
        const n = r.to - r.from + 1;
        return (
          <g key={`len-${i}`} className="lq-run-help__bracket">
            <path d={`M${x1},${l.bracketY - 6} V${l.bracketY} H${x2} V${l.bracketY - 6}`} />
            <text x={runCenter(r)} y={l.bracketY + 16} textAnchor="middle" className="lq-run-help__text lq-run-help__text--strong">
              {i === 0 ? `${n} ${unit}` : n}
            </text>
          </g>
        );
      })}

      {/* Amplitude de la première série terminée. */}
      <g className="lq-run-help__measure">
        <line x1={l.ampArrowX - 6} y1={y(aOpen)} x2={brickX(runA.from)} y2={y(aOpen)} className="lq-run-help__guide" />
        <line x1={l.ampArrowX - 6} y1={y(aClose)} x2={brickX(runA.to)} y2={y(aClose)} className="lq-run-help__guide" />
        <line x1={l.ampArrowX} y1={y(aOpen) - 2} x2={l.ampArrowX} y2={y(aClose) + 2} markerStart={`url(#${markerId})`} markerEnd={`url(#${markerId})`} />
        <text x={l.ampArrowX - 10} y={(y(aOpen) + y(aClose)) / 2} textAnchor="end" className="lq-run-help__text lq-run-help__text--strong">
          {ptsTxt(Math.abs(aClose - aOpen))}
        </text>
        <text x={l.ampArrowX - 10} y={(y(aOpen) + y(aClose)) / 2 + 16} textAnchor="end" className="lq-run-help__text lq-run-help__text--muted">
          {uiText("amplitude", "range", "amplitud")}
        </text>
      </g>
      <text x={runCenter(runA)} y={y(aClose) - 12} textAnchor="middle" className="lq-run-help__text lq-run-help__text--muted">
        {uiText("série terminée", "completed run", "serie terminada")}
      </text>

      {/* Série en cours et son chemin parcouru. */}
      <g className="lq-run-help__measure">
        <line x1={brickX(runCur.from)} y1={y(cOpen)} x2={curArrowX + 4} y2={y(cOpen)} className="lq-run-help__guide" />
        <line x1={brickX(runCur.to) + l.brickW} y1={y(cClose)} x2={curArrowX + 4} y2={y(cClose)} className="lq-run-help__guide" />
        <line x1={curArrowX} y1={y(cOpen) - 2} x2={curArrowX} y2={y(cClose) + 2} markerStart={`url(#${markerId})`} markerEnd={`url(#${markerId})`} />
        <text x={curArrowX + 8} y={(y(cOpen) + y(cClose)) / 2 + 4} className="lq-run-help__text lq-run-help__text--strong">
          {ptsTxt(Math.abs(cClose - cOpen))}
        </text>
      </g>
      <text x={runCenter(runCur)} y={y(cClose) - 12} textAnchor="middle" className="lq-run-help__text lq-run-help__text--muted">
        {uiText("série en cours", "current run", "serie en curso")}
      </text>

      {/* Les trois cases du bandeau. */}
      <Box l={l} x={l.boxesX[0]} tone="up" lines={sideLines(runUpLabel(s), s.up.count, s.up.mean, s.up.median, s.up.max, up)} />
      <Box l={l} x={l.boxesX[1]} tone="down" lines={sideLines(runDownLabel(s), s.down.count, s.down.mean, s.down.median, s.down.max, down)} />
      <Box l={l} x={l.boxesX[2]} tone="current" lines={curLines} />
    </svg>
  );
}

export interface RunStatsHelpProps {
  stats: ColorRunStats;
  mode: RunStatsMode;
  upColor: string;
  downColor: string;
  onClose: () => void;
}

/** Aide du bandeau des séries : schéma annoté, chiffres du graphique en entier (le bandeau peut être coupé sur un écran
 *  étroit) et définition de chaque chiffre. */
export function RunStatsHelp({ stats, mode, upColor, downColor, onClose }: RunStatsHelpProps) {
  const candles = mode === "heikinAshi";
  const unit = candles ? uiText("bougies", "candles", "velas") : uiText("briques", "bricks", "ladrillos");
  const typeName = mode === "heikinAshi" ? "Heikin Ashi" : mode === "renko" ? "Renko" : "Three Line Break";
  const { head, compare } = runCurrentText(stats);
  const items: [string, string][] = [
    [
      uiText("Série", "Run", "Serie"),
      candles
        ? uiText(
            "Suite de bougies Heikin Ashi de même couleur, jusqu'au premier changement de couleur.",
            "A stretch of same-colour Heikin Ashi candles, up to the first colour change.",
            "Sucesión de velas Heikin Ashi del mismo color, hasta el primer cambio de color."
          )
        : uiText(
            `Suite de briques ${typeName} de même couleur, jusqu'à la première brique de l'autre couleur (le retournement).`,
            `A stretch of same-colour ${typeName} bricks, up to the first brick of the other colour (the reversal).`,
            `Sucesión de ladrillos ${typeName} del mismo color, hasta el primer ladrillo del otro color (el giro).`
          ),
    ],
    [
      uiText("(40)", "(40)", "(40)"),
      uiText(
        "Nombre de séries terminées de ce sens sur tout l'historique chargé (jusqu'à la dernière bougie affichée en replay).",
        "Number of completed runs in that direction over the whole loaded history (up to the last candle shown in replay).",
        "Número de series terminadas en ese sentido en todo el historial cargado (hasta la última vela mostrada en replay)."
      ),
    ],
    [
      uiText("moy", "avg", "med"),
      uiText(
        `Longueur moyenne d'une série, en ${unit}. Entre parenthèses, son amplitude moyenne en points.`,
        `Average length of a run, in ${unit}. In brackets, its average range in points.`,
        `Longitud media de una serie, en ${unit}. Entre paréntesis, su amplitud media en puntos.`
      ),
    ],
    [
      uiText("méd", "med", "mna"),
      uiText(
        "Médiane : la moitié des séries sont plus courtes, l'autre moitié plus longues. Moins sensible qu'une moyenne à une série exceptionnelle. Entre parenthèses, l'amplitude médiane en points.",
        "Median: half the runs are shorter, half are longer. Less swayed than the average by one exceptional run. In brackets, the median range in points.",
        "Mediana: la mitad de las series son más cortas y la otra mitad más largas. Menos sensible que la media a una serie excepcional. Entre paréntesis, la amplitud mediana en puntos."
      ),
    ],
    [uiText("max", "max", "max"), uiText(`La plus longue série terminée, en ${unit}.`, `The longest completed run, in ${unit}.`, `La serie terminada más larga, en ${unit}.`)],
    [
      uiText("pts", "pts", "pts"),
      uiText(
        `Amplitude d'une série : écart de prix, en points, entre l'ouverture de sa première ${candles ? "bougie" : "brique"} et la clôture de sa dernière.`,
        `Range of a run: the price distance, in points, from the open of its first ${candles ? "candle" : "brick"} to the close of its last.`,
        `Amplitud de una serie: distancia de precio, en puntos, entre la apertura de su primer${candles ? "a vela" : " ladrillo"} y el cierre del último.`
      ),
    ],
    [
      uiText("En cours", "Current", "En curso"),
      uiText(
        `La dernière série, pas encore terminée : son nombre de ${unit} et les points parcourus depuis son début. Elle n'entre dans aucune moyenne.`,
        `The last run, not finished yet: its number of ${unit} and the points travelled since it began. It is left out of every average.`,
        `La última serie, aún sin terminar: su número de ${unit} y los puntos recorridos desde su inicio. No entra en ninguna media.`
      ),
    ],
    [
      uiText("vs moy · vs méd", "vs avg · vs med", "vs med · vs mna"),
      uiText(
        "Écart entre la série en cours et la moyenne, puis la médiane, des séries terminées de son sens. Négatif : elle est encore plus courte que d'habitude ; positif : elle dure déjà plus longtemps.",
        "Gap between the current run and the average, then the median, of completed runs in its direction. Negative: still shorter than usual; positive: already longer.",
        "Diferencia entre la serie en curso y la media, luego la mediana, de las series terminadas de su sentido. Negativa: aún más corta de lo habitual; positiva: ya dura más."
      ),
    ],
  ];
  return (
    <Modal
      open
      onClose={onClose}
      size="wide"
      footer={null}
      title={uiText(`Aide — statistiques des séries (${typeName})`, `Help — run statistics (${typeName})`, `Ayuda — estadísticas de series (${typeName})`)}
      className="lq-run-help-modal"
    >
      <div
        // Thème monochrome (encre électronique : hausse et baisse de la même couleur) : les briques haussières sont
        // creuses, comme sur le graphique.
        className={["lq-run-help", upColor.trim().toLowerCase() === downColor.trim().toLowerCase() ? "lq-run-help--mono" : ""].join(" ")}
        style={{ "--lq-run-up": upColor, "--lq-run-down": downColor } as CSSProperties}>
        <p className="lq-run-help__intro">
          {uiText(
            `Le bandeau compte combien de ${unit} de même couleur se suivent avant un retournement, et sur quelle distance de prix. Exemple avec des ${unit} de ${STEP} points\u00a0:`,
            `The band counts how many same-colour ${unit} follow one another before a reversal, and over what price distance. Example with ${STEP}-point ${unit}:`,
            `La barra cuenta cuántos ${unit} del mismo color se suceden antes de un giro, y sobre qué distancia de precio. Ejemplo con ${unit} de ${STEP} puntos:`
          )}
        </p>
        <div className="lq-run-help__figure">
          <RunStatsDiagram unit={unit} l={WIDE} />
          <RunStatsDiagram unit={unit} l={NARROW} />
        </div>
        <h3 className="lq-run-help__heading">{uiText("Sur ce graphique", "On this chart", "En este gráfico")}</h3>
        <ul className="lq-run-help__live">
          <li>
            <b className="lq-run-help__up">{runUpLabel(stats)} :</b> {runSideText(stats.up)}
          </li>
          <li>
            <b className="lq-run-help__down">{runDownLabel(stats)} :</b> {runSideText(stats.down)}
          </li>
          <li>
            <b>{runCurrentLabel()} :</b>{" "}
            <b className={stats.current?.direction === -1 ? "lq-run-help__down" : "lq-run-help__up"}>{head}</b>
            {compare}
          </li>
        </ul>
        <h3 className="lq-run-help__heading">{uiText("Chaque chiffre", "Each figure", "Cada cifra")}</h3>
        <dl className="lq-run-help__defs">
          {items.map(([term, def]) => (
            <div key={term} className="lq-run-help__def">
              <dt>{term}</dt>
              <dd>{def}</dd>
            </div>
          ))}
        </dl>
      </div>
    </Modal>
  );
}
