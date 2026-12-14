import type { TrendTip } from "./components/TrendCalculatorPane";
import { getIndicatorLanguage, type IndicatorLanguage } from "./indicatorLanguage";
import { accelSteps, phaseSteps, scoreSteps, syncSteps, utSteps } from "./mtfInertiaSteps";
import {
  fmtSigned,
  mtfInertiaWeight,
  mtfPhaseLabel,
  mtfTfLabel,
  type IndicatorMtfInertiaPoint,
  type MtfInertiaSettings,
  type MtfInertiaTimeframe,
  type MtfInertiaUtValue,
} from "./mtfInertia";

/*
 * Bulles d'aide de la légende de l'« Inertie multi-UT » : même structure que celles du tableau Tendance MTF
 * (titre avec les réglages en cours, « Ce que c'est », « Calcul », « Couleurs », remarques).
 */

const num = (v: number, lang: IndicatorLanguage) => (lang === "fr" ? String(v).replace(".", ",") : String(v));

function methodTxt(cfg: MtfInertiaSettings, lang: IndicatorLanguage): { short: string; calc: string } {
  const fr = lang === "fr";
  const n = cfg.length;
  const slope =
    cfg.method === "roc"
      ? fr
        ? `ROC par bougie = (clôture − clôture ${n - 1} bougies plus tôt) / ${n - 1}`
        : `per-candle ROC = (close − close ${n - 1} candles earlier) / ${n - 1}`
      : fr
        ? `pente de la régression linéaire des **${n}** dernières clôtures (prix par bougie)`
        : `slope of the linear regression of the last **${n}** closes (price per candle)`;
  const den =
    cfg.normalization === "atr"
      ? fr ? `divisée par l'**ATR(${n})** de la même UT` : `divided by the **ATR(${n})** of the same timeframe`
      : cfg.normalization === "stdev"
        ? fr ? `divisée par l'**écart-type des variations** de clôture sur ${n} bougies` : `divided by the **standard deviation of close changes** over ${n} candles`
        : fr ? `divisée par **1 % du prix** (pas comparable d'une UT à l'autre)` : `divided by **1 % of price** (not comparable across timeframes)`;
  const shortM = cfg.method === "roc" ? "ROC" : fr ? "régression" : "regression";
  const shortN = cfg.normalization === "atr" ? "ATR" : cfg.normalization === "stdev" ? (fr ? "écart-type" : "std. dev.") : "%";
  return {
    short: `N ${n} · ${shortM} / ${shortN}`,
    calc: `${slope}, ${den}, ${fr ? "puis" : "then"} **100 × tanh(${fr ? "pente normalisée" : "normalized slope"} / ${num(cfg.sensitivity, lang)})** : ${
      fr ? `bornée de −100 à +100, 76 quand la pente vaut ${num(cfg.sensitivity, lang)} ${cfg.normalization === "atr" ? "ATR" : "unité"} par bougie` : `bounded −100 to +100, 76 when the slope is ${num(cfg.sensitivity, lang)} ${cfg.normalization === "atr" ? "ATR" : "unit"} per candle`
    }.`,
  };
}

const closedTxt = (cfg: MtfInertiaSettings, fr: boolean) =>
  cfg.closedOnly
    ? fr
      ? "Sur chaque bougie du graphique, la dernière bougie de l'UT **clôturée** à la fin de cette bougie (pas de valeur qui change après coup)."
      : "On each chart candle, the last timeframe candle **closed** by the end of that candle (no value changes afterwards)."
    : fr
      ? "Sur chaque bougie du graphique, la dernière bougie de l'UT **commencée** (la valeur des grandes UT change tant que leur bougie est ouverte)."
      : "On each chart candle, the last timeframe candle **started** (higher timeframes keep changing until their candle closes).";

/** Où la courbe d'une UT est tracée : l'inertie affichée reste brute, la position dépend de l'affichage imbriqué. */
function nestNote(u: MtfInertiaUtValue | undefined, cfg: MtfInertiaSettings, lang: IndicatorLanguage): string[] {
  const fr = lang === "fr";
  if (!u || u.value === null || u.plot == null) return [];
  if (cfg.display === "absolute") {
    return [fr ? "**Tracé** : autour de 0 (affichage absolu)." : "**Plot**: around 0 (absolute display)."];
  }
  if (!u.parent || u.plotBase == null) {
    return [
      fr
        ? "**Courbe de référence** : la plus longue unité disponible, tracée telle quelle de −100 à +100 ; les unités plus courtes oscillent autour d'elle."
        : "**Reference curve**: the longest available timeframe, drawn as is from −100 to +100; shorter timeframes oscillate around it.",
    ];
  }
  const p = mtfTfLabel(u.parent, lang);
  const l = mtfTfLabel(u.tf, lang);
  const sTxt = num(Math.round((u.nestScale ?? 0) * 1000) / 1000, lang);
  const cur = u.smooth ?? u.value;
  return [
    fr
      ? `**Tracée autour de la courbe ${p}** : position = courbe ${p} (${fmtSigned(u.plotBase)}) + ${sTxt} × (inertie ${l} ${fmtSigned(cur)} − inertie ${p} ${fmtSigned(u.parentValue)}) = **${fmtSigned(u.plot)}**. Au-dessus de la courbe ${p} : l'unité ${l} pousse plus à la hausse que l'unité ${p} ; en dessous, plus à la baisse ; elle croise la courbe ${p} quand les deux inerties sont égales. Le facteur se règle avec « Amplitude des oscillations ».`
      : `**Drawn around the ${p} curve**: position = ${p} curve (${fmtSigned(u.plotBase)}) + ${sTxt} × (${l} inertia ${fmtSigned(cur)} − ${p} inertia ${fmtSigned(u.parentValue)}) = **${fmtSigned(u.plot)}**. Above the ${p} curve: ${l} pushes up more than ${p}; below, down more; it crosses the ${p} curve when both inertias are equal. The factor is set by "Oscillation amplitude".`,
    ...(u.smooth !== null && u.smooth !== undefined && u.value !== null && Math.abs(u.smooth - u.value) >= 0.05
      ? [fr ? `Courbe lissée entre les clôtures ${l} (${fmtSigned(u.smooth)} ici) ; la valeur ci-dessus est celle de la dernière bougie ${l} clôturée.` : `Curve smoothed between ${l} closes (${fmtSigned(u.smooth)} here); the value above is the last closed ${l} candle's.`]
      : []),
  ];
}

export interface MtfInertiaTips {
  ut: (tf: MtfInertiaTimeframe) => TrendTip;
  score: TrendTip;
  accel: TrendTip;
  sync: TrendTip;
  phase: TrendTip;
}

export function mtfInertiaTips(cfg: MtfInertiaSettings, point: IndicatorMtfInertiaPoint | null, lang: IndicatorLanguage = getIndicatorLanguage()): MtfInertiaTips {
  const fr = lang === "fr";
  const m = methodTxt(cfg, lang);
  const s = cfg.strength;
  const tfs = cfg.timeframes.map((tf) => `${mtfTfLabel(tf, lang)} ×${num(mtfInertiaWeight(cfg, tf), lang)}`).join(", ");
  const half = Math.floor(cfg.timeframes.length / 2);
  const smallTxt = cfg.timeframes.slice(0, half).map((tf) => mtfTfLabel(tf, lang)).join(", ");
  const largeTxt = cfg.timeframes.slice(cfg.timeframes.length - half).map((tf) => mtfTfLabel(tf, lang)).join(", ");

  const stepsTitle = fr ? "Avec les chiffres de cette bougie" : "With this candle's numbers";
  const withSteps = (steps: string[] | null) => (point && steps ? { steps, stepsTitle } : {});
  const ut = (tf: MtfInertiaTimeframe): TrendTip => {
    const l = mtfTfLabel(tf, lang);
    const u = point?.uts.find((x) => x.tf === tf);
    return {
      ...withSteps(u ? utSteps(u, cfg, lang) : null),
      title: fr ? `Inertie ${l} — ${m.short}` : `${l} inertia — ${m.short}`,
      what: fr
        ? `La **force du mouvement en cours** sur l'unité de temps ${l}, calculée sur **ses propres bougies** quelle que soit l'échelle du graphique : de −100 (baisse forte et régulière) à +100 (hausse forte et régulière).`
        : `The **strength of the current move** on the ${l} timeframe, computed on **its own candles** whatever the chart's timeframe: from −100 (strong, steady decline) to +100 (strong, steady rise).`,
      calc: `${m.calc.charAt(0).toUpperCase()}${m.calc.slice(1)} ${closedTxt(cfg, fr)} ${fr ? `Poids dans le score : **${num(mtfInertiaWeight(cfg, tf), lang)}**.` : `Weight in the score: **${num(mtfInertiaWeight(cfg, tf), lang)}**.`}`,
      colors: [
        { tone: "up", label: `≥ +${s}`, text: fr ? "hausse franche : compte dans la synchronisation si le score est haussier" : "clear rise: counts towards sync when the score is bullish" },
        { tone: "flat", label: `−${s} … +${s}`, text: fr ? "mouvement faible ou hésitant" : "weak or hesitant move" },
        { tone: "down", label: `≤ −${s}`, text: fr ? "baisse franche" : "clear decline" },
      ],
      notes: [
        fr
          ? `**Accélération ${l}** : ${fmtSigned(u?.accel)} (inertie − inertie ${cfg.accelLength} bougies ${l} plus tôt). Une inertie forte qui ralentit annonce souvent une pause.`
          : `**${l} acceleration**: ${fmtSigned(u?.accel)} (inertia − inertia ${cfg.accelLength} ${l} candles earlier). Strong inertia that slows down often precedes a pause.`,
        ...nestNote(u, cfg, lang),
        ...(u && u.value === null
          ? [fr ? "Pas de valeur : bougies de cette UT pas encore chargées, ou historique plus court que N bougies." : "No value: candles of this timeframe not loaded yet, or history shorter than N candles."]
          : []),
      ],
    };
  };

  const score: TrendTip = {
    ...withSteps(point ? scoreSteps(point, lang) : null),
    title: fr ? `Score global — moyenne pondérée de ${cfg.timeframes.length} UT` : `Overall score — weighted average of ${cfg.timeframes.length} timeframes`,
    what: fr
      ? "La **force du mouvement toutes unités confondues**, de −100 à +100 : la courbe épaisse du panneau."
      : "The **strength of the move across all timeframes**, from −100 to +100: the thick curve of the pane.",
    calc: fr
      ? `Moyenne des inerties pondérée par les poids des UT (${tfs}). Une UT sans valeur est retirée et les poids des autres renormalisés.`
      : `Average of the inertias weighted by timeframe (${tfs}). A timeframe without a value is left out and the other weights are renormalized.`,
    colors: [
      { tone: "up", label: fr ? "Positif" : "Positive", text: fr ? "le mouvement dominant monte" : "the dominant move is up" },
      { tone: "flat", label: `|score| < ${cfg.stagnation}`, text: fr ? "stagnation : pas de mouvement exploitable" : "stagnation: no tradable move" },
      { tone: "down", label: fr ? "Négatif" : "Negative", text: fr ? "le mouvement dominant baisse" : "the dominant move is down" },
    ],
    notes: [fr ? "Le score ne dit pas si les UT sont d'accord : lire la synchronisation à côté." : "The score does not say whether timeframes agree: read the sync next to it."],
  };

  const accel: TrendTip = {
    ...withSteps(point ? accelSteps(point, lang) : null),
    title: fr ? `Accélération — sur ${cfg.accelLength} bougies de chaque UT` : `Acceleration — over ${cfg.accelLength} candles of each timeframe`,
    what: fr
      ? "Si le mouvement **prend de la force ou en perd** : variation récente de l'inertie."
      : "Whether the move is **gaining or losing strength**: recent change in inertia.",
    calc: fr
      ? `Pour chaque UT : inertie − inertie ${cfg.accelLength} bougies plus tôt (sur ses bougies), puis moyenne pondérée comme le score.`
      : `For each timeframe: inertia − inertia ${cfg.accelLength} candles earlier (on its own candles), then weighted average like the score.`,
    colors: [
      { tone: "up", label: fr ? "Même signe que le score" : "Same sign as score", text: fr ? "le mouvement s'amplifie" : "the move is building" },
      { tone: "flat", label: fr ? "Signe opposé, faible" : "Opposite sign, small", text: fr ? "le mouvement ralentit : essoufflement" : "the move slows down: exhaustion" },
      { tone: "down", label: fr ? `Opposé, ≥ ${cfg.reversalAccel}` : `Opposite, ≥ ${cfg.reversalAccel}`, text: fr ? "freinage brutal : retournement possible" : "sharp braking: possible reversal" },
    ],
  };

  const sync: TrendTip = {
    ...withSteps(point ? syncSteps(point, cfg, lang) : null),
    title: fr ? `Synchronisation — seuil ${cfg.sync} %, force ≥ ${s}` : `Sync — threshold ${cfg.sync} %, strength ≥ ${s}`,
    what: fr
      ? "**À quel point les unités de temps vont dans le même sens**, avec assez de force. Le bandeau de fond du panneau se teinte au-delà du seuil, plus fort à 100 %."
      : "**How much the timeframes move the same way**, with enough strength. The pane's background band is tinted above the threshold, stronger at 100 %.",
    calc: fr
      ? `Part du poids des UT disponibles dont l'inertie est **du même signe que le score** et vaut au moins **${s}** en valeur absolue.`
      : `Share of the weight of available timeframes whose inertia has **the same sign as the score** and is at least **${s}** in absolute value.`,
    colors: [
      { tone: "info", label: "100 %", text: fr ? "toutes les UT alignées : bandeau le plus teinté" : "all timeframes aligned: strongest band" },
      { tone: "up", label: `≥ ${cfg.sync} %`, text: fr ? "mouvement synchronisé : condition de la continuation" : "synchronized move: required for continuation" },
      { tone: "none", label: `< ${cfg.sync} %`, text: fr ? "UT en désaccord ou trop faibles : pas de bandeau" : "timeframes disagree or too weak: no band" },
    ],
  };

  const reasonTxt =
    point?.phase === "reversal"
      ? point.reason === "opposition"
        ? fr
          ? `Ici : petites UT (${fmtSigned(point.small)}) contre grandes UT (${fmtSigned(point.large)}) : retournement attendu **${point.dir > 0 ? "à la hausse ▲" : "à la baisse ▼"}**, dans le sens des petites UT.`
          : `Here: small timeframes (${fmtSigned(point.small)}) against large ones (${fmtSigned(point.large)}): reversal expected **${point.dir > 0 ? "upward ▲" : "downward ▼"}**, the way the small timeframes go.`
        : fr
          ? `Ici : accélération ${fmtSigned(point.accel)} opposée au score ${fmtSigned(point.score)} : retournement attendu **${point.dir > 0 ? "à la hausse ▲" : "à la baisse ▼"}**, dans le sens de l'accélération.`
          : `Here: acceleration ${fmtSigned(point.accel)} against score ${fmtSigned(point.score)}: reversal expected **${point.dir > 0 ? "upward ▲" : "downward ▼"}**, the way the acceleration goes.`
      : null;
  const phase: TrendTip = {
    ...withSteps(point ? phaseSteps(point, cfg, lang) : null),
    title: fr ? "Phase — lecture du mouvement" : "Phase — reading of the move",
    what: fr
      ? "Le **verdict** tiré du score, de la synchronisation, de l'accélération et du désaccord entre petites et grandes UT. Une aide à la lecture, __pas une prédiction__."
      : "The **verdict** drawn from score, sync, acceleration and the disagreement between small and large timeframes. A reading aid, __not a prediction__.",
    calc: fr
      ? `Règles dans l'ordre : 1. petites UT (${smallTxt || "—"}) et grandes UT (${largeTxt || "—"}) de signes opposés, chacune ≥ ${s} → Retournement possible ; 2. |score| < ${cfg.stagnation} → Stagnation ; 3. accélération opposée au score d'au moins ${cfg.reversalAccel} → Retournement possible ; 4. synchronisation ≥ ${cfg.sync} % et accélération du même signe (ou quasi nulle, à ${num(cfg.reversalAccel * 0.1, lang)} près) → Continuation ; 5. sinon → Essoufflement. **Sens** : celui du score pour Continuation et Essoufflement (▲ haussier, ▼ baissier) ; pour un Retournement possible, le sens attendu du retournement, celui des petites UT (règle 1) ou de l'accélération (règle 3) ; pour la Stagnation, un biais quand |score| atteint ${num(cfg.stagnation / 2, lang)}.`
      : `Rules in order: 1. small timeframes (${smallTxt || "—"}) and large ones (${largeTxt || "—"}) of opposite signs, each ≥ ${s} → Possible reversal; 2. |score| < ${cfg.stagnation} → Stagnation; 3. acceleration against the score by at least ${cfg.reversalAccel} → Possible reversal; 4. sync ≥ ${cfg.sync} % and acceleration of the same sign (or near zero, within ${num(cfg.reversalAccel * 0.1, lang)}) → Continuation; 5. otherwise → Exhaustion. **Direction**: the score's for Continuation and Exhaustion (▲ bullish, ▼ bearish); for a Possible reversal, the expected reversal direction, that of the small timeframes (rule 1) or of the acceleration (rule 3); for Stagnation, a bias once |score| reaches ${num(cfg.stagnation / 2, lang)}.`,
    colors: [
      { tone: "up", label: mtfPhaseLabel("continuation", lang, 1), text: fr ? "fort, synchronisé, qui accélère : la hausse a de bonnes chances de se poursuivre (▼ baissière en rouge pour la baisse)" : "strong, synchronized, accelerating: the rise is likely to carry on (▼ bearish in red for a fall)" },
      { tone: "down", label: mtfPhaseLabel("exhaustion", lang, -1), text: fr ? "toujours orienté à la baisse, mais l'inertie décroît ou les UT ne suivent plus (▲ haussier en vert)" : "still pointing down, but inertia fades or timeframes stop following (▲ bullish in green)" },
      { tone: "down", label: mtfPhaseLabel("reversal", lang, -1), text: fr ? "les petites UT ou l'accélération partent à la baisse contre le mouvement (▲ à la hausse en vert)" : "small timeframes or the acceleration turn down against the move (▲ up in green)" },
      { tone: "none", label: mtfPhaseLabel("stagnation", lang, 1), text: fr ? "mouvement faible, en gris ; le biais indique le côté où penche le score" : "weak move, in grey; the bias shows which side the score leans to" },
    ],
    notes: reasonTxt ? [reasonTxt] : undefined,
  };

  return { ut, score, accel, sync, phase };
}
