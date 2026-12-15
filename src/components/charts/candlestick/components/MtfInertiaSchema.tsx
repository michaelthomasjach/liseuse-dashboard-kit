import { uiText } from "../uiText";

/**
 * Mini-schéma de l'aide de l'« Inertie multi-UT » (illustration `mtfi-schema`) : 1. par UT, la droite de régression des
 * N clôtures et la bande ± 1 ATR ; 2. pente ÷ ATR puis 100 × tanh ; 3. les UT réunies en score, synchronisation et
 * phase. Mêmes chiffres que l'exemple du texte. En SVG, aux couleurs du thème (jour, nuit, e-ink).
 */
export function MtfInertiaSchema() {
  const t = "var(--lq-color-text, currentColor)";
  const m = "var(--lq-color-text-muted, #888)";
  const a = "#30a46c"; // couleur de la courbe 1H dans le panneau (palette par défaut, mtfInertia.ts)
  const up = "var(--lq-color-up, #089981)";
  // Clôtures 1H de l'exemple (14 points, en hausse irrégulière) et droite de régression.
  const closes = [40, 52, 47, 63, 58, 70, 66, 82, 77, 95, 90, 104, 110, 118];
  const px = (k: number) => 18 + k * 14;
  const py = (v: number) => 170 - v;
  const n = closes.length;
  const mean = closes.reduce((s, v) => s + v, 0) / n;
  const xm = (n - 1) / 2;
  const slope = closes.reduce((s, v, k) => s + (k - xm) * (v - mean), 0) / closes.reduce((s, _, k) => s + (k - xm) ** 2, 0);
  const y0 = mean - slope * xm;
  const y1 = mean + slope * xm;
  const band = 22;
  const bars = [
    { tf: "5m", v: 62, c: "#f76b15" },
    { tf: "15m", v: 55, c: "#3e8ed0" },
    { tf: "1H", v: 69.5, c: a },
    { tf: "4H", v: 40, c: "#e5484d" },
    { tf: uiText("1J", "1D", "1D"), v: 31, c: t },
  ];
  const tanhPts = Array.from({ length: 41 }, (_, k) => {
    const r = (k - 20) / 20; // −1 … 1 (pente normalisée)
    return `${300 + (k / 40) * 140},${200 - 30 - 28 * Math.tanh(r / 0.3)}`;
  }).join(" ");
  const rx = 300 + ((0.257 + 1) / 2) * 140;
  const ry = 200 - 30 - 28 * Math.tanh(0.257 / 0.3);
  return (
    <svg viewBox="0 0 770 232" width="100%" role="img" aria-label={uiText("Schéma du calcul de l'inertie multi-UT", "Diagram of the multi-timeframe inertia calculation", "Esquema del cálculo")} style={{ fontFamily: "inherit", fontSize: 11, display: "block" }}>
      <text x={18} y={18} fill={t} fontWeight={600}>{uiText("1. Une UT (1H) : ses 14 clôtures", "1. One timeframe (1H): its 14 closes", "1. Una UT (1H): sus 14 cierres")}</text>
      <polygon points={`${px(0)},${py(y0 + band)} ${px(n - 1)},${py(y1 + band)} ${px(n - 1)},${py(y1 - band)} ${px(0)},${py(y0 - band)}`} fill={a} opacity={0.12} />
      <line x1={px(0)} y1={py(y0 + band)} x2={px(n - 1)} y2={py(y1 + band)} stroke={a} strokeDasharray="3 3" opacity={0.6} />
      <line x1={px(0)} y1={py(y0 - band)} x2={px(n - 1)} y2={py(y1 - band)} stroke={a} strokeDasharray="3 3" opacity={0.6} />
      <polyline points={closes.map((v, k) => `${px(k)},${py(v)}`).join(" ")} fill="none" stroke={m} strokeWidth={1.2} />
      {closes.map((v, k) => (
        <circle key={k} cx={px(k)} cy={py(v)} r={2} fill={m} />
      ))}
      <line x1={px(0)} y1={py(y0)} x2={px(n - 1)} y2={py(y1)} stroke={a} strokeWidth={2.2} />
      <text x={px(n - 1) + 6} y={py(y1) + 4} fill={a} fontWeight={600}>1H</text>
      <text x={18} y={196} fill={t}>{uiText("pente = +12,4 pts/bougie", "slope = +12.4 pts/candle", "pendiente = +12,4 pts/vela")}</text>
      <text x={18} y={212} fill={m}>{uiText("bande ± 1 ATR(14) = ± 48,2 pts", "band ± 1 ATR(14) = ± 48.2 pts", "banda ± 1 ATR(14) = ± 48,2 pts")}</text>

      <text x={250} y={110} fill={m} fontSize={16}>→</text>
      <text x={290} y={18} fill={t} fontWeight={600}>{uiText("2. Normaliser, borner", "2. Normalize, bound", "2. Normalizar, acotar")}</text>
      <text x={290} y={42} fill={t}>r = 12,4 ÷ 48,2 = 0,257</text>
      <text x={290} y={60} fill={t}>{uiText("inertie = 100 × tanh(0,257 ÷ 0,3)", "inertia = 100 × tanh(0.257 ÷ 0.3)", "inercia = 100 × tanh(0,257 ÷ 0,3)")}</text>
      <text x={290} y={78} fill={a} fontWeight={700}>= +69,5</text>
      <line x1={300} y1={170} x2={440} y2={170} stroke={m} opacity={0.5} />
      <line x1={370} y1={135} x2={370} y2={205} stroke={m} opacity={0.5} />
      <polyline points={tanhPts} fill="none" stroke={t} strokeWidth={1.4} />
      <circle cx={rx} cy={ry} r={4} fill={a} />
      <text x={300} y={128} fill={m}>+100</text>
      <text x={300} y={220} fill={m}>−100</text>
      <text x={445} y={174} fill={m}>r</text>

      <text x={522} y={110} fill={m} fontSize={16}>→</text>
      <text x={556} y={18} fill={t} fontWeight={600}>{uiText("3. Toutes les UT", "3. All timeframes", "3. Todas las UT")}</text>
      {bars.map((b, k) => {
        const y = 32 + k * 22;
        return (
          <g key={b.tf}>
            <text x={556} y={y + 11} fill={t}>{b.tf}</text>
            <rect x={596} y={y + 2} width={(b.v / 100) * 110} height={12} rx={3} fill={b.c} opacity={0.85} />
            <text x={596 + (b.v / 100) * 110 + 5} y={y + 12} fill={t}>+{String(b.v).replace(".", uiText(",", ".", ","))}</text>
          </g>
        );
      })}
      <text x={556} y={162} fill={t}>{uiText("score = +48,4 (moyenne pondérée)", "score = +48.4 (weighted average)", "puntuación = +48,4")}</text>
      <text x={556} y={180} fill={t}>{uiText("sync = 100 % (toutes ≥ 25, même sens)", "sync = 100 % (all ≥ 25, same way)", "sync = 100 %")}</text>
      <text x={556} y={198} fill={t}>{uiText("accélération = +4,0", "acceleration = +4.0", "aceleración = +4,0")}</text>
      <rect x={556} y={206} width={170} height={18} rx={9} fill={up} opacity={0.2} />
      <text x={641} y={219} fill={up} fontWeight={700} textAnchor="middle">{uiText("Continuation haussière ▲", "Bullish continuation ▲", "Continuación alcista ▲")}</text>
    </svg>
  );
}
