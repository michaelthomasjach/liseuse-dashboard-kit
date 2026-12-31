import type { ReactNode } from "react";
import { computeHeikinAshiCandles, computeLineBreakBricks, computeRenkoBricks, computeTPOSessionProfiles, type PriceBrick } from "../chartModes";
import type { Candle } from "../interfaces/Candle.interface";
import { tpoCellKind, tpoRowLetters } from "../render/drawTpoChart";
import { uiText as uiLabel } from "../uiText";
import { chartTypeExplanation, EXPLANATION_DEFAULTS, type ChartTypeExplanationSettings, type ExplainedChartType } from "./chartTypeExplanations";
import "./ChartTypeExplainer.css";

/** Couleurs des schémas : celles réglées dans l'onglet (sinon celles du thème). */
export interface ChartTypeExplainerColors {
  up?: string;
  down?: string;
  tpoValue?: string;
  tpoOutside?: string;
  tpoPoc?: string;
  /** Teintes de l'Initial Balance et des single prints ; null : masqués (réglage de l'onglet). */
  tpoIb?: string | null;
  tpoSinglePrint?: string | null;
}

export interface ChartTypeExplainerProps {
  mode: ExplainedChartType;
  settings: ChartTypeExplanationSettings;
  colors?: ChartTypeExplainerColors;
}

const VW = 300;
const VH = 150;
const MUTED = "var(--lq-color-text-muted)";
const TEXT = "var(--lq-color-text)";
const GRID = "color-mix(in srgb, var(--lq-color-text) 22%, transparent)";

/**
 * Explication d'un type de graphique sous ses réglages (onglet « Bougies » des paramètres système) : à quoi il sert, un
 * schéma calculé par les mêmes fonctions que le graphique (`chartModes.ts`), puis les étapes du calcul avec les
 * réglages en cours. Fond légèrement teinté, sans bordure.
 */
export function ChartTypeExplainer({ mode, settings, colors = {} }: ChartTypeExplainerProps) {
  const e = chartTypeExplanation(mode, settings);
  const up = colors.up ?? "var(--lq-color-up)";
  const down = colors.down ?? "var(--lq-color-down)";
  let figure: ReactNode;
  if (mode === "heikinAshi") figure = <HeikinAshiFigure up={up} down={down} />;
  else if (mode === "renko") figure = <RenkoFigure up={up} down={down} />;
  else if (mode === "lineBreak") figure = <LineBreakFigure up={up} down={down} lines={settings.lineBreakLines ?? EXPLANATION_DEFAULTS.lineBreakLines} />;
  else figure = <TpoFigure colors={colors} valueArea={settings.tpoValueAreaPercent ?? EXPLANATION_DEFAULTS.tpoValueAreaPercent} />;
  return (
    <section className="lq-chart-type-explainer" data-chart-type={mode}>
      <h4 className="lq-chart-type-explainer__title">{e.purposeTitle}</h4>
      <p className="lq-chart-type-explainer__text">{e.purpose}</p>
      <figure className="lq-chart-type-explainer__figure">
        <svg viewBox={`0 0 ${VW} ${VH}`} role="img" aria-label={e.figureLabel} className="lq-chart-type-explainer__svg">
          {figure}
        </svg>
        <figcaption className="lq-chart-type-explainer__caption">{e.caption}</figcaption>
      </figure>
      <h4 className="lq-chart-type-explainer__title">{e.calcTitle}</h4>
      <ol className="lq-chart-type-explainer__steps">
        {e.steps.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ol>
    </section>
  );
}

/** Échelle verticale d'un schéma : prix → y (haut de la zone `top`, bas `bottom`). */
function yScale(lo: number, hi: number, top: number, bottom: number) {
  return (p: number) => bottom - ((p - lo) / (hi - lo)) * (bottom - top);
}

const label = (x: number, y: number, text: string, anchor: "start" | "middle" | "end" = "start", color = MUTED) => (
  <text x={x} y={y} fontSize={9} fill={color} textAnchor={anchor}>
    {text}
  </text>
);

const day = (k: number) => new Date(2026, 0, 5 + k);

/** Douze bougies d'une hausse hachée puis d'un repli : brutes à gauche, en Heikin Ashi à droite. */
const HA_SAMPLE: [number, number, number, number][] = [
  [100, 104, 98, 103], [103, 105, 99, 100], [100, 106, 99, 105], [105, 108, 102, 103], [103, 109, 102, 108], [108, 110, 104, 105],
  [105, 112, 104, 111], [111, 113, 107, 108], [108, 115, 107, 114], [114, 116, 110, 112], [112, 113, 105, 106], [106, 107, 101, 102],
];

function HeikinAshiFigure({ up, down }: { up: string; down: string }) {
  const raw: Candle[] = HA_SAMPLE.map(([open, high, low, close], k) => ({ date: day(k), open, high, low, close }));
  const ha = computeHeikinAshiCandles(raw);
  const y = yScale(97, 117, 22, VH - 8);
  const panel = (list: Candle[], x0: number) =>
    list.map((c, k) => {
      const x = x0 + 8 + k * 11;
      const col = c.close >= c.open ? up : down;
      const top = y(Math.max(c.open, c.close));
      const h = Math.max(1, Math.abs(y(c.open) - y(c.close)));
      return (
        <g key={k}>
          <line x1={x} x2={x} y1={y(c.high)} y2={y(c.low)} stroke={col} strokeWidth={1} />
          <rect x={x - 3.5} y={top} width={7} height={h} fill={col} />
        </g>
      );
    });
  return (
    <>
      {label(8, 12, uiLabel("Bougies", "Candles", "Velas"), "start", TEXT)}
      {label(158, 12, "Heikin Ashi", "start", TEXT)}
      <line x1={150} x2={150} y1={6} y2={VH - 4} stroke={GRID} strokeWidth={1} />
      {panel(raw, 4)}
      {panel(ha, 154)}
    </>
  );
}

/** Clôtures d'une hausse, d'un repli d'un peu plus d'une brique (sans effet : il en faut deux pour renverser), puis
 *  d'une baisse ; briques de 10 calculées par `computeRenkoBricks`. */
const RENKO_CLOSES = [100, 104, 108, 112, 107, 115, 121, 118, 125, 131, 128, 122, 119, 124, 118, 112, 109, 104, 99, 103, 96, 92, 95, 88];
const RENKO_BOX = 10;

/** Rectangle d'une brique sur ses bougies, comme le graphique (`drawPriceCandles`) : la bougie partagée avec la brique
 *  précédente lui reste. */
function brickRects(bricks: PriceBrick[], x: (i: number) => number, y: (p: number) => number, up: string, down: string) {
  return bricks.map((b, bi) => {
    const prev = bi > 0 ? bricks[bi - 1] : null;
    const start = prev && b.startIndex === prev.endIndex && b.startIndex !== b.endIndex ? b.startIndex + 1 : b.startIndex;
    const x1 = x(start);
    const x2 = x(b.endIndex + 1);
    const col = b.direction > 0 ? up : down;
    const top = y(Math.max(b.open, b.close));
    return <rect key={bi} x={x1 + 1} y={top} width={Math.max(1, x2 - x1 - 2)} height={Math.max(1, y(Math.min(b.open, b.close)) - top)} fill={col} fillOpacity={0.85} stroke={col} />;
  });
}

function RenkoFigure({ up, down }: { up: string; down: string }) {
  const data: Candle[] = RENKO_CLOSES.map((c, k) => ({ date: day(k), open: c, high: c, low: c, close: c }));
  const bricks = computeRenkoBricks(data, RENKO_BOX);
  const slot = 230 / RENKO_CLOSES.length;
  const x = (i: number) => 8 + i * slot;
  const y = yScale(84, 134, 8, VH - 8);
  const reversal = bricks.findIndex((b, bi) => bi > 0 && b.direction !== bricks[bi - 1].direction);
  const rb = bricks[reversal];
  // Plus bas des clôtures entre le dernier haut et le renversement : le repli qui n'a rien dessiné.
  const lastUp = reversal > 0 ? bricks[reversal - 1].endIndex : -1;
  let pullback = -1;
  if (rb && lastUp >= 0) for (let i = lastUp + 1; i < rb.endIndex; i++) if (pullback < 0 || RENKO_CLOSES[i] < RENKO_CLOSES[pullback]) pullback = i;
  if (pullback >= 0 && RENKO_CLOSES[pullback] <= rb.close) pullback = -1;
  const levels = [90, 100, 110, 120, 130];
  return (
    <>
      {levels.map((p) => (
        <g key={p}>
          <line x1={4} x2={240} y1={y(p)} y2={y(p)} stroke={GRID} strokeDasharray="2 3" />
        </g>
      ))}
      {brickRects(bricks, x, y, up, down)}
      <polyline points={RENKO_CLOSES.map((c, i) => `${x(i + 0.5)},${y(c)}`).join(" ")} fill="none" stroke={TEXT} strokeWidth={1.2} strokeLinejoin="round" opacity={0.8} />
      {/* Une taille de brique, sur la droite. */}
      <path d={`M246 ${y(120)} h4 V${y(130)} h-4`} fill="none" stroke={MUTED} />
      {label(254, y(125) + 3, uiLabel("1 brique", "1 brick", "1 ladrillo"))}
      {rb && (
        <>
          <line x1={x(rb.endIndex + 0.5)} x2={x(rb.endIndex + 0.5)} y1={y(rb.close) + 3} y2={y(96) + 2} stroke={MUTED} strokeWidth={0.8} />
          {label(x(rb.endIndex + 0.5) - 3, y(96) + 3, uiLabel("renversement : 2 briques", "reversal: 2 bricks", "cambio: 2 ladrillos"), "end")}
        </>
      )}
      {/* Le repli sous le dernier haut, plus court que deux briques : aucune brique. */}
      {pullback >= 0 && (
        <>
          <line x1={x(pullback + 0.5)} x2={x(pullback + 0.5)} y1={y(133) + 2} y2={y(RENKO_CLOSES[pullback]) - 3} stroke={MUTED} strokeWidth={0.8} strokeDasharray="1 2" />
          {label(x(pullback + 0.5), y(133), uiLabel("repli < 2 briques : rien", "pullback < 2 bricks: nothing", "retroceso < 2 ladrillos: nada"), "middle")}
        </>
      )}
    </>
  );
}

/** Clôtures pour `n` lignes à dépasser : n + 1 lignes haussières, une clôture ignorée, une rupture, une ligne de plus. */
export function lineBreakSample(n: number): number[] {
  const closes = [100];
  let p = 100;
  for (let k = 0; k <= n; k++) {
    p += 5 + (k % 3) * 2;
    closes.push(p);
  }
  closes.push(p - 2); // ni nouveau plus haut, ni rupture : aucune ligne
  const low = closes[closes.length - 2 - n]; // plus bas des n dernières lignes : l'ouverture de la plus ancienne
  closes.push(low - 4);
  closes.push(low - 9);
  return closes;
}

function LineBreakFigure({ up, down, lines }: { up: string; down: string; lines: number }) {
  const n = Math.max(2, Math.min(10, Math.round(lines)));
  const closes = lineBreakSample(n);
  const data: Candle[] = closes.map((c, k) => ({ date: day(k), open: c, high: c, low: c, close: c }));
  const bricks = computeLineBreakBricks(data, n);
  const slot = 172 / closes.length;
  const x = (i: number) => 8 + i * slot;
  const lo = Math.min(...closes) - 3;
  const hi = Math.max(...closes) + 3;
  const y = yScale(lo, hi, 24, VH - 8);
  const rev = bricks.findIndex((b, bi) => bi > 0 && b.direction !== bricks[bi - 1].direction);
  const window = rev > 0 ? bricks.slice(Math.max(0, rev - n), rev) : [];
  const extreme = window.length ? Math.min(...window.map((b) => Math.min(b.open, b.close))) : lo;
  const ignored = closes.length - 3;
  // Début dessiné de la première des n lignes : la bougie partagée avec la ligne d'avant reste à celle-ci.
  const w0 = window.length ? window[0].startIndex + (rev - n > 0 ? 1 : 0) : 0;
  return (
    <>
      {brickRects(bricks, x, y, up, down)}
      {window.length > 0 && (
        <>
          <line x1={x(w0)} x2={184} y1={y(extreme)} y2={y(extreme)} stroke={TEXT} strokeDasharray="3 3" strokeWidth={1} />
          {label(188, y(extreme) - 2, uiLabel("plus bas des", "lowest of the", "mínimo de las"))}
          {label(188, y(extreme) + 9, uiLabel(`${n} dernières lignes`, `last ${n} lines`, `${n} últimas líneas`))}
          {/* Les n lignes comptées pour le renversement. */}
          <path d={`M${x(w0) + 1} 18 v-3 H${x(window[window.length - 1].endIndex + 1) - 1} v3`} fill="none" stroke={MUTED} />
          {label((x(w0) + x(window[window.length - 1].endIndex + 1)) / 2, 11, uiLabel(`${n} lignes`, `${n} lines`, `${n} líneas`), "middle")}
        </>
      )}
      {closes.map((c, i) => (
        <circle key={i} cx={x(i + 0.5)} cy={y(c)} r={2.2} fill={i === ignored ? "var(--lq-color-bg, transparent)" : TEXT} stroke={TEXT} strokeWidth={1} />
      ))}
      {rev > 0 && (
        <>
          {label(x(bricks[rev].endIndex + 1) + 4, y(closes[ignored]) + 3, uiLabel("← clôture ignorée", "← ignored close", "← cierre ignorado"))}
          {label(x(bricks[rev].endIndex + 1) + 4, (y(bricks[rev].open) + y(extreme)) / 2 + 3, uiLabel("← renversement", "← reversal", "← cambio"))}
        </>
      )}
    </>
  );
}

/** Une séance de neuf tranches (A à I) en lignes de prix 0 à 11 : un profil en cloche, des lettres isolées aux bouts. */
const TPO_SAMPLE: [number, number][] = [
  [5.5, 8.5], [4.5, 7.5], [6.5, 12], [5.5, 9.5], [3.5, 6.5], [2.5, 5.5], [0, 3.5], [3.5, 6.5], [4.5, 7.5],
];

function TpoFigure({ colors, valueArea }: { colors: ChartTypeExplainerColors; valueArea: number }) {
  const start = new Date(2026, 0, 5, 9, 0).getTime();
  const candles: Candle[] = TPO_SAMPLE.map(([low, high], k) => ({ date: new Date(start + k * 30 * 60_000), open: low, high, low, close: high }));
  const [profile] = computeTPOSessionProfiles(candles, 12, 30, "letters", Math.max(0.1, Math.min(1, valueArea / 100)));
  if (!profile) return null;
  const letters = tpoRowLetters(profile);
  const cell = 11;
  const top = 8;
  const x0 = 12;
  const rowY = (r: number) => top + (profile.rows.length - 1 - r) * cell;
  const fillOf = (r: number) => {
    const kind = tpoCellKind(profile, r);
    return kind === "poc" ? (colors.tpoPoc ?? "#e5e7eb") : kind === "value" ? (colors.tpoValue ?? "#6b7280") : (colors.tpoOutside ?? "#8a4b34");
  };
  const lineEnd = 150;
  const levels: [number, string][] = [
    [rowY(profile.vahRow), "VAH"],
    [rowY(profile.pocRow) + cell / 2, "POC"],
    [rowY(profile.valRow) + cell, "VAL"],
  ];
  const widest = letters.reduce((w, l) => Math.max(w, l.length), 0);
  const singles = profile.singlePrintRows;
  const ibColor = colors.tpoIb === undefined ? "#3b82f6" : colors.tpoIb;
  const spColor = colors.tpoSinglePrint === undefined ? "#f59e0b" : colors.tpoSinglePrint;
  const ib = profile.ibLowRow !== undefined && profile.ibHighRow !== undefined ? { top: rowY(profile.ibHighRow), bottom: rowY(profile.ibLowRow) + cell } : null;
  return (
    <>
      {/* Teintes de fond, comme sur le graphique : Initial Balance, puis single prints, sous les lettres. */}
      {ib && ibColor && <rect x={x0} y={ib.top} width={lineEnd - x0} height={ib.bottom - ib.top} fill={ibColor} fillOpacity={0.14} />}
      {spColor && singles.map((r) => <rect key={`sp-${r}`} x={x0} y={rowY(r)} width={lineEnd - x0} height={cell} fill={spColor} fillOpacity={0.26} />)}
      {letters.map((row, r) =>
        row.map((ltr, ci) => (
          <g key={`${r}-${ci}`}>
            <rect x={x0 + ci * cell + 0.5} y={rowY(r) + 0.5} width={cell - 1} height={cell - 1} rx={1} fill={fillOf(r)} stroke={r === profile.pocRow ? MUTED : "none"} strokeWidth={0.6} />
            <text x={x0 + ci * cell + cell / 2} y={rowY(r) + cell / 2 + 3} fontSize={8} fontWeight={600} textAnchor="middle" fill={r === profile.pocRow ? "#111827" : "#f3f4f6"} fontFamily="ui-monospace, Menlo, Consolas, monospace">
              {ltr}
            </text>
          </g>
        ))
      )}
      {levels.map(([yy, name]) => (
        <g key={name}>
          <line x1={x0 + widest * cell + 3} x2={lineEnd} y1={yy} y2={yy} stroke={TEXT} strokeDasharray="2 3" strokeWidth={0.8} opacity={0.8} />
          {label(lineEnd + 4, yy + 3, name, "start", TEXT)}
        </g>
      ))}
      {/* Zone de valeur : accolade à droite des niveaux. */}
      <path d={`M182 ${rowY(profile.vahRow)} h4 V${rowY(profile.valRow) + cell} h-4`} fill="none" stroke={MUTED} />
      {label(190, (rowY(profile.vahRow) + rowY(profile.valRow) + cell) / 2 + 3, uiLabel(`zone de valeur ${valueArea} %`, `value area ${valueArea} %`, `zona de valor ${valueArea} %`))}
      {spColor && singles.length > 0 && label(190, rowY(singles[singles.length - 1]) + cell / 2 + 3, "single prints")}
      {spColor && singles.length > 0 && label(190, rowY(singles[0]) + cell / 2 + 3, "single prints")}
      {/* Au niveau du haut de l'Initial Balance, au-dessus de la légende de la zone de valeur (au milieu de l'accolade). */}
      {ib && ibColor && label(190, Math.min(ib.top + 7, (rowY(profile.vahRow) + rowY(profile.valRow) + cell) / 2 - 9), uiLabel("Initial Balance (A, B)", "Initial Balance (A, B)", "Initial Balance (A, B)"), "start", ibColor)}
    </>
  );
}

