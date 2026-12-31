import type { IndicatorLanguage } from "./indicatorLanguage";
import {
  ACCEL_TOLERANCE,
  mtfPhaseLabel,
  mtfPointPhaseLabel,
  mtfTfLabel,
  type IndicatorMtfInertiaPoint,
  type MtfInertiaSettings,
  type MtfInertiaTimeframe,
  type MtfInertiaUtValue,
} from "./mtfInertia";
import { formatNumber } from "../../../theme/numberFormat";

/*
 * « Inertie multi-UT » : le calcul refait pas à pas, avec les chiffres de la bougie survolée (bulles de la légende et du
 * calque sur les prix). Chaque étape est une ligne ; `**gras**` pour les résultats.
 */

const locale = (lang: IndicatorLanguage) => (lang === "fr" ? "fr-FR" : lang === "es" ? "es-ES" : "en-US");

/** Un prix ou un écart de prix : décimales selon la taille. */
export function fmtPx(v: number, lang: IndicatorLanguage, signed = false): string {
  if (!Number.isFinite(v)) return "—";
  const a = Math.abs(v);
  const d = a >= 1000 ? 1 : a >= 10 ? 2 : a >= 1 ? 3 : 5;
  const s = formatNumber(a, locale(lang), { minimumFractionDigits: Math.min(d, 2), maximumFractionDigits: d });
  return (v < 0 ? "−" : signed && v > 0 ? "+" : "") + s;
}
/** Un nombre avec `d` décimales, signe facultatif. */
export function fmtN(v: number | null | undefined, lang: IndicatorLanguage, d = 1, signed = true): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return "—";
  const s = formatNumber(Math.abs(v), locale(lang), { minimumFractionDigits: d, maximumFractionDigits: d });
  return (v < 0 ? "−" : signed && v > 0 ? "+" : "") + s;
}

/** Lecture d'une inertie : force et sens. */
export function inertiaReading(v: number, lang: IndicatorLanguage): string {
  const a = Math.abs(v);
  const fr = lang === "fr";
  const dir = v >= 0 ? (fr ? "haussier" : "upward") : fr ? "baissier" : "downward";
  if (a < 15) return fr ? "mouvement quasi nul" : "almost no move";
  const force = a < 25 ? (fr ? "faible" : "weak") : a < 50 ? (fr ? "modéré" : "moderate") : a < 75 ? (fr ? "fort" : "strong") : fr ? "très fort" : "very strong";
  return fr ? `mouvement ${dir} ${force}` : `${force} ${dir} move`;
}

function fmtDate(t: number, tfMs: number, lang: IndicatorLanguage): string {
  const d = new Date(t);
  return tfMs >= 86_400_000
    ? d.toLocaleDateString(locale(lang), { day: "2-digit", month: "2-digit" })
    : d.toLocaleString(locale(lang), { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
}

const denName = (cfg: MtfInertiaSettings, lang: IndicatorLanguage) =>
  cfg.normalization === "atr" ? `ATR(${cfg.length})` : cfg.normalization === "stdev" ? (lang === "fr" ? `écart-type(${cfg.length})` : `std. dev.(${cfg.length})`) : lang === "fr" ? "1 % du prix" : "1 % of price";
const denUnit = (cfg: MtfInertiaSettings, lang: IndicatorLanguage) => (cfg.normalization === "atr" ? "ATR" : lang === "fr" ? "unité" : "unit");

/** Les étapes du calcul de l'inertie d'une UT. */
export function utSteps(u: MtfInertiaUtValue, cfg: MtfInertiaSettings, lang: IndicatorLanguage): string[] {
  const fr = lang === "fr";
  const l = mtfTfLabel(u.tf, lang);
  const d = u.d;
  if (!d || u.value === null)
    return [fr ? `Pas de valeur ${l} sur cette bougie : bougies ${l} pas encore chargées, ou moins de ${cfg.length} bougies.` : `No ${l} value on this candle: ${l} candles not loaded yet, or fewer than ${cfg.length} candles.`];
  const n = cfg.length;
  const pts = fr ? "pts" : "pts";
  const steps = [
    fr
      ? `Bougie ${l} retenue : celle du **${fmtDate(d.t, d.tfMs, lang)}** (${cfg.closedOnly ? "dernière clôturée" : "dernière commencée"}).`
      : `${l} candle used: **${fmtDate(d.t, d.tfMs, lang)}** (${cfg.closedOnly ? "last closed" : "last started"}).`,
    fr
      ? `Fenêtre : les ${n} dernières clôtures ${l}, de ${fmtPx(d.c0, lang)} à ${fmtPx(d.c1, lang)} (${fmtPx(d.c1 - d.c0, lang, true)} ${pts}).`
      : `Window: the last ${n} ${l} closes, from ${fmtPx(d.c0, lang)} to ${fmtPx(d.c1, lang)} (${fmtPx(d.c1 - d.c0, lang, true)} ${pts}).`,
    cfg.method === "roc"
      ? `ROC = (${fmtPx(d.c1, lang)} − ${fmtPx(d.c0, lang)}) ÷ ${n - 1} = **${fmtPx(d.slope, lang, true)} ${pts}/${fr ? "bougie" : "candle"}**`
      : fr
        ? `Pente de la droite de régression = **${fmtPx(d.slope, lang, true)} pts/bougie** (la droite tracée sur les prix).`
        : `Regression line slope = **${fmtPx(d.slope, lang, true)} pts/candle** (the line drawn on the price chart).`,
    `${denName(cfg, lang)} ${l} = **${fmtPx(d.den, lang)} ${pts}**${cfg.normalization === "atr" ? (fr ? " (la bande ± 1 ATR sur les prix)" : " (the ± 1 ATR band on the price chart)") : ""}`,
    fr
      ? `Pente normalisée r = ${fmtPx(d.slope, lang, true)} ÷ ${fmtPx(d.den, lang)} = **${fmtN(d.r, lang, 3)} ${denUnit(cfg, lang)}/bougie**`
      : `Normalized slope r = ${fmtPx(d.slope, lang, true)} ÷ ${fmtPx(d.den, lang)} = **${fmtN(d.r, lang, 3)} ${denUnit(cfg, lang)}/candle**`,
    `${fr ? "Inertie" : "Inertia"} = 100 × tanh(${fmtN(d.r, lang, 3)} ÷ ${fmtN(cfg.sensitivity, lang, 2, false)}) = **${fmtN(u.value, lang)}** → ${inertiaReading(u.value, lang)}`,
    d.prev !== null
      ? fr
        ? `Accélération = ${fmtN(u.value, lang)} − ${fmtN(d.prev, lang)} (${cfg.accelLength} bougies ${l} plus tôt) = **${fmtN(u.accel, lang)}** → ${accelReading(u.accel ?? 0, u.value, lang)}`
        : `Acceleration = ${fmtN(u.value, lang)} − ${fmtN(d.prev, lang)} (${cfg.accelLength} ${l} candles earlier) = **${fmtN(u.accel, lang)}** → ${accelReading(u.accel ?? 0, u.value, lang)}`
      : fr ? "Accélération : historique trop court." : "Acceleration: history too short.",
  ];
  return steps;
}

function accelReading(a: number, v: number, lang: IndicatorLanguage): string {
  const fr = lang === "fr";
  if (Math.abs(a) < 2) return fr ? "stable" : "steady";
  const same = Math.sign(a) === Math.sign(v) || v === 0;
  return same ? (fr ? "le mouvement s'amplifie" : "the move is building") : fr ? "le mouvement ralentit" : "the move is slowing";
}

const avail = (p: IndicatorMtfInertiaPoint) => p.uts.filter((u) => u.value !== null && u.weight > 0) as (MtfInertiaUtValue & { value: number })[];

export function scoreSteps(p: IndicatorMtfInertiaPoint, lang: IndicatorLanguage): string[] {
  const fr = lang === "fr";
  const a = avail(p);
  const w = a.reduce((s, u) => s + u.weight, 0);
  const sum = a.reduce((s, u) => s + u.weight * u.value, 0);
  return [
    ...a.map((u) => `${mtfTfLabel(u.tf, lang)} : ${fmtN(u.value, lang)} × ${fmtN(u.weight, lang, 2, false)} = ${fmtN(u.value * u.weight, lang)}`),
    ...p.uts.filter((u) => u.value === null).map((u) => `${mtfTfLabel(u.tf, lang)} : ${fr ? "pas de valeur, retirée" : "no value, left out"}`),
    `Score = ${fmtN(sum, lang)} ÷ ${fmtN(w, lang, 2, false)} = **${fmtN(p.score, lang)}** → ${inertiaReading(p.score, lang)}`,
  ];
}

export function accelSteps(p: IndicatorMtfInertiaPoint, lang: IndicatorLanguage): string[] {
  const fr = lang === "fr";
  const a = avail(p).filter((u) => u.accel !== null);
  const w = a.reduce((s, u) => s + u.weight, 0);
  const sum = a.reduce((s, u) => s + u.weight * (u.accel as number), 0);
  return [
    ...a.map((u) => `${mtfTfLabel(u.tf, lang)} : ${fmtN(u.accel, lang)} × ${fmtN(u.weight, lang, 2, false)}`),
    `${fr ? "Accélération" : "Acceleration"} = ${fmtN(sum, lang)} ÷ ${fmtN(w, lang, 2, false)} = **${fmtN(p.accel, lang)}** → ${accelReading(p.accel ?? 0, p.score, lang)}`,
  ];
}

export function syncSteps(p: IndicatorMtfInertiaPoint, cfg: MtfInertiaSettings, lang: IndicatorLanguage): string[] {
  const fr = lang === "fr";
  const dir = Math.sign(p.score);
  const a = avail(p);
  const total = a.reduce((s, u) => s + u.weight, 0);
  let counted = 0;
  const lines = p.uts.map((u) => {
    const l = `${mtfTfLabel(u.tf, lang)} ${fmtN(u.value, lang, 0)} (×${fmtN(u.weight, lang, 2, false)})`;
    if (u.value === null) return `${l} — ${fr ? "pas de valeur" : "no value"}`;
    if (dir !== 0 && Math.sign(u.value) === dir && Math.abs(u.value) >= cfg.strength) {
      counted += u.weight;
      return `${l} ✓ ${fr ? `même sens que le score, ≥ ${cfg.strength}` : `same direction as score, ≥ ${cfg.strength}`}`;
    }
    if (dir !== 0 && Math.sign(u.value) !== dir) return `${l} ✗ ${fr ? "sens opposé au score" : "against the score"}`;
    return `${l} ✗ ${fr ? `trop faible (< ${cfg.strength})` : `too weak (< ${cfg.strength})`}`;
  });
  const verdict = p.sync >= 99.5 ? (fr ? "toutes alignées : fond teinté sur les prix" : "all aligned: tinted price background") : p.sync >= cfg.sync ? (fr ? "synchronisé" : "synchronized") : fr ? "pas synchronisé" : "not synchronized";
  return [...lines, `${fr ? "Synchronisation" : "Sync"} = ${fmtN(counted, lang, 2, false)} ÷ ${fmtN(total, lang, 2, false)} = **${Math.round(p.sync)} %** (${fr ? "seuil" : "threshold"} ${cfg.sync} %) → ${verdict}`];
}

/** Les règles de la phase, évaluées dans l'ordre avec les chiffres ; la première vraie est marquée ✓, les suivantes ne sont pas lues. */
export function phaseSteps(p: IndicatorMtfInertiaPoint, cfg: MtfInertiaSettings, lang: IndicatorLanguage): string[] {
  const fr = lang === "fr";
  const a = avail(p);
  const half = Math.floor(a.length / 2);
  const small = a.slice(0, half).map((u) => mtfTfLabel(u.tf, lang)).join(", ") || "—";
  const large = a.slice(a.length - half).map((u) => mtfTfLabel(u.tf, lang)).join(", ") || "—";
  const dir = Math.sign(p.score);
  const along = (p.accel ?? 0) * dir;
  const tol = cfg.reversalAccel * ACCEL_TOLERANCE;
  const rules: { text: string; hit: boolean; phase: string }[] = [
    {
      text: fr
        ? `Petites UT (${small}) = ${fmtN(p.small, lang)}, grandes UT (${large}) = ${fmtN(p.large, lang)} : de sens opposés, chacune ≥ ${cfg.strength} ?`
        : `Small timeframes (${small}) = ${fmtN(p.small, lang)}, large (${large}) = ${fmtN(p.large, lang)}: opposite, each ≥ ${cfg.strength}?`,
      hit: p.phase === "reversal" && p.reason === "opposition",
      phase: mtfPhaseLabel("reversal", lang),
    },
    { text: `|score| = ${fmtN(Math.abs(p.score), lang, 1, false)} < ${cfg.stagnation} ?`, hit: p.phase === "stagnation", phase: mtfPhaseLabel("stagnation", lang) },
    {
      text: fr ? `Accélération dans le sens du score = ${fmtN(along, lang)} ≤ −${cfg.reversalAccel} ?` : `Acceleration along the score = ${fmtN(along, lang)} ≤ −${cfg.reversalAccel}?`,
      hit: p.phase === "reversal" && p.reason === "accel",
      phase: mtfPhaseLabel("reversal", lang),
    },
    {
      text: fr
        ? `Synchronisation ${Math.round(p.sync)} % ≥ ${cfg.sync} % et accélération ${fmtN(along, lang)} ≥ −${fmtN(tol, lang, 1, false)} ?`
        : `Sync ${Math.round(p.sync)} % ≥ ${cfg.sync} % and acceleration ${fmtN(along, lang)} ≥ −${fmtN(tol, lang, 1, false)}?`,
      hit: p.phase === "continuation",
      phase: mtfPhaseLabel("continuation", lang),
    },
    { text: fr ? "Sinon" : "Otherwise", hit: p.phase === "exhaustion", phase: mtfPhaseLabel("exhaustion", lang) },
  ];
  const out: string[] = [];
  let done = false;
  rules.forEach((r) => {
    if (done) {
      out.push(`${r.text} ${fr ? "(non évaluée)" : "(not evaluated)"}`);
      return;
    }
    if (r.hit) {
      out.push(`${r.text} ✓ → **${mtfPointPhaseLabel(p, lang)}**`);
      done = true;
    } else out.push(`${r.text} ✗`);
  });
  out.push(phaseDirStep(p, cfg, lang));
  return out;
}

/** Comment le sens de la phase est choisi, avec les chiffres de la bougie. */
export function phaseDirStep(p: IndicatorMtfInertiaPoint, cfg: MtfInertiaSettings, lang: IndicatorLanguage): string {
  const fr = lang === "fr";
  const word = (d: number) => (d > 0 ? (fr ? "haussier ▲" : "bullish ▲") : d < 0 ? (fr ? "baissier ▼" : "bearish ▼") : fr ? "sans sens" : "no direction");
  if (p.phase === "reversal") {
    return p.reason === "opposition"
      ? fr
        ? `Sens du retournement attendu = sens des petites UT (${fmtN(p.small, lang)}) → **${word(p.dir)}**.`
        : `Expected reversal direction = direction of the small timeframes (${fmtN(p.small, lang)}) → **${word(p.dir)}**.`
      : fr
        ? `Sens du retournement attendu = sens de l'accélération (${fmtN(p.accel, lang)}) → **${word(p.dir)}**.`
        : `Expected reversal direction = direction of the acceleration (${fmtN(p.accel, lang)}) → **${word(p.dir)}**.`;
  }
  if (p.phase === "stagnation") {
    const half = cfg.stagnation / 2;
    return fr
      ? `Biais : |score| = ${fmtN(Math.abs(p.score), lang, 1, false)} ${Math.abs(p.score) >= half ? "≥" : "<"} ${fmtN(half, lang, 1, false)} (moitié du seuil de stagnation) → ${p.dir ? `**biais ${word(p.dir).replace(/ [▲▼]/, "")}**` : "**pas de biais**"}.`
      : `Bias: |score| = ${fmtN(Math.abs(p.score), lang, 1, false)} ${Math.abs(p.score) >= half ? "≥" : "<"} ${fmtN(half, lang, 1, false)} (half the stagnation threshold) → ${p.dir ? `**${word(p.dir).replace(/ [▲▼]/, "")} bias**` : "**no bias**"}.`;
  }
  return fr
    ? `Sens = signe du score (${fmtN(p.score, lang)}) → **${word(p.dir)}**.`
    : `Direction = sign of the score (${fmtN(p.score, lang)}) → **${word(p.dir)}**.`;
}

export type { MtfInertiaTimeframe };
