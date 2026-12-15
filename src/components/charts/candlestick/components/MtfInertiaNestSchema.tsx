import { uiText } from "../uiText";
import { mtfNestScale } from "../mtfInertia";

/**
 * Mini-schéma de l'aide de l'« Inertie multi-UT » (illustration `mtfi-nest`) : l'affichage imbriqué. La courbe 1J
 * (épaisse, neutre) est tracée à son inertie ; la 4H (rouge) oscille autour d'elle de 0,3 × son écart à la 1J, la 1H
 * (verte) autour de la 4H de 0,21 × son écart à la 4H. Mêmes chiffres que l'exemple du texte. En SVG, aux couleurs du thème (jour, nuit, e-ink).
 */
export function MtfInertiaNestSchema() {
  const t = "var(--lq-color-text, currentColor)";
  const m = "var(--lq-color-text-muted, #888)";
  const cD = t;
  const c4 = "#e5484d";
  const c1 = "#30a46c";
  const W = 520;
  const x0 = 40;
  const n = 48;
  const px = (k: number) => x0 + (k / (n - 1)) * (W - x0 - 10);
  const py = (v: number) => 120 - v * 0.9;
  // Inerties brutes de chaque UT le long du temps (exemple) ; la dernière bougie : 1J +40, 4H −20, 1H +60.
  const d = Array.from({ length: n }, (_, k) => 15 + 25 * (k / (n - 1)));
  const h4 = Array.from({ length: n }, (_, k) => 35 * Math.sin(k / 6) - 20 * (k / (n - 1)) - 5);
  const h1 = Array.from({ length: n }, (_, k) => 55 * Math.sin(k / 2.2 + 1) + 10);
  d[n - 1] = 40;
  h4[n - 1] = -20;
  h1[n - 1] = 60;
  const p4 = h4.map((v, k) => d[k] + mtfNestScale(1) * (v - d[k]));
  const p1 = h1.map((v, k) => p4[k] + mtfNestScale(2) * (v - h4[k]));
  const path = (vals: number[]) => vals.map((v, k) => `${k ? "L" : "M"}${px(k).toFixed(1)},${py(v).toFixed(1)}`).join(" ");
  const last = n - 1;
  const lx = px(last);
  return (
    <svg viewBox="0 0 770 232" width="100%" role="img" aria-label={uiText("Schéma de l'affichage imbriqué", "Diagram of the nested display", "Esquema de la vista anidada")} style={{ fontFamily: "inherit", fontSize: 11, display: "block" }}>
      <text x={x0} y={16} fill={t} fontWeight={600}>{uiText("Affichage imbriqué : chaque UT autour de l'UT supérieure", "Nested display: each timeframe around the higher one", "Vista anidada")}</text>
      {[100, 0, -100].map((v) => (
        <g key={v}>
          <line x1={x0} x2={W - 10} y1={py(v)} y2={py(v)} stroke={m} strokeOpacity={0.4} strokeDasharray={v ? "3 3" : undefined} />
          <text x={x0 - 6} y={py(v) + 4} fill={m} textAnchor="end">{v > 0 ? `+${v}` : v}</text>
        </g>
      ))}
      <path d={path(d)} fill="none" stroke={cD} strokeWidth={3.5} strokeLinejoin="round" />
      <path d={path(p4)} fill="none" stroke={c4} strokeWidth={2.25} strokeLinejoin="round" />
      <path d={path(p1)} fill="none" stroke={c1} strokeWidth={1} strokeLinejoin="round" />
      <circle cx={lx} cy={py(d[last])} r={3} fill={cD} />
      <circle cx={lx} cy={py(p4[last])} r={3} fill={c4} />
      <circle cx={lx} cy={py(p1[last])} r={3} fill={c1} />
      <g transform="translate(545 40)">
        <text x={0} y={0} fill={cD} fontWeight={600}>{uiText("1J : +40 → tracée à +40", "1D: +40 → drawn at +40", "1D: +40 → +40")}</text>
        <text x={0} y={16} fill={m}>{uiText("référence, sur −100 … +100", "reference, on −100 … +100", "referencia")}</text>
        <text x={0} y={42} fill={c4} fontWeight={600}>{uiText("4H : −20 → 40 + 0,3 × (−20 − 40) = 22", "4H: −20 → 40 + 0.3 × (−20 − 40) = 22", "4H: −20 → 22")}</text>
        <text x={0} y={58} fill={m}>{uiText("sous la 1J : plus faible que son contexte", "below 1D: weaker than its context", "debajo de 1D")}</text>
        <text x={0} y={84} fill={c1} fontWeight={600}>{uiText("1H : +60 → 22 + 0,21 × (60 + 20) = 38,8", "1H: +60 → 22 + 0.21 × (60 + 20) = 38.8", "1H: +60 → 38,8")}</text>
        <text x={0} y={100} fill={m}>{uiText("au-dessus de la 4H : rebond court terme", "above 4H: short-term rebound", "encima de 4H")}</text>
        <text x={0} y={132} fill={t}>{uiText("Légende et bulles : inerties brutes", "Legend and bubbles: raw inertias", "Leyenda: inercias brutas")}</text>
        <text x={0} y={148} fill={t}>{uiText("(1J +40, 4H −20, 1H +60).", "(1D +40, 4H −20, 1H +60).", "(1D +40, 4H −20, 1H +60).")}</text>
      </g>
    </svg>
  );
}
