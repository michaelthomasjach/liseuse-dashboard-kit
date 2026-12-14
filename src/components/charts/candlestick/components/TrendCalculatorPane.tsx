import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type MouseEvent as ReactMouseEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { LqThemeProvider } from "../../../../theme";
import { useLqThemeOptional } from "../../../../theme/ThemeProvider";
import { Tooltip } from "../../../primitives/Tooltip";
import { DropdownPanel } from "../../../primitives/DropdownPanel";
import { useDragPan } from "../../../primitives/useDragPan";
import type { Candle } from "../interfaces/Candle.interface";
import type { Indicator } from "../interfaces/Indicator.interface";
import {
  blinkIntensity, computeTrendCalculator, countdownTxt, ctTxt, dirSeq, durAct, durBold, durStats, fmtNum, fmtNumM, fmtPrice,
  lbMain, lbPct, lbStats, lissState, maState, ptsAct, ptsBold, ptsStats, resolveTrendCalcSettings, rsiState, scoreIntensity,
  scoreTxt, scoreTrend, sigSeq, stAct, tfLabel, SCORE_TREND_LOOKBACK, SCORE_TREND_STEPS, type TrendCalcConsensus, type TrendCalcRow, type TrendCalcSettings, type TrendCalcTimeframe,
} from "../trendCalculator";
import "./TrendCalculatorPane.css";

/*
 * La grille du « Calculateur tendance MTF », en DOM par-dessus le panneau de l'indicateur (le canevas n'y trace
 * rien). Une rangée par UT, des groupes de colonnes RSI / MACD / MM / Supertrend / 3LB / ATR / Score /
 * Contre-tendance ; fonds verts et rouges teintés (color-mix), défilement horizontal sur écran étroit.
 */

export interface TrendCalculatorPaneProps {
  indicator: Indicator;
  candles: Partial<Record<TrendCalcTimeframe, Candle[]>>;
  left: number;
  top: number;
  width: number;
  height: number;
  /** Enregistre un réglage de l'indicateur (ici la présentation Visuel / Détaillé), avec la mise en page du graphique. */
  onChangeSettings?: (patch: Partial<TrendCalcSettings>) => void;
  /** Outil de dessin armé : ce panneau n'a pas d'axe de valeurs, rien ne s'y dessine — le curseur le dit. */
  drawingToolActive?: boolean;
}

type Tone = 1 | -1 | 0;
const toneClass = (t: number, neutralGray = false) => (t === 1 ? " is-up" : t === -1 ? " is-down" : neutralGray ? " is-flat" : "");
const textTone = (t: number) => (t === 1 ? " t-up" : t === -1 ? " t-down" : " t-flat");
const signTone = (v: number): Tone => (Number.isNaN(v) ? 0 : v > 0 ? 1 : v < 0 ? -1 : 0);

/** Fond teinté d'intensité donnée (score, contre-tendance, clignotement). */
function tint(dir: number, alpha: number, color?: string): CSSProperties | undefined {
  if (alpha <= 0) return undefined;
  const c = color ?? (dir === 1 ? "var(--lq-color-up, #089981)" : dir === -1 ? "var(--lq-color-down, #f23645)" : "var(--lq-color-text-muted, #888)");
  // backgroundColor, pas background : le raccourci remettrait background-clip à border-box et peindrait l'écart de groupe.
  return { backgroundColor: `color-mix(in srgb, ${c} ${Math.round(alpha * 100)}%, transparent)` };
}

/** Suite d'états (« ▼►▲ », « ↘↗ ») : l'état courant en pastille colorée, les 2 précédents en petits repères estompés. */
const SEQ_GLYPH: Record<string, string> = { "►": "–", "→": "–" };
function Seq({ text }: { text: string }) {
  if (!text || text === "--") return <>{text}</>;
  const chars = Array.from(text);
  const cur = chars[chars.length - 1];
  return (
    <span className="lq-tcalc__seqv">
      {chars.slice(0, -1).map((c, i) => (
        <span key={i} className="lq-tcalc__seqh">{SEQ_GLYPH[c] ?? c}</span>
      ))}
      <span className="lq-tcalc__seqc">{SEQ_GLYPH[cur] ?? cur}</span>
    </span>
  );
}

/** Titre de colonne : bulle d'aide au survol, et au toucher (épinglée dans un panneau). */
function Head({ children, tip, colSpan, rowSpan, className }: { children: ReactNode; tip?: TrendTip; colSpan?: number; rowSpan?: number; className?: string }) {
  const [pinned, setPinned] = useState(false);
  const ref = useRef<HTMLButtonElement>(null);
  return (
    <th colSpan={colSpan} rowSpan={rowSpan} className={className} scope="col">
      {tip ? (
        <>
          <Tooltip content={pinned ? null : <TrendTipCard tip={tip} />} placement="bottom" className="lq-tcalc__bubble">
            <button ref={ref} type="button" className="lq-tcalc__head-btn" onClick={() => setPinned((p) => !p)} aria-expanded={pinned}>
              {children}
            </button>
          </Tooltip>
          <DropdownPanel open={pinned} onClose={() => setPinned(false)} anchorRef={ref} width={320}>
            <div className="lq-tcalc__tip--panel">
              <TrendTipCard tip={tip} />
            </div>
          </DropdownPanel>
        </>
      ) : (
        children
      )}
    </th>
  );
}

/**
 * Bulle d'aide des cases du tableau, déléguée au `tbody` (une seule bulle pour des centaines de cases). Même
 * apparence que `Tooltip` (classe `lq-tooltip`, portail thémé). Souris : au survol, après 250 ms. Toucher : une
 * tape sur la case l'affiche, une autre tape ailleurs la ferme ; un glissé du tableau n'ouvre rien (clic absorbé
 * par useDragPan, défilement natif au doigt sans clic).
 */
function useCellTip(resolve: (cell: HTMLTableCellElement) => { tip: TrendTip; value: string } | null) {
  const theme = useLqThemeOptional();
  const [tip, setTip] = useState<{ cell: HTMLTableCellElement; tip: TrendTip; value: string } | null>(null);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const bubbleRef = useRef<HTMLDivElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const hide = useCallback(() => {
    window.clearTimeout(timer.current);
    setTip(null);
    setPos(null);
  }, []);
  const open = (target: EventTarget, wait: number) => {
    const cell = (target as HTMLElement).closest?.("td, th") as HTMLTableCellElement | null;
    window.clearTimeout(timer.current);
    const r = cell ? resolve(cell) : null;
    if (!cell || !r) return hide();
    if (tip?.cell === cell) return;
    const go = () => {
      setPos(null);
      setTip({ cell, ...r });
    };
    if (wait <= 0) go();
    else timer.current = window.setTimeout(go, wait);
  };
  const place = useCallback(() => {
    const b = bubbleRef.current;
    if (!tip || !b) return;
    const a = tip.cell.getBoundingClientRect();
    const w = b.offsetWidth, hgt = b.offsetHeight, M = 6, G = 6;
    let top = a.bottom + G;
    if (top + hgt > window.innerHeight - M && a.top - G - hgt >= M) top = a.top - G - hgt;
    const left = Math.min(Math.max(a.left + a.width / 2 - w / 2, M), Math.max(M, window.innerWidth - w - M));
    setPos({ top: Math.max(M, top), left });
  }, [tip]);
  useLayoutEffect(() => place(), [place]);
  useEffect(() => {
    if (!tip) return;
    const outside = (e: PointerEvent) => {
      if (!tip.cell.contains(e.target as Node)) hide();
    };
    const key = (e: KeyboardEvent) => e.key === "Escape" && hide();
    window.addEventListener("scroll", hide, true);
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("scroll", hide, true);
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("keydown", key);
    };
  }, [tip, hide]);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const handlers = {
    onPointerOver: (e: ReactPointerEvent) => {
      if (e.pointerType !== "touch") open(e.target, 250);
    },
    onPointerLeave: (e: ReactPointerEvent) => {
      if (e.pointerType !== "touch") hide();
    },
    onClick: (e: ReactMouseEvent) => open(e.target, 0),
  };
  const bubble =
    tip && typeof document !== "undefined"
      ? createPortal(
          (() => {
            const el = (
              <div ref={bubbleRef} role="tooltip" className="lq-tooltip lq-tcalc__bubble" style={pos ?? { top: 0, left: 0, visibility: "hidden" }}>
                <TrendTipCard tip={tip.tip} value={tip.value} />
              </div>
            );
            return theme ? (
              <LqThemeProvider palette={theme.palette} surface={theme.surface} font={theme.font} style={{ display: "contents" }}>
                {el}
              </LqThemeProvider>
            ) : (
              el
            );
          })(),
          document.body
        )
      : null;
  return { handlers, bubble };
}

/** Couleur d'une ligne « Couleurs » de bulle : pastille verte / rouge du thème, vide, ou neutre (gris / bleu). */
export type TrendTipTone = "up" | "down" | "none" | "flat" | "info";
/**
 * Contenu structuré d'une bulle d'aide : titre (colonne et réglages), « Ce que c'est », « Calcul », « Couleurs »,
 * puis des remarques. Dans les textes, `**mot**` est mis en gras et `__mot__` souligné.
 */
export interface TrendTip {
  title: string;
  what: string;
  calc?: string;
  colors?: { tone: TrendTipTone; label: string; text: string }[];
  notes?: string[];
  /** Calcul pas à pas avec les chiffres de la bougie (« Inertie multi-UT ») : une étape par ligne, sous `stepsTitle`. */
  steps?: string[];
  stepsTitle?: string;
}

/** Texte brut d'une bulle (tests, recherche, lecteurs d'écran). */
export function trendTipText(t: TrendTip): string {
  const parts = [t.title, t.what, t.calc ?? "", ...(t.steps ?? []), ...(t.colors ?? []).map((c) => `${c.label} : ${c.text}`), ...(t.notes ?? [])];
  return parts.filter(Boolean).join(" ").replace(/\*\*|__/g, "");
}

/** Met en forme `**gras**` et `__souligné__`. */
function rich(s: string): ReactNode {
  const out: ReactNode[] = [];
  const re = /\*\*(.+?)\*\*|__(.+?)__/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(s))) {
    if (m.index > last) out.push(s.slice(last, m.index));
    out.push(m[1] !== undefined ? <strong key={m.index}>{m[1]}</strong> : <u key={m.index}>{m[2]}</u>);
    last = re.lastIndex;
  }
  if (last < s.length) out.push(s.slice(last));
  return out;
}

/** Corps d'une bulle d'aide du tableau (titre de colonne, case ou ligne). */
export function TrendTipCard({ tip, value }: { tip: TrendTip; value?: string }) {
  return (
    <div className="lq-tcalc__tipcard">
      {value ? (
        <div className="lq-tcalc__tip-val">
          <span className="lq-tcalc__tip-val-k">Valeur actuelle</span>
          <span className="lq-tcalc__tip-val-v">{value}</span>
        </div>
      ) : null}
      <div className="lq-tcalc__tip-title">{tip.title}</div>
      <p className="lq-tcalc__tip-what">{rich(tip.what)}</p>
      {tip.calc ? (
        <div className="lq-tcalc__tip-sec">
          <div className="lq-tcalc__tip-h">Calcul</div>
          <p className="lq-tcalc__tip-calc">{rich(tip.calc)}</p>
        </div>
      ) : null}
      {tip.steps?.length ? (
        <div className="lq-tcalc__tip-sec">
          <div className="lq-tcalc__tip-h">{tip.stepsTitle ?? "Avec les chiffres"}</div>
          <ol className="lq-tcalc__tip-steps">
            {tip.steps.map((st, i) => (
              <li key={i}>{rich(st)}</li>
            ))}
          </ol>
        </div>
      ) : null}
      {tip.colors?.length ? (
        <div className="lq-tcalc__tip-sec">
          <div className="lq-tcalc__tip-h">Couleurs</div>
          <ul className="lq-tcalc__tip-list">
            {tip.colors.map((c, i) => (
              <li key={i} className={`lq-tcalc__tip-c is-${c.tone}`}>
                <span className="lq-tcalc__tip-dot" aria-hidden="true">{c.tone === "none" ? "○" : "●"}</span>
                <span>
                  <strong className="lq-tcalc__tip-cl">{c.label}</strong> : {rich(c.text)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {tip.notes?.map((n, i) => (
        <p key={i} className="lq-tcalc__tip-note">
          {rich(n)}
        </p>
      ))}
    </div>
  );
}

const HIST = "**Historique** (de gauche à droite) : avant-dernier état, dernier état, état __actuel__ ; seuls les changements d'état sont mémorisés.";
const NOT_PRED = "Statistique historique, __pas une prédiction__.";

export function trendCalcTips(cfg: TrendCalcSettings) {
  const filt = cfg.trFilt === "Non" ? [] : [`**Filtre actif (${cfg.trFilt})** : seules les tendances terminées classées dans la même tendance des moyennes mobiles que la tendance actuelle sont retenues.`];
  const mn = (t: string, l: number) => `${t} ${l}`;
  const srcTxt = `source « ${cfg.src} »`;
  const L2 = `Liss. ${cfg.smaLen2}`, L1 = `Liss. ${cfg.smaLen}`;
  const rsiColors: TrendTip["colors"] = [
    { tone: "up", label: "Vert", text: `lissages : ${L2} > ${L1} et ${L1} > ${cfg.lvl} ; RSI : lissages verts **et** RSI > ${L1}.` },
    { tone: "down", label: "Rouge", text: `cas inverse : ${L2} < ${L1} et ${L1} < ${cfg.lvl} ; RSI : lissages rouges **et** RSI < ${L1}.` },
    { tone: "none", label: "Sans couleur", text: "sinon." },
  ];
  const maWhat = (a: string) => `Moyenne mobile **${a.startsWith("EMA") ? "exponentielle" : "simple"}** des ${a.split(" ")[1]} dernières clôtures de cette UT, en prix.`;
  const maCalc = (a: string) => (a.startsWith("EMA") ? `EMA = clôture × k + EMA préc. × (1 − k), k = 2 / (${a.split(" ")[1]} + 1)` : `SMA = somme des ${a.split(" ")[1]} dernières clôtures / ${a.split(" ")[1]}`);
  const maTip = (a: string, b: string): TrendTip => ({
    title: a,
    what: maWhat(a),
    calc: maCalc(a),
    colors: [
      { tone: "up", label: "Vert", text: `${a} > ${b} **et** prix > ${a} : tendance haussière alignée.` },
      { tone: "down", label: "Rouge", text: `${a} < ${b} **et** prix < ${a} : tendance baissière alignée.` },
      { tone: "none", label: "Sans couleur", text: "sinon." },
    ],
  });
  const maRef = (a: string, of: string): TrendTip => ({
    title: a,
    what: maWhat(a),
    calc: maCalc(a),
    colors: [{ tone: "none", label: "Sans couleur", text: `moyenne de **référence** de ${of}.` }],
  });
  const stateColors = (buy: string, sell: string): TrendTip["colors"] => [
    { tone: "up", label: "▲ Acheteur", text: buy },
    { tone: "down", label: "▼ Vendeur", text: sell },
    { tone: "flat", label: "► Neutre", text: "sinon." },
  ];
  const slopeColors = (subject: string): TrendTip["colors"] => [
    { tone: "up", label: "↗ Hausse", text: `${subject} monte.` },
    { tone: "down", label: "↘ Baisse", text: `${subject} descend.` },
    { tone: "flat", label: "→ Plat", text: "ni l'un ni l'autre." },
  ];
  const consensus = (scope: string, list: string): TrendTip => ({
    title: `Consensus : ${scope}`,
    what: `Accord des UT ${list}.`,
    calc: `Signal RSI et Signal MACD : ▲ si **toutes** les UT sont acheteuses, ▼ si toutes sont vendeuses, ► sinon. Score = moyenne des scores des UT.`,
    colors: [
      { tone: "up", label: "Clignotement vert", text: "le score net s'améliore depuis la mise à jour précédente." },
      { tone: "down", label: "Clignotement rouge", text: "il se dégrade." },
    ],
    notes: ["À gauche des signaux : les **2 états précédents** mémorisés pendant la session."],
  });
  const tips = {
    maGrp: {
      title: "Moyennes mobiles",
      what: `Moyennes mobiles de la clôture, sur les bougies de chaque UT : ${mn(cfg.maT1, cfg.maL1)}, ${mn(cfg.maT2, cfg.maL2)}, ${mn(cfg.maT3, cfg.maL3)}, ${mn(cfg.maT4, cfg.maL4)}, ${mn(cfg.maT5, cfg.maL5)}.`,
      colors: [
        { tone: "up", label: "Vert", text: "la moyenne est au-dessus de la suivante **et** le prix au-dessus d'elle." },
        { tone: "down", label: "Rouge", text: "cas inverse." },
      ],
    },
    rsiGrp: {
      title: `RSI ${cfg.rsiLen}`,
      what: `RSI (${srcTxt}), ses deux lissages ${cfg.maType} ${cfg.smaLen2} et ${cfg.smaLen}, la pente du lissage et l'état acheteur / vendeur, pour chaque UT.`,
      notes: ["Le **Signal** entre dans le Score."],
    },
    macdGrp: {
      title: `MACD ${cfg.fastLen}/${cfg.slowLen}`,
      what: `MACD (${srcTxt}), sa ligne de signal ${cfg.sigLenM}, la pente du signal et l'état acheteur / vendeur, pour chaque UT.`,
      notes: ["**Pente** et **Signal** entrent dans le Score."],
    },
    stGrp: {
      title: `Supertrend ${cfg.stFactor}/${cfg.stAtrLen}`,
      what: `Supertrend (facteur ${cfg.stFactor}, ATR ${cfg.stAtrLen}) de chaque UT : niveau, durée de la tendance en cours en bougies et mouvement en points, comparés aux tendances passées du même sens.`,
    },
    atrGrp: {
      title: `ATR ${cfg.atrLen}`,
      what: `Volatilité de chaque UT : ATR ${cfg.atrLen} (amplitude moyenne d'une bougie), sa SMA ${cfg.atrMaLen} et la pente de cette SMA.`,
    },
    scoreGrp: {
      title: "Clôture et score",
      what: "Clôture estimée de la prochaine bougie et **Score** d'accord des indicateurs (haussier ▲ / neutre ► / baissier ▼) pour chaque UT.",
    },
    verdict: {
      title: "Verdict",
      what: "Score net de l'UT : part haussière ▲ − part baissière ▼, de −100 à +100. La barre part du centre : vers la droite en vert (haussier, +15 et plus), vers la gauche en rouge (baissier, −15 et moins), grise entre les deux.",
      calc: `Chevrons blancs dans la barre : score actuel − score ${SCORE_TREND_LOOKBACK} bougies clôturées plus tôt, sur l'UT de la ligne. 1 chevron à partir de ${SCORE_TREND_STEPS[0]} points de variation, 2 à partir de ${SCORE_TREND_STEPS[1]}, 3 à partir de ${SCORE_TREND_STEPS[2]} ; en dessous, aucun chevron (score stable).`,
      colors: [
        { tone: "up", label: "› › › vers la droite", text: "le score **monte** : la pression haussière augmente, ou la pression baissière diminue (barre rouge qui raccourcit)." },
        { tone: "down", label: "‹ ‹ ‹ vers la gauche", text: "le score **baisse** : la pression baissière augmente, ou la pression haussière diminue (barre verte qui raccourcit)." },
      ],
      notes: [
        "Barre trop courte pour les contenir : les chevrons se placent juste après son extrémité, sur la piste.",
        "Cartes « 1 min → 30 min » et « Toutes les UT » : moyenne des variations des UT concernées.",
      ],
    },
    sumShort: consensus("UT courtes", "courtes (1m, 2m, 3m, 5m, 10m, 15m, 30m)"),
    sumAll: consensus("toutes les UT", "de **toutes** les UT du tableau"),
    ut: {
      title: "UT (unité de temps)",
      what: "Unité de temps analysée, calculée sur **ses propres bougies**, quelle que soit l'échelle du graphique.",
      colors: [
        { tone: "up", label: "Clignotement vert", text: "le score net s'améliore depuis la mise à jour précédente." },
        { tone: "down", label: "Clignotement rouge", text: "il se dégrade." },
      ],
      notes: [
        "Entre parenthèses : **décompte** avant la prochaine bougie de cette UT.",
        "UT supérieures à celle du graphique, avec l'option __anti-repaint__ : valeurs de la dernière bougie **clôturée**.",
      ],
    },
    rsi: {
      title: `RSI ${cfg.rsiLen}`,
      what: `Momentum de cette UT (${srcTxt}) : au-dessus de ${cfg.lvl} haussier, en dessous baissier ; vers 70 et plus **surachat**, vers 30 et moins **survente**.`,
      calc: "RSI = 100 − 100 / (1 + moyenne des hausses / moyenne des baisses), lissage de Wilder",
      colors: rsiColors,
    },
    liss: {
      title: `Lissage ${cfg.maType} ${cfg.smaLen}`,
      what: "Version lissée du RSI, qui filtre le bruit. RSI au-dessus : le momentum **accélère** ; en dessous : il **ralentit**.",
      calc: `${cfg.maType} ${cfg.smaLen} du RSI`,
      colors: rsiColors,
    },
    liss2: {
      title: `Lissage rapide ${cfg.maType} ${cfg.smaLen2}`,
      what: `Lissage **rapide** du RSI, même type que le principal ; il réagit plus vite que le lissage ${cfg.smaLen}.`,
      calc: `${cfg.maType} ${cfg.smaLen2} du RSI`,
      colors: rsiColors,
    },
    pente: {
      title: "Pente du lissage RSI",
      what: "Direction du lissage du RSI.",
      calc: `sens constant depuis ${cfg.riseLen} bougie(s) consécutive(s)`,
      colors: slopeColors("le lissage"),
      notes: [HIST],
    },
    signal: {
      title: "Signal RSI",
      what: "État du RSI : un **constat**, pas une prédiction.",
      colors: stateColors(`RSI > ${cfg.lvl}, lissage > ${cfg.lvl}, RSI > lissage, lissage en hausse.`, "conditions inverses."),
      notes: [HIST],
    },
    macd: {
      title: `MACD ${cfg.fastLen}/${cfg.slowLen}`,
      what: `Écart entre deux moyennes exponentielles (${srcTxt}), en unité de prix. Positif : tendance **haussière** ; négatif : **baissière**.`,
      calc: `MACD = EMA ${cfg.fastLen} − EMA ${cfg.slowLen}`,
    },
    macdSig: {
      title: `Ligne de signal ${cfg.sigLenM}`,
      what: "Moyenne du MACD. MACD au-dessus : le momentum **accélère** ; en dessous : il **ralentit**.",
      calc: `Signal = EMA ${cfg.sigLenM} du MACD`,
    },
    macdPente: {
      title: "Pente du signal MACD",
      what: "Direction de la ligne de signal.",
      calc: `sens constant depuis ${cfg.riseLenM} bougie(s)`,
      colors: slopeColors("la ligne de signal"),
      notes: [HIST],
    },
    macdState: {
      title: "Signal MACD",
      what: "État du MACD : un **constat**, pas une prédiction.",
      colors: stateColors("MACD > 0, signal > 0, MACD > signal, signal en hausse.", "conditions inverses."),
      notes: [HIST],
    },
    ma1: maTip(mn(cfg.maT1, cfg.maL1), mn(cfg.maT2, cfg.maL2)),
    ma2: maRef(mn(cfg.maT2, cfg.maL2), mn(cfg.maT1, cfg.maL1)),
    ma3: maTip(mn(cfg.maT3, cfg.maL3), mn(cfg.maT4, cfg.maL4)),
    ma4: maTip(mn(cfg.maT4, cfg.maL4), mn(cfg.maT5, cfg.maL5)),
    ma5: maRef(mn(cfg.maT5, cfg.maL5), mn(cfg.maT4, cfg.maL4)),
    st: {
      title: `Supertrend ${cfg.stFactor}/${cfg.stAtrLen}`,
      what: "Niveau du Supertrend, en prix. La tendance s'**inverse** quand le prix clôture de l'autre côté ; pas d'état neutre.",
      calc: `(haut + bas) / 2 ± ${cfg.stFactor} × ATR ${cfg.stAtrLen}`,
      colors: [
        { tone: "up", label: "Vert", text: "tendance haussière : le niveau est un **support** sous le prix." },
        { tone: "down", label: "Rouge", text: "tendance baissière : c'est une **résistance** au-dessus." },
      ],
    },
    stDur: {
      title: "Supertrend : durée (bougies)",
      what: "Bougies de l'UT depuis le début de la tendance Supertrend en cours (bougie actuelle incluse) ; **⚠** = plus que la moyenne.",
      calc: `% = part des tendances terminées (${cfg.stProbLen} dernières bougies, même sens) qui ont duré **au moins** autant ; (moy/med) = moyenne et médiane des ${cfg.stAvgLen} dernières tendances terminées du même sens`,
      notes: ["**En gras** : au-delà de la moyenne ou de la médiane.", NOT_PRED, ...filt],
    },
    stPts: {
      title: "Supertrend : mouvement (points)",
      what: "Variation du prix depuis la clôture de la bougie où le Supertrend a changé de direction (signe = sens réel du prix).",
      calc: `(moy/med) des ${cfg.stAvgLen} dernières tendances terminées du même sens : clôture la plus favorable − clôture de départ`,
      notes: ["**En gras** : mouvement déjà plus grand que la moyenne ou la médiane.", ...filt],
    },
    lb: {
      title: "3 Line Break",
      what: "Lignes consécutives du 3 Line Break sur les clôtures : ▲ N lignes haussières, ▼ N lignes baissières ; **⚠** = au niveau de la médiane ou au-delà.",
      calc: `% = part des tendances terminées (${cfg.lbProbLen} dernières bougies, même sens) qui ont atteint **au moins** N lignes ; (moy/med) des ${cfg.lbAvgLen} dernières tendances terminées du même sens`,
      notes: [NOT_PRED, ...filt],
    },
    lbRev: {
      title: "3 Line Break : retournement",
      what: "La **clôture** à franchir pour inverser la tendance du 3 Line Break.",
      calc: "plus bas des 3 dernières lignes en hausse, plus haut en baisse",
    },
    lbDur: {
      title: "3 Line Break : durée (bougies)",
      what: "Bougies de l'UT depuis le début de la tendance 3 Line Break, y compris celles qui n'ont créé aucune ligne.",
      calc: `(moy/med) des ${cfg.lbAvgLen} dernières tendances terminées du même sens`,
      notes: ["**En gras** : au-delà de la moyenne ou de la médiane.", ...filt],
    },
    lbPts: {
      title: "3 Line Break : mouvement (points)",
      what: "Variation du prix depuis le prix de départ de la 1re ligne de la tendance.",
      calc: "(moy/med) des tendances terminées du même sens : extrême de leur dernière ligne − prix de départ",
      notes: ["**En gras** : mouvement déjà plus grand que la moyenne ou la médiane, dans le sens de la tendance.", ...filt],
    },
    atr: {
      title: `ATR ${cfg.atrLen}`,
      what: "Ordre de grandeur de l'amplitude de la prochaine bougie, en prix, **sans direction**.",
      calc: "moyenne de Wilder de max(haut − bas, |haut − clôture préc.|, |bas − clôture préc.|)",
    },
    atrMa: {
      title: `SMA ${cfg.atrMaLen} de l'ATR`,
      what: "La volatilité « habituelle ». ATR au-dessus : elle **augmente** ; en dessous : elle **diminue**.",
      calc: `SMA ${cfg.atrMaLen} de l'ATR ${cfg.atrLen}`,
    },
    atrPente: {
      title: "Pente de la SMA de l'ATR",
      what: "Direction de la volatilité habituelle. N'entre **pas** dans le Score.",
      colors: slopeColors("la volatilité"),
      notes: [HIST],
    },
    close: {
      title: "Clôture estimée",
      what: "Clôture estimée de la prochaine bougie.",
      calc: "prix actuel × (1 + variation moyenne de la bougie suivante quand l'UT était dans le même état RSI)",
      colors: [
        { tone: "up", label: "Vert", text: "au-dessus du prix actuel." },
        { tone: "down", label: "Rouge", text: "en dessous." },
      ],
      notes: [NOT_PRED],
    },
    score: {
      title: "Score",
      what: "Répartition des indicateurs actifs entre haussier ▲, neutre ► et baissier ▼ (total 100 %). C'est un **accord** entre indicateurs, __pas une probabilité__.",
      calc: "Pente RSI, Signal RSI, Pente MACD, Signal MACD, Supertrend, 3 Line Break, chacun avec son facteur et les pondérations « Score global »",
      colors: [
        { tone: "up", label: "Vert", text: "le haussier domine ; plus intense = écart plus grand." },
        { tone: "down", label: "Rouge", text: "le baissier domine." },
      ],
      notes: ["Lignes de consensus : moyenne des UT concernées."],
    },
    ct: {
      title: "Contre-tendance",
      what: `Indice (0 à 100 %) de conditions favorables à un trade **contre** la tendance de l'UT. ▼ = vendre contre une hausse, ▲ = acheter contre une baisse ; « -- » si l'écart de score est inférieur à ${cfg.ctMin}.`,
      calc: `UT supérieures (${cfg.wCtH}) + maturité 3LB (${cfg.wCtM}) + proximité du retournement 3LB (${cfg.wCtR})`,
      colors: [{ tone: "info", label: "Bleu", text: "plus intense = indice plus élevé." }],
      notes: ["Ce n'est __pas une probabilité de gain__."],
    },
  } satisfies Record<string, TrendTip>;
  return tips;
}

/** Historique des 2 derniers états distincts d'un consensus, mémorisé pendant la session (f_hist). */
function useConsensusHistory(st: number) {
  const ref = useRef<{ cur: number; p1: number; p2: number }>({ cur: NaN, p1: NaN, p2: NaN });
  const h = ref.current;
  if (Number.isNaN(h.cur)) h.cur = st;
  else if (st !== h.cur) {
    h.p2 = h.p1;
    h.p1 = h.cur;
    h.cur = st;
  }
  return [h.p2, h.p1] as const;
}

const GROUP_BREAKS = new Set<TrendCalcTimeframe>(["10m", "1h", "1d"]);
/** Vue visuelle : sections nommées à la place des lignes vides. */
const SECTION_LABEL: Partial<Record<TrendCalcTimeframe, string>> = { "1m": "Très court terme", "10m": "Court terme", "1h": "Moyen terme", "1d": "Long terme" };

/** Verdict : score net (▲ − ▼, de −100 à +100), mot court et jauge centrée sur le neutre. */
function verdict(up: number, dn: number): { net: number; dir: number; word: string } {
  const net = Number.isFinite(up) && Number.isFinite(dn) ? Math.round(up - dn) : NaN;
  if (Number.isNaN(net)) return { net, dir: 0, word: "--" };
  const dir = net >= 15 ? 1 : net <= -15 ? -1 : 0;
  return { net, dir, word: dir === 1 ? "Haussier" : dir === -1 ? "Baissier" : "Neutre" };
}
/** Largeur de la piste des jauges (px, comme le CSS) : sert à décider si les chevrons tiennent dans la barre. */
const TRACK_PX = { small: 90, big: 140 } as const;
/** Largeur d'un chevron et écart entre deux (px, comme le SVG). */
const CHEV_W = 5;
const CHEV_GAP = 1;

/**
 * Phrase de la bulle d'aide de la jauge : score, sens et force du mouvement, et ce que cela veut dire pour la pression
 * haussière ou baissière. `span` : « 3 bougies 10m », « 3 bougies de chaque UT courte »…
 */
export function verdictTrendText(net: number, delta: number, span: string): string {
  if (Number.isNaN(net)) return "Score indisponible.";
  const sc = `Score ${net > 0 ? "+" : net < 0 ? "−" : ""}${Math.abs(net)}`;
  if (Number.isNaN(delta)) return `${sc} ; son évolution sur ${span} est indisponible (historique trop court).`;
  const d = Math.round(delta);
  const tr = scoreTrend(delta);
  const dTxt = `${d > 0 ? "+" : d < 0 ? "−" : ""}${Math.abs(d)}`;
  if (tr.dir === 0) return `${sc}, stable sur ${span} (${dTxt}) : la pression ne change pas.`;
  const side = net > 0 ? "haussière" : net < 0 ? "baissière" : null;
  const meaning = side
    ? `la pression ${side} ${(tr.dir === 1) === net > 0 ? "augmente" : "diminue"}`
    : tr.dir === 1 ? "le score part vers le haussier" : "le score part vers le baissier";
  return `${sc}, en ${tr.dir === 1 ? "hausse" : "baisse"} de ${dTxt} sur ${span} : ${meaning}.`;
}

/**
 * Chevrons de la jauge : 1 à 3 (selon |variation|), tournés vers la droite quand le score monte, vers la gauche quand
 * il baisse. Au centre de la barre s'ils y tiennent, sinon juste après son extrémité, sur la piste (jamais dehors).
 */
function GaugeChevrons({ n, w, delta, big }: { n: number; w: number; delta: number; big?: boolean }) {
  const tr = scoreTrend(delta);
  if (tr.level === 0) return null;
  const track = big ? TRACK_PX.big : TRACK_PX.small;
  const groupPx = tr.level * CHEV_W + (tr.level - 1) * CHEV_GAP;
  const fillPx = (w / 100) * track;
  const inside = fillPx >= groupPx + 4;
  // Côté de la barre (−1 gauche, 1 droite) ; barre nulle : du côté où va le score.
  const side = n < 0 ? -1 : n > 0 ? 1 : tr.dir;
  let style: CSSProperties;
  if (inside) {
    const centre = n < 0 ? 50 - w / 2 : 50 + w / 2;
    style = { left: `clamp(0px, calc(${centre}% - ${groupPx / 2}px), calc(100% - ${groupPx}px))` };
  } else {
    const edge = 50 + side * w;
    style = side > 0
      ? { left: `clamp(0px, calc(${edge}% + 2px), calc(100% - ${groupPx}px))` }
      : { left: `clamp(0px, calc(${edge}% - ${groupPx + 2}px), calc(100% - ${groupPx}px))` };
  }
  const h = big ? 8 : 6;
  return (
    <span className={"lq-tcalc__gchev" + (inside ? " is-in" : " is-out") + (tr.level === 3 ? " is-strong" : "")} style={style}>
      <svg width={groupPx} height={h} viewBox={`0 0 ${groupPx} ${h}`} focusable="false">
        {Array.from({ length: tr.level }, (_, i) => {
          const x0 = i * (CHEV_W + CHEV_GAP) + 1;
          const x1 = x0 + CHEV_W - 2;
          const d = tr.dir === 1 ? `M${x0} 1 L${x1} ${h / 2} L${x0} ${h - 1}` : `M${x1} 1 L${x0} ${h / 2} L${x1} ${h - 1}`;
          // Ordre d'allumage dans le sens du mouvement : de gauche à droite pour ›, de droite à gauche pour ‹.
          const k = tr.dir === 1 ? i : tr.level - 1 - i;
          return <path key={i} d={d} className="lq-tcalc__gchev-c" style={{ "--k": k, "--dx": tr.dir } as CSSProperties} />;
        })}
      </svg>
    </span>
  );
}

function Gauge({ up, dn, big, delta = NaN }: { up: number; dn: number; big?: boolean; delta?: number }) {
  const v = verdict(up, dn);
  const tone = v.dir === 1 ? "up" : v.dir === -1 ? "down" : "flat";
  const n = Number.isNaN(v.net) ? 0 : Math.max(-100, Math.min(100, v.net));
  // Demi-jauge pleine à ±60 : les scores courants restent lisibles.
  const w = Math.min(50, (Math.abs(n) * 50) / 60);
  return (
    <span className={`lq-tcalc__gauge g-${tone}` + (big ? " is-big" : "")}>
      <span className="lq-tcalc__gword">{v.word}</span>
      <span className="lq-tcalc__gtrack" aria-hidden="true">
        <span className="lq-tcalc__gfill" style={{ left: `${n < 0 ? 50 - w : 50}%`, width: `${w}%` }} />
        {!Number.isNaN(v.net) && <GaugeChevrons n={n} w={w} delta={delta} big={big} />}
      </span>
      <span className="lq-tcalc__gval">{Number.isNaN(v.net) ? "--" : (v.net > 0 ? "+" : "") + v.net}</span>
    </span>
  );
}
/** Bulle d'aide d'une jauge : la phrase du sens du score en tête, puis l'explication générale du Verdict. */
function verdictTip(base: TrendTip, up: number, dn: number, delta: number, span: string): { tip: TrendTip; value: string } {
  const v = verdict(up, dn);
  return { tip: { ...base, what: `**${verdictTrendText(v.net, delta, span)}** ${base.what}` }, value: Number.isNaN(v.net) ? "--" : `${v.net > 0 ? "+" : ""}${v.net} (${v.word})` };
}
/** Jauge des cartes du haut (consensus), avec sa bulle d'aide. */
function CardGauge({ c, span, base }: { c: TrendCalcConsensus; span: string; base: TrendTip }) {
  const tt = verdictTip(base, c.up, c.dn, c.delta, span);
  return (
    <Tooltip content={<TrendTipCard tip={tt.tip} value={tt.value} />} placement="bottom" className="lq-tcalc__bubble">
      <span className="lq-tcalc__gauge-hit" tabIndex={0}>
        <Gauge up={c.up} dn={c.dn} delta={c.delta} big />
      </span>
    </Tooltip>
  );
}
const FONT: Record<TrendCalcSettings["txtSize"], string> = { "Tres petit": "10px", Petit: "11px", Normal: "12.5px", Grand: "14px" };

export function TrendCalculatorPane({ indicator, candles, left, top, width, height, onChangeSettings, drawingToolActive = false }: TrendCalculatorPaneProps) {
  const cfg = useMemo(() => resolveTrendCalcSettings(indicator.trendCalc), [indicator.trendCalc]);
  const result = useMemo(() => computeTrendCalculator(candles, cfg), [candles, cfg]);
  const t = useMemo(() => trendCalcTips(cfg), [cfg]);
  const compact = cfg.compact;
  const simple = cfg.lbView === "Simple";

  // Décompte : une seconde à la fois.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  // Clignotement : variation du score net depuis le calcul précédent.
  const prevNets = useRef<Record<string, number>>({});
  const [deltas, setDeltas] = useState<Record<string, number>>({});
  useEffect(() => {
    const nets: Record<string, number> = {};
    result.rows.forEach((r) => (nets[r.tf] = r.up - r.dn));
    nets.short = result.short.up - result.short.dn;
    nets.all = result.all.up - result.all.dn;
    const out: Record<string, number> = {};
    for (const k of Object.keys(nets)) {
      const p = prevNets.current[k];
      out[k] = p === undefined || Number.isNaN(p) ? NaN : nets[k] - p;
    }
    prevNets.current = nets;
    setDeltas(out);
  }, [result]);

  const [cSA, cSB] = useConsensusHistory(result.short.st);
  const [cAA, cAB] = useConsensusHistory(result.all.st);
  const [cSMA, cSMB] = useConsensusHistory(result.short.stm);
  const [cAMA, cAMB] = useConsensusHistory(result.all.stm);

  const blinkStyle = (k: string) => {
    const b = blinkIntensity(deltas[k], cfg);
    const t = tint(b.dir, b.alpha);
    // Par-dessus le fond opaque de la colonne figée : rien ne transparaît pendant le défilement.
    return t ? { backgroundImage: `linear-gradient(${t.background}, ${t.background})` } : undefined;
  };
  const scoreCell = (up: number, dn: number) => {
    const s = scoreIntensity(up, dn);
    return (
      <td className="lq-tcalc__score" style={tint(s.dir, s.alpha)} data-tip="score">
        {scoreTxt(up, dn, compact)}
      </td>
    );
  };

  const h = (a: string, b: string) => (compact ? a : b);
  // Vue visuelle (carte de chaleur + verdicts) par défaut ; « Détaillé » rend le tableau chiffré.
  const [localView, setLocalView] = useState<TrendCalcSettings["view"] | null>(null);
  const view = localView ?? cfg.view;
  const setView = (v: TrendCalcSettings["view"]) => {
    setLocalView(v);
    onChangeSettings?.({ view: v });
  };
  const visual = view === "visual";

  const renderRow = (r: TrendCalcRow) => {
    const u = r.u;
    const liss = lissState(u.s, u.sf, cfg.lvl);
    const rsiSt = rsiState(u.r, u.s, liss);
    const stTone = Number.isNaN(u.sl) ? 0 : u.sd;
    return (
      <Fragment key={r.tf}>
        {visual && SECTION_LABEL[r.tf] && (
          <tr className="lq-tcalc__gap lq-tcalc__section" aria-hidden="true">
            <th className="lq-tcalc__ut">{SECTION_LABEL[r.tf]}</th>
            <td colSpan={99} />
          </tr>
        )}
        {!visual && cfg.showGrp && GROUP_BREAKS.has(r.tf) && (
          <tr className="lq-tcalc__gap" aria-hidden="true">
            <td colSpan={99} />
          </tr>
        )}
        <tr className={u.ok ? undefined : "is-empty"}>
          <th scope="row" className="lq-tcalc__ut" style={blinkStyle(r.tf)} data-tip="ut">
            {tfLabel(r.tf, compact)}
            <span className="lq-tcalc__cd">{countdownTxt(u.tc, now)}</span>
          </th>
          {visual && (
            <td className="lq-tcalc__verdict" data-tip="verdict" data-tf={r.tf}>
              {u.ok ? <Gauge up={r.up} dn={r.dn} delta={r.delta} /> : "--"}
            </td>
          )}
          {cfg.showMa && (
            <>
              <td className={"lq-tcalc__grp-start" + toneClass(maState(u.mv1, u.mv2, u.cl))}>{fmtPrice(u.mv1, compact)}</td>
              <td>{fmtPrice(u.mv2, compact)}</td>
              <td className={toneClass(maState(u.mv3, u.mv4, u.cl))}>{fmtPrice(u.mv3, compact)}</td>
              <td className={toneClass(maState(u.mv4, u.mv5, u.cl))}>{fmtPrice(u.mv4, compact)}</td>
              <td>{fmtPrice(u.mv5, compact)}</td>
            </>
          )}
          <td className={"lq-tcalc__grp-start" + toneClass(rsiSt)}>{fmtNum(u.r, compact)}</td>
          <td className={toneClass(liss)}>{fmtNum(u.sf, compact)}</td>
          <td className={toneClass(liss)}>{fmtNum(u.s, compact)}</td>
          <td className={"lq-tcalc__seq" + textTone(u.d)}>{u.ok ? <Seq text={dirSeq(u.pA, u.pB, u.d)} /> : "--"}</td>
          <td className={"lq-tcalc__seq" + toneClass(u.st, true)}>{u.ok ? <Seq text={sigSeq(u.sA, u.sB, u.st)} /> : "--"}</td>
          {cfg.showMacd && (
            <>
              <td className={"lq-tcalc__grp-start" + textTone(signTone(u.m))}>{fmtNumM(u.m, compact)}</td>
              <td className={textTone(signTone(u.ms))}>{fmtNumM(u.ms, compact)}</td>
              <td className={"lq-tcalc__seq" + textTone(u.dm)}>{u.ok ? <Seq text={dirSeq(u.qA, u.qB, u.dm)} /> : "--"}</td>
              <td className={"lq-tcalc__seq" + toneClass(u.stm, true)}>{u.ok ? <Seq text={sigSeq(u.mA, u.mB, u.stm)} /> : "--"}</td>
            </>
          )}
          {cfg.showSt && (
            <>
              <td className={"lq-tcalc__grp-start" + toneClass(stTone)}>{fmtPrice(u.sl, compact)}</td>
              <td className={toneClass(stTone) + (durBold(u.sn, u.sav, u.smd) ? " is-bold" : "")}>{stAct(u.sn, u.sav)}</td>
              <td className={toneClass(stTone)}>{lbPct(u.sd, u.sp, simple)}</td>
              <td className={"is-right" + toneClass(stTone)}>{durStats(u.sn, u.sav, u.smd, simple, compact)}</td>
              <td className={textTone(u.sd) + (ptsBold(u.spt, u.spav, u.spmd, u.sd) ? " is-bold" : "")}>{ptsAct(u.spt, simple)}</td>
              <td className={"is-right" + textTone(u.sd)}>{ptsStats(u.spt, u.spav, u.spmd, simple, compact)}</td>
            </>
          )}
          {cfg.showLb && (
            <>
              <td className={"lq-tcalc__grp-start" + toneClass(u.ld, true)}>{lbMain(u.ld, u.lc, u.lm, compact)}</td>
              <td className={toneClass(u.ld, true)}>{lbPct(u.ld, u.lp, simple)}</td>
              <td className={"is-right" + toneClass(u.ld, true)}>{lbStats(u.ld, u.la, u.lm, u.lq, simple, compact)}</td>
              <td className={textTone(u.ld)}>{fmtPrice(u.lr, compact)}</td>
              <td className={textTone(u.ld) + (durBold(u.bn, u.bav, u.bmd) ? " is-bold" : "")}>{durAct(u.bn)}</td>
              <td className={"is-right" + textTone(u.ld)}>{durStats(u.bn, u.bav, u.bmd, simple, compact)}</td>
              <td className={textTone(u.ld) + (ptsBold(u.pt, u.pav, u.pmd, u.ld) ? " is-bold" : "")}>{ptsAct(u.pt, simple)}</td>
              <td className={"is-right" + textTone(u.ld)}>{ptsStats(u.pt, u.pav, u.pmd, simple, compact)}</td>
            </>
          )}
          {cfg.showAmp && <td className="lq-tcalc__grp-start">{fmtPrice(u.a, compact)}</td>}
          {cfg.showAtrMa && (
            <>
              <td className={cfg.showAmp ? undefined : "lq-tcalc__grp-start"}>{fmtPrice(u.am, compact)}</td>
              <td className={"lq-tcalc__seq" + textTone(u.dam)}>{u.ok ? <Seq text={dirSeq(u.uA, u.uB, u.dam)} /> : "--"}</td>
            </>
          )}
          {cfg.showClose && <td className={"lq-tcalc__grp-start" + textTone(signTone(u.er))}>{fmtPrice(u.e, compact)}</td>}
          {cfg.showScore && (u.ok ? scoreCell(r.up, r.dn) : <td className="lq-tcalc__score">--</td>)}
          {cfg.showCt && (
            <td className={"lq-tcalc__grp-start lq-tcalc__ct" + (r.ctDir === 0 ? " t-flat" : "")} style={r.ctDir === 0 || Number.isNaN(r.ctPct) ? undefined : tint(0, Math.max(0, Math.min(1, r.ctPct / 100)) * 0.85, "var(--lq-tcalc-ct, #2962ff)")}>
              {ctTxt(r.ctDir, r.ctPct)}
            </td>
          )}
        </tr>
      </Fragment>
    );
  };

  const sumRow = (key: "short" | "all", title: string, c: TrendCalcConsensus, hist: readonly [number, number], histM: readonly [number, number]) => (
    <tr className="lq-tcalc__sum">
      <th scope="row" className="lq-tcalc__ut" style={blinkStyle(key)} data-tip={key === "short" ? "sumShort" : "sumAll"}>{title}</th>
      {cfg.showMa && <td colSpan={5} className="lq-tcalc__grp-start" />}
      <td colSpan={4} className="lq-tcalc__grp-start" />
      <td className={"lq-tcalc__seq" + toneClass(c.st, true)} data-tip={key === "short" ? "sumShort" : "sumAll"}><Seq text={sigSeq(hist[0], hist[1], c.st)} /></td>
      {cfg.showMacd && (
        <>
          <td colSpan={3} className="lq-tcalc__grp-start" />
          <td className={"lq-tcalc__seq" + toneClass(c.stm, true)} data-tip={key === "short" ? "sumShort" : "sumAll"}><Seq text={sigSeq(histM[0], histM[1], c.stm)} /></td>
        </>
      )}
      {cfg.showSt && <td colSpan={6} className="lq-tcalc__grp-start" />}
      {cfg.showLb && <td colSpan={8} className="lq-tcalc__grp-start" />}
      {(cfg.showAmp || cfg.showAtrMa) && <td colSpan={(cfg.showAmp ? 1 : 0) + (cfg.showAtrMa ? 2 : 0)} className="lq-tcalc__grp-start" />}
      {cfg.showClose && <td className="lq-tcalc__grp-start" />}
      {cfg.showScore && scoreCell(c.up, c.dn)}
      {cfg.showCt && <td className="lq-tcalc__grp-start" />}
    </tr>
  );

  // Tableau plus grand que son panneau : on le déplace en le glissant (souris) ou au doigt, dans les sens où il dépasse.
  const scrollRef = useRef<HTMLDivElement>(null);
  const pan = useDragPan(scrollRef);
  // Animation des chevrons en pause quand le tableau n'est pas à l'écran.
  const [offscreen, setOffscreen] = useState(false);
  useEffect(() => {
    const el = scrollRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => setOffscreen(!e.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Bulle d'aide des cases : la même explication que le titre de la colonne, plus la valeur de la case.
  const colKeys = useMemo(() => {
    const k: (keyof ReturnType<typeof trendCalcTips>)[] = [];
    if (cfg.showMa) k.push("ma1", "ma2", "ma3", "ma4", "ma5");
    k.push("rsi", "liss2", "liss", "pente", "signal");
    if (cfg.showMacd) k.push("macd", "macdSig", "macdPente", "macdState");
    if (cfg.showSt) k.push("st", "stDur", "stDur", "stDur", "stPts", "stPts");
    if (cfg.showLb) k.push("lb", "lb", "lb", "lbRev", "lbDur", "lbDur", "lbPts", "lbPts");
    if (cfg.showAmp) k.push("atr");
    if (cfg.showAtrMa) k.push("atrMa", "atrPente");
    if (cfg.showClose) k.push("close");
    if (cfg.showScore) k.push("score");
    if (cfg.showCt) k.push("ct");
    return k;
  }, [cfg]);
  const cellTip = useCellTip((cell) => {
    const own = cell.dataset.tip as keyof ReturnType<typeof trendCalcTips> | undefined;
    const row = cell.parentElement as HTMLTableRowElement | null;
    const key = own ?? (row && !row.classList.contains("lq-tcalc__sum") && cell.cellIndex > (visual ? 1 : 0) ? colKeys[cell.cellIndex - (visual ? 2 : 1)] : undefined);
    if (!key || !t[key]) return null;
    if (key === "verdict") {
      const r = result.rows.find((x) => x.tf === cell.dataset.tf);
      if (!r || !r.u.ok) return null;
      return verdictTip(t.verdict, r.up, r.dn, r.delta, `${SCORE_TREND_LOOKBACK} bougies ${tfLabel(r.tf, true)}`);
    }
    const val = (cell.textContent ?? "").trim();
    return { tip: t[key], value: key === "ut" || key.startsWith("sum") ? "" : val };
  });

  return (
    <div className={"lq-tcalc" + (drawingToolActive ? " lq-tcalc--no-draw" : "") + (offscreen ? " is-offscreen" : "")} style={{ left, top, width, height, fontSize: FONT[cfg.txtSize] }}>
      <div
        ref={scrollRef}
        className={"lq-tcalc__scroll" + (pan.x || pan.y ? " is-pannable" : "") + (pan.dragging ? " is-dragging" : "")}
      >
        {(() => {
          const count = (dir: number) => result.rows.filter((r) => r.u.ok && verdict(r.up, r.dn).dir === dir).length;
          return (
            <div className="lq-tcalc__band">
              <div className="lq-tcalc__card" data-tip="sumShort">
                <span className="lq-tcalc__card-k">1 min → 30 min</span>
                <CardGauge c={result.short} span={`${SCORE_TREND_LOOKBACK} bougies de chaque UT courte (moyenne)`} base={t.verdict} />
              </div>
              <div className="lq-tcalc__card" data-tip="sumAll">
                <span className="lq-tcalc__card-k">Toutes les UT</span>
                <CardGauge c={result.all} span={`${SCORE_TREND_LOOKBACK} bougies de chaque UT (moyenne)`} base={t.verdict} />
              </div>
              <div className="lq-tcalc__card lq-tcalc__card--count">
                <span className="lq-tcalc__card-k">UT</span>
                <span className="lq-tcalc__counts">
                  <span className="t-up">▲ {count(1)}</span>
                  <span className="t-flat">– {count(0)}</span>
                  <span className="t-down">▼ {count(-1)}</span>
                </span>
              </div>
              <div className="lq-tcalc__switch" role="group" aria-label="Présentation">
                <button type="button" aria-pressed={visual} onClick={() => setView("visual")}>Visuel</button>
                <button type="button" aria-pressed={!visual} onClick={() => setView("detail")}>Détaillé</button>
              </div>
            </div>
          );
        })()}
        <table className={"lq-tcalc__table" + (visual ? " is-visual" : "")}>
          <thead>
            <tr>
              <Head rowSpan={2} tip={t.ut} className="lq-tcalc__ut">UT</Head>
              {visual && <Head rowSpan={2} tip={t.verdict} className="lq-tcalc__verdict">Verdict</Head>}
              {cfg.showMa && <Head colSpan={5} tip={t.maGrp} className="lq-tcalc__grp-start">{h("MM", "Moyennes mobiles")}</Head>}
              <Head colSpan={5} tip={t.rsiGrp} className="lq-tcalc__grp-start">RSI</Head>
              {cfg.showMacd && <Head colSpan={4} tip={t.macdGrp} className="lq-tcalc__grp-start">MACD</Head>}
              {cfg.showSt && (
                <>
                  <Head tip={t.stGrp} className="lq-tcalc__grp-start">{h("ST", "Supertrend")}</Head>
                  <Head colSpan={3} tip={t.stDur}>Bougies</Head>
                  <Head colSpan={2} tip={t.stPts}>Points</Head>
                </>
              )}
              {cfg.showLb && (
                <>
                  <Head colSpan={3} tip={t.lb} className="lq-tcalc__grp-start">3LB</Head>
                  <Head tip={t.lbRev}>{""}</Head>
                  <Head colSpan={2} tip={t.lbDur}>Bougies</Head>
                  <Head colSpan={2} tip={t.lbPts}>Points</Head>
                </>
              )}
              {(cfg.showAmp || cfg.showAtrMa) && <Head colSpan={(cfg.showAmp ? 1 : 0) + (cfg.showAtrMa ? 2 : 0)} tip={t.atrGrp} className="lq-tcalc__grp-start">ATR</Head>}
              {(cfg.showClose || cfg.showScore) && <Head colSpan={(cfg.showClose ? 1 : 0) + (cfg.showScore ? 1 : 0)} tip={t.scoreGrp} className="lq-tcalc__grp-start">{h("Score", "Clôture et score")}</Head>}
              {cfg.showCt && <Head tip={t.ct} className="lq-tcalc__grp-start">{h("CT", "Contre-tendance")}</Head>}
            </tr>
            <tr>
              {cfg.showMa && (
                <>
                  <Head tip={t.ma1} className="lq-tcalc__grp-start">{`${cfg.maT1} ${cfg.maL1}`}</Head>
                  <Head tip={t.ma2}>{`${cfg.maT2} ${cfg.maL2}`}</Head>
                  <Head tip={t.ma3}>{`${cfg.maT3} ${cfg.maL3}`}</Head>
                  <Head tip={t.ma4}>{`${cfg.maT4} ${cfg.maL4}`}</Head>
                  <Head tip={t.ma5}>{`${cfg.maT5} ${cfg.maL5}`}</Head>
                </>
              )}
              <Head tip={t.rsi} className="lq-tcalc__grp-start">{`RSI ${cfg.rsiLen}`}</Head>
              <Head tip={t.liss2}>{h(`Liss. ${cfg.smaLen2}`, `Lissage ${cfg.maType} ${cfg.smaLen2}`)}</Head>
              <Head tip={t.liss}>{h(`Liss. ${cfg.smaLen}`, `Lissage ${cfg.maType} ${cfg.smaLen}`)}</Head>
              <Head tip={t.pente}>Pente</Head>
              <Head tip={t.signal}>Signal</Head>
              {cfg.showMacd && (
                <>
                  <Head tip={t.macd} className="lq-tcalc__grp-start">{`MACD ${cfg.fastLen}/${cfg.slowLen}`}</Head>
                  <Head tip={t.macdSig}>{h(`Sig. ${cfg.sigLenM}`, `Ligne signal ${cfg.sigLenM}`)}</Head>
                  <Head tip={t.macdPente}>Pente</Head>
                  <Head tip={t.macdState}>Signal</Head>
                </>
              )}
              {cfg.showSt && (
                <>
                  <Head tip={t.st} className="lq-tcalc__grp-start">{`${cfg.stFactor}/${cfg.stAtrLen}`}</Head>
                  <Head tip={t.stDur}>act.</Head>
                  <Head tip={t.stDur}>%</Head>
                  <Head tip={t.stDur} className="is-right">{simple ? h("(moy/med)", "(moy / med)") : "AVG/MED"}</Head>
                  <Head tip={t.stPts}>act.</Head>
                  <Head tip={t.stPts} className="is-right">{simple ? h("(moy/med)", "(moy / med)") : "AVG/MED"}</Head>
                </>
              )}
              {cfg.showLb && (
                <>
                  <Head tip={t.lb} className="lq-tcalc__grp-start">{h("Lig.", "Lignes")}</Head>
                  <Head tip={t.lb}>%</Head>
                  <Head tip={t.lb} className="is-right">{simple ? h("(moy/med)", "(moy / med)") : `AVG/MED ${cfg.lbAvgLen}`}</Head>
                  <Head tip={t.lbRev}>{h("Retour.", "Retournement")}</Head>
                  <Head tip={t.lbDur}>act.</Head>
                  <Head tip={t.lbDur} className="is-right">{simple ? h("(moy/med)", "(moy / med)") : "AVG/MED"}</Head>
                  <Head tip={t.lbPts}>act.</Head>
                  <Head tip={t.lbPts} className="is-right">{simple ? h("(moy/med)", "(moy / med)") : "AVG/MED"}</Head>
                </>
              )}
              {cfg.showAmp && <Head tip={t.atr} className="lq-tcalc__grp-start">{`ATR ${cfg.atrLen}`}</Head>}
              {cfg.showAtrMa && (
                <>
                  <Head tip={t.atrMa} className={cfg.showAmp ? undefined : "lq-tcalc__grp-start"}>{`SMA ${cfg.atrMaLen}`}</Head>
                  <Head tip={t.atrPente}>Pente</Head>
                </>
              )}
              {cfg.showClose && <Head tip={t.close} className="lq-tcalc__grp-start">{h("Clôt. est.", "Clôture estimée")}</Head>}
              {cfg.showScore && <Head tip={t.score} className={cfg.showClose ? undefined : "lq-tcalc__grp-start"}>{h("▲ ► ▼ %", "Score")}</Head>}
              {cfg.showCt && <Head tip={t.ct} className="lq-tcalc__grp-start">{h("Contre-t.", "Contre-tendance")}</Head>}
            </tr>
          </thead>
          <tbody
            {...cellTip.handlers}
            onClick={(e) => {
              cellTip.handlers.onClick(e);
              // Au toucher, la ligne touchée reste surlignée (le survol n'existe pas au doigt).
              const tr = (e.target as HTMLElement).closest?.("tr");
              e.currentTarget.querySelectorAll("tr.is-hot").forEach((r) => r !== tr && r.classList.remove("is-hot"));
              if (tr && !tr.classList.contains("lq-tcalc__gap")) tr.classList.add("is-hot");
            }}
          >
            {result.rows.map(renderRow)}
            {!visual && cfg.showGrp && (
              <tr className="lq-tcalc__gap" aria-hidden="true">
                <td colSpan={99} />
              </tr>
            )}
            {!visual && sumRow("short", h("1mn/30mn", "1 min → 30 min"), result.short, [cSA, cSB], [cSMA, cSMB])}
            {!visual && sumRow("all", h("Tout", "Toutes les UT"), result.all, [cAA, cAB], [cAMA, cAMB])}
          </tbody>
        </table>
      </div>
      {cellTip.bubble}
    </div>
  );
}
