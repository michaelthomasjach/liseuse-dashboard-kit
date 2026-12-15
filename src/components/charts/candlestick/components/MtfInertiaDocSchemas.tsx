import { uiText } from "../uiText";
import { emaSmooth, inertiaFromNormalized, monotoneInterpolate, mtfNestScale, regressionSlope } from "../mtfInertia";

/*
 * Schémas de la page d'aide de l'« Inertie multi-UT » (illustrations `mtfi-regression`, `mtfi-tanh`, `mtfi-carry`,
 * `mtfi-nest-shift`, `mtfi-phase`). En SVG, aux couleurs du thème (jour, nuit, e-ink) : ils suivent la surface sans
 * image de nuit à part. Larges (viewBox de 960 de large) : ils prennent toute la largeur de la colonne de texte.
 * Les chiffres viennent des fonctions du calcul (`regressionSlope`, `inertiaFromNormalized`, `monotoneInterpolate`,
 * `emaSmooth`, `mtfNestScale`), pour rester ceux du texte de l'aide.
 */

const T = "var(--lq-color-text, currentColor)";
const M = "var(--lq-color-text-muted, #888)";
const GRID = "var(--lq-color-border-subtle, rgba(128,128,128,0.35))";
const BOX = "var(--lq-color-hover, rgba(128,128,128,0.1))";
const UP = "var(--lq-color-up, #089981)";
const DOWN = "var(--lq-color-down, #f23645)";
/** Couleurs par défaut des UT dans le panneau (mtfInertia.ts, TF_COLORS) ; la 1J est neutre (couleur du texte). */
const C1H = "#30a46c";
const C4H = "#e5484d";
const C5M = "#f76b15";

const svgStyle = { fontFamily: "inherit", fontSize: 13, display: "block" } as const;
const dec = (v: number, digits = 1) => v.toFixed(digits).replace(".", uiText(",", ".", ","));
const signed = (v: number, digits = 1) => (v > 0 ? "+" : v < 0 ? "−" : "") + dec(Math.abs(v), digits);
const thousands = (v: number) => {
  const s = String(Math.round(v));
  return s.replace(/\B(?=(\d{3})+(?!\d))/g, uiText(" ", ",", " "));
};
const path = (pts: [number, number][]) =>
  pts.filter(([, y]) => Number.isFinite(y)).map(([x, y], k) => `${k ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");

/** Les 14 clôtures 1H de l'exemple de l'aide (pente de régression +12,4 points par bougie). */
export const MTFI_DOC_CLOSES = [18537, 18564, 18557, 18585, 18580, 18606, 18601, 18635, 18635, 18664, 18655, 18679, 18682, 18708];
export const MTFI_DOC_ATR = 48.2;

/** 1. Une UT : les 14 clôtures, la droite de régression, la bande ± 1 ATR, puis r. */
export function MtfiRegressionSchema() {
  const closes = MTFI_DOC_CLOSES;
  const n = closes.length;
  const slope = regressionSlope(closes, n - 1, n);
  const mean = closes.reduce((s, v) => s + v, 0) / n;
  const y0 = mean - (slope * (n - 1)) / 2;
  const y1 = mean + (slope * (n - 1)) / 2;
  const atr = MTFI_DOC_ATR;
  const r = Math.round(slope * 10) / 10 / atr; // comme le texte : 12,4 ÷ 48,2
  const x0 = 78;
  const x1 = 530;
  const px = (k: number) => x0 + (k / (n - 1)) * (x1 - x0);
  const pmin = 18480;
  const pmax = 18770;
  const py = (v: number) => 270 - ((v - pmin) / (pmax - pmin)) * 230;
  const ticks = [18500, 18550, 18600, 18650, 18700, 18750];
  const tx = 630;
  return (
    <svg viewBox="0 0 960 310" width="100%" role="img" aria-label={uiText("Pente de régression des 14 clôtures 1H et bande d'un ATR", "Regression slope of the 14 one-hour closes and one-ATR band", "Pendiente de regresión de los 14 cierres 1H y banda de un ATR")} style={svgStyle}>
      <text x={x0} y={22} fill={T} fontWeight={600}>{uiText("Les 14 dernières clôtures 1H et leur droite de régression", "The last 14 one-hour closes and their regression line", "Los 14 últimos cierres 1H y su recta de regresión")}</text>
      {ticks.map((v) => (
        <g key={v}>
          <line x1={x0} x2={x1} y1={py(v)} y2={py(v)} stroke={GRID} />
          <text x={x0 - 8} y={py(v) + 4} fill={M} textAnchor="end" fontSize={11}>{thousands(v)}</text>
        </g>
      ))}
      <polygon points={`${px(0)},${py(y0 + atr)} ${px(n - 1)},${py(y1 + atr)} ${px(n - 1)},${py(y1 - atr)} ${px(0)},${py(y0 - atr)}`} fill={C1H} opacity={0.12} />
      <line x1={px(0)} y1={py(y0 + atr)} x2={px(n - 1)} y2={py(y1 + atr)} stroke={C1H} strokeDasharray="4 4" opacity={0.7} />
      <line x1={px(0)} y1={py(y0 - atr)} x2={px(n - 1)} y2={py(y1 - atr)} stroke={C1H} strokeDasharray="4 4" opacity={0.7} />
      <path d={path(closes.map((v, k) => [px(k), py(v)]))} fill="none" stroke={M} strokeWidth={1.2} />
      {closes.map((v, k) => (
        <g key={k}>
          <circle cx={px(k)} cy={py(v)} r={3} fill={T} />
          <text x={px(k)} y={290} fill={M} textAnchor="middle" fontSize={11}>{k + 1}</text>
        </g>
      ))}
      <line x1={px(0)} y1={py(y0)} x2={px(n - 1)} y2={py(y1)} stroke={C1H} strokeWidth={2.5} />
      <text x={px(0) - 4} y={py(closes[0]) + 18} fill={T} fontSize={11}>{thousands(closes[0])}</text>
      <text x={px(n - 1) - 4} y={py(closes[n - 1]) - 10} fill={T} fontSize={11} textAnchor="end">{thousands(closes[n - 1])}</text>
      {/* Triangle de pente : 13 bougies → +161 points. */}
      <line x1={px(0)} y1={py(y0) + 34} x2={px(n - 1)} y2={py(y0) + 34} stroke={M} strokeDasharray="2 3" />
      <line x1={px(n - 1) + 14} y1={py(y0)} x2={px(n - 1) + 14} y2={py(y1)} stroke={T} />
      <text x={px(n - 1) + 20} y={(py(y0) + py(y1)) / 2 + 4} fill={T} fontSize={12}>+{dec(slope * (n - 1))}</text>
      {/* Un ATR, de la droite au bord de la bande. */}
      <line x1={px(3)} y1={py(y0 + slope * 3)} x2={px(3)} y2={py(y0 + slope * 3 + atr)} stroke={C1H} strokeWidth={1.5} />
      <text x={px(3) + 6} y={py(y0 + slope * 3 + atr / 2) + 4} fill={C1H} fontSize={12} fontWeight={600}>{uiText("1 ATR", "1 ATR", "1 ATR")}</text>
      <text x={x0} y={306} fill={M} fontSize={11}>{uiText("bougies 1H, de la plus ancienne (1) à la dernière clôturée (14)", "one-hour candles, from the oldest (1) to the last closed one (14)", "velas 1H, de la más antigua (1) a la última cerrada (14)")}</text>

      <text x={tx} y={22} fill={T} fontWeight={600}>{uiText("Ce que l'on mesure", "What is measured", "Lo que se mide")}</text>
      <text x={tx} y={52} fill={M}>{uiText("moyenne des 14 clôtures", "mean of the 14 closes", "media de los 14 cierres")}</text>
      <text x={tx + 310} y={52} fill={T} textAnchor="end">{thousands(Math.floor(mean))}{dec(mean - Math.floor(mean)).slice(1)}</text>
      <text x={tx} y={78} fill={M}>{uiText("droite : de la bougie 1 à la 14", "line: from candle 1 to 14", "recta: de la vela 1 a la 14")}</text>
      <text x={tx + 310} y={78} fill={T} textAnchor="end">{thousands(Math.floor(y0))}{dec(y0 - Math.floor(y0)).slice(1)} → {thousands(Math.floor(y1))}{dec(y1 - Math.floor(y1)).slice(1)}</text>
      <text x={tx} y={104} fill={M}>{uiText("montée sur 13 intervalles", "rise over 13 intervals", "subida en 13 intervalos")}</text>
      <text x={tx + 310} y={104} fill={T} textAnchor="end">+{dec(slope * (n - 1))} pts</text>
      <text x={tx} y={130} fill={C1H} fontWeight={700}>{uiText("pente (÷ 13)", "slope (÷ 13)", "pendiente (÷ 13)")}</text>
      <text x={tx + 310} y={130} fill={C1H} fontWeight={700} textAnchor="end">+{dec(slope)} {uiText("pts / bougie", "pts / candle", "pts / vela")}</text>
      <text x={tx} y={164} fill={M}>{uiText("ATR(14) de la même UT (1H)", "ATR(14) of the same timeframe (1H)", "ATR(14) de la misma UT (1H)")}</text>
      <text x={tx + 310} y={164} fill={T} textAnchor="end">{dec(atr)} pts</text>
      <rect x={tx - 8} y={184} width={326} height={34} rx={8} fill={BOX} />
      <text x={tx} y={206} fill={T} fontWeight={700}>r = {dec(slope)} ÷ {dec(atr)}</text>
      <text x={tx + 310} y={206} fill={T} fontWeight={700} textAnchor="end">= {dec(r, 3)}</text>
      <text x={tx} y={244} fill={M}>{uiText("la droite monte d'environ un quart d'ATR", "the line rises by about a quarter of an ATR", "la recta sube cerca de un cuarto de ATR")}</text>
      <text x={tx} y={262} fill={M}>{uiText("à chaque bougie 1H : un nombre sans unité,", "per one-hour candle: a unitless number,", "por vela 1H: un número sin unidad,")}</text>
      <text x={tx} y={280} fill={M}>{uiText("comparable d'un symbole et d'une UT à l'autre", "comparable across symbols and timeframes", "comparable entre símbolos y UT")}</text>
    </svg>
  );
}

/** 2. La courbe 100 × tanh(r / 0,3) : de la pente normalisée à l'inertie, avec la sensibilité et le seuil de force. */
export function MtfiTanhSchema() {
  const s = 0.3;
  const x0 = 70;
  const x1 = 560;
  const rmax = 0.9;
  const px = (r: number) => x0 + ((r + rmax) / (2 * rmax)) * (x1 - x0);
  const py = (v: number) => 150 - v * 1.15;
  const curve = Array.from({ length: 181 }, (_, k) => {
    const r = -rmax + (k / 180) * 2 * rmax;
    return [px(r), py(inertiaFromNormalized(r, s))] as [number, number];
  });
  const linear = [[px(-s), py(-100)], [px(s), py(100)]] as [number, number][];
  const marks = [
    { r: 0.15, label: uiText("0,15 → 46", "0.15 → 46", "0,15 → 46") },
    { r: 0.3, label: uiText("0,3 (sensibilité) → 76", "0.3 (sensitivity) → 76", "0,3 (sensibilidad) → 76") },
  ];
  const ex = 12.4 / MTFI_DOC_ATR;
  const exV = inertiaFromNormalized(ex, s);
  const rows = [0.05, 0.1, 0.15, 0.2, ex, 0.3, 0.45, 0.6, 0.9];
  const tx = 620;
  return (
    <svg viewBox="0 0 960 312" width="100%" role="img" aria-label={uiText("Courbe de l'inertie selon la pente normalisée", "Inertia as a function of the normalized slope", "Inercia según la pendiente normalizada")} style={svgStyle}>
      <text x={x0} y={18} fill={T} fontWeight={600}>{uiText("inertie = 100 × tanh(r ÷ 0,3)", "inertia = 100 × tanh(r ÷ 0.3)", "inercia = 100 × tanh(r ÷ 0,3)")}</text>
      {[100, 25, 0, -25, -100].map((v) => (
        <g key={v}>
          <line x1={x0} x2={x1} y1={py(v)} y2={py(v)} stroke={v === 0 ? M : GRID} strokeDasharray={Math.abs(v) === 25 ? "4 4" : undefined} />
          <text x={x0 - 8} y={py(v) + 4} fill={M} textAnchor="end" fontSize={11}>{v > 0 ? `+${v}` : v < 0 ? `−${-v}` : "0"}</text>
        </g>
      ))}
      <text x={x1} y={py(25) - 5} fill={M} fontSize={11} textAnchor="end">{uiText("seuil de force +25", "strength threshold +25", "umbral de fuerza +25")}</text>
      <text x={x1} y={py(-25) + 14} fill={M} fontSize={11} textAnchor="end">−25</text>
      {[-0.9, -0.6, -0.3, 0, 0.3, 0.6, 0.9].map((r) => (
        <text key={r} x={px(r)} y={py(-100) + 18} fill={M} textAnchor="middle" fontSize={11}>{r > 0 ? `+${dec(r)}` : r < 0 ? `−${dec(-r)}` : "0"}</text>
      ))}
      <text x={x1} y={py(-100) + 34} fill={M} textAnchor="end" fontSize={11}>{uiText("r : pente en ATR par bougie", "r: slope in ATR per candle", "r: pendiente en ATR por vela")}</text>
      <path d={path(linear)} fill="none" stroke={M} strokeDasharray="2 4" />
      <text x={px(0.12)} y={py(96)} fill={M} fontSize={11} textAnchor="end">{uiText("sans tanh : 100 × r ÷ 0,3", "without tanh: 100 × r ÷ 0.3", "sin tanh: 100 × r ÷ 0,3")}</text>
      <path d={path(curve)} fill="none" stroke={T} strokeWidth={2.2} />
      {marks.map((m) => {
        const v = inertiaFromNormalized(m.r, s);
        return (
          <g key={m.r}>
            <line x1={px(m.r)} x2={px(m.r)} y1={py(0)} y2={py(v)} stroke={M} strokeDasharray="2 3" />
            <line x1={px(0)} x2={px(m.r)} y1={py(v)} y2={py(v)} stroke={M} strokeDasharray="2 3" />
            <circle cx={px(m.r)} cy={py(v)} r={3.5} fill={T} />
            <text x={px(m.r) + 10} y={py(v) + 16} fill={T} fontSize={12}>{m.label}</text>
          </g>
        );
      })}
      <circle cx={px(ex)} cy={py(exV)} r={5} fill={C1H} />
      <text x={px(ex) - 10} y={py(exV) + 4} fill={C1H} fontSize={12} fontWeight={700} textAnchor="end">{uiText("1H : 0,257 → +69,5", "1H: 0.257 → +69.5", "1H: 0,257 → +69,5")}</text>

      <text x={tx} y={18} fill={T} fontWeight={600}>{uiText("Quelques valeurs (sensibilité 0,3)", "A few values (sensitivity 0.3)", "Algunos valores (sensibilidad 0,3)")}</text>
      <text x={tx} y={44} fill={M} fontSize={12}>{uiText("r (ATR / bougie)", "r (ATR / candle)", "r (ATR / vela)")}</text>
      <text x={tx + 300} y={44} fill={M} fontSize={12} textAnchor="end">{uiText("inertie", "inertia", "inercia")}</text>
      {rows.map((r, k) => {
        const v = inertiaFromNormalized(r, s);
        const hl = r === ex;
        return (
          <g key={r}>
            {hl && <rect x={tx - 8} y={52 + k * 24} width={316} height={22} rx={6} fill={BOX} />}
            <text x={tx} y={68 + k * 24} fill={hl ? C1H : T} fontWeight={hl ? 700 : 400}>{dec(r, r === ex ? 3 : 2)}</text>
            <text x={tx + 300} y={68 + k * 24} fill={hl ? C1H : T} fontWeight={hl ? 700 : 400} textAnchor="end">+{dec(v)}</text>
          </g>
        );
      })}
      <text x={tx} y={292} fill={M} fontSize={12}>{uiText("Au-delà de 0,6 ATR par bougie, tout se vaut : ±100 au plus.", "Beyond 0.6 ATR per candle it all looks alike: ±100 at most.", "Más allá de 0,6 ATR por vela todo se parece: ±100 como máximo.")}</text>
    </svg>
  );
}

/** 3. Report d'une UT sur les bougies du graphique : 4H sur un graphique 30 min (marches et courbe continue), 5m sur
 *  un graphique 15 min (valeur en dents de scie et moyenne exponentielle de 3 bougies). */
export function MtfiCarrySchema() {
  // À gauche : 24 bougies de 30 min, de 04 h 00 à 16 h 00 ; clôtures 4H à 04 h (+12), 08 h (+20), 12 h (+35), 16 h (+52).
  const n = 24;
  const lx0 = 50;
  const lx1 = 450;
  const lpx = (i: number) => lx0 + (i / n) * (lx1 - lx0); // bord gauche de la bougie i (i = 0 : 04 h 00)
  const py = (v: number) => 250 - v * 3;
  const closes4h = [
    { end: 0, v: 12, label: "04:00" },
    { end: 8, v: 20, label: "08:00" },
    { end: 16, v: 35, label: "12:00" },
    { end: 24, v: 52, label: "16:00" },
  ];
  // Valeur sur la bougie i : la dernière 4H finie à la FIN de la bougie i (i + 1 bougies de 30 min après 04 h).
  const step = Array.from({ length: n }, (_, i) => [...closes4h].reverse().find((c) => c.end <= i + 1)!.v);
  // Courbe tracée : points aux clôtures 4H (indice fractionnaire = fin de bougie), courbe monotone, évaluée finement.
  const xs = closes4h.map((c) => c.end - 1);
  const ys = closes4h.map((c) => c.v);
  const at = Array.from({ length: 4 * n + 1 }, (_, k) => k / 4 - 1);
  const smooth = monotoneInterpolate(xs, ys, at);
  const barEnd = (i: number) => lpx(i + 1);
  // À droite : 12 bougies de 15 min ; valeur 5m en fin de bougie, en dents de scie, puis EMA 3.
  const raw = [40, 62, 18, 55, 30, 70, 25, 48, 60, 22, 52, 34];
  const ema = emaSmooth(raw, 3);
  const rx0 = 540;
  const rx1 = 920;
  const rpx = (i: number) => rx0 + ((i + 0.5) / raw.length) * (rx1 - rx0);
  return (
    <svg viewBox="0 0 960 320" width="100%" role="img" aria-label={uiText("Report d'une unité de temps sur les bougies du graphique", "Carrying a timeframe onto the chart's candles", "Traslado de una UT a las velas del gráfico")} style={svgStyle}>
      <text x={lx0} y={20} fill={T} fontWeight={600}>{uiText("UT plus longue : la 4H sur un graphique 30 min", "Longer timeframe: 4H on a 30-min chart", "UT más larga: la 4H en un gráfico de 30 min")}</text>
      {[0, 25, 50].map((v) => (
        <g key={v}>
          <line x1={lx0} x2={lx1} y1={py(v)} y2={py(v)} stroke={GRID} strokeDasharray={v === 25 ? "4 4" : undefined} />
          <text x={lx0 - 6} y={py(v) + 4} fill={M} fontSize={11} textAnchor="end">{v ? `+${v}` : 0}</text>
        </g>
      ))}
      {closes4h.map((c) => (
        <g key={c.label}>
          <line x1={lpx(c.end)} x2={lpx(c.end)} y1={60} y2={py(0)} stroke={GRID} />
          <text x={lpx(c.end)} y={py(0) + 18} fill={M} fontSize={11} textAnchor="middle">{c.label}</text>
        </g>
      ))}
      {step.map((v, i) => (
        <rect key={i} x={lpx(i) + 1.5} y={py(v)} width={lpx(1) - lpx(0) - 3} height={py(0) - py(v)} fill={C4H} opacity={0.16} />
      ))}
      <path d={path(step.flatMap((v, i) => [[lpx(i), py(v)], [lpx(i + 1), py(v)]] as [number, number][]))} fill="none" stroke={C4H} strokeWidth={1.2} strokeDasharray="3 2" />
      <path d={path(at.map((x, k) => [barEnd(0) + x * (lpx(1) - lpx(0)), py(smooth[k])]))} fill="none" stroke={C4H} strokeWidth={2.5} />
      {closes4h.map((c) => (
        <g key={c.label}>
          <circle cx={lpx(c.end)} cy={py(c.v)} r={4} fill={C4H} />
          <text x={lpx(c.end) + 6} y={py(c.v) - 6} fill={C4H} fontSize={12} fontWeight={600}>+{c.v}</text>
        </g>
      ))}
      <rect x={lpx(15)} y={64} width={lpx(16) - lpx(15)} height={py(0) - 64} fill={T} opacity={0.08} />
      <text x={lpx(15) - 4} y={78} fill={T} fontSize={11} textAnchor="end">{uiText("bougie 11:30–12:00 :", "candle 11:30–12:00:", "vela 11:30–12:00:")}</text>
      <text x={lpx(15) - 4} y={93} fill={T} fontSize={11} textAnchor="end">{uiText("la 4H 08–12 est finie → +35", "the 08–12 4H is closed → +35", "la 4H 08–12 está cerrada → +35")}</text>
      <line x1={lx0} x2={lx0 + 22} y1={290} y2={290} stroke={C4H} strokeWidth={1.2} strokeDasharray="3 2" />
      <text x={lx0 + 28} y={294} fill={T} fontSize={12}>{uiText("valeur de chaque bougie (légende, score, phase)", "value on each candle (legend, score, phase)", "valor en cada vela (leyenda, puntuación, fase)")}</text>
      <line x1={lx0} x2={lx0 + 22} y1={310} y2={310} stroke={C4H} strokeWidth={2.5} />
      <text x={lx0 + 28} y={314} fill={T} fontSize={12}>{uiText("courbe tracée : passe par chaque clôture 4H", "drawn curve: goes through each 4H close", "curva trazada: pasa por cada cierre 4H")}</text>

      <text x={rx0} y={20} fill={T} fontWeight={600}>{uiText("UT plus courte : la 5m sur un graphique 15 min", "Shorter timeframe: 5m on a 15-min chart", "UT más corta: la 5m en un gráfico de 15 min")}</text>
      {[0, 25, 50].map((v) => (
        <g key={v}>
          <line x1={rx0} x2={rx1} y1={py(v)} y2={py(v)} stroke={GRID} strokeDasharray={v === 25 ? "4 4" : undefined} />
          <text x={rx0 - 6} y={py(v) + 4} fill={M} fontSize={11} textAnchor="end">{v ? `+${v}` : 0}</text>
        </g>
      ))}
      <path d={path(raw.map((v, i) => [rpx(i), py(v)]))} fill="none" stroke={C5M} strokeWidth={1} opacity={0.55} />
      {raw.map((v, i) => (
        <circle key={i} cx={rpx(i)} cy={py(v)} r={2.5} fill={C5M} opacity={0.6} />
      ))}
      <path d={path(ema.map((v, i) => [rpx(i), py(v)]))} fill="none" stroke={C5M} strokeWidth={2.5} />
      {raw.slice(0, 3).map((v, i) => (
        <text key={i} x={rpx(i)} y={py(v) - 8} fill={C5M} fontSize={11} textAnchor="middle">{v}</text>
      ))}
      <text x={rpx(2) + 10} y={py(ema[2]) + 16} fill={C5M} fontSize={11} fontWeight={600}>{dec(ema[2])}</text>
      <text x={rpx(0)} y={py(0) + 18} fill={M} fontSize={11}>{uiText("une valeur par bougie 15 min (la dernière 5m finie)", "one value per 15-min candle (the last closed 5m)", "un valor por vela de 15 min (la última 5m cerrada)")}</text>
      <circle cx={rx0 + 6} cy={290} r={2.5} fill={C5M} opacity={0.6} />
      <text x={rx0 + 18} y={294} fill={T} fontSize={12}>{uiText("valeur brute : saute d'une bougie à l'autre", "raw value: jumps from one candle to the next", "valor bruto: salta de una vela a otra")}</text>
      <line x1={rx0} x2={rx0 + 12} y1={310} y2={310} stroke={C5M} strokeWidth={2.5} />
      <text x={rx0 + 18} y={314} fill={T} fontSize={12}>{uiText("tracé imbriqué : EMA 3, l = l₋₁ + 0,5 × (v − l₋₁)", "nested drawing: EMA 3, l = l₋₁ + 0.5 × (v − l₋₁)", "trazado anidado: EMA 3, l = l₋₁ + 0,5 × (v − l₋₁)")}</text>
    </svg>
  );
}

/** 4. Effet de bord de l'affichage imbriqué : la 1J baisse de +40 à +10, la 4H (−20) et la 1H (+60) ne bougent pas ;
 *  en imbriqué, leurs courbes descendent quand même (de 0,7 × 30 = 21 points), en absolu elles restent à plat. */
export function MtfiNestShiftSchema() {
  const n = 40;
  const d = Array.from({ length: n }, (_, k) => {
    const u = Math.min(1, Math.max(0, (k - 14) / 10));
    return 40 - 30 * (u * u * (3 - 2 * u));
  });
  const h4 = d.map(() => -20);
  const h1 = d.map(() => 60);
  const s1 = mtfNestScale(1);
  const s2 = mtfNestScale(2);
  const p4 = d.map((v, k) => v + s1 * (h4[k] - v));
  const p1 = p4.map((v, k) => v + s2 * (h1[k] - h4[k]));
  const panel = (x0: number, title: string, curves: { vals: number[]; c: string; w: number; tag: string }[], labels: boolean) => {
    const x1 = x0 + 400;
    const px = (k: number) => x0 + (k / (n - 1)) * (x1 - x0);
    const py = (v: number) => 160 - v * 1.6;
    return (
      <g>
        <text x={x0} y={20} fill={T} fontWeight={600}>{title}</text>
        {[60, 0, -20].map((v) => (
          <g key={v}>
            <line x1={x0} x2={x1} y1={py(v)} y2={py(v)} stroke={GRID} strokeDasharray={v ? "3 3" : undefined} />
            <text x={x0 - 6} y={py(v) + 4} fill={M} fontSize={11} textAnchor="end">{v > 0 ? `+${v}` : v < 0 ? `−${-v}` : 0}</text>
          </g>
        ))}
        <rect x={px(14)} y={36} width={px(24) - px(14)} height={230} fill={T} opacity={0.05} />
        {curves.map((c) => (
          <g key={c.tag}>
            <path d={path(c.vals.map((v, k) => [px(k), py(v)]))} fill="none" stroke={c.c} strokeWidth={c.w} />
            <text x={x1 + 6} y={py(c.vals[n - 1]) + 4} fill={c.c} fontSize={12} fontWeight={600}>{c.tag}{labels ? ` ${num(c.vals[n - 1])}` : ""}</text>
            {labels && (
              <>
                <text x={px(1) + (c.tag === "1H" ? 62 : 0)} y={py(c.vals[0]) + (c.tag === "4H" ? 16 : -8)} fill={c.c} fontSize={11}>{c.tag} {num(c.vals[0])}</text>
              </>
            )}
          </g>
        ))}
      </g>
    );
  };
  const d1 = uiText("1J", "1D", "1D");
  const num = (v: number) => signed(v, Number.isInteger(Math.round(v * 10) / 10) ? 0 : 1);
  return (
    <svg viewBox="0 0 960 276" width="100%" role="img" aria-label={uiText("Quand la 1J bouge, les courbes imbriquées bougent avec elle", "When the 1D moves, the nested curves move with it", "Cuando la 1D se mueve, las curvas anidadas se mueven con ella")} style={svgStyle}>
      {panel(40, uiText("Imbriqué : la 4H et la 1H suivent la 1J", "Nested: 4H and 1H follow the 1D", "Anidado: la 4H y la 1H siguen a la 1D"), [
        { vals: d, c: T, w: 3.5, tag: d1 },
        { vals: p4, c: C4H, w: 2.25, tag: "4H" },
        { vals: p1, c: C1H, w: 1.2, tag: "1H" },
      ], true)}
      {panel(520, uiText("Absolu : chaque UT à sa propre inertie", "Absolute: each timeframe at its own inertia", "Absoluto: cada UT en su propia inercia"), [
        { vals: d, c: T, w: 3.5, tag: d1 },
        { vals: h4, c: C4H, w: 2.25, tag: "4H" },
        { vals: h1, c: C1H, w: 1.2, tag: "1H" },
      ], false)}
    </svg>
  );
}

/** 5. Les règles de la phase, dans l'ordre : la première vraie décide. */
export function MtfiPhaseSchema() {
  const rows = [
    {
      q: uiText("1. Petites et grandes UT de sens opposés, chacune |moyenne| ≥ 25 ?", "1. Small and large timeframes opposed, each |average| ≥ 25?", "1. UT pequeñas y grandes opuestas, cada una |media| ≥ 25?"),
      ex: uiText("exemple : petites +58,5, grandes +35,5 → même sens, non", "example: small +58.5, large +35.5 → same way, no", "ejemplo: pequeñas +58,5, grandes +35,5 → mismo sentido, no"),
      yes: uiText("Retournement possible", "Possible reversal", "Posible giro"),
      dir: uiText("dans le sens des petites UT", "in the small timeframes' direction", "en el sentido de las UT pequeñas"),
      c: M,
    },
    {
      q: uiText("2. |score| < 15 (seuil de stagnation) ?", "2. |score| < 15 (stagnation threshold)?", "2. |puntuación| < 15 (umbral de estancamiento)?"),
      ex: uiText("exemple : |+48,4| < 15 → non", "example: |+48.4| < 15 → no", "ejemplo: |+48,4| < 15 → no"),
      yes: uiText("Stagnation", "Stagnation", "Estancamiento"),
      dir: uiText("biais si |score| ≥ 7,5", "bias if |score| ≥ 7.5", "sesgo si |puntuación| ≥ 7,5"),
      c: M,
    },
    {
      q: uiText("3. Accélération × signe du score ≤ −20 ?", "3. Acceleration × sign of score ≤ −20?", "3. Aceleración × signo de la puntuación ≤ −20?"),
      ex: uiText("exemple : +4,0 × 1 = +4,0 ≤ −20 → non", "example: +4.0 × 1 = +4.0 ≤ −20 → no", "ejemplo: +4,0 × 1 = +4,0 ≤ −20 → no"),
      yes: uiText("Retournement possible", "Possible reversal", "Posible giro"),
      dir: uiText("dans le sens de l'accélération", "in the acceleration's direction", "en el sentido de la aceleración"),
      c: M,
    },
    {
      q: uiText("4. Synchronisation ≥ 60 % et accélération × signe du score ≥ −2 ?", "4. Sync ≥ 60 % and acceleration × sign of score ≥ −2?", "4. Sincronización ≥ 60 % y aceleración × signo ≥ −2?"),
      ex: uiText("exemple : 100 % ≥ 60 % et +4,0 ≥ −2 → oui", "example: 100 % ≥ 60 % and +4.0 ≥ −2 → yes", "ejemplo: 100 % ≥ 60 % y +4,0 ≥ −2 → sí"),
      yes: uiText("Continuation", "Continuation", "Continuación"),
      dir: uiText("dans le sens du score", "in the score's direction", "en el sentido de la puntuación"),
      c: UP,
    },
  ];
  const h = 62;
  const qx = 20;
  const qw = 560;
  const rx = 660;
  const rw = 280;
  const yes = uiText("oui", "yes", "sí");
  const no = uiText("non", "no", "no");
  return (
    <svg viewBox="0 0 960 330" width="100%" role="img" aria-label={uiText("Les règles de la phase, dans l'ordre", "The phase rules, in order", "Las reglas de la fase, en orden")} style={svgStyle}>
      {rows.map((r, k) => {
        const y = 10 + k * h;
        return (
          <g key={k}>
            <rect x={qx} y={y} width={qw} height={46} rx={8} fill={BOX} />
            <text x={qx + 12} y={y + 19} fill={T} fontWeight={600}>{r.q}</text>
            <text x={qx + 12} y={y + 37} fill={M} fontSize={12}>{r.ex}</text>
            <line x1={qx + qw} x2={rx - 4} y1={y + 23} y2={y + 23} stroke={M} />
            <path d={`M${rx - 10},${y + 18} L${rx - 3},${y + 23} L${rx - 10},${y + 28}`} fill="none" stroke={M} />
            <text x={(qx + qw + rx) / 2} y={y + 17} fill={M} fontSize={11} textAnchor="middle">{yes}</text>
            <rect x={rx} y={y + 3} width={rw} height={40} rx={20} fill={k === 3 ? `color-mix(in srgb, ${UP} 18%, transparent)` : k === 1 ? BOX : `color-mix(in srgb, ${DOWN} 12%, transparent)`} />
            <text x={rx + rw / 2} y={y + 20} fill={k === 3 ? UP : T} fontWeight={700} textAnchor="middle">{r.yes}</text>
            <text x={rx + rw / 2} y={y + 36} fill={M} fontSize={11} textAnchor="middle">{r.dir}</text>
            <line x1={qx + 40} x2={qx + 40} y1={y + 46} y2={y + h} stroke={M} />
            <text x={qx + 48} y={y + 57} fill={M} fontSize={11}>{no}</text>
          </g>
        );
      })}
      <rect x={qx} y={10 + 4 * h} width={qw} height={46} rx={8} fill={BOX} />
      <text x={qx + 12} y={10 + 4 * h + 28} fill={T} fontWeight={600}>{uiText("5. Sinon : même sens, mais l'élan faiblit ou les UT ne suivent plus", "5. Otherwise: same way, but momentum fades or timeframes stop following", "5. Si no: mismo sentido, pero el impulso se debilita")}</text>
      <line x1={qx + qw} x2={rx - 4} y1={10 + 4 * h + 23} y2={10 + 4 * h + 23} stroke={M} />
      <path d={`M${rx - 10},${10 + 4 * h + 18} L${rx - 3},${10 + 4 * h + 23} L${rx - 10},${10 + 4 * h + 28}`} fill="none" stroke={M} />
      <rect x={rx} y={10 + 4 * h + 3} width={rw} height={40} rx={20} fill={BOX} />
      <text x={rx + rw / 2} y={10 + 4 * h + 20} fill={T} fontWeight={700} textAnchor="middle">{uiText("Essoufflement", "Exhaustion", "Agotamiento")}</text>
      <text x={rx + rw / 2} y={10 + 4 * h + 36} fill={M} fontSize={11} textAnchor="middle">{uiText("dans le sens du score", "in the score's direction", "en el sentido de la puntuación")}</text>
    </svg>
  );
}
