import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import * as d3 from "d3";
import { MaximizeIcon, MinimizeIcon } from "../icons";
import { useFullscreen } from "./internal/useFullscreen";
import { PanVelocityTracker, prefersReducedMotion, startPanInertia, type PanInertiaHandle } from "./internal/panInertia";
import { uiLocale, uiText } from "./candlestick/uiText";
import {
  clampGroupedBarOffset,
  formatGroupedBarNumber,
  groupedBarActiveSeries,
  groupedBarColor,
  groupedBarDelta,
  groupedBarGroupX,
  groupedBarHit,
  groupedBarLabelStep,
  groupedBarLayout,
  groupedBarNeutralHeight,
  groupedBarValueDomain,
  groupedBarVisibleRange,
  keepGroupedBarHover,
  resolveDeltaMode,
  type GroupedBarDeltaMode,
  type GroupedBarLayout,
} from "./internal/groupedBars";
import "./charts-shared.css";
import "./GroupedBarChart.css";

export interface GroupedBarSeries {
  id: string;
  label: string;
  /** Couleur CSS (une variable de thème marche aussi). Absente : la case `colorSlot` (sinon le rang de la série) de
   *  la palette catégorielle du graphique, en version jour ou nuit selon le fond. */
  color?: string;
  /** Case fixe de la palette (0 à 7) : une couleur qui suit l'indicateur, pas son rang dans la liste affichée. */
  colorSlot?: number;
  /** Unité des valeurs (« % », « k »…) : écrite au-dessus de l'axe Y au survol et dans les variations. */
  unit?: string;
  /** Variation entre deux barres : relative (« +1,2 % »), écart (« +0,3 pt »), ou automatique (défaut). */
  deltaMode?: GroupedBarDeltaMode;
  /** Valeur écrite dans l'infobulle. Défaut : nombre compact suivi de l'unité. */
  formatValue?: (value: number) => string;
}

export interface GroupedBarValue {
  value: number;
  /** Lignes de plus dans l'infobulle (« Parution : 10 déc. », « Précédent : 2,9 % »…). */
  details?: { label: string; value: string }[];
}

export interface GroupedBarGroup {
  id: string;
  /** Libellé de l'axe X (« déc. », « S52 »). */
  label: string;
  /** Seconde ligne, plus discrète (« 2026 »). */
  sublabel?: string;
  /** Titre de la période dans l'infobulle (« décembre 2026 »). Défaut : libellé et seconde ligne. */
  title?: string;
  /** Valeur de chaque série dans ce groupe ; une série absente laisse sa place vide (pas une barre à zéro). */
  values: Record<string, GroupedBarValue | number | undefined | null>;
}

export interface GroupedBarChartProps {
  /** Groupes du plus ancien au plus récent. À l'ouverture, les plus récents sont à droite ; on glisse vers la droite
   *  pour remonter le temps. */
  groups: GroupedBarGroup[];
  series: GroupedBarSeries[];
  height?: number;
  /** Largeur d'une barre (px). Défaut : déduite de la place, pour une douzaine de groupes à l'écran. */
  barWidth?: number;
  /** Écart entre deux barres d'un groupe (px). Défaut 2. */
  barGap?: number;
  /** Espace vide entre deux groupes (px). Défaut 18. */
  groupGap?: number;
  /** Légende sous le graphique (survol : met la série en avant ; clic : la garde en avant). Défaut true. Mettre false
   *  quand l'application a déjà sa propre liste de séries (filtres) : elle la branche sur `previewSeriesId`,
   *  `highlightedSeriesId` / `onHighlightChange` et `onActiveSeriesChange`. */
  showLegend?: boolean;
  /** Langue des nombres (séparateur décimal). Défaut : celle de l'interface. */
  locale?: string;
  /** Série mise en avant de l'extérieur (contrôlé) ; `onHighlightChange` reçoit les clics (légende, toucher). */
  highlightedSeriesId?: string | null;
  onHighlightChange?: (seriesId: string | null) => void;
  /** Série survolée hors du graphique (liste de filtres de l'application) : mise en avant le temps du survol, comme
   *  la légende (barres des autres estompées, courbe, variations, axe Y à son échelle). null : aucune. */
  previewSeriesId?: string | null;
  /** Série réellement mise en avant (barre survolée ou touchée, légende, `previewSeriesId`, série figée), ou null :
   *  pour que la liste de filtres de l'application montre la même chose que le graphique. */
  onActiveSeriesChange?: (seriesId: string | null) => void;
  /** Texte discret en haut à gauche tant qu'aucune série n'est survolée ; false pour le retirer. */
  neutralHint?: string | false;
  /** Texte à la place du graphique quand il n'y a rien à montrer. */
  emptyLabel?: ReactNode;
  /** Bouton plein écran. Défaut false. */
  fullscreenToggle?: boolean;
  /** Sans fond ni bordure propres, dans une carte qui en a déjà. */
  embedded?: boolean;
  className?: string;
  ariaLabel?: string;
}

interface Colors {
  text: string;
  muted: string;
  bg: string;
  grid: string;
  up: string;
  down: string;
  font: string;
  dark: boolean;
  series: Map<string, string>;
}

interface BarAnim {
  top: number;
  base: number;
  alpha: number;
  seen: number;
}

interface TickSet {
  key: string;
  ticks: number[];
  unit: string;
  alpha: number;
  target: number;
}

const AXIS_W = 46;
const PAD_TOP = 8;
const HEAD_ROOM = 30;
const PAD_RIGHT = 8;
const PAD_BOTTOM = 34;
const FADED = 0.14;
/** Constante de temps des transitions (≈ 250 ms pour se poser). */
const TAU = 70;
const CURVE_MS = 420;

const valueOf = (v: GroupedBarValue | number | undefined | null): number | null => {
  if (v === null || v === undefined) return null;
  const n = typeof v === "number" ? v : v.value;
  return Number.isFinite(n) ? n : null;
};

const easeOutCubic = (t: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);

function luminance(rgb: string): number {
  const m = rgb.match(/[\d.]+/g);
  if (!m || m.length < 3) return 1;
  const [r, g, b] = m.slice(0, 3).map((x) => Number(x) / 255) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * Barres groupées par période, pour comparer plusieurs indicateurs d'unités différentes (inflation, PMI, taux,
 * emplois…) au fil des parutions. Rendu en canvas.
 *
 * - Un groupe par période (axe X), une barre par série, un espace vide entre les groupes.
 * - Sans survol, chaque série est dessinée à la hauteur relative de ses valeurs visibles (l'axe Y n'a pas de sens
 *   commun) ; au survol d'une barre, les barres de sa série passent à l'échelle de ses vraies valeurs (axe Y animé,
 *   graduations qui glissent), les autres s'effacent, et une courbe passe par leurs sommets avec la variation entre
 *   deux parutions consécutives (« +0,3 pt » pour une série déjà en %, « +1,2 % » sinon).
 * - Glisser (souris, doigt, avec un peu d'inertie), molette ou flèches du clavier font défiler : les dernières
 *   périodes sont visibles à l'ouverture, les plus anciennes à gauche, sans dépasser les données.
 * - Transitions douces de 200 à 300 ms, coupées sous `prefers-reduced-motion`.
 */
export function GroupedBarChart({
  groups,
  series,
  height = 320,
  barWidth,
  barGap = 2,
  groupGap = 18,
  showLegend = true,
  locale,
  highlightedSeriesId,
  onHighlightChange,
  previewSeriesId,
  onActiveSeriesChange,
  neutralHint,
  emptyLabel,
  fullscreenToggle = false,
  embedded = false,
  className,
  ariaLabel,
}: GroupedBarChartProps) {
  const loc = locale ?? uiLocale();
  const { isFullscreen, toggle: toggleFullscreen } = useFullscreen();
  const rootRef = useRef<HTMLDivElement>(null);
  const plotRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const probeRef = useRef<HTMLSpanElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [colorsVersion, setColorsVersion] = useState(0);
  const colorsRef = useRef<Colors | null>(null);

  const [hover, setHover] = useState<{ seriesId: string; group: number; x: number; y: number; touch: boolean } | null>(null);
  const [legendHover, setLegendHover] = useState<string | null>(null);
  const [ownPinned, setOwnPinned] = useState<string | null>(null);
  const pinned = highlightedSeriesId !== undefined ? highlightedSeriesId : ownPinned;
  const setPinned = useCallback(
    (id: string | null) => {
      if (highlightedSeriesId === undefined) setOwnPinned(id);
      onHighlightChange?.(id);
    },
    [highlightedSeriesId, onHighlightChange],
  );
  const seriesIds = useMemo(() => new Set(series.map((s) => s.id)), [series]);
  const active = groupedBarActiveSeries({ bar: hover?.seriesId, legend: legendHover, preview: previewSeriesId, pinned }, seriesIds);

  // Série figée ou libérée ailleurs (liste de filtres de l'application) : une barre touchée du doigt avant ne passe
  // plus devant.
  useEffect(() => {
    setHover((h) => (keepGroupedBarHover(h, pinned ?? null) ? h : null));
  }, [pinned]);

  // L'application suit la série mise en avant (sa liste de filtres montre la même chose que le graphique).
  const onActiveRef = useRef(onActiveSeriesChange);
  onActiveRef.current = onActiveSeriesChange;
  useEffect(() => {
    onActiveRef.current?.(active);
  }, [active]);

  const plotW = Math.max(0, size.w - AXIS_W - PAD_RIGHT);
  const plotH = Math.max(0, size.h - PAD_TOP - PAD_BOTTOM);
  const layout = useMemo(
    () => groupedBarLayout({ groupCount: groups.length, seriesCount: series.length, plotWidth: plotW, barWidth, barGap, groupGap }),
    [groups.length, series.length, plotW, barWidth, barGap, groupGap],
  );

  // Ce que la boucle d'animation lit, tenu à jour à chaque rendu.
  const live = useRef({ groups, series, layout, plotW, plotH, active, loc, w: size.w, h: size.h });
  live.current = { groups, series, layout, plotW, plotH, active, loc, w: size.w, h: size.h };

  const offsetRef = useRef(0);
  const animRef = useRef(new Map<string, BarAnim>());
  const domainRef = useRef<{ lo: number; hi: number } | null>(null);
  const tickSetsRef = useRef<TickSet[]>([]);
  const curveRef = useRef<{ id: string | null; start: number }>({ id: null, start: 0 });
  const frameRef = useRef(0);
  const lastRef = useRef(0);
  const frameNo = useRef(0);

  /* ---------------- Taille ---------------- */
  useLayoutEffect(() => {
    const el = plotRef.current;
    if (!el) return;
    const read = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    read();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  /* ---------------- Couleurs du thème (relues quand le thème change) ---------------- */
  const resolveColors = useCallback(() => {
    const probe = probeRef.current;
    const root = rootRef.current;
    if (!probe || !root) return;
    const read = (css: string, fallback: string) => {
      probe.style.color = "";
      probe.style.color = css;
      const c = getComputedStyle(probe).color;
      return c && c !== "" ? c : fallback;
    };
    const bg = read("var(--lq-color-bg, #ffffff)", "#ffffff");
    const dark = luminance(bg) < 0.45;
    const seriesColors = new Map<string, string>();
    series.forEach((s, i) => seriesColors.set(s.id, s.color ? read(s.color, groupedBarColor(s.colorSlot ?? i, dark)) : groupedBarColor(s.colorSlot ?? i, dark)));
    const next: Colors = {
      text: read("var(--lq-color-text, #1a1a1a)", "#1a1a1a"),
      muted: read("var(--lq-color-text-muted, #6b6b6b)", "#6b6b6b"),
      bg,
      grid: read("var(--lq-color-border-subtle, var(--lq-color-border, #d0d0d0))", "#d0d0d0"),
      up: read(dark ? "#3fbf7f" : "#0f8a4a", "#0f8a4a"),
      down: read(dark ? "#f2706d" : "#d23b3b", "#d23b3b"),
      font: getComputedStyle(root).fontFamily || "sans-serif",
      dark,
      series: seriesColors,
    };
    const prev = colorsRef.current;
    colorsRef.current = next;
    if (!prev || prev.bg !== next.bg || prev.text !== next.text || [...next.series].some(([k, v]) => prev.series.get(k) !== v) || prev.font !== next.font) setColorsVersion((v) => v + 1);
  }, [series]);

  useLayoutEffect(() => {
    resolveColors();
  }, [resolveColors]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root || typeof MutationObserver === "undefined") return;
    let pending = 0;
    const schedule = () => {
      if (pending) return;
      pending = window.requestAnimationFrame(() => {
        pending = 0;
        resolveColors();
      });
    };
    const mo = new MutationObserver(schedule);
    for (let el: Element | null = root.parentElement; el; el = el.parentElement) mo.observe(el, { attributes: true, attributeFilter: ["class", "style", "data-theme", "data-lq-surface", "data-surface", "data-mode"] });
    const mq = window.matchMedia?.("(prefers-color-scheme: dark)");
    mq?.addEventListener?.("change", schedule);
    return () => {
      mo.disconnect();
      mq?.removeEventListener?.("change", schedule);
      if (pending) window.cancelAnimationFrame(pending);
    };
  }, [resolveColors]);

  /* ---------------- Dessin ---------------- */
  const draw = useCallback((dt: number, now: number): boolean => {
    const canvas = canvasRef.current;
    const colors = colorsRef.current;
    const L = live.current;
    if (!canvas || !colors || L.w <= 0 || L.h <= 0) return false;
    const dpr = typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1;
    const cw = Math.round(L.w * dpr);
    const ch = Math.round(L.h * dpr);
    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.width = cw;
      canvas.height = ch;
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) return false;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, L.w, L.h);

    const reduced = prefersReducedMotion();
    const k = reduced ? 1 : 1 - Math.exp(-dt / TAU);
    let busy = false;
    const ease = (cur: number, target: number, eps: number) => {
      const next = cur + (target - cur) * k;
      if (Math.abs(target - next) > eps) {
        busy = true;
        return next;
      }
      return target;
    };

    const { groups: G, series: S, layout: lay, plotW: pw, plotH: ph, active: act } = L;
    const left = AXIS_W;
    const top = PAD_TOP;
    const baseY = top + ph;
    const barsTop = top + HEAD_ROOM;
    const offset = clampGroupedBarOffset(offsetRef.current, lay);
    offsetRef.current = offset;
    const range = groupedBarVisibleRange(G.length, lay, pw, offset);
    const font = (px: number, weight = 500) => `${weight} ${px}px ${colors.font}`;

    // Plage visible de chaque série (hauteurs relatives sans survol).
    const visMin = new Map<string, number>();
    const visMax = new Map<string, number>();
    if (range) {
      for (let i = range[0]; i <= range[1]; i++) {
        for (const s of S) {
          const v = valueOf(G[i]!.values[s.id]);
          if (v === null) continue;
          visMin.set(s.id, Math.min(visMin.get(s.id) ?? Infinity, v));
          visMax.set(s.id, Math.max(visMax.get(s.id) ?? -Infinity, v));
        }
      }
    }

    // Échelle de la série mise en avant (cible), puis échelle animée.
    const activeSeries = act ? S.find((s) => s.id === act) ?? null : null;
    let targetDomain: [number, number] | null = null;
    if (activeSeries && range) {
      const vals: number[] = [];
      for (let i = range[0]; i <= range[1]; i++) {
        const v = valueOf(G[i]!.values[activeSeries.id]);
        if (v !== null) vals.push(v);
      }
      if (vals.length) targetDomain = groupedBarValueDomain(vals);
    }
    if (targetDomain) {
      if (!domainRef.current) domainRef.current = { lo: targetDomain[0], hi: targetDomain[1] };
      const span = Math.abs(targetDomain[1] - targetDomain[0]) || 1;
      domainRef.current = { lo: ease(domainRef.current.lo, targetDomain[0], span * 0.002), hi: ease(domainRef.current.hi, targetDomain[1], span * 0.002) };
    }
    const dom = domainRef.current;
    const yOf = (v: number, d: { lo: number; hi: number }) => baseY - ((v - d.lo) / (d.hi - d.lo || 1)) * (baseY - barsTop);
    const targetScale = targetDomain ? { lo: targetDomain[0], hi: targetDomain[1] } : null;

    // Graduations : un jeu par échelle visée, l'ancien s'efface pendant que le nouveau apparaît, tous placés sur
    // l'échelle animée (ils glissent).
    const tickKey = targetDomain && activeSeries ? `${activeSeries.id}|${targetDomain[0]}|${targetDomain[1]}` : null;
    const sets = tickSetsRef.current;
    if (tickKey && !sets.some((t) => t.key === tickKey && t.target === 1)) {
      for (const t of sets) t.target = 0;
      sets.push({ key: tickKey, ticks: d3.ticks(targetDomain![0], targetDomain![1], Math.max(2, Math.min(6, Math.floor(ph / 44)))), unit: activeSeries!.unit ?? "", alpha: reduced ? 1 : 0, target: 1 });
    } else if (!tickKey) for (const t of sets) t.target = 0;
    for (const t of sets) t.alpha = ease(t.alpha, t.target, 0.01);
    tickSetsRef.current = sets.filter((t) => t.target === 1 || t.alpha > 0.01);

    // Grille et graduations.
    ctx.save();
    ctx.font = font(11);
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    if (dom) {
      for (const t of tickSetsRef.current) {
        if (t.alpha <= 0.01) continue;
        for (const v of t.ticks) {
          const y = yOf(v, dom);
          if (y < top - 4 || y > baseY + 4) continue;
          ctx.globalAlpha = t.alpha * 0.55;
          ctx.strokeStyle = colors.grid;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(left, Math.round(y) + 0.5);
          ctx.lineTo(left + pw, Math.round(y) + 0.5);
          ctx.stroke();
          ctx.globalAlpha = t.alpha;
          ctx.fillStyle = colors.muted;
          ctx.fillText(formatGroupedBarNumber(v, L.loc), left - 6, y);
        }
        if (t.unit) {
          ctx.globalAlpha = t.alpha;
          ctx.textBaseline = "top";
          ctx.fillStyle = colors.muted;
          ctx.fillText(t.unit, left - 6, top);
          ctx.textBaseline = "middle";
        }
      }
    }
    ctx.restore();

    // Ligne de base.
    ctx.save();
    ctx.strokeStyle = colors.grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(left, Math.round(baseY) + 0.5);
    ctx.lineTo(left + pw, Math.round(baseY) + 0.5);
    ctx.stroke();
    ctx.restore();

    // Barres.
    const anim = animRef.current;
    const frame = ++frameNo.current;
    const barX = (gi: number, slot: number) => left + groupedBarGroupX(gi, lay, pw, offset) + slot * (lay.barWidth + lay.barGap);
    const targetTop = (s: GroupedBarSeries, v: number) => {
      if (act === s.id && targetScale) return yOf(v, targetScale);
      const h = groupedBarNeutralHeight(v, visMin.get(s.id) ?? v, visMax.get(s.id) ?? v);
      return baseY - h * (baseY - barsTop);
    };
    const targetBase = (s: GroupedBarSeries) => (act === s.id && targetScale ? yOf(Math.min(targetScale.hi, Math.max(targetScale.lo, 0)), targetScale) : baseY);
    ctx.save();
    ctx.beginPath();
    ctx.rect(left, 0, pw, baseY + 1);
    ctx.clip();
    const radius = Math.min(4, lay.barWidth / 2);
    if (range) {
      const from = Math.max(0, range[0] - 1);
      const to = Math.min(G.length - 1, range[1] + 1);
      for (let gi = from; gi <= to; gi++) {
        const g = G[gi]!;
        S.forEach((s, slot) => {
          const v = valueOf(g.values[s.id]);
          if (v === null) return;
          const key = `${g.id}\u0000${s.id}`;
          const tTop = targetTop(s, v);
          const tBase = targetBase(s);
          const tAlpha = act && act !== s.id ? FADED : 1;
          let a = anim.get(key);
          if (!a) {
            a = { top: reduced ? tTop : tBase, base: tBase, alpha: tAlpha, seen: frame };
            anim.set(key, a);
            if (!reduced) busy = true;
          }
          a.top = ease(a.top, tTop, 0.3);
          a.base = ease(a.base, tBase, 0.3);
          a.alpha = ease(a.alpha, tAlpha, 0.005);
          a.seen = frame;
          const x = barX(gi, slot);
          const y0 = Math.min(a.top, a.base);
          const h = Math.abs(a.base - a.top);
          if (h < 0.5) return;
          ctx.globalAlpha = a.alpha;
          ctx.fillStyle = colors.series.get(s.id) ?? colors.text;
          ctx.beginPath();
          // Bout arrondi du côté de la valeur, droit sur la ligne de base.
          const up = a.top <= a.base;
          const r = Math.min(radius, h);
          if (typeof ctx.roundRect === "function") ctx.roundRect(x, y0, lay.barWidth, h, up ? [r, r, 0, 0] : [0, 0, r, r]);
          else ctx.rect(x, y0, lay.barWidth, h);
          ctx.fill();
        });
      }
    }
    for (const [key, a] of anim) if (a.seen !== frame) anim.delete(key);
    ctx.restore();

    // Courbe, points et variations de la série mise en avant.
    if (curveRef.current.id !== act) curveRef.current = { id: act, start: now };
    if (activeSeries && targetScale && range) {
      const progress = reduced ? 1 : easeOutCubic((now - curveRef.current.start) / CURVE_MS);
      if (progress < 1) busy = true;
      const slot = S.indexOf(activeSeries);
      const pts: { x: number; y: number; v: number; gi: number }[] = [];
      for (let gi = 0; gi < G.length; gi++) {
        const v = valueOf(G[gi]!.values[activeSeries.id]);
        if (v === null) continue;
        const a = anim.get(`${G[gi]!.id}\u0000${activeSeries.id}`);
        pts.push({ x: barX(gi, slot) + lay.barWidth / 2, y: a ? a.top : yOf(v, targetScale), v, gi });
      }
      const color = colors.series.get(activeSeries.id) ?? colors.text;
      const revealX = left + pw * progress;
      ctx.save();
      ctx.beginPath();
      ctx.rect(left, 0, Math.max(0, revealX - left), L.h);
      ctx.clip();
      // Courbe lissée (monotone : pas de faux creux entre deux barres).
      const near = pts;
      if (near.length > 1) {
        ctx.globalAlpha = 1;
        ctx.strokeStyle = colors.bg;
        ctx.lineWidth = 5;
        ctx.lineJoin = "round";
        ctx.lineCap = "round";
        const line = d3
          .line<{ x: number; y: number }>()
          .x((p) => p.x)
          .y((p) => p.y)
          .curve(d3.curveMonotoneX)
          .context(ctx);
        ctx.beginPath();
        line(near);
        ctx.stroke();
        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        line(near);
        ctx.stroke();
      }
      for (const p of near) {
        if (p.x < left - 4 || p.x > left + pw + 4) continue;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 3.5, 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = colors.bg;
        ctx.stroke();
      }
      ctx.restore();

      // Variations entre deux barres consécutives, posées sur la courbe sans se chevaucher.
      const mode = resolveDeltaMode(activeSeries.deltaMode ?? "auto", pts.map((p) => p.v), activeSeries.unit);
      ctx.save();
      ctx.font = font(10.5, 600);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      let lastRight = -Infinity;
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1]!;
        const b = pts[i]!;
        const mx = (a.x + b.x) / 2;
        if (mx < left + 4 || mx > left + pw - 4) continue;
        const d = groupedBarDelta(a.v, b.v, mode, activeSeries.unit, L.loc);
        if (!d) continue;
        const tw = ctx.measureText(d.text).width;
        const w = tw + 10;
        const hgt = 16;
        if (mx - w / 2 < lastRight + 3 || mx - w / 2 < left + 1 || mx + w / 2 > left + pw - 1) continue;
        const my = (a.y + b.y) / 2;
        let y = my - 15;
        if (y - hgt / 2 < top) y = my + 15;
        const reveal = Math.min(1, Math.max(0, (revealX - mx) / 40));
        if (reveal <= 0) continue;
        lastRight = mx + w / 2;
        ctx.globalAlpha = reveal * 0.92;
        ctx.fillStyle = colors.bg;
        ctx.beginPath();
        if (typeof ctx.roundRect === "function") ctx.roundRect(mx - w / 2, y - hgt / 2, w, hgt, 8);
        else ctx.rect(mx - w / 2, y - hgt / 2, w, hgt);
        ctx.fill();
        ctx.globalAlpha = reveal;
        ctx.fillStyle = d.value > 0 ? colors.up : d.value < 0 ? colors.down : colors.muted;
        ctx.fillText(d.text, mx, y + 0.5);
      }
      ctx.restore();
    }

    // Libellés de l'axe X.
    if (range) {
      ctx.save();
      ctx.font = font(11, 600);
      let widest = 0;
      for (let i = range[0]; i <= range[1]; i++) widest = Math.max(widest, ctx.measureText(G[i]!.label).width, G[i]!.sublabel ? ctx.measureText(G[i]!.sublabel!).width * 0.9 : 0);
      const step = groupedBarLabelStep(lay.pitch, widest);
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      for (let i = range[0]; i <= range[1]; i++) {
        if ((G.length - 1 - i) % step !== 0) continue;
        const cx = left + groupedBarGroupX(i, lay, pw, offset) + lay.groupWidth / 2;
        if (cx < left - 2 || cx > left + pw + 2) continue;
        const g = G[i]!;
        ctx.globalAlpha = 1;
        ctx.font = font(11, 600);
        ctx.fillStyle = colors.text;
        ctx.fillText(g.label, cx, baseY + 6);
        if (g.sublabel) {
          ctx.font = font(10, 500);
          ctx.fillStyle = colors.muted;
          ctx.fillText(g.sublabel, cx, baseY + 19);
        }
      }
      ctx.restore();
    }
    return busy;
  }, []);

  const kick = useCallback(() => {
    if (frameRef.current || typeof window === "undefined") return;
    frameRef.current = window.requestAnimationFrame(function frame(t) {
      frameRef.current = 0;
      const dt = lastRef.current ? Math.min(64, t - lastRef.current) : 16;
      lastRef.current = t;
      const busy = draw(dt, t);
      if (busy) kick();
      else lastRef.current = 0;
    });
  }, [draw]);

  useEffect(() => {
    kick();
  }, [kick, groups, series, layout, size, active, colorsVersion, loc]);
  useEffect(
    () => () => {
      // Remis à zéro : un composant remonté (StrictMode, onglet rouvert) relance sa boucle au lieu de croire une image
      // encore attendue.
      if (frameRef.current) window.cancelAnimationFrame(frameRef.current);
      frameRef.current = 0;
      lastRef.current = 0;
      inertia.current?.cancel();
    },
    [],
  );

  /* ---------------- Défilement et survol ---------------- */
  const inertia = useRef<PanInertiaHandle | null>(null);
  const tracker = useRef(new PanVelocityTracker());
  const drag = useRef<{ id: number; x: number; offset: number; moved: boolean; type: string } | null>(null);

  const setOffset = useCallback(
    (next: number): number => {
      const lay = live.current.layout;
      const before = offsetRef.current;
      offsetRef.current = clampGroupedBarOffset(next, lay);
      if (offsetRef.current !== before) kick();
      return offsetRef.current - before;
    },
    [kick],
  );

  // Taille ou nombre de groupes changés : le défilement reste dans les données.
  useEffect(() => {
    setOffset(offsetRef.current);
  }, [layout, setOffset]);

  const hitAt = (clientX: number, clientY: number) => {
    const el = plotRef.current;
    if (!el) return null;
    const r = el.getBoundingClientRect();
    const x = clientX - r.left;
    const y = clientY - r.top;
    const L = live.current;
    if (y < PAD_TOP || y > PAD_TOP + L.plotH || x < AXIS_W || x > AXIS_W + L.plotW) return null;
    const hit = groupedBarHit(x - AXIS_W, L.groups.length, L.layout, L.plotW, offsetRef.current, L.series.length);
    if (!hit) return null;
    const s = L.series[hit.slot];
    if (!s || valueOf(L.groups[hit.group]!.values[s.id]) === null) return null;
    return { seriesId: s.id, group: hit.group, x, y, touch: false };
  };

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    inertia.current?.cancel();
    inertia.current = null;
    drag.current = { id: e.pointerId, x: e.clientX, offset: offsetRef.current, moved: false, type: e.pointerType };
    tracker.current.reset();
    tracker.current.push(e.clientX, 0);
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (d && d.id === e.pointerId) {
      const dx = e.clientX - d.x;
      if (!d.moved && Math.abs(dx) > 4) {
        d.moved = true;
        setHover(null);
      }
      if (d.moved) {
        setOffset(d.offset + dx);
        tracker.current.push(e.clientX, 0);
      }
      return;
    }
    if (e.pointerType === "mouse") {
      const h = hitAt(e.clientX, e.clientY);
      setHover((prev) => (h ? (prev && prev.seriesId === h.seriesId && prev.group === h.group && Math.abs(prev.x - h.x) < 1 && Math.abs(prev.y - h.y) < 1 ? prev : h) : null));
    }
  };
  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    if (d.moved) {
      const v = tracker.current.release();
      if (v) {
        inertia.current = startPanInertia({ vx: v.vx, vy: 0 }, (dx) => ({ dx: setOffset(offsetRef.current + dx), dy: 0 }), {
          onEnd: () => {
            inertia.current = null;
          },
        });
      }
      if (e.pointerType === "mouse") setHover(hitAt(e.clientX, e.clientY));
      return;
    }
    // Toucher (ou clic) sans glisser : met la série en avant, ou l'enlève.
    const h = hitAt(e.clientX, e.clientY);
    if (e.pointerType !== "mouse") {
      setHover(h ? { ...h, touch: true } : null);
      setPinned(h ? h.seriesId : null);
    } else setPinned(h && pinned !== h.seriesId ? h.seriesId : null);
  };
  const onPointerLeave = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse" && !drag.current) setHover(null);
  };

  // Molette et pavé tactile : défilement horizontal ; aux limites, la page défile normalement.
  useEffect(() => {
    const el = plotRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      const px = e.deltaMode === 1 ? delta * 16 : delta;
      const moved = setOffset(offsetRef.current - px);
      if (moved !== 0) {
        e.preventDefault();
        setHover(null);
      }
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [setOffset]);

  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const pitch = live.current.layout.pitch;
    if (e.key === "ArrowLeft") setOffset(offsetRef.current + pitch);
    else if (e.key === "ArrowRight") setOffset(offsetRef.current - pitch);
    else if (e.key === "Home") setOffset(live.current.layout.maxOffset);
    else if (e.key === "End") setOffset(0);
    else if (e.key === "Escape") setPinned(null);
    else return;
    e.preventDefault();
  };

  /* ---------------- Infobulle ---------------- */
  const tip = (() => {
    if (!hover) return null;
    const g = groups[hover.group];
    const s = series.find((x) => x.id === hover.seriesId);
    if (!g || !s) return null;
    const raw = g.values[s.id];
    const v = valueOf(raw);
    if (v === null) return null;
    let prev: number | null = null;
    for (let i = hover.group - 1; i >= 0; i--) {
      const p = valueOf(groups[i]!.values[s.id]);
      if (p !== null) {
        prev = p;
        break;
      }
    }
    const fmt = s.formatValue ?? ((n: number) => `${formatGroupedBarNumber(n, loc)}${s.unit ? (/^([kMBT]|%)$/.test(s.unit) ? s.unit : ` ${s.unit}`) : ""}`);
    const values: number[] = [];
    for (const gg of groups) {
      const x = valueOf(gg.values[s.id]);
      if (x !== null) values.push(x);
    }
    const mode = resolveDeltaMode(s.deltaMode ?? "auto", values, s.unit);
    const delta = prev !== null ? groupedBarDelta(prev, v, mode, s.unit, loc) : null;
    const details = typeof raw === "object" && raw ? raw.details ?? [] : [];
    return { g, s, v, fmt, delta, details };
  })();
  const tipStyle: CSSProperties | undefined = hover
    ? (() => {
        const flip = hover.x > size.w * 0.6;
        return {
          left: flip ? undefined : hover.x + 14,
          right: flip ? size.w - hover.x + 14 : undefined,
          top: Math.max(4, Math.min(hover.y - 16, size.h - 150)),
        };
      })()
    : undefined;

  const touch = typeof window !== "undefined" && !!window.matchMedia?.("(hover: none)").matches;
  const hint =
    neutralHint === false
      ? null
      : (neutralHint ??
        (touch
          ? uiText("Hauteurs relatives · touchez une barre pour son échelle", "Relative heights · tap a bar for its scale", "Alturas relativas · toque una barra para ver su escala")
          : uiText("Hauteurs relatives · survolez une barre pour son échelle", "Relative heights · hover a bar for its scale", "Alturas relativas · pase sobre una barra para ver su escala")));
  const empty = groups.length === 0 || series.length === 0;
  const tipContent = tip ? (
    <>
    <div className="lq-gbar__tip-head">
      <span className="lq-gbar__swatch" style={{ background: colorsRef.current?.series.get(tip.s.id) }} aria-hidden="true" />
      <strong>{tip.s.label}</strong>
    </div>
    <div className="lq-gbar__tip-period">{tip.g.title ?? [tip.g.label, tip.g.sublabel].filter(Boolean).join(" ")}</div>
    <div className="lq-gbar__tip-value">
      {tip.fmt(tip.v)}
      {tip.delta && <span className={`lq-gbar__tip-delta${tip.delta.value > 0 ? " is-up" : tip.delta.value < 0 ? " is-down" : ""}`}>{tip.delta.text}</span>}
    </div>
    {tip.details.map((d, i) => (
      <div key={i} className="lq-gbar__tip-row">
        <span>{d.label}</span>
        <span>{d.value}</span>
      </div>
    ))}
    </>
  ) : null;
  // Graphique étroit (téléphone) : l'infobulle passe sous le tracé au lieu de le couvrir.
  const narrow = size.w > 0 && size.w < 520;
  const rootClass = ["lq-chart", "lq-gbar", isFullscreen && "lq-chart--fullscreen", embedded && "lq-gbar--embedded", className].filter(Boolean).join(" ");

  return (
    <div ref={rootRef} className={rootClass} style={{ height: isFullscreen ? undefined : height }}>
      <span ref={probeRef} className="lq-gbar__probe" aria-hidden="true" />
      {fullscreenToggle && (
        <div className="lq-chart__toolbar">
          <button type="button" className="lq-chart__icon-button" onClick={toggleFullscreen} aria-label={isFullscreen ? uiText("Quitter le plein écran", "Exit full screen", "Salir de pantalla completa") : uiText("Plein écran", "Full screen", "Pantalla completa")}>
            {isFullscreen ? <MinimizeIcon size={14} /> : <MaximizeIcon size={14} />}
          </button>
        </div>
      )}
      <div
        ref={plotRef}
        className="lq-gbar__plot"
        role="img"
        aria-label={ariaLabel ?? uiText("Barres groupées par période", "Bars grouped by period", "Barras agrupadas por periodo")}
        tabIndex={0}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={() => {
          drag.current = null;
        }}
        onPointerLeave={onPointerLeave}
        onKeyDown={onKeyDown}
      >
        <canvas ref={canvasRef} className="lq-gbar__canvas" />
        {hint && !empty && !narrow && <span className={`lq-gbar__hint${active ? " is-hidden" : ""}`}>{hint}</span>}
        {empty && <div className="lq-gbar__empty">{emptyLabel ?? uiText("Aucune donnée à afficher.", "No data to show.", "No hay datos que mostrar.")}</div>}
        {tip && !narrow && (
          <div className="lq-gbar__tip" style={tipStyle} role="status">
            {tipContent}
          </div>
        )}
      </div>
      {narrow && !empty && (
        <div className={`lq-gbar__tipbar${tip ? " is-on" : ""}`} role="status">
          {tipContent ??
            (active ? (
              <span className="lq-gbar__tipbar-hint">
                <span className="lq-gbar__swatch" style={{ background: colorsRef.current?.series.get(active) }} aria-hidden="true" />
                <strong>{series.find((x) => x.id === active)?.label}</strong>
              </span>
            ) : (
              <span className="lq-gbar__tipbar-hint">{hint}</span>
            ))}
        </div>
      )}
      {showLegend && series.length > 0 && (
        <div className="lq-gbar__legend" role="group" aria-label={uiText("Séries", "Series", "Series")} onMouseLeave={() => setLegendHover(null)}>
          {series.map((s) => (
            <button
              key={s.id}
              type="button"
              className={`lq-gbar__legend-item${active === s.id ? " is-active" : ""}${active && active !== s.id ? " is-faded" : ""}`}
              aria-pressed={pinned === s.id}
              onMouseEnter={() => setLegendHover(s.id)}
              onFocus={() => setLegendHover(s.id)}
              onBlur={() => setLegendHover(null)}
              onClick={() => setPinned(pinned === s.id ? null : s.id)}
            >
              <span className="lq-gbar__swatch" style={{ background: colorsRef.current?.series.get(s.id) }} aria-hidden="true" />
              {s.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export type { GroupedBarLayout };
