/**
 * Logique sans React du graphique en barres groupées (`GroupedBarChart`) : regroupement de séries datées par période,
 * géométrie des groupes et limites du défilement, échelle d'une série survolée, variations entre barres, nombres
 * compacts et palette catégorielle. Tout est testé à part (`groupedBars.test.ts`).
 */
import * as d3 from "d3";

/* ------------------------------------------------------------------------------------------------------------------
 * Palette
 * ---------------------------------------------------------------------------------------------------------------- */

/** Huit teintes catégorielles, dans un ordre fixe validé pour les daltonismes (écart entre voisines), une version
 *  pour fond clair et une pour fond sombre (mêmes teintes, pas une inversion automatique). */
export const GROUPED_BAR_PALETTE = {
  light: ["#257de0", "#f47230", "#00b894", "#f2a600", "#ee7fac", "#008a17", "#6a4ce2", "#ec4647"],
  dark: ["#338ced", "#e76624", "#00a888", "#d28e05", "#e24d8b", "#0aac23", "#9887ef", "#eb6263"],
} as const;

/** La couleur d'une case de la palette (au-delà de 8, on repart du début : à éviter, voir la doc du composant). */
export function groupedBarColor(slot: number, dark: boolean): string {
  const list = dark ? GROUPED_BAR_PALETTE.dark : GROUPED_BAR_PALETTE.light;
  return list[((slot % list.length) + list.length) % list.length]!;
}

/* ------------------------------------------------------------------------------------------------------------------
 * Nombres
 * ---------------------------------------------------------------------------------------------------------------- */

const MINUS = "−";
const COMPACT: [number, string][] = [
  [1e12, "T"],
  [1e9, "B"],
  [1e6, "M"],
  [1e3, "k"],
];

/** Séparateur décimal : le point, quelle que soit la langue (choix du site). */
const num = (digits: number, min = 0) => new Intl.NumberFormat("en-US", { minimumFractionDigits: min, maximumFractionDigits: digits, useGrouping: false });

/** Nombre compact pour un axe : tel quel sous 10 000 (au plus 3 chiffres significatifs, 2 décimales), puis k / M / B /
 *  T à 3 chiffres significatifs au plus (jamais « G »). Toujours au point (« 2.5B »), quelle que soit la langue :
 *  `locale` est gardé pour la compatibilité. */
export function formatGroupedBarNumber(value: number, _locale?: string): string {
  if (!Number.isFinite(value)) return String(value);
  const abs = Math.abs(value);
  const sign = value < 0 && abs >= 0.0005 ? MINUS : "";
  if (abs < 10_000) {
    const digits = abs >= 1000 ? 0 : abs >= 100 ? 0 : abs >= 10 ? 1 : 2;
    const text = num(digits).format(abs);
    return text === "0" ? "0" : sign + text;
  }
  let unit = COMPACT.findIndex(([size]) => abs >= size);
  let scaled = Number((abs / COMPACT[unit]![0]).toPrecision(3));
  if (scaled >= 1000 && unit > 0) {
    unit -= 1;
    scaled = Number((abs / COMPACT[unit]![0]).toPrecision(3));
  }
  return sign + num(2).format(scaled) + COMPACT[unit]![1];
}

/* ------------------------------------------------------------------------------------------------------------------
 * Variations entre deux barres consécutives d'une série
 * ---------------------------------------------------------------------------------------------------------------- */

/** `percent` : variation relative (« +1,2 % ») ; `difference` : écart absolu (« +0,3 pt » pour une série en %,
 *  « +45k » sinon) ; `auto` : écart absolu pour une série déjà en % ou en points (PMI) ou qui touche / passe zéro (un %
 *  y serait absurde),
 *  variation relative sinon. */
export type GroupedBarDeltaMode = "auto" | "percent" | "difference";

export function resolveDeltaMode(mode: GroupedBarDeltaMode, values: number[], unit?: string): "percent" | "difference" {
  if (mode !== "auto") return mode;
  if (unit && unit.includes("%")) return "difference";
  // Indice de diffusion (PMI, ISM… en points) : l'écart en points se lit mieux qu'une variation relative.
  if (unit && /^(pts?|points?)$/i.test(unit.trim())) return "difference";
  if (values.length === 0) return "percent";
  if (values.some((v) => v <= 0)) return "difference";
  return "percent";
}

export interface GroupedBarDelta {
  /** Variation en % (`percent`) ou écart dans l'unité de la série (`difference`). */
  value: number;
  mode: "percent" | "difference";
  /** Texte prêt à afficher, signé (« +1,2 % », « −0,3 pt », « +45k »). */
  text: string;
}

/** Variation de `prev` à `cur`, ou null si elle ne se calcule pas (précédent nul en mode %). Au point quelle que soit
 *  la langue (« +1.2% », « +0.3 pt », « +45k »). */
export function groupedBarDelta(prev: number, cur: number, mode: "percent" | "difference", unit?: string, locale?: string): GroupedBarDelta | null {
  if (!Number.isFinite(prev) || !Number.isFinite(cur)) return null;
  if (mode === "percent") {
    if (prev === 0) return null;
    const value = ((cur - prev) / Math.abs(prev)) * 100;
    const abs = Math.abs(value);
    const digits = abs >= 100 ? 0 : 1;
    const text = num(digits, digits).format(abs);
    const sign = Number(abs.toFixed(digits)) === 0 ? "" : value > 0 ? "+" : MINUS;
    return { value, mode, text: `${sign}${text}%` };
  }
  const value = cur - prev;
  const abs = Math.abs(value);
  const text = abs < 10_000 ? num(abs >= 100 ? 0 : abs >= 10 ? 1 : 2).format(abs) : formatGroupedBarNumber(abs, locale);
  const zero = /^0(\.0+)?$/.test(text);
  const sign = zero ? "" : value > 0 ? "+" : MINUS;
  const u = unit?.trim() ?? "";
  let suffix = "";
  if (u.includes("%")) suffix = " pt";
  else if (/^[kMBT]$/.test(u)) suffix = /[kMBT]$/.test(text) ? "" : u;
  else if (u) suffix = ` ${u}`;
  return { value, mode, text: `${sign}${text}${suffix}` };
}

/* ------------------------------------------------------------------------------------------------------------------
 * Échelles
 * ---------------------------------------------------------------------------------------------------------------- */

/** Échelle de la série survolée : ses vraies valeurs, arrondies proprement. Zéro est inclus sauf pour une série qui
 *  vit loin de zéro (au moins 10 en valeur absolue et une plage étroite : PMI autour de 50, indice des prix autour
 *  de 300) : là, l'axe part juste sous le minimum pour que
 *  la tendance se voie. */
export function groupedBarValueDomain(values: number[]): [number, number] {
  const finite = values.filter(Number.isFinite);
  if (finite.length === 0) return [0, 1];
  let lo = Math.min(...finite);
  let hi = Math.max(...finite);
  const farFromZero = lo >= 10 && (hi - lo) / hi < 0.5;
  const farBelowZero = hi <= -10 && (hi - lo) / -lo < 0.5;
  if (farFromZero || farBelowZero) {
    const span = hi - lo || Math.abs(hi) * 0.05 || 1;
    lo -= span * 0.35;
    hi += span * 0.12;
    if (farFromZero) lo = Math.max(0, lo);
    if (farBelowZero) hi = Math.min(0, hi);
  } else {
    lo = Math.min(0, lo);
    hi = Math.max(0, hi);
    if (lo === hi) hi = lo + 1;
    const span = hi - lo;
    if (hi > 0) hi += span * 0.08;
    if (lo < 0) lo -= span * 0.08;
  }
  const [a, b] = d3.scaleLinear().domain([lo, hi]).nice(5).domain() as [number, number];
  return [a, b];
}

/** Hauteur relative (0..1) d'une valeur sur la plage visible de sa série, sans survol : la plus petite garde une
 *  hauteur lisible, la plus grande touche le haut. */
export function groupedBarNeutralHeight(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return 0;
  if (!(max > min)) return 0.6;
  const t = Math.min(1, Math.max(0, (value - min) / (max - min)));
  return 0.2 + 0.8 * t;
}

/* ------------------------------------------------------------------------------------------------------------------
 * Géométrie et défilement
 * ---------------------------------------------------------------------------------------------------------------- */

export interface GroupedBarLayoutInput {
  groupCount: number;
  seriesCount: number;
  plotWidth: number;
  /** Largeur d'une barre ; absente : déduite de la place (entre `minBarWidth` et `maxBarWidth`). */
  barWidth?: number;
  barGap: number;
  groupGap: number;
  /** Nombre de groupes que l'on cherche à montrer à la fois quand la largeur est automatique. */
  targetGroups?: number;
  minBarWidth?: number;
  maxBarWidth?: number;
}

export interface GroupedBarLayout {
  barWidth: number;
  barGap: number;
  groupGap: number;
  /** Largeur des barres d'un groupe (sans l'espace vide). */
  groupWidth: number;
  /** Distance d'un groupe au suivant (groupe + espace vide). */
  pitch: number;
  contentWidth: number;
  /** Défilement maximal vers le passé (px). */
  maxOffset: number;
}

export function groupedBarLayout(input: GroupedBarLayoutInput): GroupedBarLayout {
  const n = Math.max(1, input.seriesCount);
  const { barGap, groupGap } = input;
  const min = input.minBarWidth ?? 4;
  const max = input.maxBarWidth ?? 22;
  let barWidth = input.barWidth ?? 0;
  if (!input.barWidth) {
    const target = Math.max(1, Math.min(Math.max(1, input.groupCount), input.targetGroups ?? 12));
    const slot = input.plotWidth / target - groupGap - (n - 1) * barGap;
    barWidth = Math.floor(Math.min(max, Math.max(min, slot / n)));
  }
  const groupWidth = n * barWidth + (n - 1) * barGap;
  const pitch = groupWidth + groupGap;
  const contentWidth = Math.max(0, input.groupCount) * pitch;
  return { barWidth, barGap, groupGap, groupWidth, pitch, contentWidth, maxOffset: Math.max(0, contentWidth - input.plotWidth) };
}

/** Défilement borné aux données : 0 = les dernières périodes collées à droite, `maxOffset` = les plus anciennes
 *  collées à gauche. */
export function clampGroupedBarOffset(offset: number, layout: Pick<GroupedBarLayout, "maxOffset">): number {
  if (!Number.isFinite(offset)) return 0;
  return Math.min(layout.maxOffset, Math.max(0, offset));
}

/** Abscisse du bord gauche du groupe `index` (0 = le plus ancien) dans la zone de tracé. Peu de groupes : ils partent
 *  de la gauche ; trop pour la largeur : les derniers sont collés à droite et `offset` fait remonter le temps. */
export function groupedBarGroupX(index: number, layout: GroupedBarLayout, plotWidth: number, offset: number): number {
  const base = layout.contentWidth <= plotWidth ? 0 : plotWidth - layout.contentWidth + offset;
  return base + index * layout.pitch + layout.groupGap / 2;
}

/** Plage des groupes au moins en partie visibles, [premier, dernier] inclus, ou null. */
export function groupedBarVisibleRange(groupCount: number, layout: GroupedBarLayout, plotWidth: number, offset: number): [number, number] | null {
  if (groupCount === 0) return null;
  const x0 = groupedBarGroupX(0, layout, plotWidth, offset);
  const first = Math.max(0, Math.floor((0 - x0 - layout.groupWidth) / layout.pitch) + 1);
  const last = Math.min(groupCount - 1, Math.ceil((plotWidth - x0) / layout.pitch) - 1);
  return first <= last ? [first, last] : null;
}

/** Barre sous l'abscisse `x` : groupe et rang de la série dans le groupe, ou null (espace vide entre groupes). La
 *  zone active d'une barre couvre aussi la moitié de l'écart avec ses voisines : rien ne « clignote » entre deux. */
export function groupedBarHit(x: number, groupCount: number, layout: GroupedBarLayout, plotWidth: number, offset: number, seriesCount: number): { group: number; slot: number } | null {
  const x0 = groupedBarGroupX(0, layout, plotWidth, offset);
  const group = Math.floor((x - x0 + layout.groupGap / 2) / layout.pitch);
  if (group < 0 || group >= groupCount) return null;
  const local = x - (x0 + group * layout.pitch);
  if (local < -1 || local > layout.groupWidth + 1) return null;
  const step = layout.barWidth + layout.barGap;
  const slot = Math.min(seriesCount - 1, Math.max(0, Math.floor((local + layout.barGap / 2) / step)));
  return { group, slot };
}

/**
 * Série mise en avant, par ordre de priorité : barre survolée (ou touchée), élément de la légende survolé, série
 * survolée hors du graphique (liste de filtres de l'application), puis série figée. Une série absente du graphique
 * (décochée) ne peut pas être mise en avant.
 */
export function groupedBarActiveSeries(
  sources: { bar?: string | null; legend?: string | null; preview?: string | null; pinned?: string | null },
  seriesIds: ReadonlySet<string>,
): string | null {
  for (const id of [sources.bar, sources.legend, sources.preview, sources.pinned]) if (id && seriesIds.has(id)) return id;
  return null;
}

/**
 * Barre touchée du doigt après un changement de la série figée : gardée seulement si c'est la série qui vient d'être
 * figée (le même toucher). Figer ou libérer une série ailleurs (liste de filtres) efface l'ancienne barre touchée, qui
 * sinon passerait devant. Un survol à la souris reste : il suit le pointeur.
 */
export function keepGroupedBarHover(hover: { seriesId: string; touch: boolean } | null, pinned: string | null): boolean {
  if (!hover) return false;
  if (!hover.touch) return true;
  return pinned !== null && hover.seriesId === pinned;
}

/** Un libellé d'axe X tous les `step` groupes pour qu'ils ne se chevauchent pas ; le plus récent toujours affiché. */
export function groupedBarLabelStep(pitch: number, labelWidth: number, padding = 10): number {
  if (!(pitch > 0)) return 1;
  return Math.max(1, Math.ceil((labelWidth + padding) / pitch));
}

/* ------------------------------------------------------------------------------------------------------------------
 * Regroupement de séries datées par période
 * ---------------------------------------------------------------------------------------------------------------- */

export type GroupedBarPeriod = "week" | "month" | "quarter";
export type GroupedBarFrequency = "weekly" | "monthly" | "quarterly" | "irregular";

const DAY = 86_400_000;

/** Fréquence d'une série d'après l'écart médian entre ses parutions : hebdomadaire (≤ 10 j), mensuelle (≤ 60 j, ce
 *  qui range les décisions de taux toutes les 6 à 8 semaines avec les mensuelles), trimestrielle (≤ 130 j). */
export function inferGroupedBarFrequency(times: number[]): GroupedBarFrequency {
  const sorted = [...times].filter(Number.isFinite).sort((a, b) => a - b);
  if (sorted.length < 2) return "irregular";
  const gaps: number[] = [];
  for (let i = 1; i < sorted.length; i++) {
    const g = (sorted[i]! - sorted[i - 1]!) / DAY;
    if (g >= 0.5) gaps.push(g);
  }
  if (gaps.length === 0) return "irregular";
  gaps.sort((a, b) => a - b);
  const median = gaps[Math.floor(gaps.length / 2)]!;
  if (median <= 10) return "weekly";
  if (median <= 60) return "monthly";
  if (median <= 130) return "quarterly";
  return "irregular";
}

/** Période automatique : la semaine si toutes les séries sont hebdomadaires, le trimestre si toutes sont
 *  trimestrielles (ou plus rares), le mois sinon (la grande majorité des indicateurs paraît une fois par mois). */
export function autoGroupedBarPeriod(frequencies: GroupedBarFrequency[]): GroupedBarPeriod {
  if (frequencies.length === 0) return "month";
  if (frequencies.every((f) => f === "weekly")) return "week";
  if (frequencies.every((f) => f === "quarterly" || f === "irregular") && frequencies.some((f) => f === "quarterly")) return "quarter";
  return "month";
}

/** Clé et début (UTC) de la période d'un instant : « 2026-12 », « 2026-Q4 », « 2026-W52 » (semaine ISO, lundi). */
export function groupedBarPeriodOf(time: number, period: GroupedBarPeriod): { key: string; start: number } {
  const d = new Date(time);
  const y = d.getUTCFullYear();
  const m = d.getUTCMonth();
  if (period === "month") return { key: `${y}-${String(m + 1).padStart(2, "0")}`, start: Date.UTC(y, m, 1) };
  if (period === "quarter") {
    const q = Math.floor(m / 3);
    return { key: `${y}-Q${q + 1}`, start: Date.UTC(y, q * 3, 1) };
  }
  const day = Date.UTC(y, m, d.getUTCDate());
  const dow = (new Date(day).getUTCDay() + 6) % 7; // lundi = 0
  const monday = day - dow * DAY;
  const thursday = monday + 3 * DAY;
  const isoYear = new Date(thursday).getUTCFullYear();
  const jan4 = Date.UTC(isoYear, 0, 4);
  const jan4Monday = jan4 - ((new Date(jan4).getUTCDay() + 6) % 7) * DAY;
  const week = Math.round((monday - jan4Monday) / (7 * DAY)) + 1;
  return { key: `${isoYear}-W${String(week).padStart(2, "0")}`, start: monday };
}

/** Libellés d'une période : `label` (« déc. », « S52 », « T4 ») et `sublabel` (« 2026 », « 22 déc. »). */
export function groupedBarPeriodLabels(start: number, period: GroupedBarPeriod, locale = "fr"): { label: string; sublabel: string } {
  const d = new Date(start);
  const lang = locale.slice(0, 2).toLowerCase();
  if (period === "month") {
    return {
      label: new Intl.DateTimeFormat(locale, { month: "short", timeZone: "UTC" }).format(d),
      sublabel: String(d.getUTCFullYear()),
    };
  }
  if (period === "quarter") {
    const q = Math.floor(d.getUTCMonth() / 3) + 1;
    return { label: `${lang === "en" ? "Q" : "T"}${q}`, sublabel: String(d.getUTCFullYear()) };
  }
  const week = groupedBarPeriodOf(start, "week").key.split("-W")[1]!;
  return {
    label: `${lang === "en" ? "W" : "S"}${Number(week)}`,
    sublabel: new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", timeZone: "UTC" }).format(d),
  };
}

export interface GroupedBarSourcePoint {
  /** Instant de la parution (ms). */
  time: number;
  value: number;
}

export interface GroupedBarBucketValue {
  /** Valeur retenue pour la période : la dernière parution de la période. */
  value: number;
  /** Instant de cette dernière parution. */
  time: number;
  /** Nombre de parutions de la série dans la période. */
  count: number;
  /** Moyenne des parutions de la période (égale à `value` s'il n'y en a qu'une). */
  mean: number;
}

export interface GroupedBarBucket {
  key: string;
  start: number;
  values: Record<string, GroupedBarBucketValue>;
}

/** Regroupe des séries datées par période : un groupe par période où au moins une série a paru, du plus ancien au
 *  plus récent ; dans une période, chaque série garde sa dernière parution (avec le nombre et la moyenne de celles de
 *  la période, pour le dire dans l'infobulle). `limit` garde les N périodes les plus récentes. */
export function groupDatedSeries(series: { id: string; points: GroupedBarSourcePoint[] }[], period: GroupedBarPeriod, options: { limit?: number } = {}): GroupedBarBucket[] {
  const buckets = new Map<string, { key: string; start: number; acc: Map<string, { last: GroupedBarSourcePoint; sum: number; count: number }> }>();
  for (const s of series) {
    for (const p of s.points) {
      if (!Number.isFinite(p.time) || !Number.isFinite(p.value)) continue;
      const { key, start } = groupedBarPeriodOf(p.time, period);
      let b = buckets.get(key);
      if (!b) buckets.set(key, (b = { key, start, acc: new Map() }));
      const a = b.acc.get(s.id);
      if (!a) b.acc.set(s.id, { last: p, sum: p.value, count: 1 });
      else {
        a.sum += p.value;
        a.count += 1;
        if (p.time >= a.last.time) a.last = p;
      }
    }
  }
  let out = [...buckets.values()]
    .sort((a, b) => a.start - b.start)
    .map((b) => {
      const values: Record<string, GroupedBarBucketValue> = {};
      for (const [id, a] of b.acc) values[id] = { value: a.last.value, time: a.last.time, count: a.count, mean: a.sum / a.count };
      return { key: b.key, start: b.start, values };
    });
  if (options.limit !== undefined && out.length > options.limit) out = out.slice(out.length - options.limit);
  return out;
}
