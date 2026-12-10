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
  scoreTxt, sigSeq, stAct, tfLabel, type TrendCalcConsensus, type TrendCalcRow, type TrendCalcSettings, type TrendCalcTimeframe,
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
}

type Tone = 1 | -1 | 0;
const toneClass = (t: number, neutralGray = false) => (t === 1 ? " is-up" : t === -1 ? " is-down" : neutralGray ? " is-flat" : "");
const textTone = (t: number) => (t === 1 ? " t-up" : t === -1 ? " t-down" : " t-flat");
const signTone = (v: number): Tone => (Number.isNaN(v) ? 0 : v > 0 ? 1 : v < 0 ? -1 : 0);

/** Fond teinté d'intensité donnée (score, contre-tendance, clignotement). */
function tint(dir: number, alpha: number, color?: string): CSSProperties | undefined {
  if (alpha <= 0) return undefined;
  const c = color ?? (dir === 1 ? "var(--lq-color-up, #089981)" : dir === -1 ? "var(--lq-color-down, #f23645)" : "var(--lq-color-text-muted, #888)");
  return { background: `color-mix(in srgb, ${c} ${Math.round(alpha * 100)}%, transparent)` } as { background: string };
}

/** Titre de colonne : bulle d'aide au survol, et au toucher (épinglée dans un panneau). */
function Head({ children, tip, colSpan, rowSpan, className }: { children: ReactNode; tip?: string; colSpan?: number; rowSpan?: number; className?: string }) {
  const [pinned, setPinned] = useState(false);
  const ref = useRef<HTMLButtonElement>(null);
  return (
    <th colSpan={colSpan} rowSpan={rowSpan} className={className} scope="col">
      {tip ? (
        <>
          <Tooltip content={pinned ? null : <span className="lq-tcalc__tip">{tip}</span>} placement="bottom">
            <button ref={ref} type="button" className="lq-tcalc__head-btn" onClick={() => setPinned((p) => !p)} aria-expanded={pinned}>
              {children}
            </button>
          </Tooltip>
          <DropdownPanel open={pinned} onClose={() => setPinned(false)} anchorRef={ref} width={320}>
            <p className="lq-tcalc__tip lq-tcalc__tip--panel">{tip}</p>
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
function useCellTip(resolve: (cell: HTMLTableCellElement) => { text: string; value: string } | null) {
  const theme = useLqThemeOptional();
  const [tip, setTip] = useState<{ cell: HTMLTableCellElement; text: string; value: string } | null>(null);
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
              <div ref={bubbleRef} role="tooltip" className="lq-tooltip lq-tcalc__cell-tip" style={pos ?? { top: 0, left: 0, visibility: "hidden" }}>
                {tip.value && <strong className="lq-tcalc__tip-val">{tip.value}</strong>}
                <span className="lq-tcalc__tip">{tip.text}</span>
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

const HIST = " Historique : avant-dernier état, dernier état, état ACTUEL (à droite) ; seuls les changements d'état sont mémorisés.";

export function trendCalcTips(cfg: TrendCalcSettings) {
  const filt = cfg.trFilt === "Non" ? "" : ` FILTRE ACTIF (${cfg.trFilt}) : seules les tendances terminées classées dans la même tendance des moyennes mobiles que la tendance actuelle sont retenues.`;
  const rsiCol = ` Fond : Liss. ${cfg.smaLen2} et Liss. ${cfg.smaLen} en VERT si Liss. ${cfg.smaLen2} > Liss. ${cfg.smaLen} et Liss. ${cfg.smaLen} > ${cfg.lvl} ; en ROUGE dans le cas inverse. RSI en VERT si les lissages sont verts ET RSI > Liss. ${cfg.smaLen}, en ROUGE si les lissages sont rouges ET RSI < Liss. ${cfg.smaLen}.`;
  const maVal = (a: string) => `${a} : moyenne mobile ${a.startsWith("EMA") ? "exponentielle" : "simple"} des ${a.split(" ")[1]} dernières clôtures de cette UT, en prix.`;
  const maTip = (a: string, b: string) => `${maVal(a)} Fond VERT si ${a} > ${b} ET prix > ${a} (tendance haussière alignée) ; ROUGE si ${a} < ${b} ET prix < ${a} ; sans couleur sinon.`;
  const mn = (t: string, l: number) => `${t} ${l}`;
  const srcTxt = `source « ${cfg.src} »`;
  return {
    maGrp: `Moyennes mobiles de la clôture, calculées sur les bougies de chaque UT : ${mn(cfg.maT1, cfg.maL1)}, ${mn(cfg.maT2, cfg.maL2)}, ${mn(cfg.maT3, cfg.maL3)}, ${mn(cfg.maT4, cfg.maL4)}, ${mn(cfg.maT5, cfg.maL5)}. Une moyenne est en vert quand elle est au-dessus de la suivante et que le prix est au-dessus d'elle, en rouge dans le cas inverse.`,
    rsiGrp: `RSI ${cfg.rsiLen} (${srcTxt}), ses deux lissages ${cfg.maType} ${cfg.smaLen2} et ${cfg.smaLen}, la pente du lissage et l'état acheteur / vendeur, pour chaque UT. Le Signal entre dans le Score.`,
    macdGrp: `MACD ${cfg.fastLen}/${cfg.slowLen} (${srcTxt}), sa ligne de signal ${cfg.sigLenM}, la pente du signal et l'état acheteur / vendeur, pour chaque UT. Pente et Signal entrent dans le Score.`,
    stGrp: `Supertrend (facteur ${cfg.stFactor}, ATR ${cfg.stAtrLen}) de chaque UT : niveau, durée de la tendance en cours en bougies et mouvement en points, comparés aux tendances passées du même sens.`,
    atrGrp: `Volatilité de chaque UT : ATR ${cfg.atrLen} (amplitude moyenne d'une bougie, vraie étendue lissée), sa SMA ${cfg.atrMaLen} et la pente de cette SMA.`,
    scoreGrp: "Clôture estimée de la prochaine bougie et Score d'accord des indicateurs (haussier ▲ / neutre ► / baissier ▼) pour chaque UT.",
    sumShort: `Consensus des UT courtes (1m, 2m, 3m, 5m, 10m, 15m, 30m). Signal RSI et Signal MACD : ▲ si TOUTES ces UT sont acheteuses, ▼ si toutes sont vendeuses, ► sinon ; à gauche, les 2 états précédents mémorisés pendant la session. Score : moyenne des scores de ces UT. Fond clignotant : variation du score net depuis la mise à jour précédente (vert = il s'améliore, rouge = il se dégrade).`,
    sumAll: `Consensus de TOUTES les UT du tableau. Signal RSI et Signal MACD : ▲ si toutes les UT sont acheteuses, ▼ si toutes sont vendeuses, ► sinon ; à gauche, les 2 états précédents mémorisés pendant la session. Score : moyenne des scores de toutes les UT. Fond clignotant : variation du score net depuis la mise à jour précédente.`,
    ut: "Unité de temps analysée, calculée sur SES PROPRES bougies, quelle que soit l'échelle du graphique. Entre parenthèses : décompte avant la prochaine bougie de cette UT. Pour les UT supérieures à celle du graphique, avec l'option anti-repaint, les valeurs viennent de la dernière bougie CLÔTURÉE. Clignotement : la cellule se colore selon la variation du score net depuis la mise à jour précédente (vert = il s'améliore, rouge = il se dégrade).",
    rsi: `RSI ${cfg.rsiLen} de cette UT (${srcTxt}) : 100 − 100 / (1 + moyenne des hausses / moyenne des baisses), lissage de Wilder. Au-dessus de ${cfg.lvl} : momentum haussier ; en dessous : baissier. Vers 70 et plus : surachat ; vers 30 et moins : survente.${rsiCol}`,
    liss: `Moyenne mobile (${cfg.maType} ${cfg.smaLen}) appliquée au RSI : version lissée qui filtre le bruit. RSI au-dessus : le momentum accélère ; en dessous : il ralentit.${rsiCol}`,
    liss2: `Lissage RAPIDE du RSI (${cfg.maType} ${cfg.smaLen2}), même type que le lissage principal ; il réagit plus vite que le lissage ${cfg.smaLen}.${rsiCol}`,
    pente: `Direction du lissage du RSI : ↗ hausse depuis ${cfg.riseLen} bougie(s) consécutive(s), ↘ baisse, → plat.${HIST}`,
    signal: `État du RSI (constat, pas une prédiction). ▲ ACHETEUR : RSI > ${cfg.lvl}, lissage > ${cfg.lvl}, RSI > lissage, lissage en hausse. ▼ VENDEUR : conditions inverses. ► NEUTRE sinon.${HIST}`,
    macd: `Ligne MACD = EMA ${cfg.fastLen} − EMA ${cfg.slowLen} (${srcTxt}). Positive : tendance haussière ; négative : baissière. En unité de prix.`,
    macdSig: `Ligne de signal = EMA ${cfg.sigLenM} du MACD. MACD au-dessus : le momentum accélère ; en dessous : il ralentit.`,
    macdPente: `Direction de la ligne de signal : ↗ hausse, ↘ baisse, → plat (${cfg.riseLenM} bougie(s)).${HIST}`,
    macdState: `État du MACD. ▲ ACHETEUR : MACD > 0, signal > 0, MACD > signal, signal en hausse. ▼ VENDEUR : conditions inverses. ► NEUTRE sinon.${HIST}`,
    ma1: maTip(mn(cfg.maT1, cfg.maL1), mn(cfg.maT2, cfg.maL2)),
    ma3: maTip(mn(cfg.maT3, cfg.maL3), mn(cfg.maT4, cfg.maL4)),
    ma4: maTip(mn(cfg.maT4, cfg.maL4), mn(cfg.maT5, cfg.maL5)),
    ma2: `${maVal(mn(cfg.maT2, cfg.maL2))} Moyenne de référence de ${mn(cfg.maT1, cfg.maL1)} : sans couleur.`,
    ma5: `${maVal(mn(cfg.maT5, cfg.maL5))} Moyenne de référence de ${mn(cfg.maT4, cfg.maL4)} : sans couleur.`,
    st: `Niveau du Supertrend (facteur ${cfg.stFactor} × ATR ${cfg.stAtrLen} autour du milieu (haut + bas) / 2), en prix. Fond VERT : tendance haussière, le niveau est un SUPPORT sous le prix. Fond ROUGE : tendance baissière, c'est une RÉSISTANCE au-dessus. La tendance s'inverse quand le prix clôture de l'autre côté. Pas d'état neutre.`,
    stDur: `Bougies de l'UT depuis le début de la tendance Supertrend en cours (bougie actuelle incluse) ; ⚠ = plus que la moyenne. % : part des tendances terminées (${cfg.stProbLen} dernières bougies, même sens) qui ont duré AU MOINS autant. (moy/med) : moyenne et médiane des ${cfg.stAvgLen} dernières tendances terminées du même sens. En gras : au-delà de la moyenne ou de la médiane. Statistique historique, pas une prédiction.${filt}`,
    stPts: `Variation du prix depuis la clôture de la bougie où le Supertrend a changé de direction (signe = sens réel du prix). (moy/med) des ${cfg.stAvgLen} dernières tendances terminées du même sens (clôture la plus favorable − clôture de départ). En gras : mouvement déjà plus grand que la moyenne ou la médiane.${filt}`,
    lb: `3 Line Break sur les clôtures : ▲ N lignes haussières / ▼ N lignes baissières consécutives ; ⚠ = au niveau de la médiane ou au-delà. % : part des tendances terminées (${cfg.lbProbLen} dernières bougies, même sens) qui ont atteint AU MOINS N lignes. (moy/med) des ${cfg.lbAvgLen} dernières tendances terminées du même sens. Statistique historique, pas une prédiction.${filt}`,
    lbRev: "Niveau de retournement du 3 Line Break : la CLÔTURE à franchir pour inverser la tendance (plus bas des 3 dernières lignes en hausse, plus haut en baisse).",
    lbDur: `Bougies de l'UT depuis le début de la tendance 3 Line Break (toutes les bougies, y compris celles qui n'ont créé aucune ligne). (moy/med) des ${cfg.lbAvgLen} dernières tendances terminées du même sens. En gras : au-delà de la moyenne ou de la médiane.${filt}`,
    lbPts: `Variation du prix depuis le prix de départ de la 1re ligne de la tendance. (moy/med) des tendances terminées du même sens (extrême de leur dernière ligne − prix de départ). En gras : mouvement déjà plus grand que la moyenne ou la médiane, dans le sens de la tendance.${filt}`,
    atr: `ATR ${cfg.atrLen} de cette UT, en prix (moyenne de Wilder de la vraie étendue : max(haut − bas, |haut − clôture préc.|, |bas − clôture préc.|)) : ordre de grandeur de l'amplitude de la prochaine bougie, sans direction.`,
    atrMa: `SMA ${cfg.atrMaLen} de l'ATR : la volatilité « habituelle ». ATR au-dessus : elle augmente ; en dessous : elle diminue.`,
    atrPente: `Direction de la SMA de l'ATR : ↗ la volatilité augmente, ↘ elle diminue, → plat. N'entre pas dans le Score.${HIST}`,
    close: "Clôture estimée de la prochaine bougie : prix actuel × (1 + variation moyenne de la bougie suivante quand l'UT était dans le même état RSI). Statistique historique, pas une prédiction ; vert au-dessus du prix, rouge en dessous.",
    score: "Répartition des indicateurs actifs (Pente RSI, Signal RSI, Pente MACD, Signal MACD, Supertrend, 3 Line Break) entre haussier ▲, neutre ► et baissier ▼ (total 100 %), chacun avec son facteur et les pondérations dynamiques des réglages « Score global ». Fond vert : le haussier domine ; rouge : le baissier ; plus intense = écart plus grand. C'est un ACCORD entre indicateurs, pas une probabilité. Lignes de consensus : moyenne des UT concernées.",
    ct: `Indice (0 à 100 %) de conditions favorables à un trade CONTRE la tendance de l'UT. ▼ = vendre contre une tendance haussière, ▲ = acheter contre une baissière ; « -- » si l'écart de score est inférieur à ${cfg.ctMin}. Composantes : UT supérieures (${cfg.wCtH}), maturité 3LB (${cfg.wCtM}), proximité du retournement 3LB (${cfg.wCtR}). Fond plus bleu = indice plus élevé. Ce n'est PAS une probabilité de gain.`,
  };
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
const FONT: Record<TrendCalcSettings["txtSize"], string> = { "Tres petit": "10px", Petit: "11px", Normal: "12.5px", Grand: "14px" };

export function TrendCalculatorPane({ indicator, candles, left, top, width, height }: TrendCalculatorPaneProps) {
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

  const renderRow = (r: TrendCalcRow) => {
    const u = r.u;
    const liss = lissState(u.s, u.sf, cfg.lvl);
    const rsiSt = rsiState(u.r, u.s, liss);
    const stTone = Number.isNaN(u.sl) ? 0 : u.sd;
    return (
      <Fragment key={r.tf}>
        {cfg.showGrp && GROUP_BREAKS.has(r.tf) && (
          <tr className="lq-tcalc__gap" aria-hidden="true">
            <td colSpan={99} />
          </tr>
        )}
        <tr className={u.ok ? undefined : "is-empty"}>
          <th scope="row" className="lq-tcalc__ut" style={blinkStyle(r.tf)} data-tip="ut">
            {tfLabel(r.tf, compact)}
            <span className="lq-tcalc__cd">{countdownTxt(u.tc, now)}</span>
          </th>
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
          <td className={"lq-tcalc__seq" + textTone(u.d)}>{u.ok ? dirSeq(u.pA, u.pB, u.d) : "--"}</td>
          <td className={"lq-tcalc__seq" + toneClass(u.st, true)}>{u.ok ? sigSeq(u.sA, u.sB, u.st) : "--"}</td>
          {cfg.showMacd && (
            <>
              <td className={"lq-tcalc__grp-start" + textTone(signTone(u.m))}>{fmtNumM(u.m, compact)}</td>
              <td className={textTone(signTone(u.ms))}>{fmtNumM(u.ms, compact)}</td>
              <td className={"lq-tcalc__seq" + textTone(u.dm)}>{u.ok ? dirSeq(u.qA, u.qB, u.dm) : "--"}</td>
              <td className={"lq-tcalc__seq" + toneClass(u.stm, true)}>{u.ok ? sigSeq(u.mA, u.mB, u.stm) : "--"}</td>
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
              <td className={"lq-tcalc__seq" + textTone(u.dam)}>{u.ok ? dirSeq(u.uA, u.uB, u.dam) : "--"}</td>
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
      <td className={"lq-tcalc__seq" + toneClass(c.st, true)} data-tip={key === "short" ? "sumShort" : "sumAll"}>{sigSeq(hist[0], hist[1], c.st)}</td>
      {cfg.showMacd && (
        <>
          <td colSpan={3} className="lq-tcalc__grp-start" />
          <td className={"lq-tcalc__seq" + toneClass(c.stm, true)} data-tip={key === "short" ? "sumShort" : "sumAll"}>{sigSeq(histM[0], histM[1], c.stm)}</td>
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
    const key = own ?? (row && !row.classList.contains("lq-tcalc__sum") && cell.cellIndex > 0 ? colKeys[cell.cellIndex - 1] : undefined);
    if (!key || !t[key]) return null;
    const val = (cell.textContent ?? "").trim();
    return { text: t[key], value: key === "ut" || key.startsWith("sum") ? "" : val };
  });

  return (
    <div className="lq-tcalc" style={{ left, top, width, height, fontSize: FONT[cfg.txtSize] }}>
      <div
        ref={scrollRef}
        className={"lq-tcalc__scroll" + (pan.x || pan.y ? " is-pannable" : "") + (pan.dragging ? " is-dragging" : "")}
      >
        <table className="lq-tcalc__table">
          <thead>
            <tr>
              <Head rowSpan={2} tip={t.ut} className="lq-tcalc__ut">UT</Head>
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
          <tbody {...cellTip.handlers}>
            {result.rows.map(renderRow)}
            {cfg.showGrp && (
              <tr className="lq-tcalc__gap" aria-hidden="true">
                <td colSpan={99} />
              </tr>
            )}
            {sumRow("short", h("1mn/30mn", "1 min → 30 min"), result.short, [cSA, cSB], [cSMA, cSMB])}
            {sumRow("all", h("Tout", "Toutes les UT"), result.all, [cAA, cAB], [cAMA, cAMB])}
          </tbody>
        </table>
      </div>
      {cellTip.bubble}
    </div>
  );
}
